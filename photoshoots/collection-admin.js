import { getAuth } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { doc, getDocFromServer, runTransaction } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { app, db } from '../firebase-config.js';
import { invalidateCache } from '../site-cache.js';
import { CLOUDFLARE_WORKER_URL } from '../cloudflare-storage.js';
import { collectionApi, isLocked, priceLine, prices } from '../collection-shop.js?v=3';

const auth = getAuth(app);
const tr = value => window.zhLocale.text(value);
const legacy = url => url.startsWith(CLOUDFLARE_WORKER_URL + '/') &&
    /^(?!moodboard)[A-Za-z0-9._-]+\.(webp|jpe?g)$/i.test(url.slice(CLOUDFLARE_WORKER_URL.length + 1));
const supported = url => legacy(url) || (url.startsWith(collectionApi) &&
    /^(paid|free)\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.webp$/.test(url.slice(collectionApi.length)));

function child(parent, tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
}

function ask(title, details, { confirmSafe, pricing, discount, sale } = {}) {
    const dialog = child(document.body, 'dialog');
    dialog.className = 'media-modal';
    dialog.setAttribute('aria-label', title);
    const form = child(dialog, 'form');
    child(form, 'h2', title);
    if (details) child(form, 'p', details);
    function field(name, value) {
        const input = child(child(form, 'label', name), 'input');
        Object.assign(input, { type: 'number', min: '0.01', step: '0.01', max: '99999.99', inputMode: 'decimal' });
        if (value) input.value = (value / 100).toFixed(2);
        return input;
    }
    const regular = pricing && field(tr('Regular price (EUR)'), sale?.regularPrice || sale?.price);
    if (regular) regular.required = true;
    const reduced = discount && field(tr('Sale price (optional)'), sale?.regularPrice && sale.price);
    if (confirmSafe) {
        const label = child(form, 'label');
        const input = child(label, 'input');
        input.type = 'checkbox';
        input.required = true;
        label.append(tr('I confirm all selected photos are suitable for all ages.'));
    }
    const error = child(form, 'p');
    error.setAttribute('role', 'alert');
    const actions = child(form, 'div');
    actions.className = 'media-buttons';
    const cancel = child(actions, 'button', tr('Cancel'));
    cancel.type = 'button';
    cancel.onclick = () => dialog.close();
    child(actions, 'button', tr('Confirm')).type = 'submit';
    return new Promise(resolve => {
        let value = null;
        form.onsubmit = event => {
            event.preventDefault();
            value = pricing ? prices(Math.round(regular.valueAsNumber * 100),
                reduced?.value ? Math.round(reduced.valueAsNumber * 100) : null) : {};
            if (!value) {
                error.textContent = tr('The sale price must be lower than the regular price.');
                return;
            }
            dialog.close();
        };
        dialog.onclose = () => { dialog.remove(); resolve(value); };
        dialog.showModal();
    });
}

async function sampleLegacy(url, setId) {
    const response = await fetch(url, { cache: 'no-store', redirect: 'error' });
    if (!response.ok || response.headers.get('Content-Type') !== 'image/webp') throw Error();
    const img = await createImageBitmap(await response.blob());
    try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 8;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, 8, 8);
        const rgb = ctx.getImageData(0, 0, 8, 8).data;
        const sample = Array.from(rgb, (v, i) => i % 4 === 3 ? '' : v.toString(16).padStart(2, '0')).join('');
        return { url, setId, ratio: img.width / img.height, sample };
    } finally { img.close(); }
}

function invalidate() {
    for (const key of ['gallery', 'photoshoots', 'archived']) invalidateCache(key);
}

