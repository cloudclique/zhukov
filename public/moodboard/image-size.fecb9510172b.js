// Only make smaller copies for the board. Leave source files and animated images alone.
const longEdge = 640;

async function webp(image) {
    const ratio = Math.min(1, longEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    try {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .74));
        return blob?.type === 'image/webp' ? blob : null;
    } finally {
        canvas.width = canvas.height = 0;
    }
}

export async function boardUpload(file) {
    if (!/^image\/(jpeg|png|webp|avif)$/i.test(file.type)) return file;
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const small = await webp(image);
        return small && small.size < file.size ? small : file;
    } catch {
        return file;
    } finally {
        URL.revokeObjectURL(url);
    }
}

// Use the decoded preview of the confirmed angle, never another image from the guide.
export async function boardPose(image, source) {
    if (image.src !== source || !image.naturalWidth || source.length < 24000) return source;
    try {
        const small = await webp(image);
        if (!small || small.size * 4 / 3 + 24 >= source.length) return source;
        return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(small);
        });
    } catch {
        return source;
    }
}
