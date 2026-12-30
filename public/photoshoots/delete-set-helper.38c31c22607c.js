import { doc, collection, getDocsFromServer, runTransaction, deleteDoc } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { app, db } from '../firebase-config.js';
import { CLOUDFLARE_WORKER_URL, deleteMediaKeys } from '/cloudflare-storage.835469c7b495.js?v=2';
import { orderKey } from '/gallery-data.03a3677e9dcb.js?v=2';
import { invalidateCache } from '../site-cache.js';
import { mediaKeys, cleanReferences, updateTags } from '/photoshoots/media-cleanup.bbb74d4ebc0d.js?v=1';
import { tags } from '/photoshoots/tags.867051b45c7b.js?v=1';

const media = mediaKeys(CLOUDFLARE_WORKER_URL);
const queue = 'media_cleanup';
const changed = () => Error('Photos changed during deletion. Reload and try again.');

// Never treat an offline, denied or incomplete scan as an empty collection.
async function records(name) {
    const snapshot = await getDocsFromServer(collection(db, name));
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) throw changed();
    return snapshot.docs.map(d => ({ id: d.id, ref: d.ref, data: d.data(), single: name === 'single_shots' }));
}

async function owners() {
    return (await Promise.all([records('photo_sets'), records('single_shots')])).flat();
}

// A transaction re-reads every document we intend to modify. Never overwrite
// a more recent upload, tag edit, reorder, board edit or promotion with a scan.
function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (typeof a.isEqual === 'function') return a.isEqual(b);
    return Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length &&
        Object.keys(a).every(k => Object.hasOwn(b, k) && same(a[k], b[k]));
}

async function checkSnapshots(tx, entries) {
    await Promise.all(entries.map(async entry => {
        const latest = await tx.get(entry.ref);
        if (!latest.exists() || !same(latest.data(), entry.data)) throw changed();
    }));
}

async function relatedWrites(unused, writes) {
    const singles = [...writes.keys()].filter(entry => entry.single).map(entry => entry.data.url);
    if (!unused.length && !singles.length) return;
    const matches = media.match(unused);
    const orderMatch = media.match([...unused, ...singles]);
    const groups = ['settings', 'photos', 'promotions', 'promotion_pages', 'moodboards'];
    const snapshots = await Promise.all(groups.map(records));
    const order = snapshots[0].find(entry => entry.id === 'single_shots_order')?.data.order || [];
    const removed = new Set([...unused, ...singles, ...order.filter(orderMatch)]);
    const hashes = new Set(await Promise.all([...removed].map(orderKey)));
    snapshots.forEach((entries, i) => {
        for (const entry of entries) {
            const data = entry.data;
            if (groups[i] === 'photos' && [data.url, data.src, data.imageUrl, data.downloadURL].some(matches)) {
                writes.set(entry, null);
                continue;
            }
            const singleOrder = groups[i] === 'settings' && entry.id === 'single_shots_order';
            let next = cleanReferences(data, singleOrder ? orderMatch : matches);
            if (groups[i] === 'settings' && entry.id === 'single_shots_display' &&
                next.keys?.some(key => hashes.has(key))) {
                next = { ...next, keys: next.keys.filter(key => !hashes.has(key)) };
            }
            if (next !== data) writes.set(entry, next);
        }
    });
}

// One admin-only retry record and the Firestore changes commit together.
// A failed or interrupted Worker request leaves the record intact. The Worker
// deletes idempotently, so a partially completed batch is safe to retry.
async function finish(job) {
    const keys = job.data.keys;
    if (job.data.version !== 1 || !Array.isArray(keys) ||
        keys.some(key => typeof key !== 'string' || media.storageTargets([key])[0] !== key))
        throw Error('Invalid media cleanup record.');
    const current = await owners();
    const available = media.unshared(keys, current);
    for (let i = 0; i < available.length; i += 50) {
        await deleteMediaKeys(available.slice(i, i + 50));
    }
    if (job.data.removedSet) {
        const token = await getAuth(app).currentUser.getIdToken();
        const response = await fetch(CLOUDFLARE_WORKER_URL + '/collections/v1/gallery-cleanup', {
            method: 'POST', cache: 'no-store', redirect: 'error',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ setId: job.data.removedSet })
        });
        if (!response.ok) throw Error('Gallery count cleanup pending');
    }
    await deleteDoc(job.ref);
}

