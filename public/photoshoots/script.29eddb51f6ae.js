import { createFlowSelection, setPhotoSource } from "/media-access.d263612a8894.js?v=5";
import { setCards, setSkeletons } from "/photoshoots/set-cards.fefbaf6cb10b.js?v=1";
import { freeFirst } from "../collection-shop.js?v=3";
import { galleryDocuments, readOrder, positions } from "../gallery-data.js?v=1";
import { attachTiltEffect } from "../photo-tilt.js";
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, getDoc, setDoc, collection, getDocs, deleteDoc, updateDoc, arrayRemove, query, where } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "../firebase-config.js";
import { getCachedData, setCachedData, invalidateCache, isDataEqual, registerSiteServiceWorker } from "../site-cache.js";
import { getRatio, setRatio } from "./image-ratios.js";
import { setupCollection } from "/photoshoots/collection.a82c11ab6c6e.js?v=5";
import { createMasonry } from "./masonry.js";
import { deleteFromCloudflare } from "../cloudflare-storage.js";
import { deletePhotoshootSet, cleanupOrphanedMetadata } from "./delete-set-helper.js?v=2";

// --- CONFIGURATION ---
// Change this number to control how many images per photoshoot set are shown in Flow Mode:
const FLOW_VIEW_IMAGES_PER_SET = 9;
// Change this number to control the maximum columns in Flow Mode (default: 5):
const FLOW_VIEW_MAX_COLUMNS = 5;

// Initialize Firebase Auth
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

