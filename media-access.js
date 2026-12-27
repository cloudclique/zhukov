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
const actions = document.getElementById('lightbox-actions');
if (actions) actions.prepend(button);
else frame.after(button);

const locked = new Map();
const inFlight = new Map();
let ready = false;
let suspended = false;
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

async function request(action, item, user, signal) {
    if (!user || user.isAnonymous || auth.currentUser !== user) throw Error();
    const response = await fetch(api + action, {
        method: 'POST', signal, cache: 'no-store', redirect: 'error',
        headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
        body: JSON.stringify(item.path ? { path: item.path } : { setId: item.setId, url: item.url })
    });
    if (auth.currentUser !== user) throw Error();
    if (!response.ok) throw Object.assign(Error(), { status: response.status });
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
    const value = request('access', item, user).catch(error => {
        if (permissions.get(key)?.value === value) permissions.delete(key);
        throw error;
    });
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
    locked.delete(img);
    state.cancelLoad?.();
    delete img.dataset.paidView;
    if (state.blob) {
        if (img.getAttribute('srcset') === state.blob) img.removeAttribute('srcset');
        URL.revokeObjectURL(state.blob);
    }
}

// Deduplicate simultaneous requests only. Every new view is still checked
// by the Worker, and no response is written to persistent storage.
function privateView(item, user) {
    const key = user.uid + '/' + item.path;
    if (!inFlight.has(key)) {
        const controller = new AbortController();
        const promise = request('view', item, user, controller.signal).finally(() => {
            if (inFlight.get(key)?.promise === promise) inFlight.delete(key);
        });
        inFlight.set(key, { promise, controller });
    }
    return inFlight.get(key).promise;
}

// Firefox may resolve decode() for the old preview after a srcset change.
// The load event for the actual blob, not a decoded public preview, is the
// point at which a private image is safe to show.
function displayPrivate(img, state, blob, current) {
    const prior = state.blob;
    const url = URL.createObjectURL(blob);
    state.blob = url;
    state.bytes = blob;
    return new Promise((resolve, reject) => {
        function cleanup() {
            img.removeEventListener('load', loaded);
            img.removeEventListener('error', failed);
            state.cancelLoad = null;
            if (prior) URL.revokeObjectURL(prior);
        }
        function loaded() {
            if (!current() || img.currentSrc !== url || !img.naturalWidth) return;
            cleanup();
            img.dataset.paidView = 'clear';
            resolve();
        }
        function failed() {
            if (img.currentSrc !== url) return;
            cleanup();
            reject(Error('Private preview unavailable'));
        }
        state.cancelLoad = () => { cleanup(); resolve(); };
        img.addEventListener('load', loaded);
        img.addEventListener('error', failed);
        img.srcset = url;
        if (img.complete) loaded();
    });
}

function displayLocked(img, state) {
    // Modestly increase local contrast in the already blurred public 8x8
    // sample. No additional image request, original pixels or persistent copy.
    // Relative radii keep the same softness in thumbnails and the lightbox.
    if (!document.getElementById('preview-contours')) {
        document.body.insertAdjacentHTML('beforeend', `
            <svg width="0" height="0" aria-hidden="true" style="position:absolute;pointer-events:none">
                <defs>
                    <filter id="preview-contours" primitiveUnits="objectBoundingBox"
                            x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
                        <feGaussianBlur in="SourceGraphic" stdDeviation=".074" edgeMode="duplicate" result="soft"/>
                        <feComposite in="soft" in2="SourceGraphic" operator="over" result="padded"/>
                        <feComposite in="SourceGraphic" in2="padded" operator="arithmetic" k2="2.35" k3="-1.35"/>
                    </filter>
                </defs>
            </svg>`);
    }
    function loaded() {
        if (locked.get(img) !== state || img.currentSrc.startsWith('blob:')) return;
        state.cancelLoad?.();
        img.dataset.paidView = 'locked';
    }
    state.cancelLoad = () => {
        img.removeEventListener('load', loaded);
        state.cancelLoad = null;
    };
    img.addEventListener('load', loaded);
    loaded();
}

