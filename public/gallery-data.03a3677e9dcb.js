import { collection, doc, getDoc, getDocs, query, where, writeBatch } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { db } from "./firebase-config.js";

export function galleryDocuments(name, admin) {
    const source = collection(db, name);
    return getDocs(admin ? source : query(source, where('archived', '==', false)));
}

// The moodboard picker also has access to a dedicated reference collection.
// Keep this exception out of the public photoshoot query.
export async function pickerSets(admin) {
    if (admin) return galleryDocuments('photo_sets', true);
    const [sets, ...boards] = await Promise.all([
        galleryDocuments('photo_sets', false),
        ...['moodboard_images', 'MOODBOARD_IMAGES'].map(id =>
            getDoc(doc(db, 'photo_sets', id)).catch(() => null))
    ]);
    const result = new Map(sets.docs.map(item => [item.id, item]));
    for (const board of boards) if (board?.exists()) result.set(board.id, board);
    return [...result.values()];
}

const orderDoc = admin => doc(db, 'settings', admin ? 'single_shots_order' : 'single_shots_display');
export const readOrder = admin => getDoc(orderDoc(admin)).catch(() => null);

// Keep real image URLs out of public ordering metadata, even after archiving.
export async function orderKey(url) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
    return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}

export async function saveOrder(fields) {
    const display = {};
    if (Array.isArray(fields.order)) display.keys = await Promise.all(fields.order.map(orderKey));
    if (fields.categoryName) display.categoryName = fields.categoryName;
    const batch = writeBatch(db);
    batch.set(orderDoc(true), fields, { merge: true });
    batch.set(orderDoc(false), display, { merge: true });
    await batch.commit();
}

export async function positions(snapshot, items, admin) {
    const data = snapshot?.data();
    const order = admin ? data?.order : data?.keys;
    if (!Array.isArray(order)) return new Map();
    const ranks = new Map(order.map((value, i) => [value, i]));
    if (admin) return ranks;
    const result = new Map();
    await Promise.all(items.map(async ({ url }) => {
        const key = await orderKey(url);
        if (ranks.has(key)) result.set(url, ranks.get(key));
    }));
    return result;
}
