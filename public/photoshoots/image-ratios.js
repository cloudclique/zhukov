// Aspect-ratio cache for masonry layouts.
// Knowing every image's ratio up-front lets the layout be computed ONCE with the
// final geometry, so images fade into fixed slots instead of the grid reshuffling.
const STORAGE_KEY = 'zhukov_img_ratios_v1';
const MAX_ENTRIES = 1500;

let store = {};
try {
    store = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
} catch (e) {
    store = {};
}

let saveTimer = null;
const scheduleSave = () => {
    if (saveTimer !== null) return;
    saveTimer = setTimeout(() => {
        saveTimer = null;
        try {
            const keys = Object.keys(store);
            if (keys.length > MAX_ENTRIES) {
                keys.slice(0, keys.length - MAX_ENTRIES).forEach(k => delete store[k]);
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        } catch (e) { }
    }, 400);
};

export const getRatio = (url) => {
    const r = store[url];
    return typeof r === 'number' && r > 0 ? r : 0;
};

export const setRatio = (url, ratio) => {
    if (!url || !ratio || !isFinite(ratio)) return;
    const rounded = Math.round(ratio * 10000) / 10000;
    if (store[url] === rounded) return;
    store[url] = rounded;
    scheduleSave();
};

// Older cached gallery modules still import this name during a worker upgrade.
// The thumbnail load handlers already measure these images.
export const preloadRatios = () => Promise.resolve();
