import { getAuth } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { doc, runTransaction } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { app, db } from '../firebase-config.js';
import { invalidateCache } from '../site-cache.js';
import { deleteFromCloudflare } from '../cloudflare-storage.js';
import { collectionApi } from '../collection-shop.js?v=3';

const tr = value => window.zhLocale.text(value);
const auth = getAuth(app);
const prefix = collectionApi + 'free/';
const valid = url => typeof url === 'string' && url.startsWith(prefix) &&
    /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.webp$/.test(url.slice(prefix.length));

function button(label, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.onclick = action;
    return control;
}

export function coverPicker(container, current = '', onChange = () => {}) {
    const field = document.createElement('div');
    field.className = 'cover-picker';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/avif';
    input.hidden = true;
    const image = new Image();
    image.alt = tr('Set cover');
    const choose = button(tr('Choose set cover'), () => input.click());
    const clear = button(tr('Cancel'), () => reset(current));
    const note = document.createElement('p');
    note.textContent = tr('Use a public image suitable for all ages. A 3:2 landscape image works best.');
    field.append(input, image, choose, clear, note);
    container.append(field);
    let local;
    function reset(url = '') {
        current = url;
        input.value = '';
        if (local) URL.revokeObjectURL(local);
        local = null;
        clear.hidden = true;
        image.hidden = !valid(current);
        if (image.hidden) image.removeAttribute('src');
        else image.src = current;
        onChange(false);
    }
    input.onchange = () => {
        if (!input.files.length) return reset(current);
        if (local) URL.revokeObjectURL(local);
        local = URL.createObjectURL(input.files[0]);
        image.src = local;
        image.hidden = clear.hidden = false;
        onChange(true);
    };
    reset(current);
    return { reset, get file() { return input.files[0]; } };
}

// Render only a web-sized, metadata-free crop. No original file is sent and
// the cover handle is never inserted into the gallery's photo URL array.
export async function uploadCover(file, setId) {
    const user = auth.currentUser;
    if (!user || !setId || /^moodboard_images$/i.test(setId)) throw Error(tr('Access unavailable'));
    const img = new Image();
    const local = URL.createObjectURL(file);
    const canvas = document.createElement('canvas');
    const data = new FormData();
    try {
        img.src = local;
        await img.decode();
        const unit = Math.min(img.naturalWidth / 3, img.naturalHeight / 2);
        const scale = Math.max(1, Math.min(400, Math.floor(unit)));
        canvas.width = scale * 3;
        canvas.height = scale * 2;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, (img.naturalWidth - unit * 3) / 2, (img.naturalHeight - unit * 2) / 2,
            unit * 3, unit * 2, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .84));
        if (!blob?.size || blob.type !== 'image/webp') throw Error();
        for (const role of ['master', 'view', 'thumb']) data.set(role, blob, 'cover.webp');
        ctx.drawImage(canvas, 0, 0, 8, 8);
        const pixels = ctx.getImageData(0, 0, 8, 8).data;
        let sample = '';
        for (let i = 0; i < pixels.length; i++) if (i % 4 !== 3) sample += pixels[i].toString(16).padStart(2, '0');
        data.set('sample', sample);
    } catch {
        throw Error(tr('Choose a valid image for the cover.'));
    } finally {
        URL.revokeObjectURL(local);
        canvas.width = canvas.height = 0;
    }
    const group = crypto.randomUUID();
    data.set('visibility', 'free');
    data.set('adult', 'false');
    data.set('single', 'false');
    data.set('group', group);
    data.set('setId', setId);
    data.set('ratio', '1.5');
    const response = await fetch(collectionApi + 'upload', {
        method: 'POST', body: data, redirect: 'error',
        headers: { Authorization: 'Bearer ' + await user.getIdToken() }
    });
    const url = response.ok && (await response.json()).url;
    if (auth.currentUser !== user || !valid(url) || !url.startsWith(prefix + group + '/'))
        throw Error(tr('Private upload failed.'));
    return url;
}

export function checkCoverChange(data, expected) {
    if ((data?.setCoverUrl || '') !== (expected || '')) throw Error(tr('The collection changed. Reload before uploading.'));
}

export async function retireCover(previous, next, urls) {
    if (!valid(previous) || next === previous || urls?.includes(previous)) return;
    const result = await deleteFromCloudflare([previous]);
    if (!result.success) console.warn('Previous set cover could not be removed.');
}

export function editCover(container, id, data, reload) {
    const action = button(data.setCoverUrl ? tr('Change set cover') : tr('Add set cover'), () => {
        const dialog = document.createElement('dialog');
        dialog.className = 'media-modal cover-editor';
        const title = document.createElement('h2');
        title.textContent = tr('Set cover');
        dialog.setAttribute('aria-label', title.textContent);
        dialog.append(title);
        const save = button(tr('Save cover'), async () => {
            if (!picker.file || dialog.inert) return;
            dialog.inert = true;
            status.textContent = tr('Uploading cover…');
            try {
                const url = await uploadCover(picker.file, id);
                const ref = doc(db, 'photo_sets', id);
                const previous = await runTransaction(db, async tx => {
                    const snap = await tx.get(ref);
                    if (!snap.exists()) throw Error(tr('Access unavailable'));
                    checkCoverChange(snap.data(), data.setCoverUrl);
                    tx.update(ref, { setCoverUrl: url });
                    return snap.data();
                });
                for (const key of ['photoshoots', 'archived', 'gallery']) invalidateCache(key);
                dialog.close();
                retireCover(previous.setCoverUrl, url, previous.urls).catch(console.warn);
                reload();
            } catch (error) {
                dialog.inert = false;
                status.textContent = error.message || tr('Private upload failed.');
            }
        });
        const picker = coverPicker(dialog, data.setCoverUrl, selected => { save.disabled = !selected; });
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        const actions = document.createElement('div');
        actions.append(button(tr('Close'), () => dialog.close()), save);
        dialog.append(status, actions);
        dialog.oncancel = event => { if (dialog.inert) event.preventDefault(); };
        dialog.onclose = () => { picker.reset(); dialog.remove(); };
        document.body.append(dialog);
        dialog.showModal();
    });
    action.className = 'set-download edit-cover';
    container.append(action);
}
