import { getRatio, setRatio } from './image-ratios.js';
import { isLocked } from '../collection-shop.js?v=3';
import { setPhotoSource } from '/media-access.df87658d96a6.js?v=5';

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

// Observe the slots before their requests finish. Only visible tiles enter
// the sequence, so lazy rows don't use up their fade below the fold.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const sequence = new WeakMap();
const visible = new Set();
const reveals = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
        const slot = sequence.get(target);
        if (!isIntersecting || !target.isConnected || slot.shown) {
            visible.delete(target);
            continue;
        }
        // Each row of sets has a cover row, then a return pass over the strip.
        if (target.classList.contains('set-photo')) {
            const strip = !!target.closest('.set-strip');
            slot.row = target.closest('.set-card').offsetTop * 2 + Number(strip);
            slot.x = strip ? -boundingClientRect.left : boundingClientRect.left;
        }
        visible.add(target);
    }
    queueReveal();
});

let scheduled = false;
let nextStart = 0;
let graceUntil = 0;
let spacing = 0;

function queueReveal() {
    if (scheduled || !visible.size) return;
    scheduled = true;
    requestAnimationFrame(revealNext);
}

function ready(img) {
    return img.complete && img.naturalWidth && img.naturalHeight && !img.dataset.src &&
        (!isLocked(img.getAttribute('src')) || img.dataset.paidView);
}

function showThumbnail(img, animate) {
    visible.delete(img);
    reveals.unobserve(img);
    sequence.get(img).shown = true;
    img.classList.remove('waiting-for-fade');
    if (animate) {
        img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    }
}

function revealNext(now) {
    scheduled = false;
    for (const img of visible) {
        if (!img.isConnected) visible.delete(img);
    }
    if (!visible.size || reduceMotion.matches || document.hidden) {
        for (const img of visible) showThumbnail(img, false);
        spacing = nextStart = 0;
        return;
    }
    if (now < nextStart) return queueReveal();

    const tiles = Array.from(visible).sort((a, b) => {
        const left = sequence.get(a), right = sequence.get(b);
        return left.row - right.row || left.x - right.x;
    });
    const img = tiles.find(ready);
    if (!img) {
        spacing = 0;
        return; // A load event will restart us.
    }
    if (!spacing) {
        // Leave a short window for out-of-order loads, never wait on a
        // missing photo. Compress the stagger on wide, densely filled rows.
        graceUntil = now + 110;
        spacing = Math.min(74, 540 / Math.max(1, tiles.length - 1));
        nextStart = now;
    }
    if (tiles[0] !== img && now < graceUntil) return queueReveal();

    showThumbnail(img, true);
    nextStart = Math.max(now + spacing / 2, nextStart + spacing);
    if (visible.size) queueReveal();
    else spacing = 0;
}

export function stageThumbnail(img, row = 0, x = 0) {
    const slot = sequence.get(img);
    if (slot) {
        slot.row = row;
        slot.x = x;
        return;
    }
    const shown = reduceMotion.matches || !img.animate;
    sequence.set(img, { row, x, shown });
    if (shown) return;
    img.classList.add('waiting-for-fade');
    reveals.observe(img);
}

reduceMotion.addEventListener('change', queueReveal);
document.addEventListener('load', event => {
    if (visible.has(event.target)) queueReveal();
}, true);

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
        const depths = new Array(columns).fill(0);
        const cards = container.querySelectorAll('.masonry-item');
        if (!cards.length) return;

        const images = Array.from(cards, card => card.querySelector('img.masonry-img'));
        const ratios = images.map(img => getRatio(img.dataset.fullUrl) || 0.75);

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

            // Walk left to right, then back across the next row. A wide
            // print advances both of the columns it occupies.
            const row = span === 2 ? Math.max(depths[col], depths[col + 1]) : depths[col];
            stageThumbnail(images[index], row, row % 2 ? -col : col);
            depths[col] = row + 1;
            if (span === 2) depths[col + 1] = row + 1;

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
