// Static pages have identical HTML for /page/ and /page/index.html.
// Never drop the version of a script or stylesheet when matching it.
const CACHE_NAME_STATIC = 'zhukov-static-v138';
const CACHE_NAME_IMAGES = 'zhukov-images-v3';
const CORE_ASSETS = [
    '/', '/styles.ce52db6b4b32.css?v=75', '/language.css?v=6', '/site-components.340dbd40c20f.js?v=53', '/script.0b21c9fb30ea.js?v=78',
    '/gallery-data.03a3677e9dcb.js?v=1', '/media-access.df87658d96a6.js?v=5', '/media-access.333fe6f695f7.css?v=5', '/site-cache.js', '/firebase-config.js', '/photo-tilt.js'
];

const PHOTO_ASSETS = [
    '/collection-shop.js?v=3', '/photoshoots/image-ratios.js', '/photoshoots/masonry.419d3a38296a.js?v=2',
    '/photoshoots/tags.867051b45c7b.js?v=1', '/photoshoots/media-cleanup.bbb74d4ebc0d.js?v=1',
    '/photoshoots/delete-set-helper.38c31c22607c.js?v=3', '/photoshoots/set-cover.45a1edc385bb.js?v=2',
    '/gallery-data.03a3677e9dcb.js?v=2', '/cloudflare-storage.835469c7b495.js?v=2', '/cloudflare-storage.js'
];
const PAGE_ASSETS = {
    '/poses/': ['/poses/references.8ae173b72d09.js?v=3', '/poses/poses.7a0440a26d40.css?v=5', '/poses/poses.3ced358d4878.js?v=6', '/moodboard/pose-frames.65b05dbdd1ec.js?v=2', '/moodboard/image-size.fecb9510172b.js?v=1'],
    '/photoshoots/': ['/photoshoots/photoshoots.12b24b4560e9.css?v=55', '/photoshoots/collection.a2a3ee3fa8a4.css?v=9', '/photoshoots/collection.477fc7f07fda.js?v=5', '/photoshoots/set-cards.b02155aa270b.js?v=1', '/photoshoots/script.9cac4b4a06f0.js?v=70', ...PHOTO_ASSETS],
    '/photoshoots/gallery.html': ['/photoshoots/gallery.74399de5b0de.css?v=66', '/photoshoots/set-cover.css?v=1', '/photoshoots/gallery-stats.12058120c3e6.js?v=1', '/photoshoots/gallery.11facf6cbc72.js?v=55', ...PHOTO_ASSETS],
    '/photoshoots/archived.html': ['/photoshoots/photoshoots.12b24b4560e9.css?v=55', '/photoshoots/collection.a2a3ee3fa8a4.css?v=9', '/photoshoots/collection.477fc7f07fda.js?v=5', '/photoshoots/set-cards.b02155aa270b.js?v=1', '/photoshoots/archived.c22b958961ab.js?v=68', ...PHOTO_ASSETS],
    '/about/': [
        '/about/about.css?v=75', '/about/about.js?v=75',
        '/_images/theme_concept_a.jpg', '/_images/theme_main.jpg', '/_images/theme_concept_b.jpg',
        '/_images/location_waterfall.jpg', '/_images/location_interior.jpg', '/_images/location_studio.jpg',
        '/_images/moodboard_preview.jpg', '/_images/editing_preview.jpg'
    ],
    '/contact/': ['/contact/contact.css?v=63', '/contact/contact.js?v=47'],
    '/promotion/': ['/promotion/promotion.css?v=3.1', '/promotion/promotion.e8c514e2e46c.js?v=3.3'],
    '/basket/': ['/basket/basket.7dff5b51df27.css?v=3', '/basket/basket.39e8c37d6237.js?v=3', '/collection-shop.js?v=3'],
    '/payment/': ['/basket/basket.7dff5b51df27.css?v=3', '/basket/basket.39e8c37d6237.js?v=3', '/collection-shop.js?v=3'],
    '/upload/': ['/upload/upload.css?v=29', '/photoshoots/set-cover.css?v=1', '/upload/upload.765a403a591f.js?v=33', ...PHOTO_ASSETS],
    '/moodboard/': ['/moodboard/moodboard.a2660a6cc294.css?v=67', '/moodboard/moodboard.6ec3a83cc03d.js?v=2.9', '/moodboard/canvas-images.cb43cce53b0a.js?v=3', '/moodboard/pose-frames.65b05dbdd1ec.js?v=2', '/moodboard/image-size.fecb9510172b.js?v=1', '/moodboard/compact-tools.a3806b3284e7.js?v=1', '/cloudflare-storage.js'],
    '/mood-dash/': ['/mood-dash/mood-dash.css?v=3', '/mood-dash/mood-dash.33444271745a.js?v=5', '/moodboard/pose-frames.65b05dbdd1ec.js?v=2']
};

