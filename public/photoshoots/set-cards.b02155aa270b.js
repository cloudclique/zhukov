import { stageThumbnail } from '/photoshoots/masonry.419d3a38296a.js?v=2';
import { collectionApi, showOffer } from '../collection-shop.js?v=3';
import { setPhotoSource, watchOffer } from '/media-access.df87658d96a6.js?v=5';
import { isDataEqual } from '../site-cache.js';

const tr = value => window.zhLocale.text(value);
function add(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
}

// Keep decoded images connected when only the data or permissions changed.
function syncChildren(parent, children) {
    const keep = new Set(children);
    for (const child of Array.from(parent.children)) {
        if (!keep.has(child)) child.remove();
    }
    children.forEach((child, index) => {
        const at = parent.children[index];
        if (at !== child) parent.insertBefore(child, at || null);
    });
}

// One renderer for Photoshoots and Archive. The separate public cover is
// a gallery link only. All other images use the existing access checks.
export function setCards(container, sets, options) {
    const { archived, admin, reserveTools = false, themeTitle, thumbnail, open, onArchive, onDelete, onDeletePhoto } = options;
    const previous = new Map(Array.from(container.children, card => [card.dataset.categoryId, card]));
    const cards = sets.map((cat, index) => {
        const { categoryId: id, categoryName: name, urls } = cat;
        const href = window.zhLocale.path('/photoshoots/gallery.html?id=' + encodeURIComponent(id) +
            (archived ? '&from=archived' : ''));
        const cover = typeof cat.setCoverUrl === 'string' && cat.setCoverUrl.startsWith(collectionApi + 'free/')
            ? cat.setCoverUrl : null;
        const photos = urls.slice(cover ? 0 : 1, cover ? 4 : 5);
        const previousCard = previous.get(id);
        if (previousCard && previousCard.admin === admin && previousCard.reserveTools === reserveTools &&
            isDataEqual(previousCard.category, cat)) return previousCard;
        const card = previousCard || document.createElement('article');
        card.className = 'set-card';
        card.dataset.categoryId = id;
        card.category = cat;
        card.admin = admin;
        card.reserveTools = reserveTools;
        const heading = card.querySelector('.set-heading') || add(card, 'div', 'set-heading');
        heading.replaceChildren();
        const title = add(heading, 'h2', 'category-title');
        add(title, 'a', '', name).href = href;
        const date = cat.date !== '1970-01-01T00:00:00.000Z' && cat.date
            ? new Date(cat.date).toLocaleDateString(window.zhLocale.tag) : '';
        add(heading, 'div', 'category-meta', [cat.modelName, themeTitle(cat.theme), date].filter(Boolean).join(' | '));

        function photo(parent, url, src, priority = false) {
            const existing = parent.querySelector('img');
            if (existing && existing.thumbnailSource === src && (existing.dataset.fullUrl || null) === url &&
                (!existing.coverFallback || existing.coverFallback === urls[0])) {
                return existing;
            }
            existing?.remove();
            const img = add(parent, 'img', 'set-photo');
            // Track the requested source even when the thumbnail fell back to the full photo.
            img.thumbnailSource = src;
            img.alt = '';
            img.width = parent.classList.contains('set-cover') ? 3 : 1;
            img.height = img.width === 3 ? 2 : 1;
            img.decoding = 'async';
            stageThumbnail(img);
            img.draggable = false;
            img.loading = priority ? 'eager' : 'lazy';
            if (priority) img.fetchPriority = 'high';
            if (url) img.dataset.fullUrl = url;
            img.addEventListener('error', () => {
                if (url && src !== url) setPhotoSource(img, url);
                else if (cover && !url && card.category.urls[0]) {
                    const first = card.category.urls[0];
                    img.coverFallback = first;
                    setPhotoSource(img, thumbnail(first, card.category) || first);
                }
            }, { once: true });
            setPhotoSource(img, src);
            return img;
        }

        const hero = card.querySelector('.set-cover') || add(card, 'a', 'set-cover img-container');
        hero.href = href;
        hero.setAttribute('aria-label', tr('View Set') + ' · ' + name);
        photo(hero, cover ? null : urls[0], cover || thumbnail(urls[0], cat) || urls[0], index < 2);

        const strip = card.querySelector('.set-strip') || add(card, 'div', 'set-strip');
        const cells = new Map(Array.from(strip.children, cell => [cell.querySelector('img').dataset.fullUrl, cell]));
        const previews = photos.map((url, i) => {
            const cell = cells.get(url) || document.createElement('div');
            cells.delete(url);
            cell.className = 'img-container';
            const preview = cell.querySelector('.set-preview') || add(cell, 'button', 'set-preview');
            preview.type = 'button';
            preview.setAttribute('aria-label', name + ' · ' + (i + (cover ? 1 : 2)) + ' / ' + urls.length);
            const img = photo(preview, url, thumbnail(url, cat) || url);
            preview.onclick = () => open(img, cat, url);
            cell.querySelector('.delete-photo-btn')?.remove();
            cell.querySelector('.photo-archived-badge')?.remove();
            if (admin && onDeletePhoto) {
                const remove = add(cell, 'button', 'delete-photo-btn', '×');
                remove.type = 'button';
                remove.setAttribute('aria-label', tr('Delete Photo'));
                remove.onclick = () => onDeletePhoto(id, url);
                if (cat.archivedUrls?.includes(url)) add(cell, 'span', 'photo-archived-badge', tr('Archived'));
            }
            return cell;
        });
        syncChildren(strip, previews);
        const footer = card.querySelector('.set-controls') || add(card, 'div', 'set-controls');
        footer.replaceChildren();
        card.querySelector('.set-card-admin')?.remove();
        const actions = add(footer, 'div', 'set-card-actions');
        showOffer(actions, id, cat, admin || reserveTools);
        const offer = actions.querySelector('[data-offer-group]');
        if (offer) watchOffer(offer, urls.find(url => url.startsWith(collectionApi + 'paid/' + offer.dataset.offerGroup + '/')));
        const link = add(actions, 'a', 'view-set-header-btn');
        link.href = href;
        add(link, 'span', '', tr('View Set'));
        add(link, 'span', 'set-count', '(' + urls.length + ')');
        add(link, 'span', 'arrow', '→');
        if ((admin || reserveTools) && id !== 'single-shots') {
            const tools = add(card, 'div', 'set-card-admin');
            const archive = add(tools, 'button', archived ? 'unarchive-category-btn' : 'archive-category-btn',
                archived ? tr('Unarchive Set') : tr('Archive Set'));
            const remove = add(tools, 'button', 'delete-category-btn', tr('Delete Set'));
            if (admin) {
                archive.onclick = () => onArchive(id, card);
                remove.onclick = () => onDelete(cat, card);
            } else {
                // Use the translated labels to reserve exactly the same space, including wraps.
                tools.inert = true;
                tools.style.visibility = 'hidden';
            }
        }
        return card;
    });
    container.style.display = 'grid';
    syncChildren(container, cards);
}
