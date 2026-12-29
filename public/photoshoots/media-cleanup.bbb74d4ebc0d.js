import { tags, tagKey } from '/photoshoots/tags.867051b45c7b.js?v=1';

// Cloudflare maps all visibility routes and thumbnail URLs of an upload to
// items/<id>. Unlike legacy uploads they cannot be deleted independently.
const collectionFile = /^collections\/v1\/(?:free|paid)\/[a-f0-9-]{36}\/([a-f0-9-]{36})(?:_thumb)?\.webp$/;
const fields = ['urls', 'url', 'thumbUrl', 'thumbUrls', 'adultUrls', 'archivedUrls',
    'archived_photos', 'aspectRatios', 'photos', 'images', 'cover', 'coverUrl', 'setCoverUrl',
    'coverPhoto', 'src', 'imageUrl', 'thumbnailUrl', 'originalUrl', 'downloadURL'];
const primary = ['url', 'src', 'originalUrl', 'downloadURL'];

export function mediaKeys(origin) {
    // Only the studio's exact origin and locally stored object keys can ever
    // be forwarded to the Worker. External URLs are Firestore-only.
    function storageKey(value) {
        if (typeof value !== 'string') return '';
        let key = value.trim();
        if (key.startsWith(origin + '/')) {
            try { key = decodeURIComponent(new URL(key).pathname.slice(1)); }
            catch { return ''; }
        }
        if (collectionFile.test(key)) return key;
        return /^[^/\\?#:%\x00-\x1f]+\.(?:webp|jpe?g|png|gif|avif)$/i.test(key) ? key : '';
    }

    function identity(url) {
        const key = storageKey(url);
        if (!key) return url;
        const match = key.match(collectionFile);
        return match ? 'items/' + match[1] : key;
    }

    function variants(url) {
        const key = storageKey(url);
        if (!key || collectionFile.test(key) || !key.endsWith('.webp') || /_thumb(?:_|\.webp$)/.test(key))
            return [url];
        return [url, origin + '/' + encodeURIComponent(key.slice(0, -5) + '_thumb.webp')];
    }

    function inventory(data) {
        const result = new Set();
        function collect(value) {
            if (typeof value === 'string') {
                if (storageKey(value) || /^https?:\/\//i.test(value)) {
                    for (const url of variants(value)) result.add(url);
                }
            } else if (Array.isArray(value)) value.forEach(collect);
            else if (plain(value)) {
                for (const [k,v] of Object.entries(value)) {
                    collect(k);
                    if (fields.includes(k) || storageKey(k) || /^https?:\/\//i.test(k)) collect(v);
                }
            }
        }
        for (const key of fields) collect(data[key]);
        return result;
    }

    function unshared(candidates, owners) {
        const keep = new Set();
        for (const owner of owners) for (const url of inventory(owner.data)) keep.add(identity(url));
        return [...candidates].filter(url => !keep.has(identity(url)));
    }

    function storageTargets(urls) {
        const keys = new Map();
        for (const url of urls) {
            const key = storageKey(url);
            if (key) keys.set(identity(url), collectionFile.test(key) ? key.replace(/_thumb\.webp$/, '.webp') : key);
            else if (url.startsWith(origin + '/')) throw Error('Unrecognized media key. No files were removed.');
        }
        return [...keys.values()];
    }

    function match(urls) {
        const ids = new Set(urls.map(identity));
        return value => typeof value === 'string' && ids.has(identity(value));
    }

    // Only the current server document can nominate media for deletion.
    // All three views pass the original URL. A shared thumbnail must never
    // select a second photo just because it has the same URL.
    function plan(owners, categoryId, selected) {
        const singles = categoryId === 'single-shots';
        const whole = selected === undefined;
        if (!categoryId || (singles && whole) || (!whole && !selected.length)) throw Error('Invalid selection.');
        const wanted = new Set(selected);
        const found = new Set();
        const writes = new Map();
        const candidates = new Set();
        for (const entry of owners) {
            if (entry.single !== singles || (!singles && entry.id !== categoryId)) continue;
            const data = entry.data;
            if (whole) {
                for (const url of inventory(data)) candidates.add(url);
                writes.set(entry, null);
                continue;
            }
            const remove = new Set();
            const images = singles ? [data.url] : data.urls || [];
            for (const full of images) {
                const thumb = singles ? (data.thumbUrl || data.thumbnailUrl) : data.thumbUrls?.[full];
                if (!wanted.has(full)) continue;
                found.add(full);
                for (const value of variants(full)) remove.add(value);
                if (thumb) remove.add(thumb);
            }
            if (!remove.size) continue;
            if (singles) {
                for (const url of inventory(data)) candidates.add(url);
                writes.set(entry, null);
                continue;
            }
            const remaining = images.filter(url => !wanted.has(url));
            const keep = match(remaining.flatMap(variants));
            const removed = match([...remove]);
            const next = cleanReferences(data, value => removed(value) && !keep(value));
            if (next.urls?.length !== remaining.length) throw Error('Ambiguous photo references. No files were removed.');
            // Another photo can still use the same custom thumbnail.
            for (const url of remaining) {
                const thumb = data.thumbUrls?.[url];
                if (thumb && !next.thumbUrls[url]) next.thumbUrls[url] = thumb;
            }
            if (next.urls?.length === 0 && !next.images?.length && !next.photos?.length) {
                for (const url of inventory(data)) candidates.add(url);
                writes.set(entry, null);
                continue;
            }
            if (next.sale && Array.isArray(next.adultUrls) && next.adultUrls !== data.adultUrls) next.sale = { ...next.sale, adult: next.adultUrls.length > 0 };
            const kept = inventory(next);
            for (const url of inventory(data)) if (!kept.has(url)) candidates.add(url);
            writes.set(entry, next);
        }
        if (!writes.size || found.size !== wanted.size)
            throw Error('The selection changed. Reload before deleting.');
        const remaining = owners.flatMap(entry => !writes.has(entry) ? [entry] :
            writes.get(entry) ? [{ ...entry, data: writes.get(entry) }] : []);
        const unused = unshared(candidates, remaining);
        return { writes, remaining, unused };
    }

    return { plan, unshared, storageTargets, match, identity };
}

function plain(value) {
    return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

// Preserve Firestore timestamps, references and all unrelated fields. Strip
// exact URL keys as well as values. Home slots are positional, never compacted.
export function cleanReferences(data, matches) {
    const walk = (value, field) => {
        if (matches(value)) return undefined;
        if (Array.isArray(value)) {
            const next = [];
            let changed = false;
            for (const item of value) {
                const drop = plain(item) && (primary.some(k => matches(item[k])) ||
                    (item.type === 'image' && matches(item.content)) ||
                    (field === 'banners' && matches(item.imageUrl)));
                const updated = drop ? undefined : walk(item, field);
                changed ||= updated !== item;
                if (updated !== undefined) next.push(updated);
                else if (field === 'slots') next.push(null);
            }
            return changed ? next : value;
        }
        if (!plain(value)) return value;
        let next;
        for (const [k,v] of Object.entries(value)) {
            const updated = matches(k) ? undefined : walk(v, k);
            if (updated === v) continue;
            next ||= { ...value };
            if (updated === undefined) delete next[k];
            else next[k] = updated;
        }
        return next || value;
    };
    return walk(data, '');
}

function names(value) {
    return tags(value).flatMap(name => [name, ...name.split(/[,;/]/)]).map(tagKey).filter(Boolean);
}

// Only prune a candidate that was actually detached, including the individual
// parts of a multi-model shoot. Ignore duplicate spelling/capitalization.
export function updateTags(metadata, removed, remaining, deletedSet) {
    const result = {};
    for (const [key,field] of [['models','modelName'], ['themes','theme']]) {
        const candidates = new Set(removed.flatMap(data => names(data[field])));
        if (!candidates.size || !Array.isArray(metadata[key])) continue;
        const used = new Set(remaining.flatMap(entry => names(entry.data[field])));
        const next = tags(metadata[key]).filter(name => !candidates.has(tagKey(name)) || used.has(tagKey(name)));
        if (JSON.stringify(next) !== JSON.stringify(metadata[key])) result[key] = next;
    }
    if (deletedSet && Array.isArray(metadata.categories)) {
        const name = tagKey(deletedSet.data.categoryName || deletedSet.id);
        const sets = remaining.filter(entry => !entry.single);
        const same = sets.find(entry => tagKey(entry.data.categoryName || entry.id) === name);
        const categories = metadata.categories.filter(item => {
            if (item?.id) return item.id !== deletedSet.id;
            const key = tagKey(item?.name || (typeof item === 'string' ? item : ''));
            if (key === name) return !!same;
            return key !== tagKey(deletedSet.id) || sets.some(s => tagKey(s.id) === key);
        });
        if (same && !categories.some(c => c?.id === same.id || (typeof c === 'string' && tagKey(c) === name)))
            categories.push({ id: same.id, name: same.data.categoryName || same.id });
        result.categories = categories;
    }
    return result;
}
