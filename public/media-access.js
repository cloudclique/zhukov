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
let resolveSession;
const firstSession = new Promise(resolve => { resolveSession = resolve; });
let suspended = false;
let refreshWhenVisible = false;
const permissions = new Map();
const permissionLifetime = 45000;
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

// A receipt is issued only alongside an authorized file. The same object
// spans a ZIP so cancellation or per-file retries cannot inflate counts.
function confirmDownload(delivery) {
    if (!delivery.receipt) return;
    fetch(api + 'download-saved', {
        method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error',
        keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receipt: delivery.receipt })
    }).catch(() => {});
}

async function request(action, item, user, signal, delivery) {
    if (!user || user.isAnonymous || auth.currentUser !== user) throw Error();
    const payload = item.path ? { path: item.path } : { setId: item.setId, url: item.url };
    if (delivery) payload.delivery = delivery.receipt ? 'part' : 'ticket';
    const response = await fetch(api + action, {
        method: 'POST', signal, cache: 'no-store', redirect: 'error',
        priority: action === 'access' || (action === 'view' && item.priority) ? 'high' : 'auto',
        headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    if (auth.currentUser !== user) throw Error();
    if (!response.ok) {
        if (action === 'view' && [401, 403].includes(response.status)) {
            const entry = permissions.get(user.uid + '/' + item.group);
            if (entry?.allowed && permissionCurrent(entry)) applyPermission(entry, { allowed: false });
        }
        throw Object.assign(Error(), { status: response.status });
    }
    if (action === 'download' || action === 'view') {
        if (response.headers.get('Content-Type') !== 'image/webp') throw Error();
        const blob = await response.blob();
        if (delivery && !delivery.receipt) delivery.receipt = response.headers.get('X-Download-Receipt');
        return blob;
    }
    return response.json();
}

// These short-lived tab hints are scheduling preferences, never credentials.
// Restore only after Firebase identifies the same login. Neither a hint nor a
// successful group check can substitute for the Worker's per-file view check.
const hintKey = 'zhukov_media_hints_v1';
const hintLifetime = 30 * 60 * 1000;
const hints = new Map();
let hintOwner;
function restoreHints(user) {
    hints.clear();
    hintOwner = user && !user.isAnonymous
        ? { uid: user.uid, login: user.metadata?.lastSignInTime || '' } : null;
    try {
        const saved = JSON.parse(sessionStorage.getItem(hintKey));
        if (!hintOwner || saved?.uid !== hintOwner.uid || saved.login !== hintOwner.login) {
            sessionStorage.removeItem(hintKey);
            return;
        }
        for (const [group, allowed, at] of saved.groups.slice(-64)) {
            const age = Date.now() - at;
            if (/^[a-f0-9-]{36}$/.test(group) && typeof allowed === 'boolean' &&
                Number.isFinite(at) && age >= 0 && age < hintLifetime) hints.set(group, { allowed, at });
        }
    } catch { /* Tab storage is optional. */ }
}

function remember(group, allowed) {
    if (!hintOwner) return;
    hints.delete(group);
    if (typeof allowed === 'boolean') hints.set(group, { allowed, at: Date.now() });
    if (hints.size > 64) hints.delete(hints.keys().next().value);
    try {
        const groups = Array.from(hints, ([id, hint]) => [id, hint.allowed, hint.at]);
        sessionStorage.setItem(hintKey, JSON.stringify({ ...hintOwner, groups }));
    } catch { /* Keep using live checks. */ }
}

function hintFor(item, user) {
    const hint = hints.get(item.group);
    if (hint && user && user === auth.currentUser && user.uid === hintOwner?.uid &&
        Date.now() - hint.at < hintLifetime) return hint.allowed;
}

function stopChecks(entry) {
    clearTimeout(entry.renew);
    clearTimeout(entry.expire);
}

function permissionCurrent(entry) {
    return permissions.get(entry.key) === entry && auth.currentUser === entry.user && !suspended;
}

function applyPermission(entry, result) {
    if (!permissionCurrent(entry)) throw Error('Session changed');
    stopChecks(entry);
    const wasAllowed = entry.allowed;
    entry.allowed = result.allowed === true;
    entry.at = Date.now();
    entry.value = Promise.resolve(result);
    remember(entry.item.group, entry.allowed);
    if (entry.allowed) {
        // Renew once per collection before expiry, never once per retained image.
        entry.renew = setTimeout(() => renewPermission(entry), permissionLifetime - 10000);
        entry.expire = setTimeout(() => {
            if (!permissionCurrent(entry)) return;
            permissions.delete(entry.key);
            // A Flow membership check alone has no private image to retire.
            if ([...locked.values()].some(state => state.group === entry.item.group))
                discardGroup(entry.item.group);
        }, permissionLifetime);
    } else if (wasAllowed) {
        discardGroup(entry.item.group);
    }
    return result;
}

async function renewPermission(entry) {
    if (!permissionCurrent(entry) || document.hidden) return;
    for (const [img, state] of locked) {
        if (state.group !== entry.item.group || !state.blob || !img.isConnected) continue;
        try {
            const result = await request('access', media(img.getAttribute('src')), entry.user);
            applyPermission(entry, result);
        } catch (error) {
            // Authentication failures revoke immediately. A transient failure
            // never extends the existing deadline.
            if (permissionCurrent(entry) && [401, 403, 404].includes(error.status))
                applyPermission(entry, { allowed: false });
        }
        return;
    }
}

function access(item, user) {
    if (!user || user.isAnonymous) return Promise.resolve({ allowed: false });
    const key = user.uid + '/' + item.group;
    const cached = permissions.get(key);
    if (cached && Date.now() - cached.at < permissionLifetime) return cached.value;
    if (cached) stopChecks(cached);
    const entry = { at: Date.now(), key, item, user };
    entry.value = request('access', item, user).then(result => applyPermission(entry, result)).catch(error => {
        if (permissions.get(key) === entry) {
            permissions.delete(key);
            remember(item.group);
        }
        throw error;
    });
    permissions.set(key, entry);
    if (cached?.allowed && [...locked.values()].some(state => state.group === item.group && state.blob))
        discardGroup(item.group);
    return entry.value;
}

// Keep the full set intact for Sets, the lightbox and editing. Flow may only
// include a paid handle after this account's collection check succeeds.
export function createFlowSelection(limit, render) {
    let activeSets;
    let revision = 0;
    const failed = new Set();
    function select(sets, decisions = new Map()) {
        activeSets = sets;
        const id = ++revision;
        if (!sets) { failed.clear(); return; }
        const user = ready && !suspended ? auth.currentUser : null;
        const items = [];
        const pending = new Map();
        for (const cat of sets) {
            let count = 0;
            for (const url of cat.urls || []) {
                if (typeof url !== 'string' || !url || failed.has(url)) continue;
                if (url.startsWith(api + 'paid/')) {
                    if (!user || user.isAnonymous) continue;
                    const item = media(url);
                    if (!item) continue;
                    if (!decisions.has(item.group)) {
                        const entry = permissions.get(user.uid + '/' + item.group);
                        if (!entry || Date.now() - entry.at >= permissionLifetime || entry.allowed === undefined) {
                            pending.set(item.group, item);
                            continue;
                        }
                        decisions.set(item.group, entry.allowed);
                    }
                    if (!decisions.get(item.group)) continue;
                }
                items.push({ url, cat });
                if (++count === limit) break;
            }
        }
        render(items, pending.size > 0 || !ready);
        if (!pending.size) return;
        // Let the first screen of returning photos render without waiting for
        // unrelated collections. Only live responses enter the decisions map.
        const first = decisions.size ? [] : [...pending.values()].filter(item => hintFor(item, user) === true).slice(0, 4);
        const more = first.length > 0 && first.length < pending.size;
        const queue = more ? first.values() : pending.values();
        let changed = false;
        async function checkNext() {
            while (id === revision && user === auth.currentUser) {
                const item = queue.next().value;
                if (!item) break;
                const result = await access(item, user).catch(() => null);
                const allowed = result?.allowed === true;
                decisions.set(item.group, allowed);
                if (allowed) changed = true;
            }
        }
        Promise.all(Array.from({ length: Math.min(4, pending.size) }, checkNext)).then(() => {
            if (id === revision && user === auth.currentUser && (changed || more || !items.length)) select(sets, decisions);
        });
    }
    window.addEventListener('media-account-change', () => {
        failed.clear();
        select(activeSets);
    });
    document.getElementById('flow-container').addEventListener('media-unavailable', event => {
        const url = event.target.dataset.fullUrl;
        if (url && !failed.has(url)) {
            failed.add(url);
            select(activeSets);
        }
    });
    return select;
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

// Leave recently seen, already decoded thumbnails on their original elements.
// This budget covers offscreen thumbnails only. Full views and downloads never
// enter it. Removing an element, changing the source or signing out revokes it.
const parked = new Map();
const smallDevice = window.innerWidth <= 768 || navigator.deviceMemory <= 4;
const thumbnailBudget = (smallDevice ? 12 : 24) * 1024 * 1024;
const thumbnailLimit = smallDevice ? 96 : 160;
let parkedBytes = 0;

function unpark(img) {
    parkedBytes -= parked.get(img) || 0;
    parked.delete(img);
}

function park(img) {
    const state = locked.get(img);
    if (!state || parked.has(img)) return;
    const clear = img.dataset.paidView === 'clear' && state.path.endsWith('_thumb.webp');
    if (!img.isConnected || state.user !== auth.currentUser ||
        (!clear && img.dataset.paidView !== 'locked')) return release(img);
    const size = state.bytes?.size || 0;
    parked.set(img, size);
    parkedBytes += size;
    while (parked.size > thumbnailLimit || parkedBytes > thumbnailBudget)
        release(parked.keys().next().value);
}

function release(img) {
    unpark(img);
    const state = locked.get(img);
    if (!state) return;
    locked.delete(img);
    clearUnderlay(state);
    state.cancelRequest?.();
    state.cancelLoad?.();
    delete img.dataset.paidView;
    if (img.srcset && (img.srcset === state.blob || img.srcset === state.preview)) {
        if (media(img.getAttribute('src'))?.paid) img.srcset = pendingImage;
        else img.removeAttribute('srcset');
    }
    if (state.blob) URL.revokeObjectURL(state.blob);
}

function discardGroup(group) {
    let lightboxChanged = false;
    for (const [img, state] of [...locked]) {
        if (state.group !== group) continue;
        const offscreen = parked.has(img);
        release(img);
        if (img === image) lightboxChanged = true;
        else if (!offscreen && !state.flow && !document.hidden) reveal(img);
    }
    for (const offer of document.querySelectorAll('[data-offer-group="' + group + '"]')) {
        offer.hidden = false;
        if (offers.has(offer)) visible.observe(offer);
    }
    if (lightboxChanged) {
        active = null;
        button.hidden = true;
        epoch++;
    }
    if (document.hidden) {
        refreshWhenVisible = true;
    } else {
        window.dispatchEvent(new Event('media-account-change'));
        if (lightboxChanged) refresh();
    }
}

// Deduplicate simultaneous requests only. Every new view is still checked
// by the Worker, and no response is written to persistent storage.
async function privateView(item, user, state) {
    const key = user.uid + '/' + item.path;
    if (!inFlight.has(key)) {
        const controller = new AbortController();
        const promise = request('view', item, user, controller.signal).finally(() => {
            if (inFlight.get(key)?.promise === promise) inFlight.delete(key);
        });
        inFlight.set(key, { promise, controller, readers: 0 });
    }
    // Stop spending bandwidth on skipped rows, but keep a shared request alive
    // while another visible copy is still waiting for the same photo.
    const flight = inFlight.get(key);
    flight.readers++;
    state.cancelRequest = () => {
        state.cancelRequest = null;
        if (--flight.readers || inFlight.get(key) !== flight) return;
        inFlight.delete(key);
        flight.controller.abort();
    };
    try {
        return await flight.promise;
    } finally {
        state.cancelRequest = null;
    }
}

// Firefox may resolve decode() for the old preview after a srcset change.
// The load event for the actual blob, not a decoded public preview, is the
// point at which a private image is safe to show.
function displayPrivate(img, state, blob, current) {
    state.cancelLoad?.();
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
            finishUnderlay(state);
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

// The Worker returns only an 8x8 grid of public colours for locked files.
// Rebuild a smooth field from those colours, never the source image or its
// markup. A normalized kernel has no hard rectangular edges or contrast halos.
const previewSide = 96;
let previewWeights;
function previewKernel(_, i) {
    const center = (i + .5) * 8 / previewSide - .5;
    const row = Array.from({ length: 8 }, (_, j) => Math.exp(-.5 * ((j - center) / .54) ** 2));
    const total = row.reduce((sum, weight) => sum + weight, 0);
    return row.map(weight => weight / total);
}

function smoothPreview(svg) {
    const dimensions = /<svg [^>]*width="(\d+)" height="(\d+)"/.exec(svg);
    const cells = [...svg.matchAll(/<rect x="[0-7]" y="[0-7]" [^>]*fill="#([a-f0-9]{6})"/gi)];
    if (!dimensions || cells.length !== 64) throw Error();
    const [, width, height] = dimensions;
    if (!(width > 0 && width <= 640 && height > 0 && height <= 640)) throw Error();

    const side = previewSide;
    const weights = previewWeights ||= Array.from({ length: side }, previewKernel);
    const colors = cells.map(cell => Number.parseInt(cell[1], 16));
    const rows = new Float32Array(8 * side * 3);
    for (let y = 0; y < 8; y++) {
        for (let x = 0; x < side; x++) {
            const offset = (y * side + x) * 3;
            for (let s = 0; s < 8; s++) {
                const c = colors[y * 8 + s], w = weights[x][s];
                rows[offset] += (c >> 16) * w;
                rows[offset + 1] += ((c >> 8) & 255) * w;
                rows[offset + 2] += (c & 255) * w;
            }
        }
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(side, side);
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const offset = (y * side + x) * 4;
            for (let channel = 0; channel < 3; channel++) {
                let value = 0;
                for (let s = 0; s < 8; s++) value += rows[(s * side + x) * 3 + channel] * weights[y][s];
                pixels.data[offset + channel] = value;
            }
            pixels.data[offset + 3] = 255;
        }
    }
    ctx.putImageData(pixels, 0, 0);
    // Keep the original display dimensions so the lightbox doesn't shrink.
    return 'data:image/svg+xml;base64,' + btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">' +
        '<image width="100%" height="100%" preserveAspectRatio="none" href="' + canvas.toDataURL() + '"/></svg>');
}

// src remains the canonical handle used by editing, authorization and downloads.
// Suppress a speculative SVG request while we decide which image to display.
const pendingImage = 'data:image/svg+xml,%3Csvg%20xmlns="http://www.w3.org/2000/svg"%20width="0"%20height="0"/%3E';
export function setPhotoSource(img, url) {
    if (img.getAttribute('src') === url) return;
    release(img);
    if (media(url)?.paid) img.srcset = pendingImage;
    else if (img.srcset === pendingImage) img.removeAttribute('srcset');
    img.src = url;
}

// The public endpoint returns only the 8x8 colour sample. Share its request
// and rendered blur between the thumbnail and lightbox, never private bytes.
const previews = new Map();
function publicPreview(path, priority = 'auto') {
    const key = path.replace(/_thumb\.webp$/, '.webp');
    if (!previews.has(key)) {
        const pending = fetch(api + path, { credentials: 'omit', redirect: 'error', priority })
            .then(response => {
                if (!response.ok || !response.headers.get('Content-Type')?.startsWith('image/svg+xml')) throw Error();
                return response.text();
            })
            .then(svg => ({ svg }))
            .catch(error => {
                if (previews.get(key) === pending) previews.delete(key);
                throw error;
            });
        previews.set(key, pending);
        if (previews.size > 24) previews.delete(previews.keys().next().value);
    }
    return previews.get(key);
}

// Fill slow tiles with two broad tones from the public 8x8 sample. No
// private pixels, lock icon or intermediate image swap while access resolves.
function clearUnderlay(state) {
    clearTimeout(state.delay);
    clearTimeout(state.fade);
    state.underlay?.style.removeProperty('--sample-tones');
    state.underlay = null;
}

function finishUnderlay(state) {
    // Keep the public colours behind slow thumbnails through the stagger
    // and fade. A release always removes them immediately.
    if (state.underlay) state.fade = setTimeout(() => clearUnderlay(state), 1000);
    else clearUnderlay(state);
}

function prepareUnderlay(img, state, sample) {
    if (locked.get(img) !== state || state.blob || state.denied || !img.isConnected) return;
    const colors = [...sample.svg.matchAll(/fill="#([a-f0-9]{6})"/gi)];
    if (colors.length !== 64) return;
    const tone = start => {
        let r = 0, g = 0, b = 0;
        for (let i = start; i < start + 32; i++) {
            const value = Number.parseInt(colors[i][1], 16);
            r += value >> 16;
            g += (value >> 8) & 255;
            b += value & 255;
        }
        return `rgb(${r >> 5} ${g >> 5} ${b >> 5})`;
    };
    state.underlay = img.parentElement;
    state.underlay.style.setProperty('--sample-tones', `linear-gradient(${tone(0)}, ${tone(32)})`);
}

async function showPreview(img, state) {
    try {
        const sample = await publicPreview(state.path, img.fetchPriority);
        if (locked.get(img) !== state) return;
        sample.preview ||= smoothPreview(sample.svg);
        paintPreview(img, state, sample.preview);
    } catch {
        if (locked.get(img) === state) paintPreview(img, state);
    }
}

function paintPreview(img, state, preview) {
    function loaded() {
        if (locked.get(img) !== state || img.currentSrc !== (preview || api + state.path) || !img.naturalWidth) return;
        state.cancelLoad();
        finishUnderlay(state);
        img.dataset.paidView = 'locked';
    }
    state.cancelLoad = () => {
        img.removeEventListener('load', loaded);
        state.cancelLoad = null;
    };
    img.addEventListener('load', loaded);
    state.preview = preview;
    if (preview) img.srcset = preview;
    else img.removeAttribute('srcset');
    if (img.complete) loaded();
}

function deny(img, state) {
    state.cancelRequest?.();
    if (state.flow) {
        img.dispatchEvent(new Event('media-unavailable', { bubbles: true }));
        return;
    }
    if (state.blob) {
        release(img);
        state = { path: state.path, group: state.group, user: state.user };
        locked.set(img, state);
    }
    if (!state.denied) {
        state.denied = true;
        showPreview(img, state);
    }
}

function authorizedThumb(item, user) {
    const thumb = item.path.replace(/\.webp$/, '_thumb.webp');
    for (const [other, previous] of locked) {
        if (previous.path === thumb && previous.user === user && other.isConnected &&
            other.dataset.paidView === 'clear' && previous.bytes) return previous.bytes;
    }
}

async function reveal(img) {
    const item = media(img.getAttribute('src'));
    if (suspended || !item?.paid || !img.isConnected) return;
    const previous = locked.get(img);
    if (previous?.path === item.path) {
        if (!parked.has(img)) return;
        unpark(img);
        const user = auth.currentUser;
        const entry = user && permissions.get(user.uid + '/' + item.group);
        if (previous.user === user && (!user || user.isAnonymous ||
            (entry && Date.now() - entry.at < permissionLifetime &&
                entry.allowed === (img.dataset.paidView === 'clear')))) return;
    }
    release(img);
    const flow = !!img.closest('#flow-container') || img.hasAttribute('data-flow');
    const state = { path: item.path, group: item.group, flow };
    locked.set(img, state);

    item.priority = img === image || img.fetchPriority === 'high';
    if (img !== image && item.priority) {
        state.delay = setTimeout(() => {
            if (state.blob || state.denied || locked.get(img) !== state) return;
            publicPreview(item.path, 'low').then(sample => prepareUnderlay(img, state, sample)).catch(() => {});
        }, 180);
    }
    if (!ready) {
        // Guests can see the public preview immediately, even if Firebase is slow.
        if (!flow && !auth.currentUser && !document.documentElement.classList.contains('is-logged-in'))
            deny(img, state);
        await firstSession;
        if (locked.get(img) !== state) return;
        if (state.denied && auth.currentUser && !auth.currentUser.isAnonymous) {
            release(img);
            return reveal(img);
        }
    }
    const user = auth.currentUser;
    state.user = user;
    const current = () => locked.get(img) === state && auth.currentUser === user &&
        img.isConnected && media(img.getAttribute('src'))?.path === item.path;
    if (!current()) return;
    if (!user || user.isAnonymous) return deny(img, state);
    const hint = hintFor(item, user);
    try {
        const check = access(item, user);
        // Hints only affect scheduling. Both the collection and individual
        // file must still be authorized by the Worker before anything appears.
        const likelyAllowed = hint === true || (hint === undefined &&
            document.documentElement.classList.contains('is-admin'));
        const earlyView = !flow && likelyAllowed && item.path.endsWith('_thumb.webp')
            ? privateView(item, user, state).catch(() => null) : null;
        if (!flow && !likelyAllowed) {
            // Run the public read alongside the check, not one network trip later.
            publicPreview(item.path, img.fetchPriority).catch(() => {});
        }
        const permission = await check;
        if (!current()) return;
        if (permission.allowed !== true) return deny(img, state);
        for (const offer of document.querySelectorAll('[data-offer-group="' + item.group + '"]')) offer.hidden = true;
        // Flow contains authorized images only. The lightbox can immediately
        // reuse a thumbnail that is already clear for this same account.
        const thumb = img === image && authorizedThumb(item, user);
        const [blob] = await Promise.all([
            earlyView || privateView(item, user, state),
            thumb ? displayPrivate(img, state, thumb, current) : undefined
        ]);
        if (!current()) return;
        if (!blob) return deny(img, state);
        await displayPrivate(img, state, blob, current);
    } catch {
        if (current()) deny(img, state);
    }
}

// Even when the first four photos are free, a buyer should not see a
// purchase prompt for an owned set. Reuse the same per-account permission.
const offers = new WeakMap();
export function watchOffer(button, url) {
    const item = media(url);
    if (!item?.paid || item.group !== button.dataset.offerGroup) return;
    if (ready && button.closest('.gallery-commerce') && hintFor(item, auth.currentUser) === true)
        button.hidden = true;
    offers.set(button, item);
    if (button.hidden) checkOffer(button);
    else visible.observe(button);
}

function checkOffer(target) {
    visible.unobserve(target);
    const item = offers.get(target);
    const user = auth.currentUser;
    if (hintFor(item, user) === true) target.hidden = true;
    access(item, user).then(({ allowed }) => {
        if (user === auth.currentUser && target.isConnected) target.hidden = allowed === true;
    }).catch(() => {
        if (user === auth.currentUser && target.isConnected) target.hidden = false;
    });
}

const visible = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
        if (offers.has(target)) {
            if (isIntersecting && ready && !suspended) checkOffer(target);
        } else if (isIntersecting) reveal(target);
        else park(target);
    }
}, { rootMargin: '750px 140px' });

