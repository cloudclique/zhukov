// Both catalog pages pass in their own already-authorized photos and lightbox.
const normalize = value => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ');
const keyOf = value => {
    const key = normalize(value).toLowerCase();
    return !key || key === 'none' || key === '/' ? '-' : 't:' + key;
};

export function filterSets(sets, key) {
    if (!key) return sets;
    const matches = [];
    for (const set of sets) {
        if (set.categoryId === 'single-shots') {
            const urls = set.urls.filter(url => keyOf(set.photoThemes?.[url]) === key);
            if (urls.length) matches.push({ ...set, urls });
        } else if (keyOf(set.theme) === key) {
            matches.push(set);
        }
    }
    return matches;
}

export function setupCollection({ storageKey, archived, onChange, getThumbnailUrl, openLightbox }) {
    const { text, copy, tag, path } = window.zhLocale;
    const grid = document.getElementById('polaroid-grid');
    const filter = document.getElementById('theme-filter');
    const label = document.getElementById('current-theme');
    const buttons = Array.from(document.querySelectorAll('#photoshoots-view-switcher [data-view]'));
    const allThemes = filter.options[0];
    label.translate = false;
    const query = new URLSearchParams(location.search);
    let selected = query.has('theme') ? keyOf(query.get('theme')) : '';
    let mode = 'flow';
    let previous;
    let active;
    const preview = document.createElement('section');
    preview.className = 'print-preview';
    preview.id = 'print-preview';
    const tiles = [];
    const foldTemplate = element('span', 'print-fold');
    const foldArrow = element('span', 'print-arrow', '\u2190');
    foldArrow.setAttribute('aria-hidden', 'true');
    foldTemplate.append(foldArrow, element('span', '', text('Fold')));
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const timing = { duration: 150, easing: 'cubic-bezier(.22,.12,.25,1)' };
    const slides = new WeakMap();
    const nearby = new Set();
    const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) nearby.add(entry.target);
            else nearby.delete(entry.target);
        }
    }, { rootMargin: '350px 0px' });
    let finishReturn;

    // Keep the cover at its normal grid position. Three overlapping prints
    // fit in two Polaroid spaces. Only use the free slots after the cover.
    function positionPreview() {
        if (!active || grid.hidden) return;
        const rows = Array.from(preview.children);
        // Clear old spans before measuring a narrower grid.
        for (const row of rows) row.style.gridColumn = '';
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const index = Array.prototype.indexOf.call(grid.children, active);
        let free = columns - ((index + 1) % columns);
        let used = 0;
        for (let i = 0; i < tiles.length;) {
            const row = rows[used++] || element('div', 'print-strip');
            let count = Math.min(tiles.length - i, Math.floor(free * 1.5));
            // Keep View all with the last print when two pairs fit.
            if (count === 3 && tiles.length - i === 4) count = 2;
            row.style.gridColumn = 'span ' + Math.ceil(count * 2 / 3);
            row.classList.toggle('starts-row', free === columns);
            if (row.firstElementChild !== tiles[i] || row.childElementCount !== count) {
                row.replaceChildren(...tiles.slice(i, i + count));
            }
            if (!row.parentElement) preview.appendChild(row);
            i += count;
            free = columns;
        }
        for (const row of rows.slice(used)) row.remove();
    }

    // Measure only stacks around the viewport. Interrupt an earlier move at its
    // displayed position so a second tap never has to wait for the first one.
    function captureStacks() {
        if (reducedMotion.matches || !grid.animate) return null;
        const before = new Map();
        for (const card of nearby) before.set(card, card.getBoundingClientRect());
        for (const card of nearby) slides.get(card)?.cancel();
        return before;
    }

    function settleStacks(before) {
        if (!before) return;
        const moves = [];
        for (const [card, old] of before) {
            const box = card.getBoundingClientRect();
            const x = old.left - box.left;
            const y = old.top - box.top;
            if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
            // Do not fly cards across intervening rows at the end of a line.
            const far = Math.abs(x) > box.width * 1.5 || Math.abs(y) > box.height * 1.5;
            const start = far
                ? { opacity: .25, transform: `translate(${Math.sign(x) * 24}px, ${Math.sign(y) * 24}px)` }
                : { transform: `translate(${x}px, ${y}px)` };
            moves.push([card, start]);
        }
        for (const [card, start] of moves) {
            slides.set(card, card.animate([{ offset: 0, ...start }], timing));
        }
    }

    function pileTransforms(fold) {
        const cover = fold.getBoundingClientRect();
        return tiles.map((tile, i) => {
            const box = tile.getBoundingClientRect();
            const x = cover.left - box.left + (cover.width - box.width) / 2;
            const y = cover.top - box.top + (cover.height - box.height) / 2;
            const scale = cover.height / box.height;
            return `translate(${x}px, ${y}px) rotate(${i % 2 ? 3 : -2}deg) scale(${scale})`;
        });
    }

    // Lift the rows out of the grid while they return. The following stacks
    // reclaim their spaces immediately, and no thumbnails need to be copied.
    function returnPrints(fold, restore) {
        const rows = Array.from(preview.children, row => ({
            row, x: row.offsetLeft, y: row.offsetTop, width: row.offsetWidth
        }));
        const transforms = pileTransforms(fold);
        const layer = element('div', 'print-return');
        layer.inert = true;
        layer.classList.toggle('single-print', tiles.length === 2);
        for (const { row, x, y, width } of rows) {
            row.style.cssText = `left:${x}px;top:${y}px;width:${width}px`;
            layer.appendChild(row);
        }
        grid.appendChild(layer);
        const animations = tiles.map((tile, i) => {
            const opening = slides.get(tile);
            if (opening?.playState === 'running') {
                opening.reverse();
                return opening;
            }
            return tile.animate([{ offset: 1, transform: transforms[i], opacity: i ? 0 : 1 }],
                { ...timing, fill: 'forwards' });
        });
        finishReturn = () => {
            animations[0].onfinish = animations[0].oncancel = null;
            restore();
            layer.remove();
            finishReturn = null;
        };
        animations[0].onfinish = animations[0].oncancel = finishReturn;
    }

    let viewportWidth = innerWidth;
    window.addEventListener('resize', () => {
        if (viewportWidth === innerWidth) return;
        viewportWidth = innerWidth;
        finishReturn?.();
        positionPreview();
    });

    function choose(next) {
        mode = next;
        for (const button of buttons) {
            const pressed = button.dataset.view === mode;
            button.classList.toggle('active', pressed);
            button.setAttribute('aria-pressed', String(pressed));
        }
    }
    try {
        const saved = localStorage.getItem(storageKey);
        if (buttons.some(button => button.dataset.view === saved)) mode = saved;
    } catch { /* Preferences are optional. */ }
    choose(mode);
    for (const button of buttons) {
        button.addEventListener('click', () => {
            if (mode === button.dataset.view) return;
            choose(button.dataset.view);
            try { localStorage.setItem(storageKey, mode); } catch { /* Keep this view for the tab. */ }
            onChange(mode);
        });
    }

    filter.addEventListener('change', () => {
        selected = filter.value;
        const url = new URL(location.href);
        if (selected) url.searchParams.set('theme', selected === '-' ? 'none' : selected.slice(2));
        else url.searchParams.delete('theme');
        history.replaceState(history.state, '', url);
        onChange(mode);
    });

    function themeTitle(value) {
        return keyOf(value) === '-' ? text('No theme') : copy(normalize(value));
    }

    function visible(sets) {
        if (previous !== sets) {
            const themes = new Map();
            const add = value => {
                const key = keyOf(value);
                if (!themes.has(key)) themes.set(key, themeTitle(value));
            };
            for (const set of sets) {
                if (set.categoryId === 'single-shots') {
                    for (const url of set.urls) add(set.photoThemes?.[url]);
                } else add(set.theme);
            }
            const sorted = [...themes].sort(([a, x], [b, y]) =>
                a === '-' ? 1 : b === '-' ? -1 : x.localeCompare(y, tag));
            filter.replaceChildren(allThemes, ...sorted.map(([key, title]) => new Option(title, key)));
            filter.value = themes.has(selected) ? selected : '';
            filter.disabled = !themes.size;
            previous = sets;
        }
        label.textContent = filter.selectedOptions[0].textContent;
        return filterSets(sets, filter.value);
    }

    function element(tagName, className, value) {
        const node = document.createElement(tagName);
        node.className = className;
        if (value !== undefined) node.textContent = value;
        return node;
    }

    function photo(set, url, decorative = false) {
        const img = element('img', 'print-image');
        img.alt = decorative ? '' : set.categoryName;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.dataset.fullUrl = url;
        const thumb = getThumbnailUrl(url, set) || url;
        if (thumb !== url) img.addEventListener('error', () => { img.src = url; }, { once: true });
        img.src = thumb;
        return img;
    }

    function close(focus = false, animate = false) {
        finishReturn?.();
        if (!active) return;
        const button = active;
        const fold = button.querySelector('.print-fold');
        const cover = tiles[0].querySelector('img');
        const second = tiles[1].querySelector('img');
        fold.setAttribute('aria-hidden', 'true');
        const restore = () => {
            cover.alt = '';
            fold.replaceWith(cover);
            if (second) {
                second.alt = '';
                button.querySelector('.print-back').appendChild(second);
            }
        };
        if (animate) returnPrints(fold, restore);
        else restore();
        button.setAttribute('aria-expanded', 'false');
        button.removeAttribute('aria-controls');
        button.removeAttribute('title');
        preview.remove();
        preview.replaceChildren();
        tiles.length = 0;
        if (focus) button.focus({ preventScroll: true });
        active = null;
    }

    function unfold(button, set) {
        const before = captureStacks();
        const wasOpen = active === button;
        close(false, !!before);
        if (wasOpen) {
            settleStacks(before);
            return;
        }
        active = button;
        button.setAttribute('aria-expanded', 'true');
        button.setAttribute('aria-controls', preview.id);
        button.title = text('Close preview');
        preview.setAttribute('aria-label', set.categoryName);
        // Keep both already decoded photos when spreading out the stack.
        const fold = foldTemplate.cloneNode(true);
        const cover = button.querySelector('.print-front img');
        const second = button.querySelector('.print-back img');
        cover.replaceWith(fold);
        set.urls.slice(0, 5).forEach((url, i) => {
            const tile = element('button', 'print-tile');
            tile.type = 'button';
            tile.style.setProperty('--order', i);
            const img = i === 0 ? cover : i === 1 ? second : photo(set, url);
            img.alt = set.categoryName;
            const number = String(i + 1).padStart(2, '0');
            tile.append(img, element('span', 'print-number', number + ' / ' + String(set.urls.length).padStart(2, '0')));
            tile.addEventListener('click', () => {
                const model = set.categoryId === 'single-shots' ? null : set.modelName;
                openLightbox(img, set.categoryName, set.categoryId, model);
            });
            tiles.push(tile);
        });
        const link = element('a', 'print-tile print-all');
        link.href = path('/photoshoots/gallery.html?id=' + encodeURIComponent(set.categoryId) + (archived ? '&from=archived' : ''));
        link.style.setProperty('--order', tiles.length);
        link.append(element('span', 'print-arrow', '↗'), element('span', '', text('View all')));
        tiles.push(link);
        preview.classList.toggle('single-print', tiles.length === 2);
        positionPreview();
        button.after(preview);
        if (before) {
            const transforms = pileTransforms(fold);
            tiles.forEach((tile, i) => {
                slides.set(tile, tile.animate([{ offset: 0, transform: transforms[i] }], timing));
            });
            settleStacks(before);
        }
    }

    grid.addEventListener('keydown', event => {
        if (event.key === 'Escape' && active && !document.body.classList.contains('lightbox-open')) {
            const before = captureStacks();
            close(true, !!before);
            settleStacks(before);
        }
    });

    function render(sets) {
        close();
        observer?.disconnect();
        nearby.clear();
        grid.hidden = mode !== 'polaroids';
        grid.replaceChildren();
        if (grid.hidden) return;
        const cards = document.createDocumentFragment();
        for (const set of sets) {
            if (!set.urls?.length) continue;
            const button = element('button', 'print-stack');
            button.type = 'button';
            button.dataset.categoryId = set.categoryId;
            button.setAttribute('aria-expanded', 'false');
            const pile = element('span', 'print-pile');
            const back = element('span', 'print-paper print-back');
            if (set.urls[1]) back.appendChild(photo(set, set.urls[1], true));
            const cover = element('span', 'print-paper print-front');
            cover.append(photo(set, set.urls[0], true));
            const caption = element('span', 'print-caption', set.categoryName);
            const foot = element('span', 'print-foot');
            foot.append(element('span', '', text('Photographs') + ' / ' + String(set.urls.length).padStart(2, '0')),
                element('span', 'print-plus', '+'));
            cover.append(caption, foot);
            pile.append(back, cover);
            button.append(pile);
            button.addEventListener('click', () => unfold(button, set));
            cards.append(button);
            observer?.observe(button);
        }
        grid.append(cards);
    }

    return { get mode() { return mode; }, visible, render, themeTitle };
}
