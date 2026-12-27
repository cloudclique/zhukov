import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { doc, getDocFromServer } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { app, db } from '../firebase-config.js';
import { collectionApi, offerFor, priceLine, money, readBasket, writeBasket, basketKey } from '../collection-shop.js?v=3';
import { registerSiteServiceWorker } from '../site-cache.js';

registerSiteServiceWorker();
const auth = getAuth(app);
const order = document.getElementById('order');
const quantity = document.getElementById('shop-count');
const review = document.getElementById('app-content').dataset.step === 'payment';
const tr = value => window.zhLocale.text(value);
let generation = 0;
let renderedUser;

function resetOrder() {
    order.replaceChildren();
    quantity.textContent = '';
    order.inert = false;
    delete order.dataset.filled;
    order.setAttribute('aria-busy', 'false');
}

function element(parent, name, style, text) {
    const node = document.createElement(name);
    if (style) node.className = style;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
}

// The set cover is a separate public image, not one of the purchased files.
// Older sets can use a public thumbnail. Never request a paid original here.
const publicPrefix = collectionApi + 'free/';
function publicImage(url) {
    return typeof url === 'string' && url.startsWith(publicPrefix) &&
        /^[a-f0-9-]{36}\/[a-f0-9-]{36}(?:_thumb)?\.webp$/.test(url.slice(publicPrefix.length));
}

async function load(id, user) {
    try {
        const data = (await getDocFromServer(doc(db, 'photo_sets', id))).data();
        const sale = offerFor(data);
        if (!sale || auth.currentUser !== user) return { id };
        const item = { id, sale, name: data.categoryName || tr('Photoshoot'),
            covers: [data.setCoverUrl, data.thumbUrls?.[sale.cover], sale.cover].filter(publicImage),
            adult: sale.adult };
        if (review) {
            const response = await fetch(collectionApi + 'access', {
                method: 'POST', cache: 'no-store', redirect: 'error',
                headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: sale.path })
            });
            if (!response.ok) return { id };
            const check = await response.json();
            if (check.price !== sale.price || check.currency !== 'EUR') return { id };
            item.owned = check.allowed;
            item.adult ||= check.adult || check.ageRequired;
        }
        return item;
    } catch { return { id }; }
}

function showCover(row, item, images, href) {
    const link = element(row, href ? 'a' : 'span', 'shop-cover');
    if (!href) return;
    link.href = href;
    link.setAttribute('aria-label', item.name);
    link.tabIndex = -1;
    const urls = [...new Set(item.covers)];
    if (!urls.length) return;
    const src = urls.shift();
    const img = images.get(src) || new Image();
    images.delete(src);
    img.alt = '';
    img.loading = row.previousElementSibling ? 'lazy' : 'eager';
    img.decoding = 'async';
    img.width = 3;
    img.height = 2;
    img.onerror = () => {
        if (urls.length) img.src = urls.shift();
        else img.remove();
    };
    if (img.src !== src) img.src = src;
    link.append(img);
}

function showLine(container, item, user, images) {
    const row = element(container, 'article', 'shop-row');
    const { id, sale, name } = item;
    const href = sale && window.zhLocale.path('/photoshoots/gallery.html?id=' + encodeURIComponent(id));
    showCover(row, item, images, href);
    const info = element(row, 'div', 'shop-info');
    if (sale) {
        const link = element(info, 'a', 'shop-name', name);
        link.translate = false;
        link.href = href;
        const detail = element(info, 'div', 'shop-meta');
        if (item.adult) {
            const badge = element(detail, 'span', 'shop-rating', '18+');
            badge.title = item.verified ? tr('Age verified') : tr('Adult verification required');
        }
        element(detail, 'span', '', tr('Photographs') + ' / ' + String(sale.count).padStart(2, '0'));
    } else element(info, 'p', 'shop-detail', tr('Collection unavailable'));
    if (!review) {
        const remove = element(info, 'button', 'shop-remove', tr('Remove'));
        remove.type = 'button';
        remove.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/></svg>');
        if (name) remove.setAttribute('aria-label', tr('Remove') + ' · ' + name);
        remove.onclick = () => {
            try {
                writeBasket(user, readBasket(user).filter(value => value !== id));
                render();
            } catch { alert(tr('Could not update your basket. Please try again.')); }
        };
    }
    if (item.owned) element(row, 'span', 'shop-detail', tr('Already unlocked'));
    else if (sale) row.append(priceLine(sale));
}

