import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { doc, getDocFromServer, serverTimestamp, setDoc } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { app, db } from './firebase-config.js';
import { CLOUDFLARE_WORKER_URL } from './cloudflare-storage.js';

const auth = getAuth(app);
const api = CLOUDFLARE_WORKER_URL + '/collections/v1/';
const revision = 'personal-v1';
const tr = value => window.zhLocale?.text(value) || value;
const image = document.getElementById('lightbox-img');
const frame = document.getElementById('lightbox-frame');
const button = document.createElement('button');
button.type = 'button';
button.className = 'media-action';
button.hidden = true;
frame.append(button);

const locked = new Map();
const permissions = new Map();
let epoch = 0;
let config;
let dialog;
let active;
function settings() {
    return config ||= fetch(api + 'config', { cache: 'no-store', redirect: 'error' })
        .then(async r => {
            if (!r.ok) throw Error();
            const value = await r.json();
            if (value.version !== revision) throw Error();
            return value;
        }).catch(error => { config = null; throw error; });
}

function media(src) {
    if (!src?.startsWith(api)) return null;
    const path = src.slice(api.length);
    const match = /^(paid|free)\/([a-f0-9-]{36})\/[a-f0-9-]{36}(?:_thumb)?\.webp$/.exec(path);
    if (!match) return null;
    return { path, paid: match[1] === 'paid', group: match[2] };
}

async function request(action, item, user) {
    if (!user || user.isAnonymous || auth.currentUser !== user) throw Error();
    const response = await fetch(api + action, {
        method: 'POST', cache: 'no-store', redirect: 'error',
        headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
        body: JSON.stringify(item.path ? { path: item.path } : { setId: item.setId, url: item.url })
    });
    if (!response.ok || auth.currentUser !== user) throw Error();
    if (action === 'download' || action === 'view') {
        if (response.headers.get('Content-Type') !== 'image/webp') throw Error();
        return response.blob();
    }
    return response.json();
}

function access(item, user) {
    if (!user || user.isAnonymous) return Promise.resolve({ allowed: false });
    const key = user.uid + '/' + item.group;
    const cached = permissions.get(key);
    if (cached && Date.now() - cached.at < 45000) return cached.value;
    const value = request('access', item, user).catch(e => { permissions.delete(key); throw e; });
    permissions.set(key, { value, at: Date.now() });
    return value;
}

function promptUser(title, lines, confirmText, agreement = false) {
    dialog?.close();
    const modal = document.createElement('dialog');
    dialog = modal;
    modal.className = 'media-modal';
    modal.setAttribute('aria-labelledby', 'media-title');
    const heading = document.createElement('h2');
    heading.id = 'media-title';
    heading.textContent = title;
    modal.append(heading);
    for (const line of lines) {
        const p = document.createElement('p');
        p.textContent = line;
        modal.append(p);
    }
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = confirmText || tr('Close');
    if (agreement) {
        const label = document.createElement('label');
        const check = document.createElement('input');
        check.type = 'checkbox';
        ok.disabled = true;
        check.onchange = () => { ok.disabled = !check.checked; };
        label.append(check, tr('I have read and agree to these terms.'));
        modal.append(label);
    }
    const actions = document.createElement('div');
    if (confirmText) {
        const cancel = document.createElement('button');
        cancel.textContent = tr('Cancel');
        cancel.onclick = () => modal.close();
        actions.append(cancel);
    }
    actions.append(ok);
    modal.append(actions);
    modal.addEventListener('keydown', e => e.stopPropagation());
    document.body.append(modal);
    return new Promise(resolve => {
        ok.onclick = () => modal.close('agree');
        modal.onclose = () => {
            if (dialog === modal) dialog = null;
            modal.remove();
            resolve(modal.returnValue === 'agree');
        };
        modal.showModal();
    });
}

async function consent(user) {
    const ref = doc(db, 'users', user.uid, 'copyrightAgreements', revision);
    const previous = await getDocFromServer(ref);
    if (previous.exists()) return previous.data().accepted === true && previous.data().version === revision;
    if (auth.currentUser !== user) return false;
    const accepted = await promptUser(tr('Copyright and personal use'), [
        tr('You may save these photographs for your own private, non-commercial use. Copyright stays with the rights holder.'),
        tr('Do not publish, share, sell, sublicense or distribute the files without prior written permission.'),
        tr('We save the version of these terms and the time you agree in your account.')
    ], tr('Agree and download'), true);
    if (!accepted || auth.currentUser !== user) return false;
    await setDoc(ref, { version: revision, accepted: true, acceptedAt: serverTimestamp(),
        language: window.zhLocale?.code || 'en' });
    return true;
}

