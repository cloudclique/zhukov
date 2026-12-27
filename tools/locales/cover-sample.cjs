// In-memory only. Do not retain source bytes, metadata, or a full-size thumbnail.
const sharp = require('../../.locale-work/node_modules/sharp');
const cover = sharp({ limitInputPixels: 20000000, failOn: 'error' });
cover.metadata().then(({format}) => {
    if (!['webp', 'jpeg', 'png'].includes(format)) throw Error('Unsupported cover');
    return cover.rotate().resize(8, 8, { fit: 'inside', withoutEnlargement: true })
        .removeAlpha().webp({ quality: 80 }).toBuffer();
}).then(bytes => process.stdout.write(bytes)).catch(() => { process.exitCode = 1; });
process.stdin.pipe(cover);
