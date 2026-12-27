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
    const strip = element('div', 'print-strip');
    const previousPage = arrow(-1, text('Previous photos'));
    const nextPage = arrow(1, text('Next photos'));
    preview.append(previousPage, strip, nextPage);

    // Keep the edge of the next photo visible without cutting through its label.
    const panels = window.IntersectionObserver && new IntersectionObserver(entries => {
        for (const entry of entries) {
            entry.target.classList.toggle('is-partial', entry.intersectionRatio < .96);
        }
    }, { root: strip, threshold: .96 });

    function arrow(direction, title) {
        const button = element('button', 'print-nav', direction < 0 ? '\u2039' : '\u203a');
        button.type = 'button';
        button.hidden = true;
        button.setAttribute('aria-label', title);
        button.addEventListener('click', () => {
            const panel = strip.firstElementChild.offsetWidth;
            const count = Math.max(1, Math.floor(strip.clientWidth / panel));
            const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
            strip.scrollBy({ left: direction * count * panel, behavior: reduced ? 'instant' : 'smooth' });
        });
        return button;
    }

    function updateArrows() {
        previousPage.hidden = strip.scrollLeft <= 1;
        nextPage.hidden = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
    }

    // Reserve the selected row for the cover and its continuous strip. The
    // other stacks flow around it and keep their original order on collapse.
    function positionPreview() {
        if (!active || grid.hidden) return;
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const index = Array.prototype.indexOf.call(grid.children, active);
        const row = String(1 + Math.floor(index / columns));
        if (grid.style.getPropertyValue('--print-row') !== row) {
            grid.style.setProperty('--print-row', row);
        }
        updateArrows();
    }

    strip.addEventListener('scroll', updateArrows, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(positionPreview).observe(grid);
    else window.addEventListener('resize', positionPreview);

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

    function close(focus = false) {
        if (!active) return;
        active.setAttribute('aria-expanded', 'false');
        active.removeAttribute('aria-controls');
        active.removeAttribute('title');
        panels?.disconnect();
        preview.remove();
        strip.replaceChildren();
        grid.style.removeProperty('--print-row');
        if (focus) active.focus();
        active = null;
    }

    function unfold(button, set) {
        const wasOpen = active === button;
        close();
        if (wasOpen) return;
        active = button;
        button.setAttribute('aria-expanded', 'true');
        button.setAttribute('aria-controls', preview.id);
        button.title = text('Close preview');
        preview.setAttribute('aria-label', set.categoryName);
        // Start beside the cover with the second shot, if available.
        const start = set.urls.length > 1 ? 1 : 0;
        set.urls.slice(start, start + 5).forEach((url, i) => {
            const tile = element('button', 'print-tile');
            tile.type = 'button';
            tile.style.setProperty('--order', i);
            const img = photo(set, url);
            const number = String(start + i + 1).padStart(2, '0');
            tile.append(img, element('span', 'print-number', number + ' / ' + String(set.urls.length).padStart(2, '0')));
            tile.addEventListener('click', () => {
                const model = set.categoryId === 'single-shots' ? null : set.modelName;
                openLightbox(img, set.categoryName, set.categoryId, model);
            });
            strip.appendChild(tile);
        });
        const link = element('a', 'print-tile print-all');
        link.href = path('/photoshoots/gallery.html?id=' + encodeURIComponent(set.categoryId) + (archived ? '&from=archived' : ''));
        link.style.setProperty('--order', strip.childElementCount);
        link.append(element('span', 'print-arrow', '↗'), element('span', '', text('View all')));
        strip.appendChild(link);
        button.after(preview);
        strip.scrollLeft = 0;
        positionPreview();
        if (panels) for (const tile of strip.children) panels.observe(tile);

        // Closing an earlier stack can move this one above the screen.
        const bounds = button.getBoundingClientRect();
        if (bounds.top < 70 || bounds.bottom > innerHeight - 80) {
            const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
            button.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
        }
    }

    grid.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !document.body.classList.contains('lightbox-open')) close(true);
    });

    function render(sets) {
        close();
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
        }
        grid.append(cards);
    }

    return { get mode() { return mode; }, visible, render, themeTitle };
}