let recovery;
export function retryPendingDeletes() {
    if (!recovery) recovery = records(queue).then(async jobs => {
        for (const job of jobs) {
            try { await finish(job); }
            catch (error) { console.warn('Cloudflare deletion is still pending.', error); }
        }
    }).catch(error => {
        console.warn('Pending Cloudflare cleanup could not finish.', error);
    }).finally(() => { recovery = null; });
    return recovery;
}

async function commit(writes, unused, metadata) {
    const keys = media.storageTargets(unused);
    await relatedWrites(unused, writes);
    const removedSet = [...writes].find(([entry, next]) =>
        next === null && entry.ref.parent.id === 'photo_sets' && !/^moodboard_images$/i.test(entry.id)
    )?.[0].id;
    const job = keys.length || removedSet ? {
        ref: doc(collection(db, queue)), data: { version: 1, keys, ...(removedSet ? { removedSet } : {}) }
    } : null;
    const tagsRef = doc(db, 'metadata', 'tags');
    await runTransaction(db, async tx => {
        await checkSnapshots(tx, [...writes.keys()]);
        const previous = metadata && (await tx.get(tagsRef)).data();
        const patch = metadata?.(previous || {});
        for (const [entry, next] of writes) {
            if (next === null) tx.delete(entry.ref);
            else tx.set(entry.ref, next);
        }
        if (patch && Object.keys(patch).length) tx.set(tagsRef, patch, { merge: true });
        if (job) tx.set(job.ref, job.data);
    });
    invalidateCache();
    if (job) {
        try { await finish(job); }
        catch (error) {
            console.error('Cloudflare deletion pending', error);
            window.alert('Firestore was updated. Cloudflare cleanup is pending and will retry on your next admin visit.');
        }
    }
}

async function remove(categoryId, selected) {
    const { writes, remaining, unused } = media.plan(await owners(), categoryId, selected);
    const removed = [...writes.keys()].filter(entry => writes.get(entry) === null);
    const deletedSet = removed.find(entry => !entry.single);
    await commit(writes, unused, data => updateTags(data, removed.map(entry => entry.data), remaining, deletedSet));
    return { deletedSet: !!deletedSet };
}

export const deletePhotoshootSet = id => remove(id);
export function deletePhotos(id, selected) {
    if (!Array.isArray(selected) || selected.some(url => !url || typeof url !== 'string')) throw changed();
    return remove(id, selected);
}

export async function retireUnusedCover(url) {
    const unused = media.unshared([url], await owners());
    if (unused.length) await commit(new Map(), unused);
}

export async function editSetTags(id, field, value) {
    const entries = await owners();
    const entry = entries.find(item => !item.single && item.id === id);
    if (!entry || !['theme', 'modelName', 'categoryName'].includes(field)) throw changed();
    if (field === 'categoryName') {
        const name = value.trim() || id;
        const others = entries.filter(item => item !== entry);
        await commit(new Map([[entry, { ...entry.data, categoryName: name }]]), [], data => {
            const { categories = [] } = updateTags(data, [], others, entry);
            return { categories: [...categories, { id, name }] };
        });
        return name;
    }
    const next = { ...entry.data, [field]: tags(value).join(' & ') };
    const remaining = entries.map(item => item === entry ? { ...entry, data: next } : item);
    const key = field === 'theme' ? 'themes' : 'models';
    await commit(new Map([[entry, next]]), [], data => {
        const patch = updateTags(data, [{ [field]: entry.data[field] }], remaining);
        return { [key]: tags([...(patch[key] || data[key] || []), next[field]]) };
    });
    return next[field];
}
