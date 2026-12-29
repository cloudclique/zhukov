import { tags } from '/photoshoots/tags.867051b45c7b.js?v=1';
// Theme filtering and view preferences shared by Photoshoots and Archive.
const normalize = value => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ');
const keyOf = value => {
    const key = normalize(value).toLowerCase();
    return !key || key === 'none' || key === '/' ? '-' : 't:' + key;
};

function themesForFilter(value) {
    const values = tags(value);
    return values.length ? values : [''];
}

export function filterSets(sets, key) {
    if (!key) return sets;
    const matches = [];
    for (const set of sets) {
        if (set.categoryId === 'single-shots') {
            const urls = set.urls.filter(url => themesForFilter(set.photoThemes?.[url]).some(value => keyOf(value) === key));
            if (urls.length) matches.push({ ...set, urls });
        } else if (themesForFilter(set.theme).some(value => keyOf(value) === key)) {
            matches.push(set);
        }
    }
    return matches;
}

export function setupCollection({ storageKey, onChange }) {
    const { text, copy, tag } = window.zhLocale;
    const filter = document.getElementById('theme-filter');
    const label = document.getElementById('current-theme');
    const buttons = Array.from(document.querySelectorAll('#photoshoots-view-switcher [data-view]'));
    const allThemes = filter.options[0];
    label.translate = false;
    const query = new URLSearchParams(location.search);
    let selected = query.has('theme') ? keyOf(query.get('theme')) : '';
    let mode = 'flow';
    let previous;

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
        else if (saved) localStorage.removeItem(storageKey);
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
        return themesForFilter(value).map(part => keyOf(part) === '-' ? text('No theme') : copy(normalize(part))).join(' & ');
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
                    for (const url of set.urls) themesForFilter(set.photoThemes?.[url]).forEach(add);
                } else themesForFilter(set.theme).forEach(add);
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

    return { get mode() { return mode; }, visible, themeTitle };
}
