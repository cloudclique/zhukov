import { getAuth, GoogleAuthProvider, signInWithPopup } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { app } from './firebase-config.js';
import { CLOUDFLARE_WORKER_URL } from './cloudflare-storage.js';

const auth = getAuth(app);
const tr = value => window.zhLocale.text(value);
export const collectionApi = CLOUDFLARE_WORKER_URL + '/collections/v1/';
const euro = new Intl.NumberFormat(window.zhLocale.tag, { style: 'currency', currency: 'EUR' });
export const money = cents => euro.format(cents / 100);
export const isLocked = url => typeof url === 'string' && url.startsWith(collectionApi + 'paid/');

// Keep the photographer's order inside each group, including on filtered sets.
export function freeFirst(urls) {
    const free = [], locked = [];
    for (const url of urls) (isLocked(url) ? locked : free).push(url);
    return free.concat(locked);
}

export function prices(regular, reduced = null) {
    if (!Number.isSafeInteger(regular) || regular < 1 || regular > 9999999) return null;
    if (reduced === null) return { price: regular };
    if (!Number.isSafeInteger(reduced) || reduced < 1 || reduced >= regular) return null;
    return { price: reduced, regularPrice: regular };
}

export function offerFor(data) {
    const sale = data?.sale;
    if (!sale || data.archived || sale.currency !== 'EUR' || !/^[a-f0-9-]{36}$/.test(sale.id)) return null;
    const valid = prices(sale.regularPrice ?? sale.price, sale.regularPrice == null ? null : sale.price);
    if (!valid) return null;
    const hidden = new Set([...(data.archivedUrls || []), ...(data.archived_photos || [])]);
    const visible = (data.urls || []).filter(url => !hidden.has(url));
    const paid = visible.filter(url => url.startsWith(collectionApi + 'paid/' + sale.id + '/'));
    if (!paid.length) return null;
    return { ...valid, id: sale.id, count: paid.length,
        adult: !!data.isAdult || (data.adultUrls ? paid.some(url => data.adultUrls.includes(url)) : !!sale.adult),
        path: paid[0].slice(collectionApi.length),
        cover: visible.find(url => !isLocked(url)) || paid[0] };
}

export function priceLine(sale) {
    const box = document.createElement('span');
    box.className = 'set-price';
    box.translate = false;
    if (sale.regularPrice > sale.price) {
        const old = document.createElement('s');
        old.textContent = money(sale.regularPrice);
        const badge = document.createElement('span');
        badge.className = 'set-saving';
        const percent = Math.floor((sale.regularPrice - sale.price) * 100 / sale.regularPrice);
        badge.textContent = percent ? '−' + percent + '%' : '−' + money(sale.regularPrice - sale.price);
        box.append(old, badge);
    }
    const current = document.createElement('strong');
    current.textContent = money(sale.price);
    box.append(current);
    return box;
}

// Only identifiers are persisted. Titles, visibility and amounts come from
// the live set when the basket or the payment review is opened.
export const basketKey = user => window.zhBasket.key(user);
export function readBasket(user) {
    if (!user || user.isAnonymous || auth.currentUser !== user) return [];
    return window.zhBasket.ids(user);
}
export function writeBasket(user, ids) {
    if (!user || user.isAnonymous || auth.currentUser !== user) throw Error();
    localStorage.setItem(basketKey(user), JSON.stringify([...new Set(ids)]));
    window.zhBasket.refresh();
}

export function showOffer(container, id, data, admin = false) {
    container.querySelector('.set-offer')?.remove();
    const sale = offerFor(data);
    if (!sale) return;
    const control = document.createElement(admin ? 'span' : 'button');
    control.className = 'set-offer';
    if (!admin) {
        control.type = 'button';
        control.dataset.offerGroup = sale.id;
        const label = document.createElement('span');
        label.className = 'premium-label';
        label.textContent = tr('Unlock premium content');
        control.append(label);
        control.addEventListener('click', async event => {
            event.stopPropagation();
            control.disabled = true;
            try {
                let user = auth.currentUser;
                if (!user || user.isAnonymous) user = (await signInWithPopup(auth, new GoogleAuthProvider())).user;
                writeBasket(user, [...readBasket(user), id]);
                location.assign(window.zhLocale.path('/basket/'));
            } catch (error) {
                if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error.code))
                    alert(tr('Could not update your basket. Please try again.'));
            } finally { control.disabled = false; }
        });
    }
    control.append(priceLine(sale));
    container.append(control);
}