export function collectionEditor(setId, data, reload) {
    const ref = doc(db, 'photo_sets', setId);
    const restricted = url => data.isAdult || data.adultUrls?.includes(url) ||
        (!data.adultUrls && data.sale?.adult && isLocked(url));
    const eligible = (url, action) => {
        if (!supported(url)) return false;
        if (action === 'adult') return !restricted(url) || !isLocked(url);
        if (action === 'general') return isLocked(url) && restricted(url) && !data.isAdult;
        return action === 'lock' ? !isLocked(url) : isLocked(url) && !restricted(url);
    };
    const labels = { lock: tr('Lock'), unlock: tr('Unlock'), adult: tr('Mark 18+'), general: tr('Remove 18+') };
    let busy = false;

    function editPrice(parent) {
        if (!data.sale) return;
        const button = child(parent, 'button', tr('Edit price'));
        button.type = 'button';
        button.className = 'set-offer edit-price';
        button.append(priceLine(data.sale));
        button.onclick = async () => {
            const user = auth.currentUser;
            if (busy || !user) return;
            busy = true;
            try {
                const sale = data.sale;
                const change = await ask(tr('Edit price'), '', { pricing: true, discount: true, sale });
                if (!change || auth.currentUser !== user) return;
                const updated = await runTransaction(db, async tx => {
                    const live = (await tx.get(ref)).data()?.sale;
                    if (auth.currentUser !== user || !live || live.id !== sale.id || live.price !== sale.price ||
                        live.regularPrice !== sale.regularPrice || live.currency !== 'EUR') throw Error();
                    const next = { ...live, ...change };
                    if (!change.regularPrice) delete next.regularPrice;
                    tx.update(ref, { sale: next });
                    return next;
                });
                invalidate();
                data.sale = updated;
                button.replaceChildren(tr('Edit price'), priceLine(updated));
            } catch {
                alert(tr('Could not update the price. Refresh and try again.'));
            } finally { busy = false; }
        };
    }

    async function change(urls, action) {
        const rating = action === 'adult' || action === 'general';
        const lock = action !== 'unlock';
        const user = auth.currentUser;
        const targets = urls.filter(url => eligible(url, action));
        if (busy || !user || !targets.length) return;
        busy = true;
        let progress;
        let count = 0;
        try {
            const live = (await getDocFromServer(ref)).data();
            if (!live || !targets.every(url => live.urls.includes(url))) throw Error();
            if (!lock && (live.isAdult || targets.some(url => live.adultUrls?.includes(url)))) throw Error();
            if (rating) {
                const config = await fetch(collectionApi + 'config', { cache: 'no-store', redirect: 'error' });
                if (!config.ok || !(await config.json()).ratings) throw Error();
            }
            const title = labels[action] + ' · ' + targets.length + ' / ' + urls.length;
            const details = action === 'adult' ?
                tr('These photos will be locked. Previously saved copies cannot be recalled.') :
                action === 'general' ? tr('These photos will stay locked without the 18+ label.') : lock ?
                tr('The old clear link will stop working. Previously saved copies cannot be recalled. Checkout is currently off.') :
                tr('Anyone with the new link can see the photo. The archive setting stays the same.');
            const answer = await ask(title, details, { pricing: lock && !live.sale, confirmSafe: !lock || action === 'general' });
            if (!answer || auth.currentUser !== user) return;
            progress = child(document.body, 'dialog');
            progress.className = 'media-modal';
            progress.oncancel = event => event.preventDefault();
            const status = child(progress, 'p');
            status.setAttribute('role', 'status');
            progress.showModal();
            // The Worker checks the document revision and replaces one URL per
            // write. Serial requests preserve those preconditions on the same set.
            for (const url of targets) {
                status.textContent = labels[action] + ' · ' + (count + 1) + ' / ' + targets.length;
                const source = legacy(url) ? await sampleLegacy(url, setId) : { path: url.slice(collectionApi.length) };
                if (auth.currentUser !== user) throw Error();
                const response = await fetch(collectionApi + 'visibility', {
                    method: 'POST', redirect: 'error', cache: 'no-store',
                    headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...source, visibility: lock ? 'paid' : 'free',
                        adult: rating ? action === 'adult' : undefined,
                        publicSafe: !lock || action === 'general', price: live.sale?.price || answer.price })
                });
                if (!response.ok) throw Error();
                count++;
            }
        } catch {
            alert(tr('Could not change access. Refresh the gallery and try again.') + ' (' + count + '/' + targets.length + ')');
        } finally {
            busy = false;
            if (progress) {
                progress.close();
                progress.remove();
                invalidate();
                await reload();
            }
        }
    }

    function addLock(wrapper, url) {
        if (restricted(url)) {
            const badge = child(wrapper, 'span', '18+');
            badge.className = 'rating-badge';
        }
        if (!isLocked(url)) return;
        const icon = child(wrapper, 'button');
        icon.type = 'button';
        icon.className = 'photo-admin-btn access-choice';
        icon.disabled = !eligible(url, 'unlock');
        icon.title = icon.disabled ? tr('Adult photos must stay paid.') : tr('Unlock');
        icon.setAttribute('aria-label', icon.title);
        icon.onclick = e => { e.stopPropagation(); change([url], 'unlock'); };
    }
    return { editPrice, eligible, change, addLock, labels };
}