document.addEventListener('DOMContentLoaded', async () => {
    registerSiteServiceWorker();


    // Gallery, View Switcher & Sort UI
    const sortSelect = document.getElementById('sort-select');
    const sortOrderBtn = document.getElementById('sort-order-btn');
    const categoriesContainer = document.getElementById('categories-container');
    const flowContainer = document.getElementById('flow-container');
    const noResults = document.getElementById('no-results');

    // View state: 'flow' is default
    let currentView;

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxSetName = document.getElementById('lightbox-set-name');
    const lightboxActions = document.getElementById('lightbox-actions');
    const lightboxViewSetBtn = document.getElementById('lightbox-view-set-btn');
    const closeBtn = document.querySelector('#lightbox-close, .lightbox .close, .close');

    // Data store
    let categoriesData = [];
    let photoModelMap = new Map();
    let photoThumbMap = new Map();
    // Only the current account's verified role can select the admin cache.
    let isAdmin = false;
    let showArchived = false; // "dont show is default"
    let hasInitialLoadStarted = false;

    // Fast robust thumbnail resolution helper
    const getThumbnailUrl = (url, cat = null) => {
        if (!url || typeof url !== 'string') return url || '';
        if (photoThumbMap.has(url)) return photoThumbMap.get(url);
        if (cat && cat.thumbUrls && cat.thumbUrls[url]) return cat.thumbUrls[url];
        for (let i = 0; i < categoriesData.length; i++) {
            const c = categoriesData[i];
            if (c.thumbUrls && c.thumbUrls[url]) {
                photoThumbMap.set(url, c.thumbUrls[url]);
                return c.thumbUrls[url];
            }
        }
        if (url.endsWith('.webp') && !url.endsWith('_thumb.webp')) {
            const derived = url.replace(/\.webp$/, '_thumb.webp');
            photoThumbMap.set(url, derived);
            return derived;
        }
        return url;
    };

    // Admin Archived Toggle UI
    const adminArchivedSlot = document.getElementById('admin-archived-toggle-slot');
    const adminArchivedToggleBtn = document.getElementById('admin-archived-toggle-btn');
    if (adminArchivedSlot && isAdmin) {
        adminArchivedSlot.style.display = 'inline-flex';
    }

    // --- Firebase Authentication Logic ---
    onAuthStateChanged(auth, async (user) => {
        let newIsAdmin = false;
        if (user) {
            localStorage.setItem('zhukov_logged_in', 'true');
            try {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                newIsAdmin = userDoc.exists() && userDoc.data().role === 'admin';
            } catch (error) {
                console.error("Auth check error:", error);
                newIsAdmin = false;
            }
        } else {
            localStorage.removeItem('zhukov_logged_in');
            newIsAdmin = false;
        }

        if (auth.currentUser !== user) return;
        if (newIsAdmin) {
            localStorage.setItem('zhukov_is_admin', 'true');
        } else {
            localStorage.removeItem('zhukov_is_admin');
        }

        const adminChanged = (isAdmin !== newIsAdmin);
        isAdmin = newIsAdmin;

        if (adminArchivedSlot) {
            adminArchivedSlot.style.display = isAdmin ? 'inline-flex' : 'none';
        }
        if (!isAdmin) {
            showArchived = false;
            if (adminArchivedToggleBtn) {
                adminArchivedToggleBtn.classList.remove('is-active');
                adminArchivedToggleBtn.setAttribute('aria-checked', 'false');
                adminArchivedToggleBtn.title = 'Show archived images (Currently hidden)';
            }
        }

        if (window.updateHeaderAuthState) {
            window.updateHeaderAuthState(user, isAdmin);
        }

        // Only reload if admin permission actually changed or initial load has not yet started
        if (adminChanged) {
            renderFlowView(null);
            await loadPhotos();
        } else if (!hasInitialLoadStarted) {
            await runInitialLoad();
        }
    });

    // Delegated click listeners for header auth buttons
    document.addEventListener('click', (e) => {
        const loginTarget = e.target.closest('#login-btn-header');
        if (loginTarget) {
            localStorage.setItem('zhukov_logged_in', 'true');
            signInWithPopup(auth, provider).catch(error => console.error(error));
        }

        const logoutTarget = e.target.closest('#logout-btn');
        if (logoutTarget) {
            localStorage.removeItem('zhukov_logged_in');
            signOut(auth).catch(error => console.error(error));
        }
    });

    // --- Editorial Fine-Art Lightbox Logic ---
    let lastLightboxOpenTime = 0;
    let isLightboxHistoryActive = false;
    let isHandlingHistoryBack = false;

    // Reset any stale lightbox state if page was restored/reloaded with state active
    if (window.history && window.history.state && window.history.state.zhukovLightbox) {
        try {
            window.history.replaceState(null, '', window.location.href);
        } catch (e) { }
    }

    const openLightbox = (imgElement, setName = 'PHOTOSHOOT', categoryId = null, modelName = null) => {
        if (!lightbox || !lightboxImg) return;
        lastLightboxOpenTime = Date.now();
        document.body.classList.add('lightbox-open');

        // Manage browser history for phone back action / gesture
        if (!isLightboxHistoryActive) {
            try {
                history.pushState({ zhukovLightbox: true }, '', window.location.href);
                isLightboxHistoryActive = true;
            } catch (e) { }
        }

        const targetSrc = imgElement.dataset.fullUrl || imgElement.dataset.src || imgElement.src;
        lightboxImg.toggleAttribute('data-flow', currentView === 'flow');
        lightboxImg.dataset.collection = categoryId || '';
        setPhotoSource(lightboxImg, targetSrc);

        const rawModel = (modelName || imgElement.dataset.model || photoModelMap.get(targetSrc) || '').trim();
        const validModel = (rawModel && rawModel.toLowerCase() !== 'unknown' && rawModel.toLowerCase() !== 'mixed' && rawModel !== '/') ? rawModel : '';

        if (lightboxSetName) {
            lightboxSetName.innerHTML = '';
            const setDisplay = (setName || (categoryId === 'single-shots' ? 'SINGLE SHOTS' : 'PHOTOSHOOT')).toUpperCase();

            if (categoryId) {
                const link = document.createElement('a');
                link.className = 'lightbox-set-name-link';
                link.href = `/photoshoots/gallery.html?id=${encodeURIComponent(categoryId)}`;
                link.textContent = setDisplay;
                link.title = `View full ${setName || 'photoshoot'} editorial`;
                link.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (isLightboxHistoryActive) {
                        try {
                            history.replaceState(null, '', window.location.href);
                            isLightboxHistoryActive = false;
                        } catch (err) { }
                    }
                });
                lightboxSetName.appendChild(link);
            } else {
                const span = document.createElement('span');
                span.textContent = setDisplay;
                lightboxSetName.appendChild(span);
            }

            if (validModel) {
                const sep = document.createElement('span');
                sep.className = 'lightbox-meta-sep';
                sep.textContent = ' • ';
                sep.style.opacity = '0.5';
                sep.style.margin = '0 0.35rem';

                const modelSpan = document.createElement('span');
                modelSpan.className = 'lightbox-photo-model';
                modelSpan.textContent = validModel.toUpperCase();

                lightboxSetName.appendChild(sep);
                lightboxSetName.appendChild(modelSpan);
            }
        }

        // View Set Button under the image
        if (lightboxActions && lightboxViewSetBtn) {
            if (categoryId) {
                const targetCat = categoriesData.find(c => c.categoryId === categoryId);
                const count = (targetCat && Array.isArray(targetCat.urls)) ? targetCat.urls.length : 0;
                const setDisplayName = targetCat ? (targetCat.categoryName || setName) : setName;

                const btnText = lightboxViewSetBtn.querySelector('.btn-text');
                const label = count > 1 ? `VIEW SET (${count} PHOTOS)` : 'VIEW FULL SET';
                if (btnText) {
                    btnText.textContent = label;
                } else {
                    lightboxViewSetBtn.textContent = label;
                }

                lightboxViewSetBtn.href = `/photoshoots/gallery.html?id=${encodeURIComponent(categoryId)}`;
                lightboxViewSetBtn.title = `View full ${setDisplayName} editorial`;
                lightboxActions.style.display = 'flex';
            } else {
                lightboxActions.style.display = 'none';
            }
        }

        lightbox.style.display = 'flex';
        requestAnimationFrame(() => {
            lightbox.classList.add('show');
        });
    };

    const closeLightbox = (force = false, fromPopstate = false) => {
        if (!lightbox) return;
        if (!force && Date.now() - lastLightboxOpenTime < 350) return;

        // If closed via UI action (close button, backdrop tap, Escape key) rather than browser popstate,
        // pop the history entry we pushed so browser history remains clean.
        if (!fromPopstate && isLightboxHistoryActive) {
            isLightboxHistoryActive = false;
            isHandlingHistoryBack = true;
            try {
                history.back();
            } catch (e) {
                isHandlingHistoryBack = false;
            }
        } else {
            isLightboxHistoryActive = false;
        }

        lightbox.classList.remove('show');
        document.body.classList.remove('lightbox-open');

        setTimeout(() => {
            lightbox.style.display = 'none';
            if (lightboxImg) setPhotoSource(lightboxImg, '');
            if (lightboxSetName) lightboxSetName.textContent = 'PHOTOSHOOT';
            if (lightboxActions) lightboxActions.style.display = 'none';
        }, 300);
    };

    lightboxImg?.addEventListener('media-unavailable', () => closeLightbox(true));

    if (lightboxActions) {
        lightboxActions.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }

    if (lightboxViewSetBtn) {
        lightboxViewSetBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isLightboxHistoryActive) {
                try {
                    history.replaceState(null, '', window.location.href);
                    isLightboxHistoryActive = false;
                } catch (err) { }
            }
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeLightbox(true);
        });
    }

    if (lightbox) {
        lightbox.addEventListener('click', (e) => {
            closeLightbox();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (lightbox && e.key === 'Escape' && lightbox.classList.contains('show')) {
            closeLightbox(true);
        }
    });

    window.addEventListener('popstate', (e) => {
        if (isHandlingHistoryBack) {
            isHandlingHistoryBack = false;
            return;
        }
        if (lightbox && (lightbox.classList.contains('show') || isLightboxHistoryActive)) {
            closeLightbox(true, true);
        }
    });

    // --- Deterministic Category Sorting Helper ---
    const sortCategoryArray = (arr) => {
        if (!Array.isArray(arr) || arr.length === 0) return arr;
        const sortBy = sortSelect ? sortSelect.value : 'date';
        const sortOrder = sortOrderBtn ? sortOrderBtn.getAttribute('data-order') : 'desc';

        arr.sort((a, b) => {
            if (sortBy === 'date') {
                const dateA = new Date(a.date || 0).getTime();
                const dateB = new Date(b.date || 0).getTime();
                if (dateA !== dateB) {
                    return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
                }
            } else {
                let valA = (a[sortBy === 'category' ? 'categoryName' : (sortBy === 'model' ? 'modelName' : sortBy)] || '').toLowerCase();
                let valB = (b[sortBy === 'category' ? 'categoryName' : (sortBy === 'model' ? 'modelName' : sortBy)] || '').toLowerCase();

                if (valA !== valB) {
                    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
                    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
                }
            }
            // Deterministic secondary sort by categoryId
            return String(a.categoryId || '').localeCompare(String(b.categoryId || ''));
        });
        return arr;
    };

    // --- Fetch Data ---
    let loadPhotosReqId = 0;
    let initialLoadPromise = null;

    const runInitialLoad = () => {
        if (!initialLoadPromise) {
            hasInitialLoadStarted = true;
            initialLoadPromise = loadPhotos();
        }
        return initialLoadPromise;
    };

    const loadPhotos = async () => {
        const currentReqId = ++loadPhotosReqId;
        const cacheKey = `photoshoots_list_v2_admin_${isAdmin}_archived_${isAdmin ? showArchived : false}`;

        // 1. Instant SWR Render from Local Memory / Storage
        const cached = getCachedData(cacheKey);
        if (cached && Array.isArray(cached) && cached.length > 0) {
            categoriesData = sortCategoryArray([...cached]);
            categoriesData.forEach(cat => {
                if (cat.thumbUrls && typeof cat.thumbUrls === 'object') {
                    Object.entries(cat.thumbUrls).forEach(([u, t]) => {
                        if (t) photoThumbMap.set(u, t);
                    });
                }
            });
            renderCurrentView();
        } else {
            // Show skeleton loading state only on cold / un-cached load
            showSkeletonLoading();
        }

        try {
            const loadedCategories = [];

            // Independent reads can overlap. Apply ordering and visibility rules below.
            const [singleSnap, orderDoc, setsSnap] = await Promise.all([
                galleryDocuments('single_shots', isAdmin),
                readOrder(isAdmin),
                galleryDocuments('photo_sets', isAdmin)
            ]);
            if (currentReqId !== loadPhotosReqId) return;
            const singleUrls = [];
            const singleItems = [];
            const singleThumbUrls = {};
            const archivedSingleUrls = new Set();
            let latestSingleDate = '1970-01-01T00:00:00.000Z';

            singleSnap.forEach(doc => {
                const data = doc.data();
                if (data.url && data.modelName) {
                    photoModelMap.set(data.url, data.modelName.trim());
                }
                const thumb = data.thumbUrl || data.thumbnailUrl || (typeof data.url === 'string' && data.url.endsWith('.webp') && !data.url.endsWith('_thumb.webp') ? data.url.replace(/\.webp$/, '_thumb.webp') : null);
                if (data.url && thumb) {
                    photoThumbMap.set(data.url, thumb);
                    singleThumbUrls[data.url] = thumb;
                }
                if (data.url && typeof data.aspectRatio === 'number') {
                    setRatio(data.url, data.aspectRatio);
                }
                if (data.archived === true) {
                    archivedSingleUrls.add(data.url);
                    // Hide archived single shots when not admin or when admin toggle is off (default)
                    if (!isAdmin || !showArchived) return;
                }
                singleItems.push(data);
                if (data.date && data.date > latestSingleDate) {
                    latestSingleDate = data.date;
                }
            });

            // Sort by custom order or newest to oldest
            const orderMap = await positions(orderDoc, singleItems, isAdmin);

            singleItems.sort((a, b) => {
                const idxA = orderMap.has(a.url) ? orderMap.get(a.url) : -1;
                const idxB = orderMap.has(b.url) ? orderMap.get(b.url) : -1;
                if (idxA !== idxB) {
                    if (idxA === -1) return -1; // New/unranked photos appear at the top
                    if (idxB === -1) return 1;
                    return idxA - idxB;
                }
                return new Date(b.date || 0) - new Date(a.date || 0);
            });
            singleItems.forEach(item => singleUrls.push(item.url));

            if (singleUrls.length > 0) {
                const singleSetName = (orderDoc && orderDoc.exists() && (orderDoc.data().categoryName || orderDoc.data().name))
                    ? (orderDoc.data().categoryName || orderDoc.data().name)
                    : 'Single Shots';
                loadedCategories.push({
                    categoryId: 'single-shots',
                    categoryName: singleSetName,
                    modelName: 'Mixed',
                    theme: 'Mixed',
                    date: latestSingleDate,
                    urls: singleUrls,
                    photoThemes: Object.fromEntries(singleItems.map(item => [item.url, item.theme || ''])),
                    thumbUrls: singleThumbUrls,
                    archivedUrls: Array.from(archivedSingleUrls).sort()
                });
            }

            // 2. Fetch Photo Sets (exclude fully archived sets & sets with all photos archived)
            setsSnap.forEach(doc => {
                const data = doc.data();
                if (data.urls && Array.isArray(data.urls) && data.urls.length > 0) {
                    const archivedUrls = Array.isArray(data.archivedUrls) ? data.archivedUrls : (Array.isArray(data.archived_photos) ? data.archived_photos : []);
                    const archived = new Set(archivedUrls);
                    const allImagesArchived = data.urls.every(url => archived.has(url));

                    // Archived sets should NEVER be displayed on the photoshoots page (they belong only on archived.html)
                    if (data.archived === true || allImagesArchived) return;

                    let visibleUrls = [...data.urls];

                    // For unarchived sets: filter out individually archived photos when showArchived is off
                    if (!isAdmin || !showArchived) {
                        visibleUrls = visibleUrls.filter(url => !archived.has(url));
                        if (visibleUrls.length === 0) {
                            return; // All images in this set are archived, hide set
                        }
                    }

                    const validSetModel = (data.modelName && data.modelName.toLowerCase() !== 'unknown' && data.modelName.toLowerCase() !== 'mixed' && data.modelName !== '/') ? data.modelName.trim() : '';
                    if (validSetModel && data.urls) {
                        data.urls.forEach(u => {
                            if (!photoModelMap.has(u)) {
                                photoModelMap.set(u, validSetModel);
                            }
                        });
                    }

                    if (data.aspectRatios && typeof data.aspectRatios === 'object') {
                        Object.entries(data.aspectRatios).forEach(([u, r]) => {
                            if (typeof r === 'number') setRatio(u, r);
                        });
                    }
                    const setThumbUrls = { ...(data.thumbUrls || {}) };
                    if (data.urls && Array.isArray(data.urls)) {
                        data.urls.forEach(u => {
                            if (!setThumbUrls[u] && typeof u === 'string' && u.endsWith('.webp') && !u.endsWith('_thumb.webp')) {
                                setThumbUrls[u] = u.replace(/\.webp$/, '_thumb.webp');
                            }
                            if (setThumbUrls[u]) {
                                photoThumbMap.set(u, setThumbUrls[u]);
                            }
                        });
                    }

                    loadedCategories.push({
                        categoryId: doc.id,
                        categoryName: data.categoryName || 'Unknown Photo set',
                        modelName: data.modelName || 'Unknown',
                        theme: data.theme || 'None',
                        date: data.date || '1970-01-01T00:00:00.000Z',
                        urls: freeFirst(visibleUrls.reverse()),
                        sale: data.sale,
                        setCoverUrl: data.setCoverUrl || null,
                        thumbUrls: setThumbUrls,
                        archivedUrls: [...archivedUrls].sort()
                    });
                }
            });

            // Deterministically sort loadedCategories identically to categoriesData
            sortCategoryArray(loadedCategories);

            // Check if DOM already has real rendered photos matching this data
            const changed = !hasRenderedContent() || !isDataEqual(categoriesData, loadedCategories);
            setCachedData(cacheKey, loadedCategories);
            if (changed) {
                categoriesData = loadedCategories;
                renderCurrentView();
            }
        } catch (error) {
            console.error("Error loading photos:", error);
        }
    };

    // --- Custom Modal Confirmation Helper ---
    const showConfirmModal = ({
        title = "Confirm Action",
        message = "Are you sure you want to proceed?",
        confirmText = "Confirm",
        cancelText = "Cancel",
        confirmVariant = "amber" // "amber" | "red" | "blue"
    }) => {
        return new Promise((resolve) => {
            const existing = document.getElementById('zhukov-confirm-modal-overlay');
            if (existing) existing.remove();

            const overlay = document.createElement('div');
            overlay.id = 'zhukov-confirm-modal-overlay';
            overlay.className = 'confirm-modal-overlay';

            const iconHtml = confirmVariant === 'red'
                ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
                : (confirmVariant === 'amber'
                    ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/></svg>`
                    : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`);

            const submitStyle = confirmVariant === 'red'
                ? 'background: #dc2626; color: #fff; border: 1px solid #ef4444;'
                : (confirmVariant === 'amber'
                    ? 'background: #d97706; color: #fff; border: 1px solid #f59e0b;'
                    : 'background: #2563eb; color: #fff; border: 1px solid #3b82f6;');

            const escapeHtml = (str) => String(str || '').replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");

            overlay.innerHTML = `
                <div class="confirm-modal-card" role="dialog" aria-modal="true">
                    <div class="confirm-modal-header">
                        <div class="confirm-modal-icon confirm-icon-${confirmVariant}">
                            ${iconHtml}
                        </div>
                        <h3 class="confirm-modal-title">${escapeHtml(title)}</h3>
                    </div>
                    <p class="confirm-modal-message">${message}</p>
                    <div class="confirm-modal-actions">
                        <button type="button" class="confirm-modal-btn confirm-modal-cancel" id="confirm-modal-cancel-btn">${escapeHtml(cancelText)}</button>
                        <button type="button" class="confirm-modal-btn confirm-modal-submit" id="confirm-modal-submit-btn" style="${submitStyle}">${escapeHtml(confirmText)}</button>
                    </div>
                </div>
            `;

            document.body.appendChild(overlay);
            requestAnimationFrame(() => overlay.classList.add('show'));

            const cancelBtn = overlay.querySelector('#confirm-modal-cancel-btn');
            const submitBtn = overlay.querySelector('#confirm-modal-submit-btn');

            let resolved = false;
            const close = (result) => {
                if (resolved) return;
                resolved = true;
                overlay.classList.remove('show');
                setTimeout(() => overlay.remove(), 250);
                document.removeEventListener('keydown', onKeyDown);
                resolve(result);
            };

            const onKeyDown = (e) => {
                if (e.key === 'Escape') close(false);
            };

            document.addEventListener('keydown', onKeyDown);
            overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false); });
            cancelBtn.addEventListener('click', () => close(false));
            submitBtn.addEventListener('click', () => {
                submitBtn.disabled = true;
                submitBtn.innerText = "Processing...";
                submitBtn.style.opacity = "0.7";
                close(true);
            });
        });
    };

    // --- Admin Deletion Logic ---
    const deletePhoto = async (categoryId, photoUrl) => {
        const confirmed = await showConfirmModal({
            title: "Delete Photo",
            message: "Are you sure you want to delete this photo?",
            confirmText: "Delete Photo",
            confirmVariant: "red"
        });
        if (!confirmed) return;

        try {
            invalidateCache('photoshoots');
            invalidateCache('gallery');
            const cfUrlsToDelete = [photoUrl];
            const candidateModels = [];
            const candidateThemes = [];
            const deletedDocIds = [];
            const excludedUrls = [photoUrl];

            if (photoModelMap.has(photoUrl)) {
                candidateModels.push(photoModelMap.get(photoUrl));
            }

            if (categoryId === 'single-shots') {
                const q = query(collection(db, 'single_shots'), where('url', '==', photoUrl));
                const snap = await getDocs(q);
                for (const d of snap.docs) {
                    const data = d.data() || {};
                    if (data.thumbUrl) {
                        cfUrlsToDelete.push(data.thumbUrl);
                        excludedUrls.push(data.thumbUrl);
                    }
                    if (data.modelName) candidateModels.push(data.modelName);
                    if (data.theme) candidateThemes.push(data.theme);
                    deletedDocIds.push(d.id);
                    await deleteDoc(doc(db, 'single_shots', d.id));
                }
                const qThumb = query(collection(db, 'single_shots'), where('thumbUrl', '==', photoUrl));
                const snapThumb = await getDocs(qThumb);
                for (const d of snapThumb.docs) {
                    const data = d.data() || {};
                    if (data.url) {
                        cfUrlsToDelete.push(data.url);
                        excludedUrls.push(data.url);
                    }
                    if (data.modelName) candidateModels.push(data.modelName);
                    if (data.theme) candidateThemes.push(data.theme);
                    deletedDocIds.push(d.id);
                    await deleteDoc(doc(db, 'single_shots', d.id));
                }
                try {
                    const orderRef = doc(db, 'settings', 'single_shots_order');
                    await updateDoc(orderRef, { order: arrayRemove(photoUrl) });
                } catch (_) { }
            } else {
                const setRef = doc(db, 'photo_sets', categoryId);
                const setSnap = await getDoc(setRef);
                if (setSnap.exists()) {
                    const data = setSnap.data() || {};
                    if (data.modelName) candidateModels.push(data.modelName);
                    if (data.theme) candidateThemes.push(data.theme);
                    const thumbUrls = { ...(data.thumbUrls || {}) };
                    const aspectRatios = { ...(data.aspectRatios || {}) };
                    if (thumbUrls[photoUrl]) {
                        cfUrlsToDelete.push(thumbUrls[photoUrl]);
                        excludedUrls.push(thumbUrls[photoUrl]);
                        delete thumbUrls[photoUrl];
                    }
                    if (photoThumbMap.has(photoUrl)) {
                        const thumb = photoThumbMap.get(photoUrl);
                        cfUrlsToDelete.push(thumb);
                        excludedUrls.push(thumb);
                    }
                    for (const [full, thumb] of Object.entries(thumbUrls)) {
                        if (thumb === photoUrl) {
                            cfUrlsToDelete.push(full);
                            excludedUrls.push(full);
                            delete thumbUrls[full];
                            delete aspectRatios[full];
                        }
                    }
                    delete aspectRatios[photoUrl];

                    await updateDoc(setRef, {
                        urls: arrayRemove(photoUrl),
                        adultUrls: arrayRemove(photoUrl),
                        archivedUrls: arrayRemove(photoUrl),
                        thumbUrls,
                        aspectRatios
                    });
                } else {
                    if (photoThumbMap.has(photoUrl)) {
                        const thumb = photoThumbMap.get(photoUrl);
                        cfUrlsToDelete.push(thumb);
                        excludedUrls.push(thumb);
                    }
                    await updateDoc(setRef, {
                        urls: arrayRemove(photoUrl),
                        adultUrls: arrayRemove(photoUrl),
                        archivedUrls: arrayRemove(photoUrl)
                    }).catch(() => {});
                }
            }

            // Also delete from Cloudflare R2 bucket (both full-res and thumbnail)
            await deleteFromCloudflare(cfUrlsToDelete);

            // Clean up model or theme from metadata/tags if this was the last photo/set containing it
            if (candidateModels.length > 0 || candidateThemes.length > 0) {
                await cleanupOrphanedMetadata({
                    candidateModels,
                    candidateThemes,
                    excludedDocIds: deletedDocIds,
                    excludedUrls
                });
            }

            photoModelMap.delete(photoUrl);

            // Reload data
            await loadPhotos();
        } catch (error) {
            console.error("Error deleting photo:", error);
            alert("Error deleting photo: " + (error.message || error));
        }
    };

    const deleteCategory = async (categoryId, extraUrls = [], extraThumbUrls = {}) => {
        const confirmed = await showConfirmModal({
            title: "Delete Entire Photoshoot",
            message: "Are you sure you want to permanently delete this ENTIRE set? This cannot be undone.",
            confirmText: "Delete Set",
            confirmVariant: "red"
        });
        if (!confirmed) return;

        try {
            const targetCat = categoriesData.find(c => c.categoryId === categoryId);
            const combinedThumbs = {
                ...(targetCat?.thumbUrls || {}),
                ...extraThumbUrls,
                ...Object.fromEntries(photoThumbMap)
            };
            const combinedUrls = targetCat && Array.isArray(targetCat.urls) ? targetCat.urls : extraUrls;
            await deletePhotoshootSet(categoryId, {
                extraUrls: combinedUrls,
                thumbUrls: combinedThumbs,
                categoryName: targetCat?.categoryName,
                modelName: targetCat?.modelName,
                theme: targetCat?.theme
            });
            await loadPhotos();
        } catch (error) {
            console.error("Error deleting photo set:", error);
            alert("Error deleting photo set: " + (error.message || error));
        }
    };

    const archiveCategory = async (categoryId) => {
        const confirmed = await showConfirmModal({
            title: "Archive Photoshoot Set",
            message: "Archive this photo set? It will be moved to the Archived tab and hidden from public visitors.",
            confirmText: "Archive Set",
            confirmVariant: "amber"
        });
        if (!confirmed) return;

        try {
            invalidateCache('photoshoots');
            invalidateCache('gallery');
            invalidateCache('archived');
            await setDoc(doc(db, 'photo_sets', categoryId), { archived: true }, { merge: true });
            await loadPhotos();
        } catch (error) {
            console.error("Error archiving photo set:", error);
            alert("Error archiving photo set: " + (error.message || error));
        }
    };


    // --- Cold Load Skeleton Helper ---
    const hasRenderedContent = () => {
        if (currentView === 'flow') return flowContainer?.querySelector('.masonry-item:not(.skeleton) img.masonry-img');
        return categoriesContainer?.querySelector('.set-card:not(.skeleton-row) img.set-photo');
    };

    const showSkeletonLoading = () => {
        if (hasRenderedContent()) return;

        noResults.style.display = 'none';
        if (currentView === 'flow') {
            if (flowContainer) {
                flowContainer.style.display = 'block';
                categoriesContainer.style.display = 'none';
                flowContainer.innerHTML = '';
                const skeletonHeights = [320, 260, 380, 300, 240, 350, 280, 400];
                for (let i = 0; i < 8; i++) {
                    const skel = document.createElement('div');
                    skel.className = 'masonry-item skeleton';
                    skel.style.position = 'relative';
                    skel.style.height = `${skeletonHeights[i]}px`;
                    skel.style.marginBottom = '16px';
                    flowContainer.appendChild(skel);
                }
            }
        } else {
            flowContainer.style.display = 'none';
            setSkeletons(categoriesContainer);
        }
    };

    // --- Sort Categories Data Helper ---
    const sortCategories = () => {
        sortCategoryArray(categoriesData);
    };

    // ==========================================================================
    // FLOW VIEW — SMART SEAMLESS MASONRY ENGINE (Exact Same As Galleries)
    // ==========================================================================
    const { layout: layoutMasonry, schedule: scheduleMasonryLayout, imageReady } = createMasonry(
        flowContainer, FLOW_VIEW_MAX_COLUMNS, () => currentView === 'flow'
    );

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (currentView === 'flow') {
                layoutMasonry();
            }
        }, 80);
    });

    let flowViewportObserver = null;

    const escapeHtml = (str) => String(str || '').replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");

    const buildFlowCard = (url, cat, isPriority = false) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'masonry-item img-container';
        wrapper.dataset.url = url;
        wrapper.dataset.categoryId = cat.categoryId;

        const thumbUrl = getThumbnailUrl(url, cat);
        const displaySrc = thumbUrl || url;

        const img = document.createElement('img');
        img.className = 'masonry-img';
        img.dataset.fullUrl = url;
        img.dataset.src = displaySrc;
        const flowRatio = getRatio(url) || 0.75;
        const flowSvgW = Math.round(1000 * flowRatio);

        if (isPriority) {
            setPhotoSource(img, displaySrc);
            img.loading = 'eager';
            img.decoding = 'async';
            img.setAttribute('fetchpriority', 'high');
            img.removeAttribute('data-src');
        } else {
            img.src = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${flowSvgW} 1000'%3E%3C/svg%3E`;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.setAttribute('fetchpriority', 'low');
        }
        img.alt = cat.categoryName || 'Editorial Photo';

        const handleImageReady = () => imageReady(wrapper, img);
        img.addEventListener('load', handleImageReady);
        if (img.complete) handleImageReady();

        img.addEventListener('error', () => {
            if (img.src && !img.src.startsWith('data:image/svg+xml')) {
                if (img.src !== url) {
                    setPhotoSource(img, url);
                    return;
                }
                wrapper.classList.add('img-loaded');
            }
        });

        const specificModel = (cat.categoryId === 'single-shots')
            ? (photoModelMap.get(url) || '')
            : (photoModelMap.get(url) || ((cat.modelName && cat.modelName.toLowerCase() !== 'unknown' && cat.modelName.toLowerCase() !== 'mixed') ? cat.modelName : ''));
        if (specificModel) {
            img.dataset.model = specificModel;
        }

        // Tap & Click handler for Lightbox
        let touchMoved = false;
        let touchStartX = 0;
        let touchStartY = 0;

        const triggerLightbox = (e) => {
            if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && e.target.closest('.flow-set-link')) return;
            if (e.target.closest('.delete-photo-btn')) return;
            if (touchMoved) {
                touchMoved = false;
                return;
            }
            openLightbox(img, cat.categoryName || 'PHOTOSHOOT', cat.categoryId, specificModel);
        };

        wrapper.addEventListener('click', triggerLightbox);

        wrapper.addEventListener('touchstart', (e) => {
            touchMoved = false;
            if (e.touches && e.touches[0]) {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }
        }, { passive: true });

        wrapper.addEventListener('touchmove', (e) => {
            if (e.touches && e.touches[0]) {
                if (Math.abs(e.touches[0].clientX - touchStartX) > 8 || Math.abs(e.touches[0].clientY - touchStartY) > 8) {
                    touchMoved = true;
                }
            }
        }, { passive: true });

        // Append image first as card base
        wrapper.appendChild(img);

        // Subtle editorial hover overlay (appended ON TOP of image)
        if (cat.categoryId) {
            const overlay = document.createElement('div');
            overlay.className = 'flow-item-overlay';

            const info = document.createElement('div');
            info.className = 'flow-item-info';

            const title = document.createElement('span');
            title.className = 'flow-item-title';
            title.textContent = cat.categoryName || (cat.categoryId === 'single-shots' ? 'Single Shots' : 'Photoshoot');

            const link = document.createElement('a');
            link.className = 'flow-set-link';
            link.href = `/photoshoots/gallery.html?id=${encodeURIComponent(cat.categoryId)}`;
            link.innerHTML = `View Set &rarr;`;
            link.title = `View full ${escapeHtml(cat.categoryName || 'Single Shots')} editorial`;
            link.addEventListener('click', (e) => {
                e.stopPropagation();
            });

            info.appendChild(title);
            info.appendChild(link);
            overlay.appendChild(info);
            wrapper.appendChild(overlay);
        }

        // Attach 3D Magnetic Tilt
        attachTiltEffect(wrapper);

        // Delete Photo Button (Admin Only)
        if (isAdmin) {
            const delPhotoBtn = document.createElement('button');
            delPhotoBtn.className = 'delete-photo-btn';
            delPhotoBtn.innerHTML = '&times;';
            delPhotoBtn.setAttribute('title', 'Delete Photo');
            delPhotoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deletePhoto(cat.categoryId, url);
            });
            wrapper.appendChild(delPhotoBtn);
        }

        // Archived indicator badge on photo card for admin
        const isPhotoArchived = cat.archivedUrls && cat.archivedUrls.includes(url);
        if (isAdmin && showArchived && isPhotoArchived) {
            const badge = document.createElement('div');
            badge.className = 'photo-archived-badge';
            badge.innerText = 'Archived';
            wrapper.appendChild(badge);
        }

        return wrapper;
    };

    const updateFlowCardAdminState = (wrapper, cat, url) => {
        const img = wrapper.querySelector('img.masonry-img');
        if (img) {
            const targetThumb = getThumbnailUrl(url, cat);
            if (targetThumb && img.dataset.src && img.dataset.src !== targetThumb) {
                img.dataset.src = targetThumb;
            } else if (targetThumb && img.src && !img.src.startsWith('data:') && img.src !== targetThumb) {
                setPhotoSource(img, targetThumb);
            }
        }

        let delPhotoBtn = wrapper.querySelector('.delete-photo-btn');
        if (isAdmin) {
            if (!delPhotoBtn) {
                delPhotoBtn = document.createElement('button');
                delPhotoBtn.className = 'delete-photo-btn';
                delPhotoBtn.innerHTML = '&times;';
                delPhotoBtn.setAttribute('title', 'Delete Photo');
                delPhotoBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    deletePhoto(cat.categoryId, url);
                });
                wrapper.appendChild(delPhotoBtn);
            }
        } else if (delPhotoBtn) {
            delPhotoBtn.remove();
        }

        let badge = wrapper.querySelector('.photo-archived-badge');
        const isPhotoArchived = cat.archivedUrls && cat.archivedUrls.includes(url);
        if (isAdmin && showArchived && isPhotoArchived) {
            if (!badge) {
                badge = document.createElement('div');
                badge.className = 'photo-archived-badge';
                badge.innerText = 'Archived';
                wrapper.appendChild(badge);
            }
        } else if (badge) {
            badge.remove();
        }
    };

    const renderFlowView = createFlowSelection(FLOW_VIEW_IMAGES_PER_SET, (flowItems, pending) => {
        categoriesContainer.style.display = 'none';
        if (flowContainer) {
            flowContainer.style.display = 'block';
        }
        noResults.style.display = 'none';

        if (!flowItems.length) {
            flowViewportObserver?.disconnect();
            flowContainer.replaceChildren();
            flowContainer.style.height = '';
            if (!pending) noResults.style.display = 'block';
            return;
        }

        if (!flowViewportObserver) {
            flowViewportObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const wrapper = entry.target;
                        const img = wrapper.querySelector('img.masonry-img');
                        if (img && img.dataset.src) {
                            const targetSrc = img.dataset.src;
                            img.removeAttribute('data-src');
                            setPhotoSource(img, targetSrc);
                            if (img.complete) imageReady(wrapper, img);
                        }
                        observer.unobserve(wrapper);
                    }
                });
            }, {
                root: null,
                rootMargin: window.innerWidth <= 768 ? '200px 50px' : '500px 150px',
                threshold: 0
            });
        }

        // 1. Remove skeleton items
        const skeletons = flowContainer.querySelectorAll('.masonry-item.skeleton');
        skeletons.forEach(s => s.remove());

        // 2. Map existing items by url
        const existingCards = new Map();
        flowContainer.querySelectorAll('.masonry-item[data-url]').forEach(card => {
            existingCards.set(card.dataset.url, card);
        });

        // 3. Reconcile
        const newWrappersToObserve = [];
        flowItems.forEach(({ url, cat }, index) => {
            const isPriority = index < 6;
            if (existingCards.has(url)) {
                const card = existingCards.get(url);
                existingCards.delete(url);
                updateFlowCardAdminState(card, cat, url);
                if (isPriority) {
                    const img = card.querySelector('img.masonry-img');
                    if (img) {
                        img.loading = 'eager';
                        img.setAttribute('fetchpriority', 'high');
                        if (img.dataset.src) {
                            setPhotoSource(img, img.dataset.src);
                            img.removeAttribute('data-src');
                        }
                    }
                }
                flowContainer.appendChild(card);
            } else {
                const newCard = buildFlowCard(url, cat, isPriority);
                flowContainer.appendChild(newCard);
                if (!isPriority) newWrappersToObserve.push(newCard);
            }
        });

        // 4. Remove leftover cards
        existingCards.forEach(card => {
            if (flowViewportObserver) flowViewportObserver.unobserve(card);
            card.remove();
        });

        scheduleMasonryLayout();
        newWrappersToObserve.forEach(w => flowViewportObserver.observe(w));
    });

    const renderSetsView = sets => {
        flowContainer.style.display = 'none';
        noResults.style.display = sets.length ? 'none' : 'block';
        setCards(categoriesContainer, sets, {
            admin: isAdmin,
            onArchive: archiveCategory,
            onDelete: cat => deleteCategory(cat.categoryId, cat.urls, cat.thumbUrls),
            onDeletePhoto: deletePhoto,
            themeTitle: catalogView.themeTitle,
            thumbnail: getThumbnailUrl,
            open: (img, cat, url) => openLightbox(img, cat.categoryName, cat.categoryId,
                photoModelMap.get(url) || cat.modelName)
        });
    };

    // --- Master Render Function ---
    const catalogView = setupCollection({
        storageKey: 'zhukov_photoshoots_view',
        onChange(mode) {
            currentView = mode;
            renderCurrentView();
            requestSwitcherUpdate();
        }
    });
    currentView = catalogView.mode;

    const renderCurrentView = () => {
        sortCategories();
        const sets = catalogView.visible(categoriesData);
        if (currentView === 'flow') {
            renderFlowView(sets);
        } else {
            renderFlowView(null);
            renderSetsView(sets);
        }
    };

    if (adminArchivedToggleBtn) {
        adminArchivedToggleBtn.addEventListener('click', () => {
            if (!isAdmin) return;
            showArchived = !showArchived;
            adminArchivedToggleBtn.classList.toggle('is-active', showArchived);
            adminArchivedToggleBtn.setAttribute('aria-checked', showArchived ? 'true' : 'false');
            adminArchivedToggleBtn.title = showArchived ? 'Hide archived images (Currently showing)' : 'Show archived images (Currently hidden)';
            loadPhotos();
        });
    }

    const viewSwitcher = document.getElementById('photoshoots-view-switcher');
    let viewSwitcherSlot = document.getElementById('photoshoots-view-switcher-slot');
    const headerSlot = document.getElementById('site-header-slot');

    // Fallback: auto-create slot wrapper if missing in DOM
    if (!viewSwitcherSlot && viewSwitcher && viewSwitcher.parentNode) {
        viewSwitcherSlot = document.createElement('div');
        viewSwitcherSlot.className = 'photoshoots-view-switcher-slot';
        viewSwitcherSlot.id = 'photoshoots-view-switcher-slot';
        viewSwitcher.parentNode.insertBefore(viewSwitcherSlot, viewSwitcher);
        viewSwitcherSlot.appendChild(viewSwitcher);
    }

    let naturalSwitcherWidth = 0;
    let naturalSwitcherHeight = 0;
    let isFloating = false;
    let switcherRaf = null;

    const measureSwitcherDimensions = () => {
        if (!viewSwitcher) return;
        if (!viewSwitcher.classList.contains('is-floating')) {
            const rect = viewSwitcher.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                naturalSwitcherWidth = Math.round(rect.width);
                naturalSwitcherHeight = Math.round(rect.height);
            }
        }
    };

    const updateFloatingSwitcherState = () => {
        if (!viewSwitcher || !viewSwitcherSlot) return;

        // On mobile (<= 768px), CSS handles the fixed bottom switcher automatically
        if (window.innerWidth <= 768) {
            if (isFloating) {
                isFloating = false;
                viewSwitcher.classList.remove('is-floating');
                viewSwitcherSlot.style.width = '';
                viewSwitcherSlot.style.height = '';
            }
            return;
        }

        measureSwitcherDimensions();

        // Calculate header bottom edge in viewport
        const headerRect = headerSlot ? headerSlot.getBoundingClientRect() : null;
        const headerBottom = headerRect ? headerRect.bottom : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-scrolled-height')) || 70);

        // Slot rect in viewport (slot stays in normal flow in sort bar)
        const slotRect = viewSwitcherSlot.getBoundingClientRect();

        // Hysteresis: enter floating when slotRect.bottom <= headerBottom,
        // exit floating when slotRect.bottom > headerBottom + 4
        if (!isFloating && slotRect.bottom <= headerBottom) {
            isFloating = true;
            if (naturalSwitcherWidth && naturalSwitcherHeight) {
                viewSwitcherSlot.style.width = `${naturalSwitcherWidth}px`;
                viewSwitcherSlot.style.height = `${naturalSwitcherHeight}px`;
            }
            viewSwitcher.classList.add('is-floating');
        } else if (isFloating && slotRect.bottom > headerBottom + 4) {
            isFloating = false;
            viewSwitcher.classList.remove('is-floating');
            viewSwitcherSlot.style.width = '';
            viewSwitcherSlot.style.height = '';
            measureSwitcherDimensions();
        }
    };

    const requestSwitcherUpdate = () => {
        if (switcherRaf) cancelAnimationFrame(switcherRaf);
        switcherRaf = requestAnimationFrame(updateFloatingSwitcherState);
    };

    window.addEventListener('scroll', requestSwitcherUpdate, { passive: true });
    window.addEventListener('resize', () => {
        if (!isFloating) measureSwitcherDimensions();
        requestSwitcherUpdate();
    }, { passive: true });
    document.addEventListener('scroll', requestSwitcherUpdate, { passive: true, capture: true });

    // Initial check
    measureSwitcherDimensions();
    requestSwitcherUpdate();

    // --- Event Listeners for Sort ---
    const updateSortButtonText = () => {
        if (!sortSelect || !sortOrderBtn) return;
        const sortBy = sortSelect.value;
        const currentOrder = sortOrderBtn.getAttribute('data-order');
        if (sortBy === 'date') {
            sortOrderBtn.innerText = currentOrder === 'asc' ? 'Old-New ↓' : 'New-Old ↑';
        } else {
            sortOrderBtn.innerText = currentOrder === 'asc' ? 'A-Z ↓' : 'Z-A ↑';
        }
    };

    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            updateSortButtonText();
            renderCurrentView();
        });
    }

    if (sortOrderBtn) {
        sortOrderBtn.addEventListener('click', () => {
            const currentOrder = sortOrderBtn.getAttribute('data-order');
            if (currentOrder === 'asc') {
                sortOrderBtn.setAttribute('data-order', 'desc');
            } else {
                sortOrderBtn.setAttribute('data-order', 'asc');
            }
            updateSortButtonText();
            renderCurrentView();
        });
    }

    // Ensure sort button displays correct initial state
    updateSortButtonText();

    // Initial Load
    await runInitialLoad();
    requestSwitcherUpdate();
});