async function reveal(img) {
    const item = media(img.getAttribute('src'));
    if (!ready || suspended || !item?.paid || !img.isConnected) return;
    if (locked.get(img)?.path === item.path) return;
    release(img);
    const user = auth.currentUser;
    const state = { path: item.path };
    locked.set(img, state);
    const current = () => locked.get(img) === state && auth.currentUser === user &&
        img.isConnected && media(img.getAttribute('src'))?.path === item.path;
    try {
        const permission = await access(item, user);
        if (!current()) return;
        if (permission.allowed) {
            for (const offer of document.querySelectorAll('[data-offer-group="' + item.group + '"]')) offer.hidden = true;
        }
        if (!permission.allowed) {
            displayLocked(img, state);
            return;
        }
        // Display the already authorized thumbnail while opening the lightbox.
        // Never reuse it across accounts or for a different file.
        if (img === image) {
            const thumb = item.path.replace(/\.webp$/, '_thumb.webp');
            for (const [other, previous] of locked) {
                if (previous.path === thumb && other.dataset.paidView === 'clear' && previous.bytes) {
                    await displayPrivate(img, state, previous.bytes, current);
                    if (!current()) return;
                    break;
                }
            }
        }
        const blob = await privateView(item, user);
        if (!current()) return;
        await displayPrivate(img, state, blob, current);
    } catch {
        if (!current()) return;
        release(img);
        const fallback = { path: item.path };
        locked.set(img, fallback);
        displayLocked(img, fallback);
    }
}

const visible = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
        if (isIntersecting) reveal(target);
        else release(target);
    }
}, { rootMargin: '350px 140px' });

function track(img) {
    if (img === image || suspended) return;
    const item = media(img.getAttribute('src'));
    if (img.isConnected && item?.paid && locked.get(img)?.path === item.path) return;
    visible.unobserve(img);
    release(img);
    if (item?.paid && img.isConnected) visible.observe(img);
}

// Observe source assignment, not completion of the blurred SVG request.
const paidSelector = 'img[src*="/collections/v1/paid/"]';
new MutationObserver(records => {
    for (const record of records) {
        if (record.type === 'attributes') {
            if (record.target instanceof HTMLImageElement) track(record.target);
            continue;
        }
        for (const nodes of [record.addedNodes, record.removedNodes]) {
            for (const node of nodes) {
                if (node instanceof HTMLImageElement) track(node);
                else if (node.nodeType === 1) node.querySelectorAll(paidSelector).forEach(track);
            }
        }
    }
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });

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
    if (item?.paid) reveal(image);
    try {
        const options = await settings();
        if (id !== epoch || (legacy && !options.legacy)) return;
        const user = auth.currentUser;
        const state = item?.paid ? await access(item, user) : { allowed: true };
        if (id !== epoch) return;
        if (!state.allowed) return;
        if (!options.downloads) return;
        active = item || { url: src, setId };
        button.disabled = false;
        button.textContent = tr('Download');
        button.hidden = false;
    } catch { /* Missing configuration or an offline check keeps private controls closed. */ }
}

button.addEventListener('click', async event => {
    event.stopPropagation();
    const current = active;
    if (!current) return;
    button.disabled = true;
    try {
        const user = auth.currentUser;
        if (!user || user.isAnonymous) {
            await signInWithPopup(auth, new GoogleAuthProvider());
            return;
        }
        if (await consent(user) && active === current) {
            const blob = await request('download', current, user);
            if (auth.currentUser !== user || active !== current) return;
            saveFile(blob, 'zhukov-' + (current.path?.split('/').pop() || 'photo.webp'));
        }
    } catch (e) {
        if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code))
            await promptUser(tr('Access unavailable'), [tr('We could not verify access. Please try again.')]);
    } finally { if (active === current) button.disabled = false; }
});

let batch;

