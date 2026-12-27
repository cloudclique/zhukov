// Store already-compressed WebP files without recompressing. Keep only the
// current photo's bytes in JS memory, and let the browser back the other blobs.
const table = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    return value;
});
function header(length, fields) {
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    for (const [pos, value, size] of fields) {
        if (size === 2) view.setUint16(pos, value, true);
        else view.setUint32(pos, value, true);
    }
    return bytes;
}

export function photoZip() {
    const files = [], index = [];
    let offset = 0, indexSize = 0, count = 0;
    return {
        async add(blob) {
            const name = new TextEncoder().encode('zhukov-' + String(count + 1).padStart(3, '0') + '.webp');
            const localSize = 30 + name.length + blob.size;
            const entrySize = 46 + name.length;
            if (count >= 65534 || offset + localSize + indexSize + entrySize + 22 >= 0xffffffff) throw RangeError();
            const data = new Uint8Array(await blob.arrayBuffer());
            let crc = 0xffffffff;
            for (let i = 0; i < data.length; i++) crc = (crc >>> 8) ^ table[(crc ^ data[i]) & 255];
            const common = [[4, 20, 2], [12, 33, 2], [14, ~crc], [18, blob.size], [22, blob.size], [26, name.length, 2]];
            files.push(header(30, [[0, 0x04034b50], ...common]), name, blob);
            index.push(header(46, [[0, 0x02014b50], [4, 20, 2],
                ...common.map(([i, value, size]) => [i + 2, value, size]), [42, offset]]), name);
            offset += localSize;
            indexSize += entrySize;
            count++;
        },
        finish() {
            if (!count) throw Error();
            return new Blob([...files, ...index, header(22, [[0, 0x06054b50], [8, count, 2],
                [10, count, 2], [12, indexSize], [16, offset]])], { type: 'application/zip' });
        }
    };
}