function release(img) {
    const state = locked.get(img);
    if (!state) return;
    if (state.blob) {
        if (img.getAttribute('srcset') === state.blob) img.removeAttribute('srcset');
        URL.revokeObjectURL(state.blob);
    }
    locked.delete(img);
}

async function reveal(img) {
    const item = media(img.getAttribute('src'));
    const user = auth.currentUser;
    if (!item?.paid || !user || user.isAnonymous || !img.isConnected) return;
    if (locked.get(img)?.path === item.path) return;
    release(img);
    const state = { path: item.path };
    locked.set(img, state);
    try {
        if (!(await access(item, user)).allowed || locked.get(img) !== state) return;
        const blob = await request('view', item, user);
        if (locked.get(img) !== state || auth.currentUser !== user || !img.isConnected ||
            media(img.getAttribute('src'))?.path !== item.path) return;
        // Never replace the public src used for Firestore, sharing and admin tools.
        state.blob = URL.createObjectURL(blob);
        img.srcset = state.blob;
    } catch { if (locked.get(img) === state) release(img); }
}

const visible = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
        if (isIntersecting) reveal(target);
        else release(target);
    }
}, { rootMargin: '150px' });

function track(img) {
    if (!(img instanceof HTMLImageElement) || img === image) return;
    const item = media(img.getAttribute('src'));
    if (!item?.paid) {
        visible.unobserve(img);
        release(img);
        return;
    }
    if (locked.get(img)?.path === item.path) return;
    visible.unobserve(img);
    visible.observe(img);
}
document.addEventListener('load', event => track(event.target), true);

async function refresh() {
    const id = ++epoch;
    const src = image.getAttribute('src');
    button.hidden = true;
    active = null;
    release(image);
    const item = media(src);
    const setId = image.dataset.collection;
    const legacy = !item && setId && src?.startsWith(CLOUDFLARE_WORKER_URL + '/') && src.endsWith('.webp');
    if (!item && !legacy) return;
    try {
        const options = await settings();
        if (id !== epoch || (legacy && !options.legacy)) return;
        const user = auth.currentUser;
        const state = item?.paid ? await access(item, user) : { allowed: true };
        if (id !== epoch) return;
        if (state.allowed && item?.paid) reveal(image);
        if (state.allowed && !options.downloads) return;
        active = { item: item || { url: src, setId }, state, options };
        button.disabled = false;
        button.textContent = state.allowed ? tr('Download') :
            !options.payments ? tr('Purchases unavailable') :
            !user ? tr('Sign in to unlock') : state.ageRequired ? tr('Adult verification required') : tr('Unlock collection');
        if (state.price && !state.allowed && options.payments) {
            button.textContent += ' · ' + new Intl.NumberFormat(window.zhLocale?.tag, {
                style: 'currency', currency: state.currency
            }).format(state.price / 100);
        }
        button.hidden = false;
    } catch { /* Missing configuration or an offline check keeps private controls closed. */ }
}

button.addEventListener('click', async event => {
    event.stopPropagation();
    const current = active;
    if (!current) return;
    const { item, state, options } = current;
    button.disabled = true;
    try {
        if (!state.allowed && !options.payments) {
            await promptUser(tr('Purchases unavailable'), [tr('This collection is not yet available to buy.')]);
            return;
        }
        const user = auth.currentUser;
        if (!user || user.isAnonymous) {
            await signInWithPopup(auth, new GoogleAuthProvider());
            // Let the buyer review their account and the price before checkout.
            if (state.allowed && image.getAttribute('src')) await refresh();
            return;
        }
        if (state.ageRequired) {
            await promptUser(tr('Adult verification required'), [tr('Verify your age before accessing this paid collection.')]);
        } else if (!state.allowed) {
            const { url } = await request('checkout', item, user);
            if (active === current && auth.currentUser === user && new URL(url).protocol === 'https:') location.assign(url);
        } else if (await consent(user) && active === current) {
            const blob = await request('download', item, user);
            if (auth.currentUser !== user || active !== current) return;
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'zhukov-' + (item.path?.split('/').pop() || 'photo.webp');
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        }
    } catch (e) {
        if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code))
            await promptUser(tr('Access unavailable'), [tr('We could not verify access. Please try again.')]);
    } finally { if (active === current) button.disabled = false; }
});

new MutationObserver(refresh).observe(image, { attributes: true, attributeFilter: ['src'] });
function clearPrivate() {
    epoch++;
    active = null;
    dialog?.close();
    button.hidden = true;
    permissions.clear();
    visible.disconnect();
    for (const img of locked.keys()) release(img);
}
function resume() {
    clearPrivate();
    document.querySelectorAll('img[src*="/collections/v1/paid/"]').forEach(track);
    refresh();
}
onAuthStateChanged(auth, resume);
window.addEventListener('pagehide', clearPrivate);
window.addEventListener('pageshow', event => { if (event.persisted) resume(); });