const pagePath = url => url.pathname.replace(/\/index\.html$/, '/')
    .replace(/^(\/(?:[a-z]{2}\/)?photoshoots\/(?:archived|gallery))\/?$/, '$1.html');

// Warm one low-priority file at a time. A missing optional file must not discard
// the rest of the cache, or hold up activation of a new worker.
async function warm(paths) {
    const cache = await caches.open(CACHE_NAME_STATIC);
    const cached = new Set((await cache.keys()).map(key => key.url));
    for (const path of new Set(paths)) {
        const url = new URL(path, self.location.origin).href;
        if (cached.has(url)) continue;
        try {
            await cache.add(new Request(url, { priority: 'low' }));
        } catch (error) {
            if (!self.navigator.onLine) break;
            console.warn('Could not cache', path, error);
        }
    }
}

self.addEventListener('install', event => {
    event.waitUntil(warm(CORE_ASSETS).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter(name => (name.startsWith('zhukov-static-') && name !== CACHE_NAME_STATIC) ||
            (name.startsWith('zhukov-images-') && name !== CACHE_NAME_IMAGES))
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

// The first document and its modules were loaded before the worker took control.
// Prioritize that route. Wait for a better connection to warm unvisited pages.
let warming;
self.addEventListener('message', event => {
    if (event.data?.type !== 'warm-pages' || !event.source?.url) return;
    const requested = pagePath(new URL(event.source.url));
    const locale = requested.match(/^\/(en|de|ru|ua|cn|jp|ko|vi|th|pt|es|fr|it)(?=\/|$)/)?.[0] || '';
    const path = requested.slice(locale.length) || '/';
    const current = PAGE_ASSETS[path] ? [requested, ...PAGE_ASSETS[path]] : [];
    const paths = [...current, '/header.html', '/footer.html'];
    if (!event.data.constrained) {
        for (const [page, files] of Object.entries(PAGE_ASSETS)) paths.push(locale + page, ...files);
    }
    warming = (warming || Promise.resolve()).catch(() => {}).then(() => warm(paths));
    event.waitUntil(warming);
});

function store(event, cache, key, response) {
    if (response.status !== 200) return;
    event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
}

async function cacheFirst(event, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    store(event, cache, event.request, response);
    return response;
}

async function fetchPage(event, url) {
    const key = pagePath(url);
    try {
        const response = await fetch(event.request);
        if (response.status === 200) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME_STATIC).then(cache => cache.put(key, copy)).catch(() => {}));
        }
        return response;
    } catch {
        const cache = await caches.open(CACHE_NAME_STATIC);
        const home = key.match(/^\/[a-z]{2}\//)?.[0] || '/';
        return (await cache.match(key)) || (await cache.match(home)) || (await cache.match('/')) || Response.error();
    }
}

async function staticAsset(event) {
    const cache = await caches.open(CACHE_NAME_STATIC);
    const cached = await cache.match(event.request);
    if (!cached) {
        const response = await fetch(event.request);
        store(event, cache, event.request, response);
        return response;
    }
    // Keep unversioned imports fresh, even after the response has been returned.
    event.waitUntil(fetch(event.request).then(response => {
        if (response.status === 200) return cache.put(event.request, response);
    }).catch(() => {}));
    return cached;
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || request.headers.has('Range') || request.headers.has('Authorization')) return;
    const url = new URL(request.url);
    const local = url.origin === self.location.origin;
    if (url.hostname === 'zhukov-studio.dener4826.workers.dev' || url.pathname.startsWith('/collections/v1/')) return;

    if (local && (request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/'))) {
        event.respondWith(fetchPage(event, url));
    } else if (local && (url.searchParams.has('v') || url.pathname.startsWith('/_images/') || url.pathname.startsWith('/assets/fonts/'))) {
        event.respondWith(cacheFirst(event, CACHE_NAME_STATIC));
    } else if (request.destination === 'image' || /\.(jpg|jpeg|png|webp|gif|svg|avif)$/i.test(url.pathname)) {
        event.respondWith(cacheFirst(event, CACHE_NAME_IMAGES));
    } else if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
        event.respondWith(cacheFirst(event, CACHE_NAME_STATIC));
    } else if (local) {
        event.respondWith(staticAsset(event));
    }
});
