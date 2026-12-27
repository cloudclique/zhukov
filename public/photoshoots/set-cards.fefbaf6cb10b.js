import { collectionApi, showOffer } from '../collection-shop.js?v=3';
import { setPhotoSource, watchOffer } from '/media-access.d263612a8894.js?v=5';

const tr = value => window.zhLocale.text(value);
function add(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
}

export function setSkeletons(container) {
    container.style.display = 'grid';
    container.replaceChildren();
    for (let i = 0; i < 4; i++) {
        const card = add(container, 'div', 'set-card skeleton-row');
        card.setAttribute('aria-hidden', 'true');
        add(card, 'div', 'skeleton skeleton-title');
        add(card, 'div', 'set-cover skeleton');
        const strip = add(card, 'div', 'set-strip');
        for (let j = 0; j < 4; j++) add(strip, 'div', 'skeleton');
    }
}

// One renderer for Photoshoots and Archive. The separate public cover is
// a gallery link only. All other images use the existing access checks.
export function setCards(container, sets, options) {
    const { archived, admin, themeTitle, thumbnail, open, onArchive, onDelete, onDeletePhoto } = options;
    const previous = new Map(Array.from(container.children, card => [card.dataset.categoryId, card]));
    const cards = sets.map((cat, index) => {
        const { categoryId: id, categoryName: name, urls } = cat;
        const href = window.zhLocale.path('/photoshoots/gallery.html?id=' + encodeURIComponent(id) +
            (archived ? '&from=archived' : ''));
        const cover = typeof cat.setCoverUrl === 'string' && cat.setCoverUrl.startsWith(collectionApi + 'free/')
            ? cat.setCoverUrl : null;
        const photos = urls.slice(cover ? 0 : 1, cover ? 4 : 5);
        const previousCard = previous.get(id);
        if (previousCard?.category === cat && previousCard.admin === admin) return previousCard;
        const card = document.createElement('article');
        card.className = 'set-card';
        card.dataset.categoryId = id;
        card.category = cat;
        card.admin = admin;
        const heading = add(card, 'div', 'set-heading');
        const title = add(heading, 'h2', 'category-title');
        add(title, 'a', '', name).href = href;
        const date = cat.date !== '1970-01-01T00:00:00.000Z' && cat.date
            ? new Date(cat.date).toLocaleDateString(window.zhLocale.tag) : '';
        add(heading, 'div', 'category-meta', [cat.modelName, themeTitle(cat.theme), date].filter(Boolean).join(' | '));

        function photo(parent, url, src, priority = false) {
            const img = add(parent, 'img', 'set-photo');
            img.alt = '';
            img.decoding = 'async';
            img.draggable = false;
            img.loading = priority ? 'eager' : 'lazy';
            if (priority) img.fetchPriority = 'high';
            if (url) img.dataset.fullUrl = url;
            img.addEventListener('error', () => {
                if (url && src !== url) setPhotoSource(img, url);
                else if (parent.classList.contains('set-cover') && cover && urls[0]) {
                    setPhotoSource(img, thumbnail(urls[0], cat) || urls[0]);
                }
            }, { once: true });
            setPhotoSource(img, src);
            return img;
        }

        const hero = add(card, 'a', 'set-cover img-container');
        hero.href = href;
        hero.setAttribute('aria-label', tr('View Set') + ' · ' + name);
        photo(hero, cover ? null : urls[0], cover || thumbnail(urls[0], cat) || urls[0], index < 2);

        const strip = add(card, 'div', 'set-strip');
        for (const [i, url] of photos.entries()) {
            const cell = add(strip, 'div', 'img-container');
            const preview = add(cell, 'button', 'set-preview');
            preview.type = 'button';
            preview.setAttribute('aria-label', name + ' · ' + (i + (cover ? 1 : 2)) + ' / ' + urls.length);
            const img = photo(preview, url, thumbnail(url, cat) || url);
            preview.onclick = () => open(img, cat, url);
            if (admin && onDeletePhoto) {
                const remove = add(cell, 'button', 'delete-photo-btn', '×');
                remove.type = 'button';
                remove.setAttribute('aria-label', tr('Delete Photo'));
                remove.onclick = () => onDeletePhoto(id, url);
                if (cat.archivedUrls?.includes(url)) add(cell, 'span', 'photo-archived-badge', tr('Archived'));
            }
        }
        const footer = add(card, 'div', 'set-controls');
        const actions = add(footer, 'div', 'set-card-actions');
        showOffer(actions, id, cat, admin);
        const offer = actions.querySelector('[data-offer-group]');
        if (offer) watchOffer(offer, urls.find(url => url.startsWith(collectionApi + 'paid/' + offer.dataset.offerGroup + '/')));
        const link = add(actions, 'a', 'view-set-header-btn');
        link.href = href;
        add(link, 'span', '', tr('View Set'));
        add(link, 'span', 'set-count', '(' + urls.length + ')');
        add(link, 'span', 'arrow', '→');
        if (admin && id !== 'single-shots') {
            const tools = add(card, 'div', 'set-card-admin');
            const archive = add(tools, 'button', archived ? 'unarchive-category-btn' : 'archive-category-btn',
                archived ? tr('Unarchive Set') : tr('Archive Set'));
            archive.onclick = () => onArchive(id, card);
            add(tools, 'button', 'delete-category-btn', tr('Delete Set')).onclick = () => onDelete(cat, card);
        }
        return card;
    });
    container.style.display = 'grid';
    container.replaceChildren(...cards);
}
