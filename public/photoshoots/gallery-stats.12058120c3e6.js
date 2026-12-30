import { CLOUDFLARE_WORKER_URL } from '/cloudflare-storage.835469c7b495.js?v=2';

const base = CLOUDFLARE_WORKER_URL + '/collections/v1/';
const tr = value => window.zhLocale.text(value);

// Only the individual set page imports this module. A successful gallery
// render and a resolved role are independent prerequisites, in either order.
export function galleryStats(setId, auth) {
    if (!setId || /^(moodboard_images|single-shots)$/i.test(setId)) return null;
    const key = 'zhukov_gallery_visit:' + setId;
    let role, gallery, pending = false, panel, controller, suspended = false;
    function clear() {
        controller?.abort();
        controller = null;
        panel?.remove();
        panel = null;
    }
    function canRecord() {
        return !suspended && role && !role.admin && role.user === auth.currentUser &&
            gallery?.eligible && !gallery.admin && gallery.header.isConnected &&
            document.visibilityState === 'visible' && window.zhGalleryAnalyticsAllowed?.();
    }
    async function record() {
        if (!canRecord()) return;
        // A separate random ID for each set avoids a cross-gallery visitor ID.
        // Keep the ID for retries, then only a local completion flag.
        let visitor = localStorage.getItem(key);
        if (visitor === 'seen') return;
        if (!visitor) {
            visitor = crypto.randomUUID();
            localStorage.setItem(key, visitor);
        }
        const response = await fetch(base + 'gallery-visit', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ setId, visitor }), credentials: 'omit',
            cache: 'no-store', redirect: 'error', keepalive: true
        });
        if (response.ok && window.zhGalleryAnalyticsAllowed?.() && localStorage.getItem(key) === visitor)
            localStorage.setItem(key, 'seen');
    }
    async function show() {
        if (controller || suspended || !gallery?.admin || !role?.admin ||
            !role.user || role.user !== auth.currentUser) return;
        const { header } = gallery;
        const { user } = role;
        controller = new AbortController();
        const { signal } = controller;
        try {
            const token = await user.getIdToken();
            if (signal.aborted) return;
            const response = await fetch(base + 'gallery-counts', {
                method: 'POST', signal, credentials: 'omit', cache: 'no-store', redirect: 'error',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
                body: JSON.stringify({ setId })
            });
            if (!response.ok) throw Error();
            const totals = await response.json();
            if (signal.aborted || user !== auth.currentUser || !header.isConnected) return;
            const format = new Intl.NumberFormat(window.zhLocale.tag);
            panel = document.createElement('dl');
            panel.className = 'gallery-stats';
            for (const [field, label] of [['views', tr('Unique views')], ['downloads', tr('Downloads')], ['purchases', tr('Purchases')]]) {
                const group = document.createElement('div');
                const term = document.createElement('dt'), value = document.createElement('dd');
                term.textContent = label;
                const count = totals[field];
                value.textContent = Number.isSafeInteger(count) && count >= 0 ? format.format(count) : '—';
                group.append(term, value);
                panel.append(group);
            }
            header.querySelector('.gallery-commerce')?.before(panel);
        } catch {
            if (signal.aborted) return;
            controller = null;
            // Do not display misleading zeroes on an authorization or network failure.
        }
    }
    function update() {
        if (role?.admin) return show();
        if (pending || !canRecord()) return;
        pending = true;
        const result = navigator.locks?.request
            ? navigator.locks.request(key, record) : record();
        result.catch(() => {}).finally(() => { pending = false; });
    }
    document.addEventListener('zhukovCookieConsentUpdated', update);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('online', update);
    window.addEventListener('pagehide', () => { suspended = true; clear(); });
    window.addEventListener('pageshow', () => { suspended = false; update(); });
    return {
        session(user, admin) {
            clear();
            role = admin === undefined ? null : { user, admin };
            update();
        },
        rendered(header, admin, eligible) {
            clear();
            gallery = { header, admin, eligible };
            update();
        }
    };
}
