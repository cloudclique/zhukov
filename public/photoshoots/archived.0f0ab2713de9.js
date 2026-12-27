import { createFlowSelection, setPhotoSource } from "/media-access.d263612a8894.js?v=5";
import { setCards, setSkeletons } from "/photoshoots/set-cards.fefbaf6cb10b.js?v=1";
import { freeFirst } from "../collection-shop.js?v=3";
import { attachTiltEffect } from "../photo-tilt.js";
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, getDoc, setDoc, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "../firebase-config.js";
import { getCachedData, setCachedData, invalidateCache, isDataEqual, registerSiteServiceWorker } from "../site-cache.js";
import { deletePhotoshootSet } from "./delete-set-helper.js?v=2";
import { getRatio, setRatio } from "./image-ratios.js";
import { setupCollection } from "/photoshoots/collection.a82c11ab6c6e.js?v=5";
import { createMasonry } from "./masonry.js";

// --- CONFIGURATION ---
// Change this number to control how many images per photoshoot set are shown in Flow Mode:
const FLOW_VIEW_IMAGES_PER_SET = 9;
// Change this number to control the maximum columns in Flow Mode (default: 5):
const FLOW_VIEW_MAX_COLUMNS = 5;

// Initialize Firebase Auth
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

document.addEventListener('DOMContentLoaded', () => {
    registerSiteServiceWorker();

    const sortBar             = document.getElementById('sort-bar');
    const sortSelect          = document.getElementById('sort-select');
    const sortOrderBtn        = document.getElementById('sort-order-btn');
    const categoriesContainer = document.getElementById('categories-container');
    const flowContainer       = document.getElementById('flow-container');
    const archivedEmpty       = document.getElementById('archived-empty');
    const accessDenied        = document.getElementById('access-denied');
    const loadingMsg          = document.getElementById('loading-msg');

    // View state: 'flow' is default
    let currentView;

    // Lightbox UI
    const lightbox        = document.getElementById('lightbox');
    const lightboxImg     = document.getElementById('lightbox-img');
    const lightboxSetName = document.getElementById('lightbox-set-name');
    const lightboxActions = document.getElementById('lightbox-actions');
    const lightboxViewSetBtn = document.getElementById('lightbox-view-set-btn');
    const closeBtn        = document.querySelector('#lightbox-close, .lightbox .close, .close');

    // Data State
    let categoriesData = [];
    let photoModelMap = new Map();
    let photoThumbMap = new Map();
    let loadReqId = 0;

    // --- State Handler ---
    const showViewState = (state) => {
        // state: 'loading' | 'denied' | 'empty' | 'content' | 'error'
        if (loadingMsg) loadingMsg.style.display = 'none';
        if (accessDenied) accessDenied.style.display = 'none';
        if (sortBar) sortBar.style.display = 'none';
        if (categoriesContainer) categoriesContainer.style.display = 'none';
        if (flowContainer) flowContainer.style.display = 'none';
        if (archivedEmpty) archivedEmpty.style.display = 'none';

        if (state === 'loading') {
            if (loadingMsg) {
                loadingMsg.style.color = '#94a3b8';
                loadingMsg.textContent = 'Checking access...';
                loadingMsg.style.display = 'block';
            }
        } else if (state === 'denied') {
            if (accessDenied) accessDenied.style.display = 'block';
        } else if (state === 'empty') {
            if (archivedEmpty) archivedEmpty.style.display = 'block';
        } else if (state === 'content') {
            if (sortBar) sortBar.style.display = 'flex';
            if (currentView === 'flow') {
                if (flowContainer) flowContainer.style.display = 'block';
                if (categoriesContainer) categoriesContainer.style.display = 'none';
            } else {
                if (flowContainer) flowContainer.style.display = 'none';
                if (categoriesContainer) categoriesContainer.style.display = 'grid';
            }
        } else if (state === 'error') {
            if (loadingMsg) {
                loadingMsg.style.color = '#ef4444';
                loadingMsg.style.display = 'block';
            }
        }
    };

    // --- Editorial Fine-Art Lightbox Logic ---
    let lastLightboxOpenTime = 0;
    let isLightboxHistoryActive = false;
    let isHandlingHistoryBack = false;

    // Reset any stale lightbox state if page was restored/reloaded with state active
    if (window.history && window.history.state && window.history.state.zhukovLightbox) {
        try {
            window.history.replaceState(null, '', window.location.href);
        } catch (e) {}
    }

    const openLightbox = (imgElement, setName = 'ARCHIVE', categoryId = null, modelName = null) => {
        if (!lightbox || !lightboxImg) return;
        lastLightboxOpenTime = Date.now();
        document.body.classList.add('lightbox-open');

        // Manage browser history for phone back action / gesture
        if (!isLightboxHistoryActive) {
            try {
                history.pushState({ zhukovLightbox: true }, '', window.location.href);
                isLightboxHistoryActive = true;
            } catch (e) {}
        }
        
        const targetSrc = imgElement.dataset.fullUrl || imgElement.dataset.src || imgElement.src;
        lightboxImg.toggleAttribute('data-flow', currentView === 'flow');
        lightboxImg.dataset.collection = categoryId || '';
        setPhotoSource(lightboxImg, targetSrc);

        const rawModel = (modelName || imgElement.dataset.model || photoModelMap.get(targetSrc) || '').trim();
        const validModel = (rawModel && rawModel.toLowerCase() !== 'unknown' && rawModel.toLowerCase() !== 'mixed' && rawModel !== '/') ? rawModel : '';

        if (lightboxSetName) {
            lightboxSetName.innerHTML = '';
            const setDisplay = (setName || (categoryId === 'single-shots' ? 'SINGLE SHOTS' : 'ARCHIVE')).toUpperCase();

            if (categoryId) {
                const link = document.createElement('a');
                link.className = 'lightbox-set-name-link';
                link.href = `/photoshoots/gallery.html?id=${encodeURIComponent(categoryId)}&from=archived`;
                link.textContent = setDisplay;
                link.title = `View full ${setName || 'photoshoot'} editorial`;
                link.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (isLightboxHistoryActive) {
                        try {
                            history.replaceState(null, '', window.location.href);
                            isLightboxHistoryActive = false;
                        } catch (err) {}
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

                lightboxViewSetBtn.href = `/photoshoots/gallery.html?id=${encodeURIComponent(categoryId)}&from=archived`;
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
            if (lightboxSetName) lightboxSetName.textContent = 'ARCHIVE';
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
                } catch (err) {}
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

    const getThumbnailUrl = (url, cat) => {
        if (!url) return url;
        if (cat && cat.thumbUrls && cat.thumbUrls[url]) return cat.thumbUrls[url];
        if (photoThumbMap.has(url)) return photoThumbMap.get(url);
        if (typeof url === 'string' && url.endsWith('.webp') && !url.endsWith('_thumb.webp')) {
            return url.replace(/\.webp$/i, '_thumb.webp');
        }
        return url;
    };

    // --- Fetch Archived Photo Sets ---
    const loadArchivedPhotos = async () => {
        const currentReqId = ++loadReqId;
        const cacheKey = 'archived_photo_sets_v2';

        // 1. Instant Cache Render
        const cached = getCachedData(cacheKey);
        if (cached && Array.isArray(cached)) {
            categoriesData = cached;
            if (categoriesData.length === 0) {
                showViewState('empty');
            } else {
                showViewState('content');
                renderCurrentView();
            }
        } else {
            // Show skeleton loading state on cold load
            showSkeletonLoading();
        }

        try {
            const loaded = [];
            const setsSnap = await getDocs(collection(db, 'photo_sets'));

            setsSnap.forEach(docSnap => {
                const data = docSnap.data();
                if (data.urls && Array.isArray(data.urls) && data.urls.length > 0) {
                    const archivedUrls = Array.isArray(data.archivedUrls) ? data.archivedUrls : (Array.isArray(data.archived_photos) ? data.archived_photos : []);
                    const archived = new Set(archivedUrls);
                    const allImagesArchived = data.urls.every(url => archived.has(url));

                    // Include if explicitly marked archived OR if every single image is archived
                    if (data.archived === true || allImagesArchived) {
                        const validSetModel = (data.modelName && data.modelName.toLowerCase() !== 'unknown' && data.modelName.toLowerCase() !== 'mixed' && data.modelName !== '/') ? data.modelName.trim() : '';
                        if (validSetModel) {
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
                        if (data.thumbUrls && typeof data.thumbUrls === 'object') {
                            Object.entries(data.thumbUrls).forEach(([u, t]) => {
                                if (t) photoThumbMap.set(u, t);
                            });
                        }
                        data.urls.forEach(u => {
                            if (!setThumbUrls[u] && typeof u === 'string' && u.endsWith('.webp') && !u.endsWith('_thumb.webp')) {
                                const derived = u.replace(/\.webp$/i, '_thumb.webp');
                                setThumbUrls[u] = derived;
                                photoThumbMap.set(u, derived);
                            }
                        });

                        loaded.push({
                            categoryId: docSnap.id,
                            categoryName: data.categoryName || 'Untitled Set',
                            modelName: data.modelName || 'Unknown',
                            theme: data.theme || 'None',
                            date: data.date || '1970-01-01T00:00:00.000Z',
                            urls: freeFirst([...data.urls].reverse()),
                            sale: data.sale,
                            setCoverUrl: data.setCoverUrl || null,
                            thumbUrls: setThumbUrls
                        });
                    }
                }
            });

            if (currentReqId !== loadReqId) return;

            if (!isDataEqual(categoriesData, loaded) || !cached) {
                categoriesData = loaded;
                setCachedData(cacheKey, loaded);
                if (categoriesData.length === 0) {
                    showViewState('empty');
                } else {
                    showViewState('content');
                    renderCurrentView();
                }
            } else {
                setCachedData(cacheKey, loaded);
            }
        } catch (error) {
            console.error("Error loading archived photos:", error);
            showViewState('error');
            if (loadingMsg) loadingMsg.textContent = "Error loading archived sets: " + (error.message || error);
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

    // --- Admin Category Actions ---
    const unarchiveCategory = async (categoryId, rowElement) => {
        const confirmed = await showConfirmModal({
            title: "Restore Photoshoot Set",
            message: "Restore this photoshoot set to the public gallery?",
            confirmText: "Restore Set",
            confirmVariant: "blue"
        });
        if (!confirmed) return;

        try {
            invalidateCache('photoshoots');
            invalidateCache('gallery');
            invalidateCache('archived');
            await setDoc(doc(db, 'photo_sets', categoryId), {
                archived: false,
                archivedUrls: []
            }, { merge: true });

            if (rowElement) {
                rowElement.style.transition = 'all 0.35s cubic-bezier(0.16, 1, 0.3, 1)';
                rowElement.style.opacity = '0';
                rowElement.style.transform = 'translateY(-10px)';
                setTimeout(() => {
                    rowElement.remove();
                    categoriesData = categoriesData.filter(c => c.categoryId !== categoryId);
                    setCachedData('archived_photo_sets_v2', categoriesData);
                    if (categoriesData.length === 0) showViewState('empty');
                    else renderCurrentView();
                }, 350);
            }
        } catch (error) {
            console.error("Error unarchiving set:", error);
            alert("Error unarchiving set: " + (error.message || error));
        }
    };

    const deleteCategory = async (categoryId, rowElement, extraUrls = [], extraThumbUrls = {}) => {
        const confirmed = await showConfirmModal({
            title: "Delete Archived Set",
            message: "Permanently delete this ENTIRE photoshoot set? This cannot be undone.",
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

            if (rowElement) {
                rowElement.style.transition = 'all 0.35s cubic-bezier(0.16, 1, 0.3, 1)';
                rowElement.style.opacity = '0';
                rowElement.style.transform = 'translateY(-10px)';
                setTimeout(() => {
                    rowElement.remove();
                    categoriesData = categoriesData.filter(c => c.categoryId !== categoryId);
                    setCachedData('archived_photo_sets_v2', categoriesData);
                    if (categoriesData.length === 0) showViewState('empty');
                    else renderCurrentView();
                }, 350);
            }
        } catch (error) {
            console.error("Error deleting set:", error);
            alert("Error deleting set: " + (error.message || error));
        }
    };

    // --- Cold Load Skeleton Helper ---
    const showSkeletonLoading = () => {
        showViewState('content');
        if (currentView === 'flow') {
            if (flowContainer) {
                flowContainer.style.display = 'block';
                if (categoriesContainer) categoriesContainer.style.display = 'none';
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
        const sortBy = sortSelect ? sortSelect.value : 'date';
        const sortOrder = sortOrderBtn ? sortOrderBtn.getAttribute('data-order') : 'desc';

        categoriesData.sort((a, b) => {
            if (sortBy === 'date') {
                const dateA = new Date(a.date || 0).getTime();
                const dateB = new Date(b.date || 0).getTime();
                return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
            } else {
                let valA = (a[sortBy === 'category' ? 'categoryName' : (sortBy === 'model' ? 'modelName' : sortBy)] || '').toLowerCase();
                let valB = (b[sortBy === 'category' ? 'categoryName' : (sortBy === 'model' ? 'modelName' : sortBy)] || '').toLowerCase();
                if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
                if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
                return 0;
            }
        });
    };

    // ==========================================================================
    // FLOW VIEW — SMART SEAMLESS MASONRY ENGINE (Archived Sets)
    // ==========================================================================
    const { layout: layoutMasonry, schedule: scheduleMasonryLayout, imageReady } = createMasonry(
        flowContainer, FLOW_VIEW_MAX_COLUMNS, () => currentView === 'flow', false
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

    const renderFlowView = createFlowSelection(FLOW_VIEW_IMAGES_PER_SET, (flowItems, pending) => {
        if (flowViewportObserver) {
            flowViewportObserver.disconnect();
        }
        if (categoriesContainer) categoriesContainer.style.display = 'none';
        if (flowContainer) {
            flowContainer.style.display = 'block';
            flowContainer.innerHTML = '';
        }

        if (!flowItems.length) {
            flowContainer.style.height = '';
            if (!pending) showViewState('empty');
            return;
        }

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

        const escapeHtml = (str) => String(str || '').replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");

        flowItems.forEach(({ url, cat }, index) => {
            const wrapper = document.createElement('div');
            wrapper.className = 'masonry-item img-container';

            const isPriority = index < 6;
            const displaySrc = getThumbnailUrl(url, cat) || url;
            const img = document.createElement('img');
            img.className = 'masonry-img';
            img.dataset.fullUrl = url;

            if (isPriority) {
                setPhotoSource(img, displaySrc);
                img.loading = 'eager';
                img.decoding = 'async';
                img.setAttribute('fetchpriority', 'high');
            } else {
                img.dataset.src = displaySrc;
                img.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 4'%3E%3C/svg%3E";
                img.loading = 'lazy';
                img.decoding = 'async';
                img.setAttribute('fetchpriority', 'low');
            }
            img.alt = cat.categoryName || 'Archived Photo';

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
                if (touchMoved) {
                    touchMoved = false;
                    return;
                }
                openLightbox(img, cat.categoryName || 'ARCHIVE', cat.categoryId, specificModel);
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
                link.href = `/photoshoots/gallery.html?id=${encodeURIComponent(cat.categoryId)}&from=archived`;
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

            attachTiltEffect(wrapper);
            flowContainer.appendChild(wrapper);
            if (flowViewportObserver && !isPriority) {
                flowViewportObserver.observe(wrapper);
            }
        });

        scheduleMasonryLayout();
    });

    const renderSetsView = sets => {
        flowContainer.style.display = 'none';
        showViewState(sets.length ? 'content' : 'empty');
        if (!sets.length) return;
        setCards(categoriesContainer, sets, {
            admin: true, archived: true,
            onArchive: unarchiveCategory,
            onDelete: (cat, card) => deleteCategory(cat.categoryId, card, cat.urls, cat.thumbUrls),
            themeTitle: catalogView.themeTitle,
            thumbnail: getThumbnailUrl,
            open: (img, cat, url) => openLightbox(img, cat.categoryName, cat.categoryId,
                photoModelMap.get(url) || cat.modelName)
        });
    };

    // --- Master Render Function ---
    const catalogView = setupCollection({
        storageKey: 'zhukov_archived_view',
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
        const current = sortOrderBtn.getAttribute('data-order');
        sortOrderBtn.innerText = sortSelect.value === 'date'
            ? (current === 'asc' ? 'Old-New ↓' : 'New-Old ↑')
            : (current === 'asc' ? 'A-Z ↓' : 'Z-A ↑');
    };

    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            updateSortButtonText();
            renderCurrentView();
        });
    }

    if (sortOrderBtn) {
        sortOrderBtn.addEventListener('click', () => {
            const current = sortOrderBtn.getAttribute('data-order');
            const next = current === 'asc' ? 'desc' : 'asc';
            sortOrderBtn.setAttribute('data-order', next);
            updateSortButtonText();
            renderCurrentView();
        });
    }

    // Ensure sort button displays correct initial state
    updateSortButtonText();

    // --- Authentication Logic ---
    onAuthStateChanged(auth, async (user) => {
        ++loadReqId;
        renderFlowView(null);
        flowContainer.replaceChildren();
        categoriesContainer.replaceChildren();
        categoriesData = [];
        showViewState('loading');
        if (user) {
            localStorage.setItem('zhukov_logged_in', 'true');
            try {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                if (auth.currentUser !== user) return;
                if (userDoc.exists() && userDoc.data().role === 'admin') {
                    if (window.updateHeaderAuthState) window.updateHeaderAuthState(user, true);
                    loadArchivedPhotos();
                } else {
                    if (window.updateHeaderAuthState) window.updateHeaderAuthState(user, false);
                    showViewState('denied');
                }
            } catch (err) {
                console.error("Auth check error:", err);
                if (window.updateHeaderAuthState) window.updateHeaderAuthState(user, false);
                showViewState('error');
            }
        } else {
            localStorage.removeItem('zhukov_logged_in');
            if (window.updateHeaderAuthState) window.updateHeaderAuthState(null, false);
            showViewState('denied');
        }
    });

    // Delegated click listeners for header auth buttons
    document.addEventListener('click', (e) => {
        const loginTarget = e.target.closest('#login-btn-header');
        if (loginTarget) {
            localStorage.setItem('zhukov_logged_in', 'true');
            signInWithPopup(auth, provider).catch(err => console.error(err));
        }

        const logoutTarget = e.target.closest('#logout-btn');
        if (logoutTarget) {
            localStorage.removeItem('zhukov_logged_in');
            signOut(auth).catch(err => console.error(err));
        }
    });
});
