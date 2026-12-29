import { retryPendingDeletes } from '/photoshoots/delete-set-helper.c7515e1c7e1d.js?v=3';
import { tags, tagEditor } from '/photoshoots/tags.867051b45c7b.js?v=1';
import { coverPicker, uploadCover, checkCoverChange, retireCover } from "/photoshoots/set-cover.cab8f0c64711.js?v=2";
import { prices } from "../collection-shop.js?v=3";
import { saveOrder } from "/gallery-data.03a3677e9dcb.js?v=1";
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, getDoc, setDoc, runTransaction, collection, arrayUnion, getDocs } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "../firebase-config.js";
import { invalidateCache } from "../site-cache.js";
import { CLOUDFLARE_WORKER_URL } from "../cloudflare-storage.js";

// Initialize Firebase Auth
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

document.addEventListener('DOMContentLoaded', () => {
    const authWarning = document.getElementById('auth-warning');
    const uploadSection = document.getElementById('upload-section');

    const dropZone = document.getElementById('drop-zone');
    const imageInput = document.getElementById('image-input');
    const previewContainer = document.getElementById('preview-container');
    const uploadBtn = document.getElementById('upload-btn');
    const statusMsg = document.getElementById('status-msg');

    const categoryGroup = document.getElementById('category-group');
    const categoryInput = document.getElementById('category-input');
    const coverField = document.getElementById('set-cover-field');
    const cover = coverPicker(coverField);
    let coverTarget = '';
    const categoryDropdown = document.getElementById('category-dropdown');
    const categoryDropdownToggle = document.getElementById('category-dropdown-toggle');

    const modelGroup = document.getElementById('model-group');
    const modelInput = document.getElementById('model-input');
    const modelDropdown = document.getElementById('model-dropdown');
    const modelDropdownToggle = document.getElementById('model-dropdown-toggle');

    const themeGroup = document.getElementById('theme-group');
    const themeInput = document.getElementById('theme-input');
    const themeDropdown = document.getElementById('theme-dropdown');
    const themeDropdownToggle = document.getElementById('theme-dropdown-toggle');

    const descInput = document.getElementById('desc-input');
    const adultInput = document.getElementById('adult-input');
    const archiveInput = document.getElementById('archive-input');
    const existingSetBadge = document.getElementById('existing-set-badge');
    const descLockedHint = document.getElementById('desc-locked-hint');

    let selectedFiles = [];
    let previewObjectUrls = [];
    const paid = document.getElementById('paid-input');
    const price = document.getElementById('collection-price');
    const discount = document.getElementById('sale-price');
    const saleOptions = document.getElementById('sale-options');
    const counts = document.getElementById('access-count');
    const freeFiles = new Set();
    const adultFiles = new Set();
    let lastSale = null;
    const tr = value => window.zhLocale?.text(value) || value;
    let uploading = false;
    function refreshSale() {
        saleOptions.hidden = !paid.checked;
        for (const [index, tile] of [...previewContainer.querySelectorAll('.upload-preview')].entries()) {
            const file = selectedFiles[index];
            const label = tile.querySelector('.upload-choice');
            const rating = tile.querySelector('.upload-rating');
            label.hidden = rating.hidden = !paid.checked;
            const free = freeFiles.has(file);
            const adult = adultFiles.has(file);
            label.querySelector('input').checked = free;
            label.querySelector('input').disabled = adult;
            label.querySelector('span').textContent = free ? tr('Free') : tr('Locked');
            rating.querySelector('input').checked = adult;
        }
        adultInput.indeterminate = adultFiles.size > 0 && adultFiles.size !== selectedFiles.length - freeFiles.size;
        if (selectedFiles.length) adultInput.checked = adultFiles.size > 0 && !adultInput.indeterminate;
        counts.textContent = tr('Free') + ' ' + freeFiles.size + '  /  ' +
            tr('Locked') + ' ' + (selectedFiles.length - freeFiles.size) + '  /  18+ ' + adultFiles.size;
    }
    function syncSale(item) {
        const name = categoryInput.value.trim();
        const key = item?.id || '';
        coverField.hidden = !name || item?.isSingleShots || /^(single shots|moodboard_images)$/i.test(name)
            || /^moodboard_images$/i.test(key);
        if (coverField.hidden || key !== coverTarget) cover.reset(item?.setCoverUrl);
        coverTarget = key;
        const sale = item?.sale;
        if ((sale?.id || null) !== lastSale) freeFiles.clear();
        lastSale = sale?.id || null;
        if (paid.disabled && !sale) {
            price.value = discount.value = '';
        }
        paid.disabled = price.disabled = discount.disabled = !!sale;
        if (sale) {
            paid.checked = true;
            price.value = ((sale.regularPrice ?? sale.price) / 100).toFixed(2);
            discount.value = sale.regularPrice ? (sale.price / 100).toFixed(2) : '';
            // A set can contain both general and restricted paid photos.
        }
        refreshSale();
    }
    adultInput.addEventListener('change', () => {
        if (adultInput.checked) paid.checked = true;
        adultFiles.clear();
        if (adultInput.checked) for (const file of selectedFiles) {
            if (!freeFiles.has(file)) adultFiles.add(file);
        }
        refreshSale();
    });
    paid.addEventListener('change', () => {
        if (!paid.checked && (adultFiles.size || adultInput.checked)) {
            paid.checked = true;
            alert(tr('Adult photos must stay paid.'));
            return;
        }
        freeFiles.clear();
        refreshSale();
    });

    const clearThumbnails = () => {
        previewObjectUrls.forEach(url => {
            try { URL.revokeObjectURL(url); } catch (_) {}
        });
        previewObjectUrls = [];
        if (previewContainer) previewContainer.innerHTML = '';
    };

    // Map from display name -> stable doc ID
    const categoryIdMap = new Map();
    // Map from lowercase lookup key -> set object
    const existingSetsMap = new Map();
    let allPhotoSets = [];
    let allModels = [];
    let allThemes = [];

    let activeExistingSet = null;
    refreshSale();
    let autoCarriedModel = null;
    let autoCarriedTheme = null;
    let activeDropdownIndex = -1;
    let activeModelDropdownIndex = -1;
    let activeThemeDropdownIndex = -1;

    // --- Custom Full-Width Dropdown Rendering & Interaction ---

    const renderDropdown = (filterText = '') => {
        if (!categoryDropdown) return;
        categoryDropdown.innerHTML = '';
        activeDropdownIndex = -1;

        const q = (filterText || '').trim().toLowerCase();

        // Single Shots item definition
        const singleShotsItem = {
            id: 'single-shots',
            displayName: 'Single Shots',
            categoryName: 'Single Shots',
            isSingleShots: true,
            isArchived: false,
            modelName: '',
            theme: '',
            metaLabel: 'Mixed Editorial Collection',
            themeDisplay: 'Mixed',
            modelDisplay: 'Mixed'
        };

        const matchesQuery = (item) => {
            if (!q) return true;
            return (
                (item.displayName && item.displayName.toLowerCase().includes(q)) ||
                (item.modelName && item.modelName.toLowerCase().includes(q)) ||
                (item.theme && item.theme.toLowerCase().includes(q))
            );
        };

        const publicSets = allPhotoSets.filter(s => !s.isArchived && matchesQuery(s));
        const archivedSets = allPhotoSets.filter(s => s.isArchived && matchesQuery(s));
        const showSingleShots = matchesQuery(singleShotsItem);

        let totalRendered = 0;

        // ── 1. PUBLIC SECTION (ON TOP) ──
        if (showSingleShots || publicSets.length > 0) {
            const pubHeader = document.createElement('div');
            pubHeader.className = 'dropdown-section-title';
            pubHeader.innerHTML = '<span>PUBLIC PHOTO SETS</span>';
            categoryDropdown.appendChild(pubHeader);

            if (showSingleShots) {
                const itemEl = createDropdownItemEl(singleShotsItem);
                categoryDropdown.appendChild(itemEl);
                totalRendered++;
            }

            publicSets.forEach(set => {
                const itemEl = createDropdownItemEl(set);
                categoryDropdown.appendChild(itemEl);
                totalRendered++;
            });
        }

        // ── 2. ARCHIVED SECTION (ON THE BOTTOM WITH MINI TITLE) ──
        if (archivedSets.length > 0) {
            const archHeader = document.createElement('div');
            archHeader.className = 'dropdown-section-title archived-section-title';
            archHeader.innerHTML = '<span>── ARCHIVED PHOTO SETS ──</span>';
            categoryDropdown.appendChild(archHeader);

            archivedSets.forEach(set => {
                const itemEl = createDropdownItemEl(set);
                categoryDropdown.appendChild(itemEl);
                totalRendered++;
            });
        }

        if (totalRendered === 0) {
            const emptyEl = document.createElement('div');
            emptyEl.className = 'dropdown-empty-msg';
            emptyEl.textContent = `No existing photo set matches "${filterText}". Type a new name to create one.`;
            categoryDropdown.appendChild(emptyEl);
        }
    };

    const createDropdownItemEl = (item) => {
        const el = document.createElement('div');
        el.className = 'dropdown-item';
        el.setAttribute('tabindex', '0');

        let metaHtml = '';
        if (item.isSingleShots) {
            metaHtml = `<span class="dropdown-meta-tag"><span class="meta-label">Type:</span> <span class="meta-value">Single Editorial Images</span></span>`;
        } else {
            const themeClass = item.themeDisplay === 'None' ? 'meta-none' : '';
            const modelClass = item.modelDisplay === 'Unknown' ? 'meta-none' : '';
            metaHtml = `
                <span class="dropdown-meta-tag"><span class="meta-label">Theme:</span> <span class="meta-value ${themeClass}">${item.themeDisplay}</span></span>
                <span class="meta-sep">•</span>
                <span class="dropdown-meta-tag"><span class="meta-label">Model:</span> <span class="meta-value ${modelClass}">${item.modelDisplay}</span></span>
            `;
        }

        const badgeHtml = item.isArchived ? `<span class="dropdown-archived-badge">Archived</span>` : '';

        el.innerHTML = `
            <div class="dropdown-item-header">
                <span class="dropdown-item-title">${item.displayName}</span>
                ${badgeHtml}
            </div>
            <div class="dropdown-item-meta">
                ${metaHtml}
            </div>
        `;

        el.addEventListener('click', () => {
            selectCategory(item);
        });

        return el;
    };

    const selectCategory = (item) => {
        categoryInput.value = item.displayName;
        closeDropdown();
        syncSale(item);

        if (item.isSingleShots) {
            activeExistingSet = null;
            if (autoCarriedModel !== null && modelInput.value === autoCarriedModel) {
                modelInput.value = '';
            }
            autoCarriedModel = null;
            if (autoCarriedTheme !== null && themeInput.value === autoCarriedTheme) {
                themeInput.value = '';
            }
            autoCarriedTheme = null;
            if (descInput) {
                descInput.disabled = false;
                descInput.placeholder = "e.g. Studio session with @model. Stylist: @stylist...";
            }
            if (existingSetBadge) existingSetBadge.classList.add('hidden');
            if (descLockedHint) descLockedHint.classList.add('hidden');
            if (archiveInput) archiveInput.checked = false;
            return;
        }

        activeExistingSet = item;

        // 1. Carry over Model Name if collection has one and it isn't "Unknown"
        const rawModel = (item.modelName || '').trim();
        if (rawModel && rawModel.toLowerCase() !== 'unknown') {
            modelInput.value = rawModel;
            autoCarriedModel = rawModel;
        } else {
            if (autoCarriedModel !== null && modelInput.value === autoCarriedModel) {
                modelInput.value = '';
            }
            autoCarriedModel = null;
        }

        // 2. Carry over Theme if collection has one and it isn't "none"
        const rawTheme = (item.theme || '').trim();
        if (rawTheme && rawTheme.toLowerCase() !== 'none') {
            themeInput.value = rawTheme;
            autoCarriedTheme = rawTheme;
        } else {
            if (autoCarriedTheme !== null && themeInput.value === autoCarriedTheme) {
                themeInput.value = '';
            }
            autoCarriedTheme = null;
        }

        // 3. Disable Description & Credits for existing collection
        if (descInput) {
            descInput.value = '';
            descInput.disabled = true;
            descInput.placeholder = "Description & credits are locked for existing photo sets.";
        }

        if (existingSetBadge) {
            const typeLabel = item.isArchived ? 'Archived' : 'Public';
            existingSetBadge.textContent = `✓ Existing ${typeLabel} Photo Set: ${item.displayName} (${item.metaLabel})`;
            existingSetBadge.classList.remove('hidden');
        }
        if (descLockedHint) {
            descLockedHint.classList.remove('hidden');
        }

        if (item.isArchived && archiveInput) {
            archiveInput.checked = true;
        } else if (!item.isArchived && archiveInput) {
            archiveInput.checked = false;
        }
    };

    const openCategoryDropdown = () => {
        if (!categoryDropdown) return;
        closeModelDropdown();
        closeThemeDropdown();
        renderDropdown(categoryInput ? categoryInput.value.trim() : '');
        categoryDropdown.classList.remove('hidden');
        if (categoryDropdownToggle) categoryDropdownToggle.classList.add('is-open');
        if (categoryGroup) categoryGroup.classList.add('is-open');
    };

    const closeCategoryDropdown = () => {
        if (!categoryDropdown) return;
        categoryDropdown.classList.add('hidden');
        if (categoryDropdownToggle) categoryDropdownToggle.classList.remove('is-open');
        if (categoryGroup) categoryGroup.classList.remove('is-open');
        activeDropdownIndex = -1;
    };

    const openDropdown = openCategoryDropdown;
    const closeDropdown = closeCategoryDropdown;

    if (categoryInput) {
        categoryInput.addEventListener('focus', () => {
            openDropdown();
        });

        categoryInput.addEventListener('click', () => {
            openDropdown();
        });

        categoryInput.addEventListener('input', () => {
            openDropdown();
            const val = categoryInput.value.trim();
            const matched = existingSetsMap.get(val.toLowerCase());
            if (!matched) syncSale(null);
            if (matched) {
                selectCategory(matched);
                // Keep dropdown open for further typing/viewing
                openDropdown();
            } else if (!val || val.toLowerCase() === 'single shots') {
                activeExistingSet = null;
                if (autoCarriedModel !== null && modelInput.value === autoCarriedModel) {
                    modelInput.value = '';
                }
                autoCarriedModel = null;
                if (autoCarriedTheme !== null && themeInput.value === autoCarriedTheme) {
                    themeInput.value = '';
                }
                autoCarriedTheme = null;
                if (descInput) {
                    descInput.disabled = false;
                    descInput.placeholder = "e.g. Studio session with @model. Stylist: @stylist...";
                }
                if (existingSetBadge) existingSetBadge.classList.add('hidden');
                if (descLockedHint) descLockedHint.classList.add('hidden');
            } else {
                // New photoshoot name
                activeExistingSet = null;
                if (autoCarriedModel !== null && modelInput.value === autoCarriedModel) {
                    modelInput.value = '';
                }
                autoCarriedModel = null;
                if (autoCarriedTheme !== null && themeInput.value === autoCarriedTheme) {
                    themeInput.value = '';
                }
                autoCarriedTheme = null;
                if (descInput) {
                    descInput.disabled = false;
                    descInput.placeholder = "e.g. Studio session with @model. Stylist: @stylist...";
                }
                if (existingSetBadge) existingSetBadge.classList.add('hidden');
                if (descLockedHint) descLockedHint.classList.add('hidden');
            }
        });

        categoryInput.addEventListener('keydown', (e) => {
            if (!categoryDropdown || categoryDropdown.classList.contains('hidden')) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    openDropdown();
                    e.preventDefault();
                }
                return;
            }

            const items = categoryDropdown.querySelectorAll('.dropdown-item');
            if (!items.length) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                activeDropdownIndex = (activeDropdownIndex + 1) % items.length;
                items.forEach((el, idx) => el.classList.toggle('is-active', idx === activeDropdownIndex));
                items[activeDropdownIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                activeDropdownIndex = (activeDropdownIndex - 1 + items.length) % items.length;
                items.forEach((el, idx) => el.classList.toggle('is-active', idx === activeDropdownIndex));
                items[activeDropdownIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                if (activeDropdownIndex >= 0 && items[activeDropdownIndex]) {
                    e.preventDefault();
                    items[activeDropdownIndex].click();
                } else {
                    closeDropdown();
                }
            } else if (e.key === 'Escape') {
                closeDropdown();
            }
        });
    }

    if (categoryDropdownToggle) {
        categoryDropdownToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (categoryDropdown.classList.contains('hidden')) {
                openDropdown();
                categoryInput.focus();
            } else {
                closeDropdown();
            }
        });
    }

    // ── Model Name Custom Dropdown ──
    const renderModelDropdown = (filterText = '') => {
        if (!modelDropdown) return;
        modelDropdown.innerHTML = '';
        activeModelDropdownIndex = -1;

        const editor = tagEditor(filterText);
        const filtered = allModels.filter(editor.matches);

        if (filtered.length > 0) {
            const header = document.createElement('div');
            header.className = 'dropdown-section-title';
            header.innerHTML = `<span>EXISTING MODELS (${filtered.length})</span>`;
            modelDropdown.appendChild(header);

            filtered.forEach(modelName => {
                const el = document.createElement('div');
                el.className = 'dropdown-item';
                el.setAttribute('tabindex', '0');
                el.innerHTML = `
                    <div class="dropdown-item-header">
                        <span class="dropdown-item-title"></span>
                        <span class="dropdown-tag-badge">Model</span>
                    </div>
                `;
                el.querySelector('.dropdown-item-title').textContent = modelName;
                el.addEventListener('click', () => {
                    modelInput.value = editor.pick(modelName);
                    closeModelDropdown();
                });
                modelDropdown.appendChild(el);
            });
        } else {
            const emptyEl = document.createElement('div');
            emptyEl.className = 'dropdown-empty-msg';
            emptyEl.textContent = filterText
                ? `No existing model matches "${filterText}". Type to add a new model.`
                : `No existing models found. Type to add a new model.`;
            modelDropdown.appendChild(emptyEl);
        }
    };

    const openModelDropdown = () => {
        if (!modelDropdown) return;
        closeCategoryDropdown();
        closeThemeDropdown();
        renderModelDropdown(modelInput ? modelInput.value.trim() : '');
        modelDropdown.classList.remove('hidden');
        if (modelDropdownToggle) modelDropdownToggle.classList.add('is-open');
        if (modelGroup) modelGroup.classList.add('is-open');
    };

    const closeModelDropdown = () => {
        if (!modelDropdown) return;
        modelDropdown.classList.add('hidden');
        if (modelDropdownToggle) modelDropdownToggle.classList.remove('is-open');
        if (modelGroup) modelGroup.classList.remove('is-open');
        activeModelDropdownIndex = -1;
    };

    if (modelInput) {
        modelInput.addEventListener('focus', () => {
            openModelDropdown();
        });

        modelInput.addEventListener('click', () => {
            openModelDropdown();
        });

        modelInput.addEventListener('input', () => {
            openModelDropdown();
        });

        modelInput.addEventListener('keydown', (e) => {
            if (!modelDropdown || modelDropdown.classList.contains('hidden')) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    openModelDropdown();
                    e.preventDefault();
                }
                return;
            }

            const items = modelDropdown.querySelectorAll('.dropdown-item');
            if (!items.length) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                activeModelDropdownIndex = (activeModelDropdownIndex + 1) % items.length;
                items.forEach((el, idx) => el.classList.toggle('is-active', idx === activeModelDropdownIndex));
                items[activeModelDropdownIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                activeModelDropdownIndex = (activeModelDropdownIndex - 1 + items.length) % items.length;
                items.forEach((el, idx) => el.classList.toggle('is-active', idx === activeModelDropdownIndex));
                items[activeModelDropdownIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                if (activeModelDropdownIndex >= 0 && items[activeModelDropdownIndex]) {
                    e.preventDefault();
                    items[activeModelDropdownIndex].click();
                } else {
                    closeModelDropdown();
                }
            } else if (e.key === 'Escape') {
                closeModelDropdown();
            }
        });
    }

    if (modelDropdownToggle) {
        modelDropdownToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (modelDropdown.classList.contains('hidden')) {
                openModelDropdown();
                modelInput.focus();
            } else {
                closeModelDropdown();
            }
        });
    }

    // ── Theme Custom Dropdown ──
    const renderThemeDropdown = (filterText = '') => {
        if (!themeDropdown) return;
        themeDropdown.innerHTML = '';
        activeThemeDropdownIndex = -1;

        const editor = tagEditor(filterText);
        const filtered = allThemes.filter(editor.matches);

        if (filtered.length > 0) {
            const header = document.createElement('div');
            header.className = 'dropdown-section-title';
            header.innerHTML = `<span>EXISTING THEMES (${filtered.length})</span>`;
            themeDropdown.appendChild(header);

            filtered.forEach(themeName => {
                const el = document.createElement('div');
                el.className = 'dropdown-item';
                el.setAttribute('tabindex', '0');
                el.innerHTML = `
                    <div class="dropdown-item-header">
                        <span class="dropdown-item-title"></span>
                        <span class="dropdown-tag-badge">Theme</span>
                    </div>
                `;
                el.querySelector('.dropdown-item-title').textContent = themeName;
                el.addEventListener('click', () => {
                    themeInput.value = editor.pick(themeName);
                    closeThemeDropdown();
                });
                themeDropdown.appendChild(el);
            });
        } else {
            const emptyEl = document.createElement('div');
            emptyEl.className = 'dropdown-empty-msg';
            emptyEl.textContent = filterText
                ? `No existing theme matches "${filterText}". Type to add a new theme.`
                : `No existing themes found. Type to add a new theme.`;
            themeDropdown.appendChild(emptyEl);
        }
    };

    const openThemeDropdown = () => {
        if (!themeDropdown) return;
        closeCategoryDropdown();
        closeModelDropdown();
        renderThemeDropdown(themeInput ? themeInput.value.trim() : '');
        themeDropdown.classList.remove('hidden');
        if (themeDropdownToggle) themeDropdownToggle.classList.add('is-open');
        if (themeGroup) themeGroup.classList.add('is-open');
    };

    const closeThemeDropdown = () => {
        if (!themeDropdown) return;
        themeDropdown.classList.add('hidden');
        if (themeDropdownToggle) themeDropdownToggle.classList.remove('is-open');
        if (themeGroup) themeGroup.classList.remove('is-open');
        activeThemeDropdownIndex = -1;
    };

    if (themeInput) {
        themeInput.addEventListener('focus', () => {
            openThemeDropdown();
        });

        themeInput.addEventListener('click', () => {
            openThemeDropdown();
        });

        themeInput.addEventListener('input', () => {
            openThemeDropdown();
        });

        themeInput.addEventListener('keydown', (e) => {
            if (!themeDropdown || themeDropdown.classList.contains('hidden')) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    openThemeDropdown();
                    e.preventDefault();
                }
                return;
            }

            const items = themeDropdown.querySelectorAll('.dropdown-item');
            if (!items.length) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                activeThemeDropdownIndex = (activeThemeDropdownIndex + 1) % items.length;
                items.forEach((el, idx) => el.classList.toggle('is-active', idx === activeThemeDropdownIndex));
                items[activeThemeDropdownIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                activeThemeDropdownIndex = (activeThemeDropdownIndex - 1 + items.length) % items.length;
                items.forEach((el, idx) => el.classList.toggle('is-active', idx === activeThemeDropdownIndex));
                items[activeThemeDropdownIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                if (activeThemeDropdownIndex >= 0 && items[activeThemeDropdownIndex]) {
                    e.preventDefault();
                    items[activeThemeDropdownIndex].click();
                } else {
                    closeThemeDropdown();
                }
            } else if (e.key === 'Escape') {
                closeThemeDropdown();
            }
        });
    }

    if (themeDropdownToggle) {
        themeDropdownToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (themeDropdown.classList.contains('hidden')) {
                openThemeDropdown();
                themeInput.focus();
            } else {
                closeThemeDropdown();
            }
        });
    }

    // Close on click outside
    document.addEventListener('click', (e) => {
        if (categoryGroup && !categoryGroup.contains(e.target)) {
            closeCategoryDropdown();
        }
        if (modelGroup && !modelGroup.contains(e.target)) {
            closeModelDropdown();
        }
        if (themeGroup && !themeGroup.contains(e.target)) {
            closeThemeDropdown();
        }
    });

    // --- Fetch Metadata (Photo Sets & Tags) ---
    const loadMetadata = async () => {
        try {
            existingSetsMap.clear();
            categoryIdMap.clear();
            allPhotoSets = [];

            const [setsSnap, tagsSnap] = await Promise.all([
                getDocs(collection(db, 'photo_sets')).catch(err => {
                    console.warn("Could not fetch photo_sets:", err);
                    return { empty: true, forEach: () => {} };
                }),
                getDoc(doc(db, 'metadata', 'tags')).catch(err => {
                    console.warn("Could not fetch metadata/tags:", err);
                    return { exists: () => false };
                })
            ]);

            const modelsSet = new Set();
            const themesSet = new Set();

            const knownSetIds = new Set();
            const rawPublic = [];
            const rawArchived = [];

            if (!setsSnap.empty) {
                setsSnap.forEach(setDoc => {
                    const data = setDoc.data() || {};
                    const id = setDoc.id;
                    knownSetIds.add(id);

                    const rawName = data.categoryName || id;
                    const displayName = (rawName && rawName.trim() !== '-') ? rawName.trim() : id;
                    const modelName = (data.modelName || '').trim();
                    const theme = (data.theme || '').trim();
                    const description = data.description || '';

                    if (modelName && modelName !== '/' && modelName.toLowerCase() !== 'unknown') {
                        modelsSet.add(modelName);
                    }
                    if (theme && theme.toLowerCase() !== 'none') {
                        themesSet.add(theme);
                    }

                    const archivedUrls = Array.isArray(data.archivedUrls) ? data.archivedUrls : (Array.isArray(data.archived_photos) ? data.archived_photos : []);
                    const allUrlsArchived = Array.isArray(data.urls) && data.urls.length > 0 && data.urls.every(u => archivedUrls.includes(u));
                    const isArchived = Boolean(data.archived === true || allUrlsArchived);

                    const themeDisplay = (theme && theme.toLowerCase() !== 'none') ? theme : 'None';
                    const modelDisplay = (modelName && modelName.toLowerCase() !== 'unknown') ? modelName : 'Unknown';
                    const metaLabel = `Theme: ${themeDisplay} | Model: ${modelDisplay}`;

                    const setObj = {
                        id,
                        categoryName: displayName,
                        displayName,
                        modelName,
                        theme,
                        description,
                        isArchived,
                        themeDisplay,
                        modelDisplay,
                        metaLabel,
                        sale: data.sale,
                        setCoverUrl: data.setCoverUrl || '',
                        persisted: true,
                        thumbUrls: data.thumbUrls || {},
                        aspectRatios: data.aspectRatios || {}
                    };

                    categoryIdMap.set(displayName, id);
                    existingSetsMap.set(displayName.toLowerCase(), setObj);
                    existingSetsMap.set(id.toLowerCase(), setObj);

                    if (isArchived) {
                        rawArchived.push(setObj);
                    } else {
                        rawPublic.push(setObj);
                    }
                });
            }

            // Also check metadata tags for any additional categories, models, and themes
            if (tagsSnap && tagsSnap.exists()) {
                const data = tagsSnap.data();

                if (Array.isArray(data.categories)) {
                    data.categories.forEach(cat => {
                        const name = (typeof cat === 'object' && cat !== null) ? cat.name : cat;
                        const id   = (typeof cat === 'object' && cat !== null) ? cat.id   : cat;
                        if (name && name !== 'Single Shots' && name !== '-' && !knownSetIds.has(id)) {
                            const displayName = name.trim();
                            if (!existingSetsMap.has(displayName.toLowerCase())) {
                                const setObj = {
                                    id: id || displayName,
                                    categoryName: displayName,
                                    displayName,
                                    modelName: '',
                                    theme: '',
                                    description: '',
                                    isArchived: false,
                                    themeDisplay: 'None',
                                    modelDisplay: 'Unknown',
                                    metaLabel: 'Theme: None | Model: Unknown'
                                };
                                categoryIdMap.set(displayName, id || displayName);
                                existingSetsMap.set(displayName.toLowerCase(), setObj);
                                rawPublic.push(setObj);
                            }
                        }
                    });
                }

                if (Array.isArray(data.models)) {
                    data.models.forEach(model => {
                        const m = (typeof model === 'string' ? model : '').trim();
                        if (m && m !== '/' && m.toLowerCase() !== 'unknown') {
                            modelsSet.add(m);
                        }
                    });
                }

                if (Array.isArray(data.themes)) {
                    data.themes.forEach(theme => {
                        const t = (typeof theme === 'string' ? theme : '').trim();
                        if (t && t.toLowerCase() !== 'none') {
                            themesSet.add(t);
                        }
                    });
                }
            }

            // Case-insensitive deduplication and alphabetical sorting
            const dedupeCi = (arr) => {
                const map = new Map();
                arr.forEach(item => {
                    const lower = item.toLowerCase();
                    if (!map.has(lower)) {
                        map.set(lower, item);
                    }
                });
                return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
            };

            allModels = dedupeCi(tags([...modelsSet]));
            allThemes = dedupeCi(tags([...themesSet]));

            // Sort alphabetically within each section
            rawPublic.sort((a, b) => a.displayName.localeCompare(b.displayName));
            rawArchived.sort((a, b) => a.displayName.localeCompare(b.displayName));

            allPhotoSets = [...rawPublic, ...rawArchived];

            // Render dropdown initial states
            renderDropdown(categoryInput ? categoryInput.value.trim() : '');
            renderModelDropdown(modelInput ? modelInput.value.trim() : '');
            renderThemeDropdown(themeInput ? themeInput.value.trim() : '');
        } catch (error) {
            console.error("Error loading metadata:", error);
        }
    };

    const updateMetadata = async (category, stableId, model, theme) => {
        try {
            const tagsRef = doc(db, 'metadata', 'tags');
            const tagsSnap = await getDoc(tagsRef);
            const updates = {};

            if (category && category !== 'Single Shots') {
                // Build the updated categories array, replacing or adding the {id, name} entry
                const existing = (tagsSnap.exists() && Array.isArray(tagsSnap.data().categories))
                    ? tagsSnap.data().categories
                    : [];
                const newEntry = { id: stableId, name: category };
                const alreadyPresent = existing.some(c =>
                    (typeof c === 'object' && c !== null && c.id === stableId) ||
                    (typeof c === 'string' && c === category)
                );
                if (!alreadyPresent) {
                    updates.categories = arrayUnion(newEntry);
                }
            }
            if (model && model.toLowerCase() !== 'unknown') {
                updates.models = arrayUnion(...tags(model));
            }
            if (theme && theme.toLowerCase() !== 'none') {
                updates.themes = arrayUnion(...tags(theme));
            }

            if (Object.keys(updates).length > 0) {
                await setDoc(tagsRef, updates, { merge: true });
            }
        } catch (error) {
            console.error("Error updating metadata:", error);
        }
    };

    // --- Firebase Authentication & Role Check ---
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            localStorage.setItem('zhukov_logged_in', 'true');
            try {
                const userRef = doc(db, 'users', user.uid);
                const userSnap = await getDoc(userRef);

                if (userSnap.exists() && userSnap.data().role === 'admin') {
                    retryPendingDeletes();
                    if (window.updateHeaderAuthState) window.updateHeaderAuthState(user, true);
                    authWarning.classList.add('hidden');
                    uploadSection.classList.remove('hidden');
                    loadMetadata();
                } else {
                    if (window.updateHeaderAuthState) window.updateHeaderAuthState(user, false);
                    authWarning.classList.remove('hidden');
                    authWarning.innerHTML = `
                        <h2>Access Denied</h2>
                        <p style="color: #ff6b6b; margin-top: 1rem;">You do not have administrator privileges to access this page.</p>
                    `;
                    uploadSection.classList.add('hidden');
                }
            } catch (error) {
                console.error("Error checking role:", error);
                if (window.updateHeaderAuthState) window.updateHeaderAuthState(user, false);
                authWarning.innerHTML = `<p style="color: #ff6b6b;">Error checking permissions.</p>`;
            }
        } else {
            localStorage.removeItem('zhukov_logged_in');
            if (window.updateHeaderAuthState) window.updateHeaderAuthState(null, false);
            authWarning.classList.remove('hidden');
            uploadSection.classList.add('hidden');
        }
    });

    // Delegated click listeners for header auth buttons
    document.addEventListener('click', (e) => {
        const loginTarget = e.target.closest('#login-btn-header');
        if (loginTarget) {
            localStorage.setItem('zhukov_logged_in', 'true');
            signInWithPopup(auth, provider).catch(console.error);
        }

        const logoutTarget = e.target.closest('#logout-btn');
        if (logoutTarget) {
            localStorage.removeItem('zhukov_logged_in');
            signOut(auth).catch(console.error);
        }
    });

    // --- Image Processing (Resize & WebP via Native createImageBitmap / ObjectURL) ---
    let sharedCanvas = null;

    const processImage = async (file, locked) => {
        const MAX_DIMENSION = 1920;
        const MAX_THUMB_DIMENSION = 720;
        const MAX_THUMB_DIMENSION_HORIZONTAL = 960;

        const renderToBlob = async (source, srcWidth, srcHeight, maxDim, quality) => {
            let width = srcWidth;
            let height = srcHeight;

            if (width > height) {
                if (width > maxDim) {
                    height = Math.round(height * (maxDim / width));
                    width = maxDim;
                }
            } else {
                if (height > maxDim) {
                    width = Math.round(width * (maxDim / height));
                    height = maxDim;
                }
            }

            if (!sharedCanvas) {
                sharedCanvas = document.createElement('canvas');
            }
            sharedCanvas.width = width;
            sharedCanvas.height = height;

            const ctx = sharedCanvas.getContext('2d', { willReadFrequently: false });
            // Fill white background to prevent transparent alpha void
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(source, 0, 0, width, height);

            const blob = await new Promise((resolve, reject) => {
                sharedCanvas.toBlob((b) => {
                    if (b) resolve(b);
                    else reject(new Error('Canvas toBlob failed'));
                }, 'image/webp', quality);
            });

            // Purge canvas backing buffer immediately to reclaim GPU VRAM
            sharedCanvas.width = 0;
            sharedCanvas.height = 0;

            return blob;
        };

        const generateBlobs = async (source, srcWidth, srcHeight) => {
            const ratio = Math.round((srcWidth / srcHeight) * 10000) / 10000;
            const fullBlob = await renderToBlob(source, srcWidth, srcHeight, MAX_DIMENSION, 0.85);
            const thumbMaxDim = (srcWidth > srcHeight) ? MAX_THUMB_DIMENSION_HORIZONTAL : MAX_THUMB_DIMENSION;
            const thumbBlob = await renderToBlob(source, srcWidth, srcHeight, thumbMaxDim, 0.80);
            const view = await renderToBlob(source, srcWidth, srcHeight, 1280, 0.79);
            let sample = '';
            {
                const tiny = document.createElement('canvas');
                tiny.width = tiny.height = 8;
                const ctx = tiny.getContext('2d');
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(source, 0, 0, 8, 8);
                const rgba = ctx.getImageData(0, 0, 8, 8).data;
                for (let i = 0; i < rgba.length; i++) {
                    if (i % 4 !== 3) sample += rgba[i].toString(16).padStart(2, '0');
                }
            }
            return { fullBlob, thumbBlob, view, sample, aspectRatio: ratio };
        };

        // Strategy 1: Native createImageBitmap (off-main-thread decode, EXIF orientation aware, zero base64 memory overhead)
        if (typeof window.createImageBitmap === 'function') {
            try {
                const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
                try {
                    const res = await generateBlobs(bmp, bmp.width, bmp.height);
                    if (res.fullBlob && (res.fullBlob.size > 12000 || file.size < 50000)) {
                        return res;
                    }
                    console.warn(`createImageBitmap produced unexpectedly small blob (${res.fullBlob ? res.fullBlob.size : 0} bytes). Retrying via Image element...`);
                } finally {
                    bmp.close();
                }
            } catch (bmpErr) {
                console.warn('createImageBitmap failed, falling back to HTMLImageElement:', bmpErr);
            }
        }

        // Strategy 2: HTMLImageElement with ObjectURL and explicit decode()
        const objectUrl = URL.createObjectURL(file);
        try {
            const img = new Image();
            img.src = objectUrl;
            if (typeof img.decode === 'function') {
                await img.decode();
            } else {
                await new Promise((resolve, reject) => {
                    img.onload = resolve;
                    img.onerror = reject;
                });
            }

            return await generateBlobs(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
        } finally {
            URL.revokeObjectURL(objectUrl);
        }
    };

    // --- Upload UI Interactions ---

    const handleFiles = (files) => {
        if (uploading) return;
        const validFiles = Array.from(files).filter(file => file.type.startsWith('image/'));

        if (validFiles.length === 0) {
            statusMsg.innerHTML = '<span class="error">Please select valid image files.</span>';
            return;
        }

        if (adultInput.checked) for (const file of validFiles) adultFiles.add(file);
        selectedFiles = [...selectedFiles, ...validFiles];

        // Render thumbnails safely with Object URLs (instant, zero RAM base64 bloat)
        clearThumbnails();
        dropZone.querySelector('p').style.display = 'none';

        selectedFiles.forEach((file) => {
            const objUrl = URL.createObjectURL(file);
            previewObjectUrls.push(objUrl);
            const img = document.createElement('img');
            img.src = objUrl;
            img.alt = file.name;
            const tile = document.createElement('figure');
            tile.className = 'upload-preview';
            const label = document.createElement('label');
            label.className = 'upload-choice';
            const choice = document.createElement('input');
            choice.type = 'checkbox';
            choice.setAttribute('aria-label', tr('Show for free') + ' ' + file.name);
            choice.addEventListener('change', () => {
                if (choice.checked) freeFiles.add(file);
                else freeFiles.delete(file);
                refreshSale();
            });
            label.append(choice, document.createElement('span'));
            const rating = document.createElement('label');
            rating.className = 'upload-rating';
            const adult = document.createElement('input');
            adult.type = 'checkbox';
            adult.setAttribute('aria-label', '18+ ' + file.name);
            adult.onchange = () => {
                if (adult.checked) {
                    freeFiles.delete(file);
                    adultFiles.add(file);
                } else adultFiles.delete(file);
                refreshSale();
            };
            rating.append(adult, '18+');
            tile.append(img, label, rating);
            previewContainer.appendChild(tile);
        });

        refreshSale();
        uploadBtn.disabled = false;
        statusMsg.innerHTML = '';
    };

    dropZone.addEventListener('click', (e) => {
        // Prevent click if clicking on thumbnails
        if (!uploading && !e.target.closest('.upload-preview, input')) imageInput.click();
    });

    imageInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) handleFiles(e.target.files);
    });

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
    });

    // --- Upload Logic ---
    uploadBtn.addEventListener('click', async () => {
        if (uploading || selectedFiles.length === 0) return;

        const rawCategory = categoryInput.value.trim();
        const categoryVal = !rawCategory || rawCategory.toLowerCase() === 'single shots' ? 'Single Shots' : rawCategory;
        let category = categoryVal;
        let stableDocId = null;
        let isNewSet = true;
        let targetSet = activeExistingSet;

        if (categoryVal === 'Single Shots') {
            isNewSet = false;
            stableDocId = null;
            category = 'Single Shots';
        } else {
            if (!targetSet) {
                const cleanName = categoryVal.replace(/\s*\([^)]*\)$/, '').trim().toLowerCase();
                targetSet = existingSetsMap.get(categoryVal.toLowerCase()) || existingSetsMap.get(cleanName);
            }

            if (targetSet) {
                isNewSet = false;
                category = targetSet.displayName || targetSet.categoryName;
                stableDocId = targetSet.id;
                isNewSet = !targetSet.persisted;
            } else {
                isNewSet = true;
                stableDocId = categoryIdMap.get(categoryVal) || (Date.now().toString(36) + Math.random().toString(36).substring(2, 6));
            }
        }

        const modelName = tags(modelInput.value).join(' & ');
        const theme = tags(themeInput.value).join(' & ');
        const description = descInput ? descInput.value.trim() : '';
        const isAdult = adultFiles.size > 0;
        const isArchived = archiveInput ? Boolean(archiveInput.checked) : false;
        const date = new Date().toISOString();

        const coverFile = stableDocId && !coverField.hidden ? cover.file : null;
        const isPaid = paid.checked;
        const pricing = prices(Math.round(price.valueAsNumber * 100),
            discount.value ? Math.round(discount.valueAsNumber * 100) : null);
        const amount = pricing?.price;
        const invalid = message => { statusMsg.textContent = message; };
        if (coverFile && isPaid && selectedFiles.some(file => !freeFiles.has(file) &&
            file.name === coverFile.name && file.size === coverFile.size && file.lastModified === coverFile.lastModified))
            return invalid(tr('Choose a different public cover. This photo is locked.'));
        if (isAdult && (!isPaid || [...adultFiles].some(file => freeFiles.has(file))))
            return invalid(tr('Adult photos must stay paid.'));
        if (isPaid && (!stableDocId || /^moodboard_images$/i.test(stableDocId)))
            return invalid(tr('Enter a collection name to sell photos.'));
        if (isPaid && discount.value && (!pricing || !discount.checkValidity()))
            return invalid(tr('The sale price must be lower than the regular price.'));
        if (isPaid && (!price.checkValidity() || !pricing || !discount.checkValidity()))
            return invalid(tr('Enter a valid collection price.'));
        if (isPaid && !targetSet?.sale && freeFiles.size === selectedFiles.length)
            return invalid(tr('Keep at least one photo locked or turn off paid collection.'));
        if (targetSet?.sale && (!isPaid || amount !== targetSet.sale.price))
            return invalid(tr('Select the existing paid collection again.'));
        const sale = targetSet?.sale ? { ...targetSet.sale, adult: !!targetSet.sale.adult || isAdult } : (isPaid ? { id: crypto.randomUUID(), ...pricing, currency: 'EUR', adult: isAdult } : null);
        const group = sale?.id || crypto.randomUUID();
        const batch = selectedFiles.map(file => ({ file, adult: adultFiles.has(file), locked: isPaid && !freeFiles.has(file) }));
        uploading = true;
        uploadSection.inert = true;
        uploadBtn.disabled = true;

        try {
            const uploadedItems = [];
            const workerUrl = CLOUDFLARE_WORKER_URL;

            if (!auth.currentUser) {
                throw new Error("You must be signed in as an administrator to upload images.");
            }
            const api = workerUrl + '/collections/v1/';
            const config = await fetch(api + 'config', { cache: 'no-store' }).then(r => r.ok ? r.json() : null);
            if (config?.version !== 'personal-v1') throw new Error(tr('Private storage is unavailable. No files were sent.'));
            if (isPaid && !isArchived && !targetSet?.isArchived && !config.payments)
                throw new Error(tr('Checkout is not connected. Save paid photos in the archive for now.'));
            const verifyTarget = current => {
                if (coverFile) checkCoverChange(current.data(), targetSet?.setCoverUrl);
                const expected = targetSet?.sale;
                const actual = current.data()?.sale;
                if ((isNewSet && current.exists()) || (targetSet?.persisted && !current.exists()) ||
                    actual?.id !== expected?.id || actual?.price !== expected?.price ||
                    actual?.regularPrice !== expected?.regularPrice ||
                    actual?.currency !== expected?.currency || actual?.adult !== expected?.adult ||
                    (actual && (actual.currency !== 'EUR' || actual.price !== amount))) {
                    throw new Error(tr('The collection changed. Reload before uploading.'));
                }
            };
            if (stableDocId) {
                verifyTarget(await getDoc(doc(db, 'photo_sets', stableDocId)));
            }

            let coverUrl;
            if (coverFile) {
                statusMsg.textContent = tr('Uploading cover…');
                coverUrl = await uploadCover(coverFile, stableDocId);
            }

            // Process and Upload Sequentially
            for (let i = 0; i < selectedFiles.length; i++) {
                statusMsg.innerHTML = `<span style="color: #60a5fa;">Processing & Uploading ${i + 1} of ${selectedFiles.length}...</span>`;

                // 1. Process Image to Full WebP & Thumbnail WebP
                const { file, locked, adult } = batch[i];
                const processed = await processImage(file, locked);
                const { fullBlob, thumbBlob, aspectRatio } = processed;

                if (!fullBlob || fullBlob.size === 0) {
                    throw new Error(`Failed to process image ${i + 1} (empty output)`);
                }

                // Safety validation
                if (fullBlob.size < 12000 && selectedFiles[i].size > 50000) {
                    throw new Error(`Image ${i + 1} (${selectedFiles[i].name}) failed rendering to canvas (output size ${fullBlob.size} bytes). Upload aborted to prevent blank images.`);
                }

                // Never send a master to the legacy upload endpoint.
                const singleRef = stableDocId ? null : doc(collection(db, 'single_shots'));
                const form = new FormData();
                form.append('master', fullBlob, 'master.webp');
                form.append('view', processed.view, 'view.webp');
                form.append('thumb', thumbBlob, 'thumb.webp');
                form.set('visibility', locked ? 'paid' : 'free');
                form.set('group', group);
                form.set('adult', String(adult));
                form.set('setId', stableDocId || singleRef.id);
                form.set('single', String(!!singleRef));
                form.set('sample', processed.sample);
                form.set('ratio', String(aspectRatio));
                const response = await fetch(api + 'upload', {
                    method: 'POST', body: form, redirect: 'error',
                    headers: { Authorization: 'Bearer ' + await auth.currentUser.getIdToken() }
                });
                if (!response.ok) throw new Error(tr('Private upload failed.'));
                const { url, thumbUrl } = await response.json();
                const expected = api + (locked ? 'paid/' : 'free/') + group + '/';
                if (!url?.startsWith(expected) || thumbUrl !== url.replace(/\.webp$/, '_thumb.webp'))
                    throw new Error(tr('Invalid preview address.'));
                uploadedItems.push({ url, thumbUrl, aspectRatio, locked, adult, singleRef });

                // Small yield to let browser run GC and event loop
                await new Promise(r => setTimeout(r, 40));
            }

            statusMsg.innerHTML = `<span style="color: #60a5fa;">Saving references to Firebase...</span>`;

            const uploadedUrls = uploadedItems.map(item => item.url);

            // 3. Save to Firestore
            if (category === 'Single Shots') {
                for (let j = 0; j < uploadedItems.length; j++) {
                    statusMsg.innerHTML = `<span style="color: #60a5fa;">Saving reference ${j + 1} of ${uploadedItems.length} to database...</span>`;
                    await setDoc(uploadedItems[j].singleRef, {
                        url: uploadedItems[j].url,
                        thumbUrl: uploadedItems[j].thumbUrl,
                        aspectRatio: uploadedItems[j].aspectRatio,
                        modelName, theme, description, date,
                        isAdult: isAdult,
                        archived: isArchived,
                        uploadedAt: date,
                        uploadedBy: auth.currentUser.uid
                    });
                }

                // Prepend newly uploaded URLs to single_shots_order setting so they are placed at the top of the gallery
                try {
                    const orderRef = doc(db, 'settings', 'single_shots_order');
                    const orderSnap = await getDoc(orderRef).catch(() => null);
                    if (orderSnap && orderSnap.exists()) {
                        const currentOrder = Array.isArray(orderSnap.data().order) ? orderSnap.data().order : [];
                        const newOrder = [...uploadedUrls, ...currentOrder.filter(u => !uploadedUrls.includes(u))];
                        await saveOrder({ order: newOrder });
                    } else {
                        await saveOrder({ order: uploadedUrls });
                    }
                } catch (orderErr) {
                    console.warn("Could not update single_shots_order on upload:", orderErr);
                }
            } else {
                // Use the stable document ID (immutable; survives category renames)
                const photoSetRef = doc(db, 'photo_sets', stableDocId);

                // Build thumbnail and aspect ratio maps
                const thumbMap = {};
                const ratioMap = {};
                uploadedItems.forEach(item => {
                    if (item.thumbUrl) thumbMap[item.url] = item.thumbUrl;
                    if (typeof item.aspectRatio === 'number') ratioMap[item.url] = item.aspectRatio;
                });

                // In photo sets, galleries display images using rawUrls.reverse() (newest to oldest).
                // Reversing the uploaded batch before arrayUnion ensures that the first uploaded
                // image is placed at index 0 (the top of the gallery), followed by subsequent images.
                const reversedBatch = [...uploadedUrls].reverse();

                // 1. Save base photoshoot metadata
                const baseData = {
                    categoryName: category,
                    uploadedAt: date,
                    uploadedBy: auth.currentUser.uid,
                    thumbUrls: thumbMap,
                    aspectRatios: ratioMap
                };

                // Model resolution: carry over / preserve
                let finalModel = '';
                if (modelName && modelName.toLowerCase() !== 'unknown') {
                    finalModel = modelName;
                } else if (targetSet && targetSet.modelName && targetSet.modelName.toLowerCase() !== 'unknown') {
                    finalModel = targetSet.modelName;
                }
                if (finalModel) {
                    baseData.modelName = finalModel;
                }

                // Theme resolution: carry over / preserve
                let finalTheme = '';
                if (theme && theme.toLowerCase() !== 'none') {
                    finalTheme = theme;
                } else if (targetSet && targetSet.theme && targetSet.theme.toLowerCase() !== 'none') {
                    finalTheme = targetSet.theme;
                }
                if (finalTheme) {
                    baseData.theme = finalTheme;
                }

                if (sale) baseData.sale = sale;
                if (coverUrl) baseData.setCoverUrl = coverUrl;

                if (isNewSet) {
                    baseData.date = date;
                    baseData.archived = isArchived;
                    if (description) {
                        baseData.description = description;
                    }
                }
                // IMPORTANT: For existing sets (isNewSet === false), baseData.description is NEVER set!
                // This ensures Description & Credits are never updated or overwritten for existing collections!

                // Commit the ACL, preview maps and photos together. Never replace
                // another upload's sale ID or leave a partially priced gallery.
                baseData.urls = arrayUnion(...reversedBatch);
                const adultUrls = uploadedItems.filter(i => i.adult && i.locked).map(i => i.url);
                if (adultUrls.length) baseData.adultUrls = arrayUnion(...adultUrls);
                if (isArchived && !isNewSet) baseData.archivedUrls = arrayUnion(...reversedBatch);
                const previous = await runTransaction(db, async tx => {
                    const snap = await tx.get(photoSetRef);
                    verifyTarget(snap);
                    tx.set(photoSetRef, baseData, { merge: true });
                    return snap.data();
                });
                if (coverUrl && previous) retireCover(previous.setCoverUrl, coverUrl, previous.urls).catch(console.warn);
            }

            // 4. Update metadata tags
            await updateMetadata(category, stableDocId, modelName, theme);

            // Invalidate cached photoshoots so fresh uploads appear immediately
            invalidateCache('photoshoots');
            invalidateCache('gallery');
            invalidateCache('archived');

            // Success!
            statusMsg.innerHTML = '<span class="success">All photos successfully uploaded and saved!</span>';

            // Reset form
            setTimeout(() => {
                selectedFiles = [];
                freeFiles.clear();
                adultFiles.clear();
                imageInput.value = '';
                paid.checked = false;
                price.value = discount.value = '';
                clearThumbnails();
                categoryInput.value = '';
                cover.reset();
                syncSale(null);
                uploading = uploadSection.inert = false;
                dropZone.querySelector('p').style.display = 'block';
                uploadBtn.disabled = true;
                uploadBtn.innerText = 'Upload Photo';
                statusMsg.innerHTML = '';
                modelInput.value = '';
                themeInput.value = '';
                activeExistingSet = null;
                autoCarriedModel = null;
                autoCarriedTheme = null;
                closeCategoryDropdown();
                closeModelDropdown();
                closeThemeDropdown();
                if (descInput) {
                    descInput.value = '';
                    descInput.disabled = false;
                    descInput.placeholder = "e.g. Studio session with @model. Stylist: @stylist...";
                }
                if (existingSetBadge) existingSetBadge.classList.add('hidden');
                if (descLockedHint) descLockedHint.classList.add('hidden');
                if (adultInput) adultInput.checked = false;
                if (archiveInput) archiveInput.checked = false;
                loadMetadata();
            }, 3000);

        } catch (error) {
            console.error("Upload error:", error);
            statusMsg.textContent = error.message;
            uploading = uploadSection.inert = false;
            uploadBtn.disabled = false;
            uploadBtn.innerText = 'Retry Upload';
        }
    });
});