function saveFile(blob, name) {
    // Use a local attachment, never navigate to the photo or open a preview tab.
    const file = blob.slice(0, blob.size, 'application/octet-stream');
    const link = document.createElement('a');
    link.download = name;
    link.target = '_self';
    link.hidden = true;
    link.href = URL.createObjectURL(file);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function downloadable(url, setId) {
    if (!url) return null;
    const item = media(url);
    if (item) return item;
    if (url.startsWith(CLOUDFLARE_WORKER_URL + '/') &&
        /^[A-Za-z0-9._-]+[.]webp$/.test(url.slice(CLOUDFLARE_WORKER_URL.length + 1))) {
        return { url, setId };
    }
    return null;
}

export function addSetDownload(parent, setId, title, getUrls) {
    const start = document.createElement('button');
    start.type = 'button';
    start.className = 'set-download';
    start.textContent = tr('Download available photos') + ' (ZIP)';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'set-download';
    cancel.textContent = tr('Cancel');
    cancel.hidden = true;
    start.setAttribute('aria-live', 'polite');
    parent.append(start, cancel);
    start.onclick = async () => {
        if (batch) return;
        const controller = new AbortController();
        const signal = controller.signal;
        batch = controller;
        const label = start.textContent;
        start.disabled = true;
        cancel.onclick = () => controller.abort();
        try {
            const user = auth.currentUser;
            if (!user || user.isAnonymous) {
                await signInWithPopup(auth, new GoogleAuthProvider());
                return;
            }
            const options = await settings();
            if (!options.downloads) throw Error();
            const items = [...new Set(getUrls())].map(url => downloadable(url, setId))
                .filter(item => item && (item.path || options.legacy));
            const available = [];
            for (const item of items) {
                if (signal.aborted || auth.currentUser !== user) return;
                if (!item.paid || (await access(item, user)).allowed) available.push(item);
            }
            if (!available.length) {
                await promptUser(tr('No photos available for download'), []);
                return;
            }
            if (!await consent(user) || signal.aborted) return;
            cancel.hidden = false;
            const { photoZip } = await import('./photoshoots/photo-zip.js?v=1');
            const archive = photoZip();
            let saved = 0;
            for (const item of available) {
                if (signal.aborted || auth.currentUser !== user) return;
                start.textContent = 'ZIP ' + (saved + 1) + ' / ' + available.length;
                try {
                    // Each file is authorized independently, including after a price or role change.
                    const blob = await request('download', item, user, signal);
                    await archive.add(blob);
                    saved++;
                } catch (error) {
                    if (![403, 404].includes(error.status)) throw error;
                }
            }
            if (signal.aborted || auth.currentUser !== user) return;
            if (!saved) return await promptUser(tr('No photos available for download'), []);
            const name = String(title || 'collection').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60);
            saveFile(archive.finish(), 'zhukov-' + name + '.zip');
            if (saved !== available.length)
                await promptUser(tr('Download available photos'), [saved + ' / ' + available.length]);
        } catch (error) {
            if (!signal.aborted && !['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error.code))
                await promptUser(tr('Access unavailable'), [tr('We could not verify access. Please try again.')]);
        } finally {
            start.disabled = false;
            cancel.hidden = true;
            start.textContent = label;
            batch = null;
        }
    };
}

new MutationObserver(refresh).observe(image, { attributes: true, attributeFilter: ['src'] });
function clearPrivate() {
    batch?.abort();
    epoch++;
    active = null;
    dialog?.close();
    button.hidden = true;
    permissions.clear();
    document.querySelectorAll('[data-offer-group]').forEach(node => { node.hidden = false; });
    for (const { controller } of inFlight.values()) controller.abort();
    inFlight.clear();
    visible.disconnect();
    for (const img of locked.keys()) release(img);
}
function resume() {
    clearPrivate();
    ready = true;
    if (suspended) return;
    document.querySelectorAll(paidSelector).forEach(track);
    refresh();
}
onAuthStateChanged(auth, resume);
window.addEventListener('pagehide', () => { suspended = true; clearPrivate(); });
window.addEventListener('pageshow', event => { if (event.persisted) { suspended = false; resume(); } });