async function render() {
    const version = ++generation;
    const user = auth.currentUser;
    if (renderedUser !== user) resetOrder();
    renderedUser = user;
    if (!user || user.isAnonymous) {
        resetOrder();
        const panel = element(order, 'div', 'shop-empty');
        element(panel, 'p', 'shop-message', tr('Sign in to view your basket.'));
        const login = element(panel, 'button', 'shop-action', tr('Sign In'));
        login.onclick = signIn;
        return;
    }
    let ids;
    try { ids = readBasket(user); }
    catch {
        resetOrder();
        element(order, 'p', 'shop-message', tr('Could not update your basket. Please try again.'));
        return;
    }
    if (!ids.length) {
        resetOrder();
        const panel = element(order, 'div', 'shop-empty');
        element(panel, 'p', 'shop-message', tr('Your basket is empty.'));
        element(panel, 'a', 'shop-action', tr('Photoshoots')).href = window.zhLocale.path('/photoshoots/');
        return;
    }
    // Retain the current account's layout until the replacement is ready.
    order.inert = true;
    order.setAttribute('aria-busy', 'true');
    const items = [];
    for (let i = 0; i < ids.length; i += 4) {
        items.push(...await Promise.all(ids.slice(i, i + 4).map(id => load(id, user))));
        if (version !== generation || user !== auth.currentUser) return;
    }
    if (review && items.some(item => item.adult && !item.owned)) {
        // This is a display hint for restricted orders. Only the server can authorize access.
        try {
            const status = (await getDocFromServer(doc(db, 'adultChecks', user.uid))).data();
            if (status?.verified === true && status.expiresAt?.toMillis() > Date.now()) {
                for (const item of items) if (item.adult) item.verified = true;
            }
        } catch { /* No trusted result, keep verification required. */ }
    }
    if (version !== generation || user !== auth.currentUser) return;
    const covers = new Map(Array.from(order.querySelectorAll('img'), img => [img.src, img]));
    resetOrder();
    order.dataset.filled = '';
    if (!review) quantity.textContent = '(' + items.length + ')';
    const lines = element(order, 'div', 'shop-lines');
    const summary = element(order, 'section', 'shop-summary');
    element(summary, 'h2', '', tr('Order summary'));
    let total = 0, saved = 0, count = 0;
    for (const item of items) {
        showLine(lines, item, user, covers);
        if (!item.sale || item.owned) continue;
        count++;
        total += item.sale.price;
        saved += (item.sale.regularPrice || item.sale.price) - item.sale.price;
    }
    const subtotal = element(summary, 'p', 'shop-subtotal', tr('Photoshoots') + ' × ' + count);
    element(subtotal, 'span', '', money(total + saved));
    if (saved) {
        const savings = element(summary, 'p', 'shop-savings', tr('Discount'));
        element(savings, 'span', '', '−' + money(saved));
    }
    const due = element(summary, 'p', 'shop-total', tr('Total'));
    element(due, 'strong', '', money(total));
    const restricted = items.filter(item => item.adult && !item.owned);
    if (restricted.length) {
        const verified = restricted.every(item => item.verified);
        const notice = element(summary, 'div', verified ? 'shop-notice verified' : 'shop-notice');
        notice.setAttribute('role', 'status');
        element(notice, 'span', 'shop-rating', '18+');
        element(notice, 'span', '', verified ? tr('Age verified') : tr('Adult verification required'));
    }
    if (review) {
        element(summary, 'p', 'shop-detail', tr('Payment is not available yet. No money has been taken.'));
        // A provider must authorize the entire order and verify restricted
        // access on the server before any payment control can be enabled.
        element(summary, 'button', 'shop-action', tr('Pay')).disabled = true;
        element(summary, 'a', 'shop-return', tr('Edit basket')).href = window.zhLocale.path('/basket/');
    } else if (total) {
        element(summary, 'a', 'shop-action', tr('Continue to payment')).href = window.zhLocale.path('/payment/');
    }
}

async function signIn() {
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (error) {
        if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error.code))
            alert(tr('Access unavailable'));
    }
}

document.addEventListener('click', event => {
    if (event.target.closest('#login-btn-header')) signIn();
    if (event.target.closest('#logout-btn')) signOut(auth);
});
onAuthStateChanged(auth, async user => {
    render();
    let admin = false;
    if (user && !user.isAnonymous) {
        try { admin = (await getDocFromServer(doc(db, 'users', user.uid))).data()?.role === 'admin'; }
        catch { /* Missing permissions keep administrator links hidden. */ }
    }
    if (user === auth.currentUser) window.updateHeaderAuthState?.(user?.isAnonymous ? null : user, admin);
});
window.addEventListener('storage', event => {
    if (auth.currentUser && (!event.key || event.key === basketKey(auth.currentUser))) render();
});
window.addEventListener('pagehide', () => { generation++; resetOrder(); });
window.addEventListener('pageshow', event => { if (event.persisted) render(); });