function track(img) {
    if (img === image || suspended) return;
    const item = media(img.getAttribute('src'));
    if (img.isConnected && item?.paid && locked.get(img)?.path === item.path) return;
    visible.unobserve(img);
    release(img);
    if (!item?.paid && img.srcset === pendingImage) img.removeAttribute('srcset');
    if (item?.paid && img.isConnected) {
        visible.observe(img);
        if (img.fetchPriority === 'high') reveal(img);
    }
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
    const item = media(src);
    if (locked.get(image)?.path !== item?.path) release(image);
    const setId = image.dataset.collection;
    const legacy = !item && setId && src?.startsWith(CLOUDFLARE_WORKER_URL + '/') && src.endsWith('.webp');
    button.removeAttribute('data-pending');
    if (!item && !legacy) return;
    if (!item?.paid) {
        button.textContent = tr('Download');
        button.setAttribute('data-pending', '');
    }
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
    finally {
        if (id === epoch) button.removeAttribute('data-pending');
    }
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
            const delivery = {};
            const blob = await request('download', current, user, undefined, delivery);
            if (auth.currentUser !== user || active !== current) return;
            saveFile(blob, 'zhukov-' + (current.path?.split('/').pop() || 'photo.webp'));
            confirmDownload(delivery);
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

export function addSetDownload(parent, setId, getTitle, getUrls) {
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
            const delivery = {};
            let saved = 0;
            for (const item of available) {
                if (signal.aborted || auth.currentUser !== user) return;
                start.textContent = 'ZIP ' + (saved + 1) + ' / ' + available.length;
                try {
                    // Each file is authorized independently, including after a price or role change.
                    const blob = await request('download', item, user, signal, delivery);
                    await archive.add(blob);
                    saved++;
                } catch (error) {
                    if (![403, 404].includes(error.status)) throw error;
                }
            }
            if (signal.aborted || auth.currentUser !== user) return;
            if (!saved) return await promptUser(tr('No photos available for download'), []);
            const name = String((typeof getTitle === 'function' ? getTitle() : getTitle) || 'collection').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60);
            saveFile(archive.finish(), 'zhukov-' + name + '.zip');
            confirmDownload(delivery);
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

// Size the frame from the clicked photograph before it opens. A public
// thumbnail can paint immediately. Private bytes stay in the access pipeline.
function prepareFrame() {
    const src = image.getAttribute('src');
    const wrapper = image.parentElement;
    wrapper.style.backgroundImage = '';
    image.style.removeProperty('--frame-ratio');
    frame.classList.remove('has-preview', 'has-size');
    frame.classList.toggle('awaiting-photo', !!src);
    if (!src) return;
    image.fetchPriority = 'high';
    const thumb = document.querySelector('img[data-full-url="' + CSS.escape(src) + '"]');
    if (!thumb?.naturalWidth || !thumb.naturalHeight || thumb.dataset.src) return;
    const ratio = thumb.naturalWidth / thumb.naturalHeight;
    image.style.setProperty('--frame-ratio', ratio);
    frame.classList.add('has-size');
    if (!media(src)?.paid && !media(thumb.currentSrc)?.paid && /^https?:/.test(thumb.currentSrc)
        && thumb.currentSrc !== image.src) {
        wrapper.style.backgroundImage = 'url(' + JSON.stringify(thumb.currentSrc) + ')';
        frame.classList.add('has-preview');
    }
}
image.addEventListener('load', () => {
    if (!image.naturalWidth || image.currentSrc === pendingImage) return;
    frame.classList.remove('awaiting-photo');
    image.parentElement.style.backgroundImage = '';
});
image.addEventListener('error', () => {
    if (!frame.classList.contains('has-preview')) frame.classList.remove('awaiting-photo');
});
new MutationObserver(() => {
    prepareFrame();
    refresh();
}).observe(image, { attributes: true, attributeFilter: ['src'] });
function clearPrivate() {
    batch?.abort();
    epoch++;
    active = null;
    dialog?.close();
    button.hidden = true;
    for (const entry of permissions.values()) stopChecks(entry);
    permissions.clear();
    hints.clear();
    hintOwner = null;
    previews.clear();
    document.querySelectorAll('[data-offer-group]').forEach(node => { node.hidden = false; });
    for (const { controller } of inFlight.values()) controller.abort();
    inFlight.clear();
    visible.disconnect();
    for (const img of locked.keys()) release(img);
}
function resume() {
    // The first notification completes pending public previews. Later account
    // changes must still revoke every private URL and cancel in-flight views.
    if (ready) clearPrivate();
    refreshWhenVisible = false;
    restoreHints(auth.currentUser);
    ready = true;
    resolveSession();
    if (suspended) return;
    window.dispatchEvent(new Event('media-account-change'));
    document.querySelectorAll('[data-offer-group]').forEach(node => {
        if (offers.has(node)) visible.observe(node);
    });
    document.querySelectorAll(paidSelector).forEach(track);
    refresh();
}
// A backgrounded tab may have missed its renewal deadline. Revalidate before
// reusing anything that expired, even if the browser throttled its timers.
document.addEventListener('visibilitychange', () => {
    if (document.hidden || suspended || !ready) return;
    if (refreshWhenVisible || [...permissions.values()].some(entry =>
        entry.allowed && Date.now() - entry.at >= permissionLifetime)) resume();
});
onAuthStateChanged(auth, resume);
window.addEventListener('pagehide', () => { suspended = true; clearPrivate(); });
window.addEventListener('pageshow', event => { if (event.persisted) { suspended = false; resume(); } });
