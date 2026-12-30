import { getRatio, setRatio } from './image-ratios.js';
import { isLocked } from '../collection-shop.js?v=3';
import { setPhotoSource } from '/media-access.6bf882ae5534.js?v=5';

// Let the viewport observer start below-the-fold requests. A dummy SVG load
// can otherwise mark a card ready and replace its real aspect ratio.
export const priorityCount = () => window.innerWidth <= 800 ? 4 : 6;

export function prepareThumbnail(img, src, priority) {
    img.decoding = 'async';
    img.fetchPriority = priority ? 'high' : 'auto';
    // Paid thumbnails already have a viewport observer in media-access.
    // Avoid waiting for a second intersection before starting their requests.
    if (priority || isLocked(src)) setPhotoSource(img, src);
    else img.dataset.src = src;
}

// Keep the same breakpoints and two-column feature placement in all three grids.
// Measure before writing styles so an image load cannot force a layout per card.
export function createMasonry(container, maxColumns, isActive) {
    const sizes = new WeakMap();
    let frame = null;

    function layout() {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        if (!container || !isActive()) return;

        const width = container.getBoundingClientRect().width;
        if (!width) return;
        const viewport = window.innerWidth;
        const columns = Math.min(maxColumns, viewport <= 800 ? 2 : viewport <= 1050 ? 3 :
            viewport <= 1250 ? 4 : viewport <= 1500 ? 5 : maxColumns);
        const gap = viewport <= 500 ? 8 : viewport <= 800 ? 12 : 16;
        const columnWidth = (width - (columns - 1) * gap) / columns;
        const heights = new Array(columns).fill(0);
        const cards = container.querySelectorAll('.masonry-item');
        if (!cards.length) return;

        const ratios = Array.from(cards, card => {
            const img = card.querySelector('img.masonry-img');
            return getRatio(img.dataset.fullUrl) || 0.75;
        });

        container.style.position = 'relative';
        cards.forEach((card, index) => {
            const ratio = ratios[index];
            const wide = ratio > 1.35;
            let col = heights.indexOf(Math.min(...heights));
            let top = heights[col];
            let span = 1;
            if (wide) {
                let pairTop = Infinity;
                let pairCol = -1;
                for (let c = 0; c < columns - 1; c++) {
                    if (Math.abs(heights[c] - heights[c + 1]) > 20) continue;
                    const candidate = Math.max(heights[c], heights[c + 1]);
                    if (candidate < pairTop) {
                        pairCol = c;
                        pairTop = candidate;
                    }
                }
                if (pairCol !== -1 && pairTop <= top + 30) {
                    col = pairCol;
                    top = pairTop;
                    span = 2;
                }
            }

            const left = Math.round(col * (columnWidth + gap));
            const w = Math.round(columnWidth * span + (span - 1) * gap);
            const h = Math.round(w / ratio);
            const prev = sizes.get(card);
            if (!prev || card.style.position !== 'absolute' || prev.left !== left ||
                prev.top !== top || prev.w !== w || prev.h !== h || prev.wide !== wide) {
                card.style.position = 'absolute';
                card.style.left = left + 'px';
                card.style.top = top + 'px';
                card.style.width = w + 'px';
                card.style.height = h + 'px';
                sizes.set(card, { left, top, w, h, wide });
            }
            heights[col] = top + h + gap;
            if (span === 2) heights[col + 1] = heights[col];
        });
        container.style.height = Math.max(...heights) + 'px';
    }

    function schedule() {
        if (frame === null && isActive()) frame = requestAnimationFrame(layout);
    }

    function imageReady(card, img) {
        if (!img.naturalWidth || !img.naturalHeight || img.dataset.src) return;
        const url = img.dataset.fullUrl;
        // A resized thumbnail is often a pixel off. Keep the original's
        // proportions, including when a paid preview becomes available.
        if (!getRatio(url)) {
            const ratio = img.naturalWidth / img.naturalHeight;
            setRatio(url, ratio);
            const prev = sizes.get(card);
            if (prev && (prev.wide !== (ratio > 1.35) || prev.h !== Math.round(prev.w / ratio))) schedule();
        }
        card.classList.add('img-loaded');
    }

    return { layout, schedule, imageReady };
}
