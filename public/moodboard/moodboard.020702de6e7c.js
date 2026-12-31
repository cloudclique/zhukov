import { galleryDocuments, pickerSets } from "/gallery-data.03a3677e9dcb.js?v=1";
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, onSnapshot, arrayUnion } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "../firebase-config.js";
import { getCachedData, setCachedData, invalidateCache, isDataEqual, registerSiteServiceWorker } from "../site-cache.js";
import { CLOUDFLARE_WORKER_URL } from "../cloudflare-storage.js";
import { canvasImages, canvasSource } from '/moodboard/canvas-images.cb43cce53b0a.js?v=3';
import { removeBoardFrames } from '/moodboard/pose-frames.65b05dbdd1ec.js?v=2';
import { boardUpload } from '/moodboard/image-size.fecb9510172b.js?v=1';
import { compactTools } from '/moodboard/compact-tools.a3806b3284e7.js?v=1';

// Initialize Firebase Auth
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Global Application State
let currentUser = null;
let currentIsAdmin = localStorage.getItem('zhukov_is_admin') === 'true';
let activeBoardId = null;
let activeBoardData = null;
let activeBoardCanEdit = false;
let unsubscribeBoardSnapshot = null;

// Infinite Canvas & Viewport State
let viewportScale = 1.0;
let viewportPanX = -2000;
let viewportPanY = -2000;
let isPanning = false;
let panStartX = 0;
let panStartY = 0;

// Active Tool State: 'select' | 'move' | 'pen' | 'eraser'
let activeTool = 'move';
let previousToolBeforePan = null;
let isMiddleMousePanning = false;
let penColor = '#38bdf8';
let penSize = 6;
let eraserSize = 30;

// Box Area Marquee Selection State
let isMarqueeSelecting = false;
let marqueeScreenStart = { x: 0, y: 0 };
let marqueeWorldStart = { x: 0, y: 0 };

// Selected Elements for Drag / Transform (Supports Multi-Selection)
let selectedElementIds = new Set();
let selectedElementId = null;
let isDraggingElement = false;
let isTransformingElement = false;
let transformAction = null;
let dragStartX = 0;
let dragStartY = 0;

// Freehand Ink Drawing System (Zero-VRAM Vector SVG Layer)
let isDrawingStroke = false;
let currentStrokePoints = [];
let drawingCanvas = null;
let drawingPathsGroup = null;
let activeStrokePath = null;

// Debounce helper for saving to Firestore
let saveTimeout = null;

// Undo/Redo History Stack
let undoStack = [];
let redoStack = [];
const MAX_HISTORY = 50;

document.addEventListener('DOMContentLoaded', () => {
    registerSiteServiceWorker();

    const dashboardView = document.getElementById('dashboard-view');
    const canvasView = document.getElementById('canvas-view');
    const boardsGrid = document.getElementById('boards-grid');
    const btnCreateBoard = document.getElementById('btn-create-board');
    const authNotice = document.getElementById('auth-notice');
    const emptyBoardsNotice = document.getElementById('empty-boards-notice');
    const selectionToolbar = document.getElementById('selection-toolbar');
    const btnCreateGroup = document.getElementById('btn-create-group');
    const btnUngroup = document.getElementById('btn-ungroup');
    const groupSep = document.getElementById('group-sep');
    const groupsSidebar = document.getElementById('groups-sidebar');
    const groupsTagsList = document.getElementById('groups-tags-list');
    const btnToggleGroups = document.getElementById('btn-toggle-groups');
    const btnCloseGroups = document.getElementById('btn-close-groups');
    const groupsCountBadge = document.getElementById('groups-count-badge');
    const compactCanvas = matchMedia('(max-width: 1120px), (pointer: coarse)');
    let isGroupsSidebarManuallyClosed = compactCanvas.matches;
    const btnUndoAction = document.getElementById('btn-undo-action');
    const btnRedoAction = document.getElementById('btn-redo-action');
    const btnDeleteSelected = document.getElementById('btn-delete-selected');

    const btnBackToDashboard = document.getElementById('btn-back-to-dashboard');
    const activeBoardTitle = document.getElementById('active-board-title');
    const activeBoardRoleBadge = document.getElementById('active-board-role-badge');

    const canvasViewport = document.getElementById('canvas-viewport');
    const images = canvasImages(canvasViewport, auth);
    const canvasWorld = document.getElementById('canvas-world');
    const boardContent = document.getElementById('board-content');
    const elementsContainer = document.getElementById('elements-container');
    drawingCanvas = document.getElementById('drawing-layer');
    drawingPathsGroup = document.getElementById('drawing-paths-group');
    activeStrokePath = document.getElementById('active-stroke-path');

    // Tool buttons
    const toolSelect = document.getElementById('tool-select');
    const toolMove = document.getElementById('tool-move');
    const toolPen = document.getElementById('tool-pen');
    const toolEraser = document.getElementById('tool-eraser');
    const toolAddText = document.getElementById('tool-add-text');
    const toolAddPhoto = document.getElementById('tool-add-photo');
    const toolAddPose = document.getElementById('tool-add-pose');
    const poseLibrary = document.getElementById('board-pose-library');
    const poseStatus = document.getElementById('board-poses-status');
    const btnClearDrawing = document.getElementById('btn-clear-drawing');
    const penOptionsDrawer = document.getElementById('pen-options-drawer');
    const eraserOptionsDrawer = document.getElementById('eraser-options-drawer');
    const eraserCursor = document.getElementById('eraser-cursor');
    const selectionMarquee = document.getElementById('selection-marquee');
    const eraserSizeSlider = document.getElementById('eraser-size-slider');
    const eraserSizeDisplay = document.getElementById('eraser-size-display');

    // HUD controls
    const hudZoomIn = document.getElementById('hud-zoom-in');
    const hudZoomOut = document.getElementById('hud-zoom-out');
    const hudResetView = document.getElementById('hud-reset-view');
    const hudZoomDisplay = document.getElementById('hud-zoom-display');

    // Modals
    const modalCreateBoard = document.getElementById('modal-create-board');
    const btnSubmitCreateBoard = document.getElementById('btn-submit-create-board');
    const newBoardTitle = document.getElementById('new-board-title');
    const newBoardDesc = document.getElementById('new-board-desc');
    const newBoardCollabs = document.getElementById('new-board-collabs');

    const btnBoardSettings = document.getElementById('btn-board-settings');
    const tools = compactTools();
    const modalBoardSettings = document.getElementById('modal-board-settings');
    const settingsBoardTitle = document.getElementById('settings-board-title');
    const settingsBoardDesc = document.getElementById('settings-board-desc');
    const btnSaveBoardSettings = document.getElementById('btn-save-board-settings');
    const inputAddCollabEmail = document.getElementById('input-add-collab-email');
    const btnAddCollabEmail = document.getElementById('btn-add-collab-email');
    const collabChipsContainer = document.getElementById('collab-chips-container');
    const settingViewViaUrl = document.getElementById('setting-view-via-url');
    const shareLinkBox = document.getElementById('share-link-box');
    const inputShareUrl = document.getElementById('input-share-url');
    const btnCopyShareUrl = document.getElementById('btn-copy-share-url');

    const modalAddPhoto = document.getElementById('modal-add-photo');
    const pickerPhotosGrid = document.getElementById('picker-photos-grid');
    const photoshootCategoryFilter = document.getElementById('photoshoot-category-filter');
    const photoshootCountBadge = document.getElementById('photoshoot-count-badge');
    const inputImgUrl = document.getElementById('input-img-url');
    const btnInsertUrlImg = document.getElementById('btn-insert-url-img');
    const btnPastePinterest = document.getElementById('btn-paste-pinterest');
    const btnPasteClipboardUrl = document.getElementById('btn-paste-clipboard-url');
    const btnClearUrlInput = document.getElementById('btn-clear-url-input');
    const urlStatusText = document.getElementById('url-status-text');
    const urlPreviewBox = document.getElementById('url-preview-box');
    const urlPreviewImg = document.getElementById('url-preview-img');
    const urlPreviewBadge = document.getElementById('url-preview-badge');
    const inputFileLocal = document.getElementById('input-file-local');
    const uploadStatusText = document.getElementById('upload-status-text');

    // --- Moodboard Loading Screen & Progress Bar Controller ---
    const moodboardLoaderEl = document.getElementById('moodboard-loader');
    const loaderBoardTitleEl = document.getElementById('loader-board-title');
    const loaderProgressBarEl = document.getElementById('loader-progress-bar');
    const loaderStatusTextEl = document.getElementById('loader-status-text');
    const loaderProgressPercentEl = document.getElementById('loader-progress-percent');

    let currentLoaderProgress = 0;
    let loaderDismissTimeout = null;
    let isLoaderActive = false;

    const moodboardLoader = {
        show(options = {}) {
            clearTimeout(loaderDismissTimeout);
            isLoaderActive = true;
            if (loaderBoardTitleEl) {
                if (options.title) {
                    loaderBoardTitleEl.textContent = options.title;
                } else if (!options.preserveTitle) {
                    loaderBoardTitleEl.textContent = 'Curating Atelier Canvas';
                }
            }
            this.setProgress(options.initialProgress || 10, options.status || 'Connecting to workspace...');
            if (moodboardLoaderEl) {
                moodboardLoaderEl.classList.add('active');
                moodboardLoaderEl.setAttribute('aria-busy', 'true');
            }
        },

        setProgress(percent, statusText = null) {
            currentLoaderProgress = Math.max(0, Math.min(100, Math.round(percent)));
            if (loaderProgressBarEl) {
                loaderProgressBarEl.style.width = `${currentLoaderProgress}%`;
            }
            if (loaderProgressPercentEl) {
                loaderProgressPercentEl.textContent = `${currentLoaderProgress}%`;
            }
            if (loaderStatusTextEl && statusText) {
                loaderStatusTextEl.textContent = statusText;
            }
        },

        complete(callback) {
            if (!isLoaderActive) return;
            this.setProgress(100, 'Canvas ready');
            clearTimeout(loaderDismissTimeout);
            loaderDismissTimeout = setTimeout(() => {
                this.hide();
                if (typeof callback === 'function') callback();
            }, 260);
        },

        hide() {
            clearTimeout(loaderDismissTimeout);
            isLoaderActive = false;
            document.documentElement.classList.remove('moodboard-loading-direct');
            if (moodboardLoaderEl) {
                moodboardLoaderEl.classList.remove('active');
                moodboardLoaderEl.setAttribute('aria-busy', 'false');
            }
        }
    };

    // --- Toast Notification Helper ---
    const showToast = (message) => {
        const toast = document.getElementById('mb-toast');
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3200);
    };

    // --- Modal Helpers ---
    const openModal = (modal) => {
        if (modal) modal.classList.add('active');
    };
    const closeModal = (modal) => {
        if (modal) modal.classList.remove('active');
    };
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal-overlay');
            if (modal) closeModal(modal);
        });
    });
    document.querySelectorAll('.modal-overlay').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal(modal);
        });
    });

    // Helper: Robust board ID extractor from URL (supports ?id=, ?board=, #id, or /moodboard/<id>/)
    const getBoardIdFromUrl = () => {
        const urlParams = new URLSearchParams(window.location.search);
        const paramId = urlParams.get('id') || urlParams.get('board');
        if (paramId) return paramId;

        const hash = window.location.hash.replace(/^#/, '');
        if (hash) {
            const hashParams = new URLSearchParams(hash);
            const hashId = hashParams.get('id') || hashParams.get('board');
            if (hashId) return hashId;
            if (!['login', 'signup', 'dashboard'].includes(hash) && hash.length >= 5) return hash;
        }

        const pathMatches = window.location.pathname.match(/\/moodboard\/([a-zA-Z0-9_-]+)\/?$/);
        if (pathMatches && pathMatches[1] && pathMatches[1] !== 'index.html' && pathMatches[1] !== 'moodboard') {
            return pathMatches[1];
        }
        return null;
    };

    const getOrCreateLocalBoard = () => {
        let localData = null;
        try {
            const saved = localStorage.getItem('zhukov_local_board');
            if (saved) localData = JSON.parse(saved);
        } catch (_) {}
        if (!localData) {
            localData = {
                id: 'local_' + Date.now(),
                title: 'Untitled Moodboard',
                description: '',
                elements: [],
                drawingPaths: [],
                groups: [],
                trustedEmails: []
            };
        }
        return localData;
    };

    // --- Auth Management ---
    onAuthStateChanged(auth, async (user) => {
        if (currentUser !== user) {
            endPosePicker();
            toolAddPose.hidden = true;
            currentIsAdmin = false;
            images.clearFrames();
        }
        currentUser = user;
        const targetBoardFromUrl = getBoardIdFromUrl();

        if (user) {
            localStorage.setItem('zhukov_logged_in', 'true');

            try {
                const userRef = doc(db, 'users', user.uid);
                const userSnap = await getDoc(userRef);
                if (auth.currentUser !== user) return;
                currentIsAdmin = userSnap.exists() && userSnap.data().role === 'admin';
            } catch (err) {
                if (auth.currentUser !== user) return;
                console.error("User role check failed:", err);
                currentIsAdmin = false;
            }

            localStorage.setItem('zhukov_is_admin', currentIsAdmin ? 'true' : 'false');

            if (window.updateHeaderAuthState) {
                window.updateHeaderAuthState(user, currentIsAdmin);
            }

            if (btnCreateBoard) {
                if (currentIsAdmin) {
                    btnCreateBoard.classList.remove('hidden');
                } else {
                    btnCreateBoard.classList.add('hidden');
                }
            }

            if (authNotice) authNotice.classList.add('hidden');

            // If a board is currently open, immediately re-sync permissions with resolved admin/collaborator state!
            if (activeBoardId && activeBoardData) {
                syncBoardPermissions();
                if (activeBoardCanEdit || activeBoardData.viewViaUrl) renderCanvasElements(activeBoardData.elements);
            } else if (targetBoardFromUrl && !activeBoardId) {
                openMoodboard(targetBoardFromUrl);
            } else if (!activeBoardId) {
                exitBoardToDashboard();
            }
        } else {
            localStorage.removeItem('zhukov_logged_in');
            localStorage.removeItem('zhukov_is_admin');
            currentUser = null;
            currentIsAdmin = false;
            if (window.updateHeaderAuthState) {
                window.updateHeaderAuthState(null, false);
            }
            if (btnCreateBoard) btnCreateBoard.classList.add('hidden');
            
            // Show auth notice on dashboard if dashboard elements present
            if (boardsGrid) boardsGrid.innerHTML = '';
            if (authNotice) authNotice.classList.remove('hidden');
            if (emptyBoardsNotice) emptyBoardsNotice.classList.add('hidden');

            if (activeBoardId && activeBoardData) {
                syncBoardPermissions();
                if (activeBoardData.viewViaUrl) renderCanvasElements(activeBoardData.elements);
            } else if (targetBoardFromUrl && !activeBoardId) {
                openMoodboard(targetBoardFromUrl);
            } else if (!activeBoardId) {
                exitBoardToDashboard();
            }
        }
    });

    // Delegated click listeners for header and dashboard auth buttons
    document.addEventListener('click', (e) => {
        const loginTarget = e.target.closest('#login-btn-header') || e.target.closest('#btn-auth-notice-login');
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

    // --- User-Scoped Action-Based History (Undo / Redo) ---
    // Sync viewport height with mobile/tablet visual viewport to compensate for browser searchbars and tabs
    let lastHeight = 0;
    const syncVisualViewportHeight = () => {
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        if (lastHeight === vh) return;
        lastHeight = vh;
        document.documentElement.style.setProperty('--vvh', `${vh}px`);
    };
    const scheduleHeight = frameTask(syncVisualViewportHeight);
    window.visualViewport?.addEventListener('resize', scheduleHeight);
    window.addEventListener('resize', scheduleHeight);
    syncVisualViewportHeight();

    const recordAction = (action) => {
        undoStack.push(action);
        if (undoStack.length > MAX_HISTORY) undoStack.shift();
        redoStack = [];
        updateUndoRedoButtons();
    };

    const updateUndoRedoButtons = () => {
        if (btnUndoAction) btnUndoAction.disabled = undoStack.length === 0;
        if (btnRedoAction) btnRedoAction.disabled = redoStack.length === 0;
    };

    const performUndo = async () => {
        if (!activeBoardCanEdit || undoStack.length === 0 || !activeBoardData) return;
        const action = undoStack.pop();
        redoStack.push(action);

        switch (action.type) {
            case 'ADD_ELEMENT': {
                activeBoardData.elements = (activeBoardData.elements || []).filter(el => el.id !== action.element.id);
                selectedElementIds.delete(action.element.id);
                if (selectedElementId === action.element.id) {
                    selectedElementId = null;
                }
                renderCanvasElements(activeBoardData.elements);
                updateSelectionToolbar();
                break;
            }
            case 'DELETE_ELEMENT': {
                if (!activeBoardData.elements) activeBoardData.elements = [];
                activeBoardData.elements.push({ ...action.element });
                renderCanvasElements(activeBoardData.elements);
                selectElement(action.element.id);
                break;
            }
            case 'MOVE_ELEMENT': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    el.x = action.from.x;
                    el.y = action.from.y;
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                }
                break;
            }
            case 'MOVE_ELEMENTS':
            case 'MOVE_ITEMS': {
                (action.moves || []).forEach(m => {
                    if (m.isDrawing) {
                        const path = (activeBoardData.drawingPaths || []).find(p => p.id === m.id);
                        if (path && m.fromPoints) {
                            path.points = m.fromPoints.map(pt => ({ x: pt.x, y: pt.y }));
                        }
                    } else {
                        const el = (activeBoardData.elements || []).find(e => e.id === m.id);
                        if (el && m.from) {
                            el.x = m.from.x;
                            el.y = m.from.y;
                        }
                    }
                });
                renderCanvasElements(activeBoardData.elements);
                renderDrawingPaths(activeBoardData.drawingPaths);
                selectedElementIds = new Set((action.moves || []).map(m => m.id));
                selectedElementId = Array.from(selectedElementIds)[0] || null;
                updateSelectedDOM();
                break;
            }
            case 'DELETE_ELEMENTS': {
                if (!activeBoardData.elements) activeBoardData.elements = [];
                activeBoardData.elements.push(...action.elements.map(it => ({ ...it })));
                selectedElementIds = new Set(action.elements.map(it => it.id));
                selectedElementId = Array.from(selectedElementIds)[0] || null;
                renderCanvasElements(activeBoardData.elements);
                updateSelectedDOM();
                break;
            }
            case 'DELETE_ITEMS': {
                if (!activeBoardData.elements) activeBoardData.elements = [];
                if (!activeBoardData.drawingPaths) activeBoardData.drawingPaths = [];
                if (action.elements) {
                    activeBoardData.elements.push(...action.elements.map(it => ({ ...it })));
                }
                if (action.drawings) {
                    activeBoardData.drawingPaths.push(...action.drawings.map(p => ({
                        ...p,
                        points: p.points.map(pt => ({ ...pt }))
                    })));
                }
                selectedElementIds = new Set([
                    ...(action.elements || []).map(it => it.id),
                    ...(action.drawings || []).map(p => p.id)
                ]);
                selectedElementId = Array.from(selectedElementIds)[0] || null;
                renderCanvasElements(activeBoardData.elements);
                renderDrawingPaths(activeBoardData.drawingPaths);
                updateSelectedDOM();
                break;
            }
            case 'TRANSFORM_ITEMS': {
                (action.elements || []).forEach(itemChange => {
                    const el = (activeBoardData.elements || []).find(e => e.id === itemChange.id);
                    if (el && itemChange.from) {
                        el.x = itemChange.from.x;
                        el.y = itemChange.from.y;
                        el.width = itemChange.from.width;
                        el.height = itemChange.from.height;
                        el.rotation = itemChange.from.rotation;
                    }
                });
                (action.drawings || []).forEach(drawChange => {
                    const path = (activeBoardData.drawingPaths || []).find(p => p.id === drawChange.id);
                    if (path && drawChange.fromPoints) {
                        path.points = drawChange.fromPoints.map(pt => ({ ...pt }));
                        if (drawChange.fromSize) path.size = drawChange.fromSize;
                    }
                });
                renderCanvasElements(activeBoardData.elements);
                renderDrawingPaths(activeBoardData.drawingPaths);
                updateSelectedDOM();
                break;
            }
            case 'TRANSFORM_ELEMENT': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    el.x = action.from.x;
                    el.y = action.from.y;
                    el.width = action.from.width;
                    el.height = action.from.height;
                    el.rotation = action.from.rotation;
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                }
                break;
            }
            case 'TRANSFORM_DRAWING': {
                const path = (activeBoardData.drawingPaths || []).find(p => p.id === action.id);
                if (path && action.fromPoints) {
                    path.points = action.fromPoints.map(pt => ({ x: pt.x, y: pt.y }));
                    renderDrawingPaths(activeBoardData.drawingPaths);
                    selectElement(action.id);
                }
                break;
            }
            case 'STYLE_ELEMENT': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    Object.assign(el, action.from);
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                    if (typeof syncStylePanelToItem === 'function') syncStylePanelToItem(el);
                }
                break;
            }
            case 'TEXT_CHANGE': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    el.content = action.from;
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                }
                break;
            }
            case 'DRAW_STROKE': {
                activeBoardData.drawingPaths = (activeBoardData.drawingPaths || []).filter(p => p.id !== action.path.id);
                renderDrawingPaths(activeBoardData.drawingPaths);
                break;
            }
            case 'ERASE_STROKES': {
                activeBoardData.drawingPaths = (action.fromPaths || []).map(p => ({
                    ...p,
                    points: (p.points || []).map(pt => ({ ...pt }))
                }));
                renderDrawingPaths(activeBoardData.drawingPaths);
                updateDrawingSelectionBoxes();
                break;
            }
            case 'CLEAR_DRAWINGS': {
                activeBoardData.drawingPaths = [ ...action.paths ];
                renderDrawingPaths(activeBoardData.drawingPaths);
                break;
            }
            case 'CREATE_GROUP': {
                activeBoardData.groups = (activeBoardData.groups || []).filter(g => g.id !== action.group.id);
                renderGroupTags();
                updateSelectionToolbar();
                break;
            }
            case 'UNGROUP': {
                if (!activeBoardData.groups) activeBoardData.groups = [];
                (action.groups || []).forEach(g => {
                    if (!activeBoardData.groups.some(existing => existing.id === g.id)) {
                        activeBoardData.groups.push({ ...g });
                    }
                });
                renderGroupTags();
                updateSelectionToolbar();
                break;
            }
        }

        updateUndoRedoButtons();
        await queueSaveBoard();
    };

    const performRedo = async () => {
        if (!activeBoardCanEdit || redoStack.length === 0 || !activeBoardData) return;
        const action = redoStack.pop();
        undoStack.push(action);

        switch (action.type) {
            case 'ADD_ELEMENT': {
                if (!activeBoardData.elements) activeBoardData.elements = [];
                activeBoardData.elements.push({ ...action.element });
                renderCanvasElements(activeBoardData.elements);
                selectElement(action.element.id);
                break;
            }
            case 'DELETE_ELEMENT': {
                activeBoardData.elements = (activeBoardData.elements || []).filter(el => el.id !== action.element.id);
                selectedElementIds.delete(action.element.id);
                if (selectedElementId === action.element.id) {
                    selectedElementId = Array.from(selectedElementIds)[0] || null;
                }
                renderCanvasElements(activeBoardData.elements);
                updateSelectedDOM();
                updateSelectionToolbar();
                break;
            }
            case 'DELETE_ELEMENTS': {
                const ids = new Set((action.elements || []).map(it => it.id));
                activeBoardData.elements = (activeBoardData.elements || []).filter(el => !ids.has(el.id));
                deselectAll();
                renderCanvasElements(activeBoardData.elements);
                break;
            }
            case 'DELETE_ITEMS': {
                const elemIds = new Set((action.elements || []).map(it => it.id));
                const drawIds = new Set((action.drawings || []).map(p => p.id));
                activeBoardData.elements = (activeBoardData.elements || []).filter(el => !elemIds.has(el.id));
                activeBoardData.drawingPaths = (activeBoardData.drawingPaths || []).filter(p => !drawIds.has(p.id));
                deselectAll();
                renderCanvasElements(activeBoardData.elements);
                renderDrawingPaths(activeBoardData.drawingPaths);
                break;
            }
            case 'MOVE_ELEMENT': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    el.x = action.to.x;
                    el.y = action.to.y;
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                }
                break;
            }
            case 'MOVE_ELEMENTS':
            case 'MOVE_ITEMS': {
                (action.moves || []).forEach(m => {
                    if (m.isDrawing) {
                        const path = (activeBoardData.drawingPaths || []).find(p => p.id === m.id);
                        if (path && m.toPoints) {
                            path.points = m.toPoints.map(pt => ({ x: pt.x, y: pt.y }));
                        }
                    } else {
                        const el = (activeBoardData.elements || []).find(e => e.id === m.id);
                        if (el && m.to) {
                            el.x = m.to.x;
                            el.y = m.to.y;
                        }
                    }
                });
                renderCanvasElements(activeBoardData.elements);
                renderDrawingPaths(activeBoardData.drawingPaths);
                selectedElementIds = new Set((action.moves || []).map(m => m.id));
                selectedElementId = Array.from(selectedElementIds)[0] || null;
                updateSelectedDOM();
                break;
            }
            case 'TRANSFORM_ITEMS': {
                (action.elements || []).forEach(itemChange => {
                    const el = (activeBoardData.elements || []).find(e => e.id === itemChange.id);
                    if (el && itemChange.to) {
                        el.x = itemChange.to.x;
                        el.y = itemChange.to.y;
                        el.width = itemChange.to.width;
                        el.height = itemChange.to.height;
                        el.rotation = itemChange.to.rotation;
                    }
                });
                (action.drawings || []).forEach(drawChange => {
                    const path = (activeBoardData.drawingPaths || []).find(p => p.id === drawChange.id);
                    if (path && drawChange.toPoints) {
                        path.points = drawChange.toPoints.map(pt => ({ ...pt }));
                        if (drawChange.toSize) path.size = drawChange.toSize;
                    }
                });
                renderCanvasElements(activeBoardData.elements);
                renderDrawingPaths(activeBoardData.drawingPaths);
                updateSelectedDOM();
                break;
            }
            case 'TRANSFORM_ELEMENT': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    el.x = action.to.x;
                    el.y = action.to.y;
                    el.width = action.to.width;
                    el.height = action.to.height;
                    el.rotation = action.to.rotation;
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                }
                break;
            }
            case 'TRANSFORM_DRAWING': {
                const path = (activeBoardData.drawingPaths || []).find(p => p.id === action.id);
                if (path && action.toPoints) {
                    path.points = action.toPoints.map(pt => ({ x: pt.x, y: pt.y }));
                    renderDrawingPaths(activeBoardData.drawingPaths);
                    selectElement(action.id);
                }
                break;
            }
            case 'STYLE_ELEMENT': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    Object.assign(el, action.to);
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                    if (typeof syncStylePanelToItem === 'function') syncStylePanelToItem(el);
                }
                break;
            }
            case 'TEXT_CHANGE': {
                const el = (activeBoardData.elements || []).find(e => e.id === action.id);
                if (el) {
                    el.content = action.to;
                    renderCanvasElements(activeBoardData.elements);
                    selectElement(action.id);
                }
                break;
            }
            case 'DRAW_STROKE': {
                if (!activeBoardData.drawingPaths) activeBoardData.drawingPaths = [];
                activeBoardData.drawingPaths.push({ ...action.path });
                renderDrawingPaths(activeBoardData.drawingPaths);
                break;
            }
            case 'ERASE_STROKES': {
                activeBoardData.drawingPaths = (action.toPaths || []).map(p => ({
                    ...p,
                    points: (p.points || []).map(pt => ({ ...pt }))
                }));
                renderDrawingPaths(activeBoardData.drawingPaths);
                updateDrawingSelectionBoxes();
                break;
            }
            case 'CLEAR_DRAWINGS': {
                activeBoardData.drawingPaths = [];
                renderDrawingPaths(activeBoardData.drawingPaths);
                break;
            }
            case 'CREATE_GROUP': {
                if (!activeBoardData.groups) activeBoardData.groups = [];
                if (!activeBoardData.groups.some(g => g.id === action.group.id)) {
                    activeBoardData.groups.push({ ...action.group });
                }
                renderGroupTags();
                updateSelectionToolbar();
                break;
            }
            case 'UNGROUP': {
                const unIds = new Set((action.groups || []).map(g => g.id));
                activeBoardData.groups = (activeBoardData.groups || []).filter(g => !unIds.has(g.id));
                renderGroupTags();
                updateSelectionToolbar();
                break;
            }
        }

        updateUndoRedoButtons();
        await queueSaveBoard();
    };

    if (btnUndoAction) {
        btnUndoAction.addEventListener('click', performUndo);
    }

    if (btnRedoAction) {
        btnRedoAction.addEventListener('click', performRedo);
    }

    if (btnDeleteSelected) {
        btnDeleteSelected.addEventListener('click', () => {
            deleteSelectedElements();
        });
    }

    // Show/hide the floating selection toolbar and note style panel based on selection
    const noteStylePanel = document.getElementById('note-style-panel');
    const btnStyleNote = document.getElementById('btn-style-note');
    const styleSep = document.getElementById('style-sep');
    const fontSizeSlider = document.getElementById('font-size-slider');
    const fontSizeDisplay = document.getElementById('font-size-display');
    const toggleBold = document.getElementById('toggle-bold');
    const toggleItalic = document.getElementById('toggle-italic');
    const bgColorInput = document.getElementById('bg-color-input');
    const fontColorInput = document.getElementById('font-color-input');

    // --- Group Navigation & Zoom To Fit Group ---
    const zoomToGroup = (group) => {
        if (!group || !group.elementIds || group.elementIds.length === 0 || !activeBoardData) return;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let count = 0;

        group.elementIds.forEach(id => {
            const el = (activeBoardData.elements || []).find(it => it.id === id);
            if (el) {
                const w = Number(el.width) || 200;
                const h = Number(el.height) || 150;
                const rot = (Number(el.rotation) || 0) * (Math.PI / 180);
                const cos = Math.abs(Math.cos(rot));
                const sin = Math.abs(Math.sin(rot));
                const bw = w * cos + h * sin;
                const bh = w * sin + h * cos;
                const cx = el.x + w / 2;
                const cy = el.y + h / 2;

                minX = Math.min(minX, cx - bw / 2);
                minY = Math.min(minY, cy - bh / 2);
                maxX = Math.max(maxX, cx + bw / 2);
                maxY = Math.max(maxY, cy + bh / 2);
                count++;
            }
            const path = (activeBoardData.drawingPaths || []).find(p => p.id === id);
            if (path && path.points && path.points.length > 0) {
                const box = getPathBoundingBox(path);
                if (box) {
                    minX = Math.min(minX, box.x);
                    minY = Math.min(minY, box.y);
                    maxX = Math.max(maxX, box.x + box.width);
                    maxY = Math.max(maxY, box.y + box.height);
                    count++;
                }
            }
        });

        if (count === 0 || !isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) return;

        const vpRect = canvasViewport.getBoundingClientRect();
        const vpWidth = Math.max(300, vpRect.width || window.innerWidth);
        const vpHeight = Math.max(300, vpRect.height || window.innerHeight);

        const contentW = Math.max(60, maxX - minX);
        const contentH = Math.max(60, maxY - minY);

        // Generous padding around the group
        const padX = Math.max(80, vpWidth * 0.12);
        const padTop = Math.max(80, vpHeight * 0.14);
        const padBottom = Math.max(90, vpHeight * 0.16);

        const availableW = Math.max(50, vpWidth - padX * 2);
        const availableH = Math.max(50, vpHeight - padTop - padBottom);

        const scaleX = availableW / contentW;
        const scaleY = availableH / contentH;

        const targetScale = Math.max(0.08, Math.min(2.5, Math.min(scaleX, scaleY)));
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;

        const targetPanX = (vpWidth / 2) - (centerX * targetScale);
        const targetPanY = ((padTop + (vpHeight - padBottom)) / 2) - (centerY * targetScale);

        animateViewportTo(targetPanX, targetPanY, targetScale);
    };

    // Render floating group tags on the right side of the canvas
    const renderGroupTags = () => {
        if (!groupsSidebar || !groupsTagsList) return;
        const groups = (activeBoardData && activeBoardData.groups) || [];
        const count = groups.length;

        // Update button badge
        if (groupsCountBadge) {
            if (count > 0) {
                groupsCountBadge.textContent = count;
                groupsCountBadge.style.display = 'inline-block';
            } else {
                groupsCountBadge.style.display = 'none';
            }
        }

        if (canvasView.style.display === 'none') {
            groupsSidebar.style.display = 'none';
            groupsTagsList.innerHTML = '';
            return;
        }

        if (count === 0) {
            if (!isGroupsSidebarManuallyClosed && groupsSidebar.style.display === 'flex') {
                groupsTagsList.innerHTML = `
                    <div class="groups-empty-tip">
                        No groups created yet.
                        <small>Select multiple elements with the Select tool (V) and click "Group" in the selection toolbar.</small>
                    </div>
                `;
            } else {
                groupsSidebar.style.display = 'none';
                groupsTagsList.innerHTML = '';
            }
            return;
        }

        if (!isGroupsSidebarManuallyClosed) {
            groupsSidebar.style.display = 'flex';
        }
        groupsTagsList.innerHTML = '';

        groups.forEach((grp, idx) => {
            const tag = document.createElement('button');
            tag.className = 'group-tag-item';
            tag.dataset.groupId = grp.id;
            const validCount = (grp.elementIds || []).length;
            tag.title = `Zoom to ${grp.name || `Group ${idx + 1}`} (${validCount} items)`;

            const isGroupSelected = validCount > 0 && grp.elementIds.every(id => selectedElementIds.has(id));
            if (isGroupSelected) tag.classList.add('is-active');

            tag.innerHTML = `
                <span class="group-tag-icon">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>
                </span>
                <span class="group-tag-name">${escapeHtml(grp.name || `Group ${idx + 1}`)}</span>
                <span class="group-tag-count">${validCount}</span>
            `;

            tag.addEventListener('click', (e) => {
                e.stopPropagation();
                if (compactCanvas.matches) btnCloseGroups.click();
                if (canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode')) {
                    zoomToGroup(grp);
                    return;
                }
                selectedElementIds.clear();
                (grp.elementIds || []).forEach(id => selectedElementIds.add(id));
                selectedElementId = grp.elementIds[0] || null;
                updateSelectedDOM();
                updateSelectionToolbar();
                zoomToGroup(grp);
            });

            groupsTagsList.appendChild(tag);
        });
    };

    if (btnToggleGroups) {
        btnToggleGroups.addEventListener('click', () => {
            if (!groupsSidebar) return;
            const isCurrentlyOpen = groupsSidebar.style.display === 'flex';
            if (isCurrentlyOpen) {
                groupsSidebar.style.display = 'none';
                isGroupsSidebarManuallyClosed = true;
            } else {
                groupsSidebar.style.display = 'flex';
                isGroupsSidebarManuallyClosed = false;
                renderGroupTags();
            }
        });
    }

    if (btnCloseGroups) {
        btnCloseGroups.addEventListener('click', (e) => {
            e.stopPropagation();
            if (groupsSidebar) groupsSidebar.style.display = 'none';
            isGroupsSidebarManuallyClosed = true;
        });
    }

    compactCanvas.addEventListener('change', () => {
        isGroupsSidebarManuallyClosed = compactCanvas.matches;
        if (isGroupsSidebarManuallyClosed) groupsSidebar.style.display = 'none';
        else renderGroupTags();
    });

    const createGroupFromSelection = async () => {
        const isViewer = !activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode');
        if (isViewer) return;
        if (selectedElementIds.size <= 1 || !activeBoardData) return;

        let nextNum = 1;
        const existingNames = new Set((activeBoardData.groups || []).map(g => (g.name || '').trim()));
        while (existingNames.has(`Group ${nextNum}`)) {
            nextNum++;
        }
        const defaultName = `Group ${nextNum}`;
        const inputName = prompt('Enter group name (leave empty for default):', defaultName);
        if (inputName === null) return;
        const groupName = inputName.trim() || defaultName;

        const newGroup = {
            id: 'grp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            name: groupName,
            elementIds: Array.from(selectedElementIds)
        };

        if (!activeBoardData.groups) activeBoardData.groups = [];
        activeBoardData.groups.push(newGroup);

        recordAction({ type: 'CREATE_GROUP', group: { ...newGroup } });
        renderGroupTags();
        updateSelectionToolbar();
        await queueSaveBoard();
        showToast(`Group "${newGroup.name}" created!`);
    };

    const ungroupSelected = async () => {
        const isViewer = !activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode');
        if (isViewer) return;
        if (!activeBoardData || !activeBoardData.groups || activeBoardData.groups.length === 0) return;

        const matchingGroups = activeBoardData.groups.filter(g =>
            g.elementIds && g.elementIds.some(id => selectedElementIds.has(id) || id === selectedElementId)
        );
        if (matchingGroups.length === 0) return;

        const matchingGroupIds = new Set(matchingGroups.map(g => g.id));
        const removedGroups = matchingGroups.map(g => ({ ...g }));

        activeBoardData.groups = activeBoardData.groups.filter(g => !matchingGroupIds.has(g.id));

        recordAction({ type: 'UNGROUP', groups: removedGroups });
        renderGroupTags();
        updateSelectionToolbar();
        await queueSaveBoard();
        showToast('Group dissolved.');
    };

    if (btnCreateGroup) {
        btnCreateGroup.addEventListener('click', createGroupFromSelection);
    }
    if (btnUngroup) {
        btnUngroup.addEventListener('click', ungroupSelected);
    }

    function updateSelectionToolbar() {
        if (!selectionToolbar) return;
        const isViewer = !activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode');
        if (isViewer) {
            selectionToolbar.classList.remove('visible');
            if (noteStylePanel) noteStylePanel.classList.remove('open');
            renderGroupTags();
            return;
        }
        const count = selectedElementIds.size || (selectedElementId ? 1 : 0);
        if (count > 0) {
            selectionToolbar.classList.add('visible');

            // 1. Group Button (visible when multiple objects selected and can edit)
            const canGroup = selectedElementIds.size > 1;
            if (btnCreateGroup) btnCreateGroup.style.display = canGroup ? '' : 'none';

            // 2. Ungroup Button (visible when one or more items from a group are selected)
            const hasGroupedSelected = (activeBoardData?.groups || []).some(g =>
                g.elementIds && g.elementIds.some(id => selectedElementIds.has(id) || id === selectedElementId)
            );
            if (btnUngroup) btnUngroup.style.display = hasGroupedSelected ? '' : 'none';

            if (groupSep) groupSep.style.display = (canGroup || hasGroupedSelected) ? '' : 'none';

            // 3. Show "Style" button only when a single text note is selected
            const isSingle = count === 1;
            const singleId = selectedElementId || Array.from(selectedElementIds)[0];
            const item = (isSingle && activeBoardData) ? activeBoardData.elements.find(it => it.id === singleId) : null;
            const isText = item && item.type === 'text';
            if (btnStyleNote) btnStyleNote.style.display = isText ? '' : 'none';
            if (styleSep) styleSep.style.display = isText ? '' : 'none';
            if (!isText && noteStylePanel) noteStylePanel.classList.remove('open');
            if (isText) syncStylePanelToItem(item);
        } else {
            selectionToolbar.classList.remove('visible');
            if (btnCreateGroup) btnCreateGroup.style.display = 'none';
            if (btnUngroup) btnUngroup.style.display = 'none';
            if (groupSep) groupSep.style.display = 'none';
            if (noteStylePanel) noteStylePanel.classList.remove('open');
        }
        renderGroupTags();
    };

    // Sync panel controls to current item styles
    const syncStylePanelToItem = (item) => {
        if (!item) return;
        // Font size
        const fs = item.fontSize || 14;
        if (fontSizeSlider) fontSizeSlider.value = fs;
        if (fontSizeDisplay) fontSizeDisplay.textContent = fs + 'px';
        // Bold/italic
        if (toggleBold) toggleBold.classList.toggle('active', !!item.fontBold);
        if (toggleItalic) toggleItalic.classList.toggle('active', !!item.fontItalic);
        // Swatch active states (bg)
        document.querySelectorAll('#bg-swatches .swatch').forEach(s => {
            s.classList.toggle('active', s.dataset.preset === (item.stylePreset || 'note-dark'));
        });
    };

    // Open/close style panel on Style button
    if (btnStyleNote) {
        btnStyleNote.addEventListener('click', (e) => {
            e.stopPropagation();
            if (noteStylePanel) noteStylePanel.classList.toggle('open');
        });
    }
    document.getElementById('close-style-panel')?.addEventListener('click', () => {
        noteStylePanel?.classList.remove('open');
    });

    // Helper to snapshot styling for a note
    const getNoteStyles = (item) => ({
        stylePreset: item.stylePreset || 'note-dark',
        customBg: item.customBg || '',
        customColor: item.customColor || '',
        fontSize: item.fontSize || 14,
        fontBold: !!item.fontBold,
        fontItalic: !!item.fontItalic
    });

    // Background swatch clicks
    document.querySelectorAll('#bg-swatches .swatch[data-preset]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (!item || item.type !== 'text') return;
            const oldStyles = getNoteStyles(item);
            item.stylePreset = btn.dataset.preset;
            delete item.customBg;
            delete item.customColor;
            const newStyles = getNoteStyles(item);
            recordAction({ type: 'STYLE_ELEMENT', id: item.id, from: oldStyles, to: newStyles });
            renderCanvasElements(activeBoardData.elements);
            selectElement(selectedElementId);
            syncStylePanelToItem(item);
            queueSaveBoard();
        });
    });

    // Custom background color
    let lastCustomBgFrom = null;
    if (bgColorInput) {
        bgColorInput.addEventListener('focus', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (item) lastCustomBgFrom = getNoteStyles(item);
        });
        bgColorInput.addEventListener('input', (e) => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (!item || item.type !== 'text') return;
            if (!lastCustomBgFrom) lastCustomBgFrom = getNoteStyles(item);
            item.customBg = e.target.value;
            item.stylePreset = 'note-custom';
            const body = document.querySelector(`[data-id="${item.id}"] .note-body`);
            if (body) body.style.background = e.target.value;
            queueSaveBoard();
        });
        bgColorInput.addEventListener('change', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (item && lastCustomBgFrom) {
                recordAction({ type: 'STYLE_ELEMENT', id: item.id, from: lastCustomBgFrom, to: getNoteStyles(item) });
                lastCustomBgFrom = null;
            }
        });
    }

    // Font color swatches
    document.querySelectorAll('.swatch[data-font-color]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (!item || item.type !== 'text') return;
            const oldStyles = getNoteStyles(item);
            item.customColor = btn.dataset.fontColor;
            recordAction({ type: 'STYLE_ELEMENT', id: item.id, from: oldStyles, to: getNoteStyles(item) });
            const body = document.querySelector(`[data-id="${item.id}"] .note-body`);
            if (body) {
                body.style.color = item.customColor;
                const ta = body.querySelector('.editable-text');
                if (ta) ta.style.color = item.customColor;
            }
            queueSaveBoard();
        });
    });

    // Custom font color
    let lastFontColorFrom = null;
    if (fontColorInput) {
        fontColorInput.addEventListener('focus', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (item) lastFontColorFrom = getNoteStyles(item);
        });
        fontColorInput.addEventListener('input', (e) => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (!item || item.type !== 'text') return;
            if (!lastFontColorFrom) lastFontColorFrom = getNoteStyles(item);
            item.customColor = e.target.value;
            const body = document.querySelector(`[data-id="${item.id}"] .note-body`);
            if (body) {
                body.style.color = item.customColor;
                const ta = body.querySelector('.editable-text');
                if (ta) ta.style.color = item.customColor;
            }
            queueSaveBoard();
        });
        fontColorInput.addEventListener('change', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (item && lastFontColorFrom) {
                recordAction({ type: 'STYLE_ELEMENT', id: item.id, from: lastFontColorFrom, to: getNoteStyles(item) });
                lastFontColorFrom = null;
            }
        });
    }

    // Font size slider
    let lastFontSizeFrom = null;
    if (fontSizeSlider) {
        fontSizeSlider.addEventListener('mousedown', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (item) lastFontSizeFrom = getNoteStyles(item);
        });
        fontSizeSlider.addEventListener('input', (e) => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (!item || item.type !== 'text') return;
            if (!lastFontSizeFrom) lastFontSizeFrom = getNoteStyles(item);
            item.fontSize = parseInt(e.target.value, 10);
            if (fontSizeDisplay) fontSizeDisplay.textContent = item.fontSize + 'px';
            const body = document.querySelector(`[data-id="${item.id}"] .note-body`);
            if (body) {
                body.style.fontSize = item.fontSize + 'px';
                const ta = body.querySelector('.editable-text');
                if (ta) ta.style.fontSize = item.fontSize + 'px';
            }
            queueSaveBoard();
        });
        fontSizeSlider.addEventListener('change', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (item && lastFontSizeFrom) {
                recordAction({ type: 'STYLE_ELEMENT', id: item.id, from: lastFontSizeFrom, to: getNoteStyles(item) });
                lastFontSizeFrom = null;
            }
        });
    }

    // Bold toggle
    if (toggleBold) {
        toggleBold.addEventListener('click', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (!item || item.type !== 'text') return;
            const oldStyles = getNoteStyles(item);
            item.fontBold = !item.fontBold;
            recordAction({ type: 'STYLE_ELEMENT', id: item.id, from: oldStyles, to: getNoteStyles(item) });
            toggleBold.classList.toggle('active', !!item.fontBold);
            const body = document.querySelector(`[data-id="${item.id}"] .note-body`);
            if (body) {
                body.style.fontWeight = item.fontBold ? '700' : '';
                const ta = body.querySelector('.editable-text');
                if (ta) ta.style.fontWeight = item.fontBold ? '700' : '';
            }
            queueSaveBoard();
        });
    }

    // Italic toggle
    if (toggleItalic) {
        toggleItalic.addEventListener('click', () => {
            if (!selectedElementId || !activeBoardData) return;
            const item = activeBoardData.elements.find(it => it.id === selectedElementId);
            if (!item || item.type !== 'text') return;
            const oldStyles = getNoteStyles(item);
            item.fontItalic = !item.fontItalic;
            recordAction({ type: 'STYLE_ELEMENT', id: item.id, from: oldStyles, to: getNoteStyles(item) });
            toggleItalic.classList.toggle('active', !!item.fontItalic);
            const body = document.querySelector(`[data-id="${item.id}"] .note-body`);
            if (body) {
                body.style.fontStyle = item.fontItalic ? 'italic' : '';
                const ta = body.querySelector('.editable-text');
                if (ta) ta.style.fontStyle = item.fontItalic ? 'italic' : '';
            }
            queueSaveBoard();
        });
    }

    // --- VIEW 1: Dashboard Boards Loader ---
    const renderDashboardCards = (userBoards) => {
        boardsGrid.innerHTML = '';

        if (!userBoards || userBoards.length === 0) {
            emptyBoardsNotice.classList.remove('hidden');
            return;
        } else {
            emptyBoardsNotice.classList.add('hidden');
        }

        userBoards.forEach(board => {
            const card = document.createElement('div');
            card.className = 'board-card';
            
            const elemCount = board.elementCount ?? (board.elements || []).length;
            const collabsCount = board.collaboratorCount ?? (board.trustedEmails || []).length;

            card.innerHTML = `
                <div>
                    <div class="board-card-header">
                        <h3 class="board-card-title">${escapeHtml(board.title || 'Untitled Board')}</h3>
                        <span class="board-badge ${currentIsAdmin ? 'admin-badge' : ''}">${currentIsAdmin ? 'Admin' : 'Collaborator'}</span>
                    </div>
                    <p class="board-card-desc">${escapeHtml(board.description || 'No description provided.')}</p>
                </div>
                <div class="board-card-footer">
                    <div class="board-card-collaborators">
                        <span class="collab-tag">${elemCount} items</span>
                        <span class="collab-tag">${collabsCount} collaborator${collabsCount === 1 ? '' : 's'}</span>
                    </div>
                    ${currentIsAdmin ? `
                        <div class="board-card-admin-actions">
                            <button class="icon-btn-small delete-board-btn" title="Delete Moodboard">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                        </div>
                    ` : ''}
                </div>
            `;

            // Click to open board
            card.addEventListener('click', (e) => {
                if (e.target.closest('.delete-board-btn')) return;
                openMoodboard(board.id);
            });

            // Admin delete handler
            if (currentIsAdmin) {
                const deleteBtn = card.querySelector('.delete-board-btn');
                if (deleteBtn) {
                    deleteBtn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        const confirmed = window.showConfirmModal ? await window.showConfirmModal({
                            title: "Delete Moodboard",
                            message: `Are you sure you want to permanently delete the moodboard "${board.title}"?`,
                            confirmText: "Delete Moodboard",
                            confirmVariant: "red"
                        }) : confirm(`Are you sure you want to permanently delete the moodboard "${board.title}"?`);
                        if (confirmed) {
                            try {
                                invalidateCache('moodboard_');
                                await deleteDoc(doc(db, 'moodboards', board.id));
                                await removeBoardFrames(board.id, currentUser).catch(err => console.warn('Moodboard frame cleanup failed', err));
                                showToast('Moodboard deleted.');
                                loadDashboardBoards();
                            } catch (err) {
                                console.error("Error deleting moodboard:", err);
                                showToast('Error deleting moodboard.');
                            }
                        }
                    });
                }
            }

            boardsGrid.appendChild(card);
        });
    };

    const loadDashboardBoards = async () => {
        moodboardLoader.hide();
        if (!currentUser) return;
        const cacheKey = `moodboard_dashboard_${currentUser.uid}_admin_${currentIsAdmin}`;

        // 1. Instant Cache Render
        const cached = getCachedData(cacheKey);
        if (cached && Array.isArray(cached)) {
            renderDashboardCards(cached);
        } else {
            boardsGrid.innerHTML = '<div style="color: var(--mb-text-muted); font-size: 1.1rem; grid-column: 1/-1; text-align: center; padding: 2rem;">Loading moodboards...</div>';
        }

        try {
            const boardsCol = collection(db, 'moodboards');
            const snap = await getDocs(boardsCol);
            const userBoards = [];

            snap.forEach(docSnap => {
                const data = docSnap.data();
                const trustedUsers = data.trustedUsers || [];
                const trustedEmails = (data.trustedEmails || []).map(e => e.toLowerCase());
                const userEmail = (currentUser.email || '').toLowerCase();

                // Admin sees all. Regular user sees if in trustedUsers or trustedEmails
                if (currentIsAdmin || trustedUsers.includes(currentUser.uid) || trustedEmails.includes(userEmail)) {
                    userBoards.push({
                        id: docSnap.id,
                        title: data.title,
                        description: data.description,
                        elementCount: (data.elements || []).length,
                        collaboratorCount: (data.trustedEmails || []).length
                    });
                }
            });

            if (!isDataEqual(cached, userBoards)) {
                setCachedData(cacheKey, userBoards);
                renderDashboardCards(userBoards);
            } else {
                setCachedData(cacheKey, userBoards);
            }
        } catch (err) {
            console.error("Error loading moodboards:", err);
            if (!cached) {
                boardsGrid.innerHTML = '<div style="color: var(--mb-danger); grid-column: 1/-1; text-align: center; padding: 2rem;">Error loading moodboards. Please check your permissions.</div>';
            }
        }
    };

    // --- Create Moodboard (Admin only) ---
    if (btnCreateBoard) {
        btnCreateBoard.addEventListener('click', () => {
            if (newBoardTitle) newBoardTitle.value = '';
            if (newBoardDesc) newBoardDesc.value = '';
            if (newBoardCollabs) newBoardCollabs.value = '';
            if (modalCreateBoard) openModal(modalCreateBoard);
        });
    }

    if (btnSubmitCreateBoard) {
        btnSubmitCreateBoard.addEventListener('click', async () => {
            const title = newBoardTitle ? newBoardTitle.value.trim() : '';
            if (!title) {
                alert('Please enter a moodboard title.');
                return;
            }

            const description = newBoardDesc ? newBoardDesc.value.trim() : '';
            const emailsRaw = newBoardCollabs ? newBoardCollabs.value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [];

            try {
                invalidateCache('moodboard_');
                const newDocRef = doc(collection(db, 'moodboards'));
                await setDoc(newDocRef, {
                    title: title,
                    description: description,
                    creatorUid: currentUser ? currentUser.uid : 'admin',
                    creatorEmail: currentUser ? currentUser.email : '',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    trustedUsers: currentUser ? [currentUser.uid] : [],
                    trustedEmails: emailsRaw,
                    elements: [],
                    drawingPaths: []
                });

                if (modalCreateBoard) closeModal(modalCreateBoard);
                showToast('Moodboard created!');
                openMoodboard(newDocRef.id);
            } catch (err) {
                console.error("Error creating moodboard:", err);
                showToast('Error creating moodboard.');
            }
        });
    }

    // --- Centralized Board Permissions Synchronizer ---
    function syncBoardPermissions() {
        if (!activeBoardData || !activeBoardId) return;

        const data = activeBoardData;
        const trustedUsers = data.trustedUsers || [];
        const trustedEmails = (data.trustedEmails || []).map(e => (e || '').toLowerCase());
        const userEmail = (currentUser?.email || '').toLowerCase();
        const isCollaborator = Boolean(currentUser && (trustedUsers.includes(currentUser.uid) || (userEmail && trustedEmails.includes(userEmail))));
        const isCreator = Boolean(currentUser && (
            (data.creatorUid && data.creatorUid === currentUser.uid) ||
            (data.creatorEmail && userEmail && data.creatorEmail.toLowerCase() === userEmail)
        ));

        // Admin AND collaborating emails can edit the moodboard canvas
        const canEditCanvas = Boolean(currentUser && (currentIsAdmin || isCreator || isCollaborator));
        activeBoardCanEdit = canEditCanvas;

        // ONLY admin can change the name of a moodboard, description, and who the collaborators are
        const canEditSettings = Boolean(currentUser && currentIsAdmin);
        if (!canEditCanvas && !document.body.classList.contains('is-viewer-mode')) tools.close();
        toolAddPose.hidden = !canEditSettings || activeBoardId.startsWith('local_');
        if (toolAddPose.hidden) endPosePicker();

        const isPublicView = !canEditCanvas && (data.viewViaUrl === true || data.viewViaUrl === 'true');

        if (!canEditCanvas && !isPublicView) {
            showToast('This moodboard is private. Please log in with an authorized account.');
            exitBoardToDashboard();
            return;
        }

        // Update role badge
        if (activeBoardRoleBadge) {
            if (currentIsAdmin) {
                activeBoardRoleBadge.textContent = 'Studio Admin';
                activeBoardRoleBadge.className = 'board-badge admin-badge';
            } else if (isCreator) {
                activeBoardRoleBadge.textContent = 'Creator';
                activeBoardRoleBadge.className = 'board-badge admin-badge';
            } else if (isCollaborator) {
                activeBoardRoleBadge.textContent = 'Collaborator';
                activeBoardRoleBadge.className = 'board-badge';
            } else {
                activeBoardRoleBadge.textContent = 'Viewer (Read-Only)';
                activeBoardRoleBadge.className = 'board-badge';
            }
        }

        // Adjust UI for Viewer (Read-Only) Mode vs Editor Mode
        const floatingTb = document.querySelector('.floating-toolbar');
        const topHistoryBtns = document.querySelector('.top-history-btns');
        const penDrawer = document.getElementById('pen-options-drawer');
        const eraserDrawer = document.getElementById('eraser-options-drawer');
        const selectionTb = document.getElementById('selection-toolbar');
        const noteStyle = document.getElementById('note-style-panel');

        if (!canEditCanvas) {
            if (floatingTb) floatingTb.style.display = 'none';
            if (topHistoryBtns) {
                topHistoryBtns.classList.add('hidden');
                topHistoryBtns.style.display = 'none';
            }
            if (penDrawer) penDrawer.classList.remove('show');
            if (eraserDrawer) eraserDrawer.classList.remove('show');
            if (selectionTb) selectionTb.classList.remove('visible');
            if (noteStyle) noteStyle.classList.remove('open');
            canvasViewport.classList.add('is-viewer-mode');
            document.body.classList.add('is-viewer-mode');
            deselectAll();
            setTool('move');
        } else {
            canvasViewport.classList.remove('is-viewer-mode');
            document.body.classList.remove('is-viewer-mode');
            if (floatingTb) floatingTb.style.display = 'flex';
            if (topHistoryBtns) {
                topHistoryBtns.classList.remove('hidden');
                topHistoryBtns.style.display = 'flex';
            }
            updateUndoRedoButtons();
        }

        // Settings button is strictly for admin only
        if (btnBoardSettings) {
            if (canEditSettings) {
                btnBoardSettings.classList.remove('hidden');
                btnBoardSettings.style.display = '';
            } else {
                btnBoardSettings.classList.add('hidden');
                btnBoardSettings.style.display = 'none';
            }
        }

        // Ensure text elements textarea state matches permissions
        if (elementsContainer) {
            elementsContainer.querySelectorAll('.board-element-text textarea.editable-text').forEach(ta => {
                ta.readOnly = !canEditCanvas;
                ta.disabled = !canEditCanvas;
            });
        }

        renderGroupTags();
    }

    // --- Open & Realtime Sync of a Moodboard Canvas ---
    let boardGeneration = 0;
    let cacheRevision = 0;
    function cacheBoard(id, data, generation) {
        const revision = ++cacheRevision;
        const save = () => {
            if (generation === boardGeneration && revision === cacheRevision)
                setCachedData('moodboard_board_' + id, { ...data, id });
        };
        if (window.requestIdleCallback) window.requestIdleCallback(save, { timeout: 1200 });
        else setTimeout(save, 120);
    }

    // Let the first visible images start before dismissing the loader.
    function finishBoardLoad(generation) {
        const pending = [];
        for (const img of elementsContainer.querySelectorAll('.board-element-image img')) {
            if (pending.length === 6) break;
            if (!img.complete) pending.push(img);
        }

        const finish = () => {
            clearTimeout(timeout);
            for (const img of pending) {
                img.removeEventListener('load', onReady);
                img.removeEventListener('error', onReady);
            }
            if (generation === boardGeneration) moodboardLoader.complete();
        };
        let loaded = 0;
        const onReady = () => {
            if (generation !== boardGeneration) return finish();
            loaded++;
            moodboardLoader.setProgress(55 + 35 * loaded / pending.length, `Preloading media (${loaded}/${pending.length})...`);
            if (loaded === pending.length) finish();
        };
        const timeout = setTimeout(finish, 500);
        for (const img of pending) {
            img.addEventListener('load', onReady);
            img.addEventListener('error', onReady);
        }
        if (!pending.length) finish();
    }

    const openMoodboard = (boardId) => {
        endPosePicker();
        resetNavigation();
        const generation = ++boardGeneration;
        images.clearFrames();
        cancelElementGesture();
        stopViewportAnimation();
        scheduleViewportPaint.cancel();
        activeBoardId = boardId;
        activeBoardCanEdit = false;
        isGroupsSidebarManuallyClosed = compactCanvas.matches;
        groupsSidebar.style.display = 'none';
        tools.close();
        document.body.classList.add('inside-board');
        if (dashboardView) dashboardView.style.display = 'none';
        if (canvasView) canvasView.style.display = 'flex';
        undoStack = [];
        redoStack = [];
        selectedElementId = null;
        selectedElementIds.clear();
        updateSelectionToolbar();

        const floatingToolbar = document.querySelector('.floating-toolbar');
        const undoRedoBtns = document.querySelector('.top-history-btns');
        if (floatingToolbar) floatingToolbar.style.display = 'none';
        if (undoRedoBtns) {
            undoRedoBtns.classList.add('hidden');
            undoRedoBtns.style.display = 'none';
        }
        if (btnBoardSettings) {
            btnBoardSettings.classList.add('hidden');
            btnBoardSettings.style.display = 'none';
        }

        let isFirstLoadForBoard = true;
        // Instant Cache Loading for this board
        const cachedBoard = getCachedData(`moodboard_board_${boardId}`);

        // Display Loading Screen with progress bar
        moodboardLoader.show({
            title: cachedBoard?.title || 'Curating Atelier Canvas',
            status: 'Authenticating workspace...',
            initialProgress: 20
        });

        if (cachedBoard) {
            activeBoardData = cachedBoard;
            if (activeBoardTitle) activeBoardTitle.innerText = activeBoardData.title || 'Untitled Moodboard';
            moodboardLoader.setProgress(40, 'Rendering cached workspace...');
            renderCanvasElements(activeBoardData.elements || []);
            renderDrawingPaths(activeBoardData.drawingPaths || []);
            syncBoardPermissions();
            if (generation !== boardGeneration) return;
            // Automatically reset/fit view to framed elements on opening
            requestAnimationFrame(() => {
                if (generation === boardGeneration && isFirstLoadForBoard) {
                    fitViewToElements(activeBoardData.elements, activeBoardData.drawingPaths, false);
                }
            });
        } else {
            centerViewport();
            moodboardLoader.setProgress(35, 'Fetching board from atelier cloud...');
        }

        // Update URL with query param ?id= to support all hosting environments
        const newUrl = boardId.startsWith('local_') ? '/moodboard/' : `/moodboard/?id=${encodeURIComponent(boardId)}`;
        const boardUrl = new URL(window.zhLocale.path(newUrl), location.origin);
        if (getBoardIdFromUrl() === boardId) {
            for (const [k, v] of new URLSearchParams(location.search)) {
                if (k !== 'id' && k !== 'board') boardUrl.searchParams.append(k, v);
            }
            boardUrl.hash = location.hash;
        }
        history.pushState({ boardId }, '', boardUrl);

        // Listen for Realtime updates from Firestore
        if (unsubscribeBoardSnapshot) unsubscribeBoardSnapshot();
        const boardRef = doc(db, 'moodboards', boardId);

        unsubscribeBoardSnapshot = onSnapshot(boardRef, (docSnap) => {
            if (generation !== boardGeneration) return;
            if (!docSnap.exists()) {
                moodboardLoader.hide();
                showToast('Moodboard not found or was deleted.');
                exitBoardToDashboard();
                return;
            }

            const data = docSnap.data();

            // Preserve in-progress textarea text if the user is currently typing
            const activeEl = document.activeElement;
            const isEditingText = activeEl && activeEl.classList.contains('editable-text');
            const activeEditingId = isEditingText && activeEl.closest('.board-element') ? 
                activeEl.closest('.board-element').dataset.id : null;
            const currentEditingText = isEditingText ? activeEl.value : null;

            activeBoardData = { id: docSnap.id, ...data };
            if (!activeBoardData.elements) activeBoardData.elements = [];
            if (!activeBoardData.drawingPaths) activeBoardData.drawingPaths = [];
            activeBoardData.drawingPaths = activeBoardData.drawingPaths.filter(p => !p.isEraser);
            if (!activeBoardData.groups) activeBoardData.groups = [];
            if (!activeBoardData.trustedEmails) activeBoardData.trustedEmails = [];

            if (activeEditingId && currentEditingText !== null) {
                const activeItem = activeBoardData.elements.find(it => it.id === activeEditingId);
                if (activeItem) {
                    activeItem.content = currentEditingText;
                }
            }

            activeBoardTitle.textContent = activeBoardData.title || 'Untitled Board';
            if (loaderBoardTitleEl && activeBoardData.title) {
                loaderBoardTitleEl.textContent = activeBoardData.title;
            }

            // Sync role badge, toolbar, settings visibility, and view mode
            syncBoardPermissions();

            if (generation !== boardGeneration) return;
            if (isFirstLoadForBoard) {
                moodboardLoader.setProgress(55, 'Composing layout & checking assets...');
            }

            renderCanvasElements(activeBoardData.elements);
            renderDrawingPaths(activeBoardData.drawingPaths);
            if (isFirstLoadForBoard) {
                isFirstLoadForBoard = false;
                requestAnimationFrame(() => {
                    if (generation !== boardGeneration) return;
                    fitViewToElements(activeBoardData.elements, activeBoardData.drawingPaths, false);
                    requestAnimationFrame(() => {
                        if (generation === boardGeneration) finishBoardLoad(generation);
                    });
                });
            }
            // Only persist the layout. Defer synchronous storage while interacting.
            cacheBoard(boardId, data, generation);
        }, (error) => {
            if (generation !== boardGeneration) return;
            console.error("Realtime sync error:", error);
            moodboardLoader.hide();
            showToast("Access denied or permission issue.");
            exitBoardToDashboard();
        });
    };

    const exitBoardToDashboard = async () => {
        endPosePicker();
        tools.close();
        resetNavigation();
        boardGeneration++;
        images.clearFrames();
        moodboardLoader.hide();
        if (activeBoardId && activeBoardData && activeBoardCanEdit) {
            await cleanAndSaveBoard();
        }
        if (unsubscribeBoardSnapshot) {
            unsubscribeBoardSnapshot();
            unsubscribeBoardSnapshot = null;
        }
        activeBoardCanEdit = false;
        window.location.href = window.zhLocale.path('/mood-dash/');
    };

    btnBackToDashboard.addEventListener('click', exitBoardToDashboard);

    // Handle browser back/forward
    window.addEventListener('popstate', (e) => {
        const state = e.state;
        if (state && state.boardId) {
            openMoodboard(state.boardId);
        } else {
            exitBoardToDashboard();
        }
    });

    // --- Touch gesture state for mobile pinch zoom & two-finger pan ---
    const activeTouches = new Map();
    let pinch = null;

    // Pointer events can arrive faster than the screen refreshes. Keep the latest
    // input and allow a final synchronous paint before recording an edit.
    function frameTask(paint) {
        let frame = null;
        let latest;
        function run() {
            const value = latest;
            latest = undefined;
            frame = null;
            paint(value);
        }
        function schedule(value) {
            latest = value;
            if (frame === null) frame = requestAnimationFrame(run);
        }
        schedule.flush = () => {
            if (frame === null) return;
            cancelAnimationFrame(frame);
            run();
        };
        schedule.cancel = () => {
            if (frame !== null) cancelAnimationFrame(frame);
            frame = null;
            latest = undefined;
        };
        return schedule;
    }

    // Only the world moves during gestures. Share the viewport read for one frame.
    let inputRect = null;
    function getInputRect() {
        if (!inputRect) {
            inputRect = canvasViewport.getBoundingClientRect();
            requestAnimationFrame(() => { inputRect = null; });
        }
        return inputRect;
    }
    window.addEventListener('resize', () => { inputRect = null; });

    // --- Canvas Viewport Navigation (Pan & Zoom) ---
    // On touchscreens a full-size world can exhaust the tile budget even at
    // 10% zoom. Size the layout in coarse steps and move it at the exact scale.
    const adaptiveZoom = boardContent && CSS.supports('zoom', 'calc(1 / 2)') &&
        matchMedia('(any-pointer: coarse), (max-width: 1120px)').matches;
    if (adaptiveZoom) canvasWorld.classList.add('adaptive-zoom');
    const detailLevel = scale => Math.min(1, 2 ** Math.round(Math.log2(scale)));
    let overviewScale = 1 / 8;
    let contentScale = 1;
    let navigating = false;
    function paintWorld() {
        if (adaptiveZoom) {
            const ratio = viewportScale / contentScale;
            // Reuse the current layout through a pinch, except for very large
            // changes. Restore detail when the fingers lift. The dead band
            // prevents repeated layout changes near a zoom boundary.
            const limit = navigating ? 4 : 1.5;
            if ((ratio < 1 / limit && contentScale > overviewScale) || (ratio > limit && contentScale < 1)) {
                contentScale = Math.max(overviewScale, detailLevel(viewportScale));
                boardContent.style.setProperty('--board-detail', contentScale);
                boardContent.classList.toggle('overview', contentScale < 1);
            }
        }
        canvasWorld.style.transform = `translate3d(${viewportPanX}px, ${viewportPanY}px, 0) scale(${viewportScale / contentScale})`;
    }
    const updateViewportTransform = () => {
        paintWorld();
        const zoom = `${Math.round(viewportScale * 100)}%`;
        if (hudZoomDisplay.textContent !== zoom) hudZoomDisplay.textContent = zoom;
        if (activeTool === 'eraser') updateEraserCursor();
    };

    const scheduleViewportPaint = frameTask(updateViewportTransform);
    function beginNavigation() {
        scheduleViewportPaint.cancel();
        stopViewportAnimation();
        navigating = true;
        images.setMoving(true);
    }
    function settleNavigation() {
        if (!navigating) return;
        navigating = false;
        updateViewportTransform();
        images.setMoving(false);
    }
    // Keep the part of the canvas being edited in view across device rotation.
    // Ignore height-only changes caused by an on-screen keyboard.
    let previousSize;
    new ResizeObserver(([entry]) => {
        const {width, height} = entry.contentRect;
        if (!width || !height) return;
        const old = previousSize;
        previousSize = { width, height };
        if (!old || old.width === width || !activeBoardData || isPanning) return;
        stopViewportAnimation();
        viewportPanX += (width - old.width) / 2;
        viewportPanY += (height - old.height) / 2;
        scheduleViewportPaint();
    }).observe(canvasViewport);
    const topBar = document.querySelector('.canvas-top-bar');
    new ResizeObserver(() => {
        canvasView.style.setProperty('--mb-below-header', (topBar.offsetTop + topBar.offsetHeight + 8) + 'px');
    }).observe(topBar);
    let viewportAnimId = null;
    const stopViewportAnimation = () => {
        if (viewportAnimId !== null) cancelAnimationFrame(viewportAnimId);
        viewportAnimId = null;
    };
    const animateViewportTo = (targetPanX, targetPanY, targetScale) => {
        stopViewportAnimation();
        const startPanX = viewportPanX;
        const startPanY = viewportPanY;
        const startScale = viewportScale;
        const startTime = performance.now();
        const duration = 280;

        const step = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / duration);
            const ease = 1 - Math.pow(1 - progress, 3);

            viewportPanX = startPanX + (targetPanX - startPanX) * ease;
            viewportPanY = startPanY + (targetPanY - startPanY) * ease;
            viewportScale = startScale + (targetScale - startScale) * ease;
            updateViewportTransform();

            if (progress < 1) {
                viewportAnimId = requestAnimationFrame(step);
            } else {
                viewportAnimId = null;
            }
        };

        viewportAnimId = requestAnimationFrame(step);
    };

    const centerViewport = () => {
        const vpRect = canvasViewport.getBoundingClientRect();
        viewportScale = 1.0;
        viewportPanX = (vpRect.width / 2) - 3000;
        viewportPanY = (vpRect.height / 2) - 3000;
        updateViewportTransform();
    };

    // Auto-fit & zoom to view all existing elements and drawings
    const fitViewToElements = (elements, drawingPaths, smooth = false) => {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let count = 0;

        // Gather all elements (passed array, activeBoardData, or live DOM)
        let allItems = [];
        if (Array.isArray(elements) && elements.length > 0) {
            allItems = elements;
        } else if (Array.isArray(activeBoardData?.elements) && activeBoardData.elements.length > 0) {
            allItems = activeBoardData.elements;
        } else {
            document.querySelectorAll('.board-element:not(.board-element-drawing)').forEach(domEl => {
                const ex = parseFloat(domEl.style.left) || domEl.offsetLeft || 0;
                const ey = parseFloat(domEl.style.top) || domEl.offsetTop || 0;
                const ew = parseFloat(domEl.style.width) || domEl.offsetWidth || 240;
                const eh = parseFloat(domEl.style.height) || domEl.offsetHeight || 200;
                allItems.push({ x: ex, y: ey, width: ew, height: eh });
            });
        }

        allItems.forEach(el => {
            const ex = Number(el.x) || 0;
            const ey = Number(el.y) || 0;
            const ew = Number(el.width) || 240;
            const eh = Number(el.height) || 200;
            const rot = Number(el.rotation) || 0;

            // Calculate rotated bounding box to prevent corner clipping
            const rad = rot * (Math.PI / 180);
            const cos = Math.abs(Math.cos(rad));
            const sin = Math.abs(Math.sin(rad));
            const boundW = ew * cos + eh * sin;
            const boundH = ew * sin + eh * cos;
            const cx = ex + ew / 2;
            const cy = ey + eh / 2;

            minX = Math.min(minX, cx - boundW / 2);
            minY = Math.min(minY, cy - boundH / 2);
            maxX = Math.max(maxX, cx + boundW / 2);
            maxY = Math.max(maxY, cy + boundH / 2);
            count++;
        });

        // Gather all vector drawings
        let allDrawings = [];
        if (Array.isArray(drawingPaths) && drawingPaths.length > 0) {
            allDrawings = drawingPaths;
        } else if (Array.isArray(activeBoardData?.drawingPaths) && activeBoardData.drawingPaths.length > 0) {
            allDrawings = activeBoardData.drawingPaths;
        }

        allDrawings.forEach(path => {
            if (path.isEraser) return;
            const pad = (Number(path.size) || 6) / 2 + 6;
            (path.points || []).forEach(pt => {
                const px = Number(pt.x);
                const py = Number(pt.y);
                if (isFinite(px) && isFinite(py)) {
                    minX = Math.min(minX, px - pad);
                    minY = Math.min(minY, py - pad);
                    maxX = Math.max(maxX, px + pad);
                    maxY = Math.max(maxY, py + pad);
                    count++;
                }
            });
        });

        // If moodboard is completely empty
        if (count === 0 || !isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) {
            centerViewport();
            return;
        }

        const vpRect = canvasViewport.getBoundingClientRect();
        const vpWidth = Math.max(300, vpRect.width || window.innerWidth);
        const vpHeight = Math.max(300, vpRect.height || window.innerHeight);

        const contentW = Math.max(60, maxX - minX);
        const contentH = Math.max(60, maxY - minY);

        // Safe margins accounting for top bar, HUD, and bottom toolbar
        const padX = vpWidth < 600 ? Math.max(16, vpWidth * 0.05) : Math.max(50, vpWidth * 0.08);
        const padTop = Math.max(60, vpHeight * 0.12);
        const padBottom = Math.max(80, vpHeight * 0.16);

        const availableW = Math.max(50, vpWidth - padX * 2);
        const availableH = Math.max(50, vpHeight - padTop - padBottom);

        const scaleX = availableW / contentW;
        const scaleY = availableH / contentH;

        // Auto zoom: compute the exact scale needed to fit all items (allows zoom down to 0.04x)
        const targetScale = Math.max(0.04, Math.min(1.0, Math.min(scaleX, scaleY)));
        // Once the board fits, reuse its overview instead of rebuilding it on
        // every smaller pinch. Cap the 6000-unit workspace at 750 CSS pixels.
        overviewScale = Math.min(1 / 8, detailLevel(targetScale));

        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;

        const targetPanX = (vpWidth / 2) - (centerX * targetScale);
        const targetPanY = ((padTop + (vpHeight - padBottom)) / 2) - (centerY * targetScale);

        if (smooth) {
            animateViewportTo(targetPanX, targetPanY, targetScale);
        } else {
            viewportScale = targetScale;
            viewportPanX = targetPanX;
            viewportPanY = targetPanY;
            updateViewportTransform();
        }
    };

    const zoomAroundPoint = (screenX, screenY, newScale) => {
        newScale = Math.max(0.05, Math.min(4.0, newScale));
        const rect = getInputRect();
        const mouseX = screenX - rect.left;
        const mouseY = screenY - rect.top;

        viewportPanX = mouseX - (mouseX - viewportPanX) * (newScale / viewportScale);
        viewportPanY = mouseY - (mouseY - viewportPanY) * (newScale / viewportScale);
        viewportScale = newScale;
        stopViewportAnimation();
        scheduleViewportPaint();
    };

    hudZoomIn.addEventListener('click', () => {
        const rect = getInputRect();
        zoomAroundPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, viewportScale + 0.2);
    });
    hudZoomOut.addEventListener('click', () => {
        const rect = getInputRect();
        zoomAroundPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, viewportScale - 0.2);
    });
    hudResetView.addEventListener('click', () => {
        fitViewToElements(undefined, undefined, true);
    });

    // Mouse wheel zoom directly with wheel or pinch trackpad
    canvasViewport.addEventListener('wheel', (e) => {
        e.preventDefault();
        const zoomDelta = e.ctrlKey ? -e.deltaY * 0.015 : -Math.sign(e.deltaY) * 0.12;
        const targetScale = viewportScale + zoomDelta;
        zoomAroundPoint(e.clientX, e.clientY, targetScale);
    }, { passive: false });

    // Touch & Pinch-to-zoom and Two-Finger Pan on Mobile / Tablets
    const cancelElementGesture = () => {
        handleElementDragMove.cancel();
        finishTouchDrag(false);
        handleElementTransformMove.cancel();
        isDraggingElement = false;
        isTransformingElement = false;
        elementsContainer.classList.remove('is-dragging-active');
    };

    // Pointer input is scoped to the canvas. A second finger can land on any
    // element, including a handle, without starting an edit of its own.
    function anchorPinch() {
        const [a, b] = activeTouches.values();
        const { left, top } = canvasViewport.getBoundingClientRect();
        const x = (a.x + b.x) / 2 - left;
        const y = (a.y + b.y) / 2 - top;
        pinch = {
            left, top, worldX: (x - viewportPanX) / viewportScale,
            worldY: (y - viewportPanY) / viewportScale,
            scalePerPixel: viewportScale / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
        };
    }

    canvasViewport.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'touch') return;
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouches.size === 1) {
            if (activeTool === 'move' || !activeBoardCanEdit) beginNavigation();
            return;
        }
        e.stopPropagation();
        if (activeTouches.size > 2) return;
        beginNavigation();
        isPanning = false;
        isMarqueeSelecting = false;
        scheduleSelectionPaint.cancel();
        selectionMarquee?.classList.remove('active');
        if (isDraggingElement || isTransformingElement) cancelElementGesture();
        if (isDrawingStroke) endStroke();
        if (selectedElementIds.size || selectedElementId) deselectAll();
        scheduleEraserCursor.cancel();
        eraserCursor?.classList.remove('visible');
        anchorPinch();
    }, { capture: true, passive: true });

    function movePinch() {
        const [a, b] = activeTouches.values();
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        viewportScale = Math.max(.05, Math.min(4, pinch.scalePerPixel * distance));
        viewportPanX = (a.x + b.x) / 2 - pinch.left - pinch.worldX * viewportScale;
        viewportPanY = (a.y + b.y) / 2 - pinch.top - pinch.worldY * viewportScale;
        // Pointer moves are already aligned to display updates on many tablets.
        // Set just the transform now, without reading layout or queuing another frame.
        paintWorld();
    }

    function finishTouch(e) {
        if (e.pointerType !== 'touch') return false;
        if (!activeTouches.delete(e.pointerId)) return true;
        if (activeTouches.size >= 2) {
            anchorPinch();
            return true;
        }
        if (pinch) {
            pinch = null;
            if (activeTouches.size && activeTool === 'move' && e.type !== 'pointercancel') {
                const [finger] = activeTouches.values();
                panStartX = finger.x - viewportPanX;
                panStartY = finger.y - viewportPanY;
                isPanning = true;
                return true;
            }
        }
        settleNavigation();
        return false;
    }

    function resetNavigation() {
        activeTouches.clear();
        pinch = null;
        isPanning = false;
        isSpacePressed = false;
        canvasViewport.classList.remove('is-panning');
        settleNavigation();
    }
    window.addEventListener('blur', resetNavigation);

    // Viewport Panning Drag (Middle click, Spacebar + Click, or Move Tool)
    let isSpacePressed = false;
    window.addEventListener('keydown', (e) => {
        if (poseLibrary.open || tools.isOpen()) return;
        if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
            isSpacePressed = true;
            canvasViewport.classList.add('is-panning');
        }
        // Keyboard Shortcuts (skip when typing in text fields)
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

        // Toggle Groups menu shortcut works for both viewers and editors
        if (!e.ctrlKey && !e.metaKey && (e.key === 'g' || e.key === 'G')) {
            if (btnToggleGroups) btnToggleGroups.click();
            return;
        }

        const isViewer = !activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode');
        if (isViewer) {
            // View-Only mode: block all edit & tool switch shortcuts
            return;
        }

        // Undo / Redo
        if (e.ctrlKey || e.metaKey) {
            if (e.key === 'z' || e.key === 'Z') {
                if (e.shiftKey) {
                    // Ctrl+Shift+Z = Redo
                    if (btnRedoAction && !btnRedoAction.disabled) btnRedoAction.click();
                } else {
                    // Ctrl+Z = Undo
                    if (btnUndoAction && !btnUndoAction.disabled) btnUndoAction.click();
                }
                e.preventDefault();
                return;
            }
            if (e.key === 'y' || e.key === 'Y') {
                if (btnRedoAction && !btnRedoAction.disabled) btnRedoAction.click();
                e.preventDefault();
                return;
            }
        }

        if ((e.ctrlKey || e.metaKey) && (e.key === 'g' || e.key === 'G')) {
            e.preventDefault();
            if (e.shiftKey) {
                ungroupSelected();
            } else {
                createGroupFromSelection();
            }
            return;
        }

        if (e.key === 'v' || e.key === 'V') setTool('select');
        if (e.key === 'h' || e.key === 'H' || e.key === 'm' || e.key === 'M') setTool('move');
        if (e.key === 'p' || e.key === 'P') setTool('pen');
        if (e.key === 'e' || e.key === 'E') setTool('eraser');
        if (e.key === 't' || e.key === 'T') addNewTextElement();
        if (e.key === 'Delete' || e.key === 'Backspace') {
            deleteSelectedElements();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            isSpacePressed = false;
            if (activeTool !== 'move') canvasViewport.classList.remove('is-panning');
        }
    });

    // Helper: Convert Screen coords to Canvas World coords
    const screenToWorld = (screenX, screenY) => {
        const rect = getInputRect();
        const xInViewport = screenX - rect.left;
        const yInViewport = screenY - rect.top;
        return {
            x: (xInViewport - viewportPanX) / viewportScale,
            y: (yInViewport - viewportPanY) / viewportScale
        };
    };

    // --- Eraser Visual Cursor Ring Tracking ---
    let lastPointerPos = null;
    const updateEraserCursor = (e) => {
        if (!eraserCursor) return;
        if (activeTool !== 'eraser') {
            eraserCursor.classList.remove('visible');
            return;
        }
        if (e) {
            lastPointerPos = { clientX: e.clientX, clientY: e.clientY };
        }
        if (lastPointerPos) {
            const rect = getInputRect();
            if (lastPointerPos.clientX < rect.left || lastPointerPos.clientX > rect.right ||
                lastPointerPos.clientY < rect.top || lastPointerPos.clientY > rect.bottom) {
                eraserCursor.classList.remove('visible');
                return;
            }
            const x = lastPointerPos.clientX - rect.left;
            const y = lastPointerPos.clientY - rect.top;
            const screenDiameter = Math.max(10, eraserSize * viewportScale);
            eraserCursor.style.left = `${x}px`;
            eraserCursor.style.top = `${y}px`;
            eraserCursor.style.width = `${screenDiameter}px`;
            eraserCursor.style.height = `${screenDiameter}px`;
            eraserCursor.classList.add('visible');
        }
    };

    const scheduleEraserCursor = frameTask(updateEraserCursor);
    window.addEventListener('pointermove', (e) => {
        if (activeTool === 'eraser' && !isPanning && !pinch) {
            scheduleEraserCursor(e);
        }
    });

    canvasViewport.addEventListener('pointerleave', () => {
        scheduleEraserCursor.cancel();
        if (eraserCursor) eraserCursor.classList.remove('visible');
    });

    canvasViewport.addEventListener('pointerenter', (e) => {
        if (activeTool === 'eraser' && !isPanning && !pinch) {
            updateEraserCursor(e);
        }
    });

    // Prevent default middle click autoscroll in browsers
    window.addEventListener('auxclick', (e) => {
        if (e.button === 1) e.preventDefault();
    });

    // --- Toolbar & Tool Selection ---
    function setTool(tool) {
        const isViewer = !activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode');
        if (isViewer) {
            tool = 'move';
        }
        activeTool = tool;
        [toolSelect, toolMove, toolPen, toolEraser].filter(Boolean).forEach(b => b.classList.remove('active'));
        canvasViewport.classList.remove('is-drawing', 'is-eraser-active', 'is-move-tool');
        drawingCanvas.classList.remove('drawing-active');
        if (eraserCursor) eraserCursor.classList.remove('visible');

        if (tool === 'select') {
            if (toolSelect) toolSelect.classList.add('active');
            if (penOptionsDrawer) penOptionsDrawer.classList.remove('show');
            if (eraserOptionsDrawer) eraserOptionsDrawer.classList.remove('show');
        } else if (tool === 'move') {
            if (toolMove) toolMove.classList.add('active');
            canvasViewport.classList.add('is-move-tool');
            if (penOptionsDrawer) penOptionsDrawer.classList.remove('show');
            if (eraserOptionsDrawer) eraserOptionsDrawer.classList.remove('show');
            deselectAll();
        } else if (tool === 'pen') {
            if (toolPen) toolPen.classList.add('active');
            if (penOptionsDrawer) penOptionsDrawer.classList.add('show');
            if (eraserOptionsDrawer) eraserOptionsDrawer.classList.remove('show');
            canvasViewport.classList.add('is-drawing');
            drawingCanvas.classList.add('drawing-active');
            deselectAll();
        } else if (tool === 'eraser') {
            if (toolEraser) toolEraser.classList.add('active');
            if (penOptionsDrawer) penOptionsDrawer.classList.remove('show');
            if (eraserOptionsDrawer) eraserOptionsDrawer.classList.add('show');
            canvasViewport.classList.add('is-drawing', 'is-eraser-active');
            drawingCanvas.classList.add('drawing-active');
            deselectAll();
            updateEraserCursor();
        }
    }

    if (toolSelect) toolSelect.addEventListener('click', () => setTool('select'));
    if (toolMove) toolMove.addEventListener('click', () => setTool('move'));
    function chooseDrawingTool(name, drawer) {
        if (activeTool === name && canvasView.classList.contains('is-compact')) drawer.classList.toggle('show');
        else setTool(name);
    }
    if (toolPen) toolPen.addEventListener('click', () => chooseDrawingTool('pen', penOptionsDrawer));
    if (toolEraser) toolEraser.addEventListener('click', () => chooseDrawingTool('eraser', eraserOptionsDrawer));

    // Pen colors & brush sizes
    document.querySelectorAll('.color-dot').forEach(dot => {
        dot.addEventListener('click', () => {
            document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('selected'));
            dot.classList.add('selected');
            penColor = dot.dataset.color;
        });
    });

    document.querySelectorAll('.size-pill:not(.eraser-size-pill)').forEach(pill => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('.size-pill:not(.eraser-size-pill)').forEach(p => p.classList.remove('selected'));
            pill.classList.add('selected');
            penSize = parseInt(pill.dataset.size, 10);
        });
    });

    // Eraser size presets & slider
    document.querySelectorAll('.eraser-size-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('.eraser-size-pill').forEach(p => p.classList.remove('selected'));
            pill.classList.add('selected');
            eraserSize = parseInt(pill.dataset.eraserSize, 10);
            if (eraserSizeSlider) eraserSizeSlider.value = eraserSize;
            if (eraserSizeDisplay) eraserSizeDisplay.textContent = `${eraserSize}px`;
            updateEraserCursor();
        });
    });

    if (eraserSizeSlider) {
        eraserSizeSlider.addEventListener('input', (e) => {
            eraserSize = parseInt(e.target.value, 10);
            if (eraserSizeDisplay) eraserSizeDisplay.textContent = `${eraserSize}px`;
            document.querySelectorAll('.eraser-size-pill').forEach(p => {
                p.classList.toggle('selected', parseInt(p.dataset.eraserSize, 10) === eraserSize);
            });
            updateEraserCursor();
        });
    }

    // Clear Drawings
    btnClearDrawing.addEventListener('click', async () => {
        if (!activeBoardCanEdit) return;
        if (!activeBoardData) {
            activeBoardData = getOrCreateLocalBoard();
            activeBoardId = activeBoardData.id;
        }
        if ((activeBoardData.drawingPaths || []).length === 0) return;
        const confirmed = window.showConfirmModal ? await window.showConfirmModal({
            title: "Clear Sketches",
            message: "Clear all freehand ink sketches on this moodboard?",
            confirmText: "Clear Drawings",
            confirmVariant: "red"
        }) : confirm('Clear all freehand ink sketches on this moodboard?');
        if (confirmed) {
            const cleared = [ ...(activeBoardData.drawingPaths || []) ];
            activeBoardData.drawingPaths = [];
            renderDrawingPaths([]);
            recordAction({ type: 'CLEAR_DRAWINGS', paths: cleared });
            await queueSaveBoard();
            showToast('Drawing layer cleared.');
        }
    });

    // --- Precision Vector Eraser & Freehand Pen Drawing Layer ---
    let eraserInitialSnapshot = null;
    let prevEraserPos = null;
    const paintErasedPaths = frameTask(() => renderDrawingPaths(activeBoardData.drawingPaths));

    const eraseStrokesAlongSegment = (pA, pB, radius) => {
        if (!activeBoardData || !activeBoardData.drawingPaths || activeBoardData.drawingPaths.length === 0) {
            return false;
        }

        let anyChanged = false;
        const newDrawingPaths = [];
        const erasedIds = new Set();

        activeBoardData.drawingPaths.forEach(path => {
            if (!path.points || path.points.length < 2) return;
            const strokeHalfSize = (path.size || 6) / 2;
            const effectiveRadius = radius + strokeHalfSize;

            // Fast bounding box check
            const box = getPathBoundingBox(path);
            if (box) {
                const segMinX = Math.min(pA.x, pB.x) - effectiveRadius;
                const segMaxX = Math.max(pA.x, pB.x) + effectiveRadius;
                const segMinY = Math.min(pA.y, pB.y) - effectiveRadius;
                const segMaxY = Math.max(pA.y, pB.y) + effectiveRadius;

                if (box.x > segMaxX || (box.x + box.width) < segMinX ||
                    box.y > segMaxY || (box.y + box.height) < segMinY) {
                    newDrawingPaths.push(path);
                    return;
                }
            }

            // 1. Densify points so fast swipes don't miss segments
            const densePoints = [];
            for (let i = 0; i < path.points.length; i++) {
                const cur = path.points[i];
                if (densePoints.length === 0) {
                    densePoints.push(cur);
                } else {
                    const prev = densePoints[densePoints.length - 1];
                    const dist = Math.hypot(cur.x - prev.x, cur.y - prev.y);
                    if (dist > 6) {
                        const steps = Math.ceil(dist / 4);
                        for (let s = 1; s <= steps; s++) {
                            densePoints.push({
                                x: Math.round(prev.x + (cur.x - prev.x) * (s / steps)),
                                y: Math.round(prev.y + (cur.y - prev.y) * (s / steps))
                            });
                        }
                    } else {
                        densePoints.push(cur);
                    }
                }
            }

            // 2. Mark erased points
            let pathModified = false;
            const keptRuns = [];
            let currentRun = [];

            for (let i = 0; i < densePoints.length; i++) {
                const pt = densePoints[i];
                const d = distToSegment(pt, pA, pB);
                if (d <= effectiveRadius) {
                    pathModified = true;
                    if (currentRun.length > 0) {
                        keptRuns.push(currentRun);
                        currentRun = [];
                    }
                } else {
                    currentRun.push(pt);
                }
            }
            if (currentRun.length > 0) {
                keptRuns.push(currentRun);
            }

            if (!pathModified) {
                newDrawingPaths.push(path);
                return;
            }

            anyChanged = true;

            // 3. Filter and simplify valid sub-runs (length >= 2)
            const validSubRuns = [];
            keptRuns.forEach(run => {
                const cleanRun = [];
                for (const pt of run) {
                    if (cleanRun.length === 0) {
                        cleanRun.push(pt);
                    } else {
                        const last = cleanRun[cleanRun.length - 1];
                        if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 2) {
                            cleanRun.push(pt);
                        }
                    }
                }
                if (cleanRun.length >= 2) {
                    validSubRuns.push(cleanRun);
                }
            });

            if (validSubRuns.length === 0) {
                erasedIds.add(path.id);
            } else {
                // First valid sub-run keeps the original path id
                newDrawingPaths.push({
                    id: path.id,
                    color: path.color,
                    size: path.size,
                    points: validSubRuns[0]
                });
                // Additional split sub-runs get unique split ids
                for (let k = 1; k < validSubRuns.length; k++) {
                    newDrawingPaths.push({
                        id: path.id + '_split_' + Date.now() + '_' + k,
                        color: path.color,
                        size: path.size,
                        points: validSubRuns[k]
                    });
                }
            }
        });

        if (anyChanged) {
            // The eraser replaces paths and never edits a saved point in place.
            // Keep the original geometry for undo only once a stroke is hit.
            if (!eraserInitialSnapshot) {
                eraserInitialSnapshot = activeBoardData.drawingPaths.map(path => ({ ...path }));
            }
            activeBoardData.drawingPaths = newDrawingPaths;
            paintErasedPaths();

            if (erasedIds.size > 0 && selectedElementIds.size > 0) {
                erasedIds.forEach(id => selectedElementIds.delete(id));
                if (erasedIds.has(selectedElementId)) {
                    selectedElementId = selectedElementIds.size > 0 ? Array.from(selectedElementIds)[0] : null;
                }
                updateSelectedDOM();
                updateSelectionToolbar();
            } else if (selectedElementIds.size > 0) {
                updateDrawingSelectionBoxes();
            }
        }

        return anyChanged;
    };

    let strokeData = '';
    const paintStroke = frameTask(() => activeStrokePath.setAttribute('d', strokeData));

    const startStroke = (e) => {
        if (!activeBoardCanEdit) return;
        if (activeTool !== 'pen' && activeTool !== 'eraser') return;
        isDrawingStroke = true;
        const pos = screenToWorld(e.clientX, e.clientY);

        if (activeTool === 'eraser') {
            if (!activeBoardData) {
                activeBoardData = getOrCreateLocalBoard();
                activeBoardId = activeBoardData.id;
            }
            eraserInitialSnapshot = null;
            prevEraserPos = pos;
            eraseStrokesAlongSegment(pos, pos, eraserSize / 2);
        } else {
            currentStrokePoints = [pos];
            if (activeStrokePath) {
                strokeData = `M ${pos.x} ${pos.y}`;
                activeStrokePath.setAttribute('d', strokeData);
                activeStrokePath.setAttribute('stroke', penColor);
                activeStrokePath.setAttribute('stroke-width', penSize);
                activeStrokePath.style.display = 'block';
            }
        }
    };

    const drawStroke = (e) => {
        if (!activeBoardCanEdit || !isDrawingStroke) return;
        const pos = screenToWorld(e.clientX, e.clientY);

        if (activeTool === 'eraser') {
            if (prevEraserPos) {
                eraseStrokesAlongSegment(prevEraserPos, pos, eraserSize / 2);
            } else {
                eraseStrokesAlongSegment(pos, pos, eraserSize / 2);
            }
            prevEraserPos = pos;
        } else {
            currentStrokePoints.push(pos);
            if (activeStrokePath) {
                strokeData += ` L ${pos.x} ${pos.y}`;
                paintStroke();
            }
        }
    };

    const endStroke = async () => {
        if (!activeBoardCanEdit || !isDrawingStroke) return;
        isDrawingStroke = false;

        if (activeStrokePath) {
            paintStroke.cancel();
            strokeData = '';
            activeStrokePath.setAttribute('d', '');
            activeStrokePath.style.display = 'none';
        }

        if (activeTool === 'eraser') {
            prevEraserPos = null;
            paintErasedPaths.flush();
            if (eraserInitialSnapshot && activeBoardData) {
                recordAction({
                    type: 'ERASE_STROKES',
                    fromPaths: eraserInitialSnapshot,
                    toPaths: activeBoardData.drawingPaths.map(path => ({ ...path }))
                });
                eraserInitialSnapshot = null;
                await queueSaveBoard();
            }
        } else {
            if (currentStrokePoints.length > 1) {
                if (!activeBoardData) {
                    activeBoardData = getOrCreateLocalBoard();
                    activeBoardId = activeBoardData.id;
                }
                const newPath = {
                    id: 'path_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                    points: currentStrokePoints,
                    color: penColor,
                    size: penSize
                };

                if (!activeBoardData.drawingPaths) activeBoardData.drawingPaths = [];
                activeBoardData.drawingPaths.push(newPath);
                renderDrawingPaths(activeBoardData.drawingPaths);
                recordAction({ type: 'DRAW_STROKE', path: { ...newPath } });
                await queueSaveBoard();
            }
            currentStrokePoints = [];
        }
    };

    // Geometry Helpers for Vector Drawing Selection & Transforms
    function distToSegment(p, v, w) {
        const l2 = (v.x - w.x) * (v.x - w.x) + (v.y - w.y) * (v.y - w.y);
        if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
        let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
    }

    function hitTestDrawingPath(worldPos, path) {
        if (!path || !path.points || path.points.length < 2 || path.isEraser) return false;
        const threshold = Math.max(10, (path.size || 6) / 2 + 8);
        const box = getPathBoundingBox(path);
        if (worldPos.x < box.x - threshold || worldPos.x > box.x + box.width + threshold ||
            worldPos.y < box.y - threshold || worldPos.y > box.y + box.height + threshold) return false;
        for (let i = 0; i < path.points.length - 1; i++) {
            if (distToSegment(worldPos, path.points[i], path.points[i + 1]) <= threshold) {
                return true;
            }
        }
        return false;
    }

    // Completed strokes replace their points array on move, resize and undo.
    const pathBounds = new WeakMap();
    function getPathBoundingBox(path) {
        if (!path || !path.points || path.points.length === 0) return null;
        const cached = pathBounds.get(path.points);
        if (cached && cached.size === path.size) return cached.box;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        path.points.forEach(pt => {
            minX = Math.min(minX, pt.x);
            minY = Math.min(minY, pt.y);
            maxX = Math.max(maxX, pt.x);
            maxY = Math.max(maxY, pt.y);
        });
        const pad = Math.max(6, (path.size || 6) / 2 + 4);
        const box = {
            x: Math.round(minX - pad),
            y: Math.round(minY - pad),
            width: Math.max(24, Math.round(maxX - minX + pad * 2)),
            height: Math.max(24, Math.round(maxY - minY + pad * 2)),
            cx: (minX + maxX) / 2,
            cy: (minY + maxY) / 2
        };
        pathBounds.set(path.points, { size: path.size, box });
        return box;
    }

    // Snapshots supply fresh arrays even when the path hasn't changed.
    function samePoints(a, b) {
        return a === b || (a && a.length === b.length &&
            a.every((pt, i) => pt.x === b[i].x && pt.y === b[i].y));
    }

    let renderedPaths = new Map();
    const renderDrawingPaths = (paths) => {
        if (!drawingPathsGroup) return;
        const next = new Map();
        for (const path of paths || []) {
            if (path.isEraser || !path.points || path.points.length < 2) continue;
            const key = path.id && !next.has(path.id) ? path.id : path;
            let entry = renderedPaths.get(key);
            if (!entry) {
                const node = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                node.setAttribute('stroke-linecap', 'round');
                node.setAttribute('stroke-linejoin', 'round');
                node.setAttribute('fill', 'none');
                node.dataset.id = path.id;
                entry = { node };
            }
            const { node } = entry;
            if (!samePoints(entry.points, path.points)) {
                let d = `M ${path.points[0].x} ${path.points[0].y}`;
                for (let i = 1; i < path.points.length; i++) {
                    d += ` L ${path.points[i].x} ${path.points[i].y}`;
                }
                node.setAttribute('d', d);
            }
            const color = path.color || '#38bdf8';
            const size = path.size || 6;
            if (entry.color !== color) node.setAttribute('stroke', color);
            if (entry.size !== size) node.setAttribute('stroke-width', size);
            entry.color = color;
            entry.size = size;
            entry.points = path.points;
            next.set(key, entry);
        }
        // Keep stacking order when strokes are erased, restored or moved remotely.
        for (const [key, { node }] of renderedPaths) {
            if (!next.has(key)) node.remove();
        }
        let cursor = drawingPathsGroup.firstElementChild;
        for (const { node } of next.values()) {
            if (node !== cursor) drawingPathsGroup.insertBefore(node, cursor);
            else cursor = cursor.nextElementSibling;
        }
        renderedPaths = next;
    };

    const scheduleSelectionPaint = frameTask(() => updateSelectedDOM());

    // Pointer events on Canvas Viewport
    canvasViewport.addEventListener('pointerdown', (e) => {
        // Quick pull with mouse wheel hold (button 1) on PC: switch to pan, switch back on let go
        if (e.button === 1) {
            e.preventDefault();
            isMiddleMousePanning = true;
            previousToolBeforePan = activeTool;
            stopViewportAnimation();
            isPanning = true;
            panStartX = e.clientX - viewportPanX;
            panStartY = e.clientY - viewportPanY;
            canvasViewport.classList.add('is-panning');
            // Visually highlight Move tool in floating toolbar
            [toolSelect, toolMove, toolPen, toolEraser].filter(Boolean).forEach(b => b.classList.remove('active'));
            if (toolMove) toolMove.classList.add('active');
            if (eraserCursor) eraserCursor.classList.remove('visible');
            return;
        }

        const isViewer = !activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode');
        const isBackground = e.target === canvasViewport || e.target === canvasWorld || e.target === boardContent ||
            e.target === elementsContainer || drawingCanvas.contains(e.target);

        if (isViewer || isSpacePressed || activeTool === 'move' || (activeTool === 'select' && isBackground && e.button !== 0)) {
            if (activeTouches.size >= 2) {
                isPanning = false;
                return;
            }
            // Start Panning
            stopViewportAnimation();
            isPanning = true;
            panStartX = e.clientX - viewportPanX;
            panStartY = e.clientY - viewportPanY;
            // Changing the cursor on every card also repaints all the notes.
            if (e.pointerType !== 'touch') canvasViewport.classList.add('is-panning');
        } else if (activeTool === 'select' && isBackground && e.button === 0) {
            if (activeTouches.size >= 2) {
                return; // Never start marquee if 2 fingers are touching
            }

            const worldPos = screenToWorld(e.clientX, e.clientY);

            // Test if clicked directly on a vector drawing stroke
            const hitPath = (activeBoardData?.drawingPaths || []).slice().reverse().find(p => !p.isEraser && hitTestDrawingPath(worldPos, p));
            if (hitPath) {
                if (!selectedElementIds.has(hitPath.id)) {
                    if (e.shiftKey) {
                        selectedElementIds.add(hitPath.id);
                    } else {
                        deselectAll();
                        selectedElementIds.add(hitPath.id);
                    }
                    selectedElementId = hitPath.id;
                    updateSelectedDOM();
                    updateSelectionToolbar();
                }
                startElementDrag({ id: hitPath.id, isDrawing: true }, e);
                return;
            }

            // Start Box / Marquee Area Selection
            isMarqueeSelecting = true;
            const vpRect = canvasViewport.getBoundingClientRect();
            marqueeScreenStart = { x: e.clientX - vpRect.left, y: e.clientY - vpRect.top };
            marqueeWorldStart = worldPos;

            if (!e.shiftKey) {
                deselectAll();
            }

            if (selectionMarquee) {
                selectionMarquee.style.left = `${marqueeScreenStart.x}px`;
                selectionMarquee.style.top = `${marqueeScreenStart.y}px`;
                selectionMarquee.style.width = '0px';
                selectionMarquee.style.height = '0px';
                selectionMarquee.classList.remove('active');
            }

            try {
                if (canvasViewport.setPointerCapture) {
                    canvasViewport.setPointerCapture(e.pointerId);
                }
            } catch (_) {}
        } else if (activeTool === 'pen' || activeTool === 'eraser') {
            startStroke(e);
        }
    });

    window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') {
            const finger = activeTouches.get(e.pointerId);
            if (!finger) return;
            finger.x = e.clientX;
            finger.y = e.clientY;
            if (pinch) return movePinch();
        } else if (activeTouches.size) {
            return;
        }
        if (isPanning) {
            viewportPanX = e.clientX - panStartX;
            viewportPanY = e.clientY - panStartY;
            if (e.pointerType === 'touch') paintWorld();
            else scheduleViewportPaint();
        } else if (isMarqueeSelecting) {
            if (activeTouches.size >= 2) {
                isMarqueeSelecting = false;
                if (selectionMarquee) selectionMarquee.classList.remove('active');
                return;
            }

            const vpRect = getInputRect();
            const currentScreenX = e.clientX - vpRect.left;
            const currentScreenY = e.clientY - vpRect.top;

            const left = Math.min(marqueeScreenStart.x, currentScreenX);
            const top = Math.min(marqueeScreenStart.y, currentScreenY);
            const width = Math.abs(currentScreenX - marqueeScreenStart.x);
            const height = Math.abs(currentScreenY - marqueeScreenStart.y);

            // Require minimum drag threshold (5px) before showing marquee and selecting items
            if (width > 5 || height > 5) {
                if (selectionMarquee) {
                    selectionMarquee.style.left = `${left}px`;
                    selectionMarquee.style.top = `${top}px`;
                    selectionMarquee.style.width = `${width}px`;
                    selectionMarquee.style.height = `${height}px`;
                    selectionMarquee.classList.add('active');
                }

                // World bounding box for intersection test
                const currentWorld = screenToWorld(e.clientX, e.clientY);
                const wMinX = Math.min(marqueeWorldStart.x, currentWorld.x);
                const wMaxX = Math.max(marqueeWorldStart.x, currentWorld.x);
                const wMinY = Math.min(marqueeWorldStart.y, currentWorld.y);
                const wMaxY = Math.max(marqueeWorldStart.y, currentWorld.y);

                if (!e.shiftKey) selectedElementIds.clear();

                // Check DOM elements (photos, notes)
                (activeBoardData?.elements || []).forEach(it => {
                    const itemRight = it.x + (it.width || 100);
                    const itemBottom = it.y + (it.height || 100);
                    const touches = it.x < wMaxX && itemRight > wMinX && it.y < wMaxY && itemBottom > wMinY;
                    if (touches) {
                        selectedElementIds.add(it.id);
                    }
                });

                // Check Vector Drawing strokes
                (activeBoardData?.drawingPaths || []).forEach(path => {
                    if (path.isEraser) return;
                    const box = getPathBoundingBox(path);
                    if (!box) return;
                    const touches = box.x < wMaxX && (box.x + box.width) > wMinX && box.y < wMaxY && (box.y + box.height) > wMinY;
                    if (touches) {
                        selectedElementIds.add(path.id);
                    }
                });

                selectedElementId = selectedElementIds.size > 0 ? Array.from(selectedElementIds)[0] : null;
                scheduleSelectionPaint();
            }
        } else if (isDrawingStroke) {
            drawStroke(e);
        } else if (isDraggingElement) {
            if (touchDrag) previewTouchDrag(e);
            else handleElementDragMove(e);
        } else if (isTransformingElement) {
            handleElementTransformMove(e);
        }
    });

    const handlePointerEnd = (e) => {
        if (finishTouch(e)) return;
        try {
            if (e && canvasViewport.releasePointerCapture) {
                canvasViewport.releasePointerCapture(e.pointerId);
            }
        } catch (_) {}

        if (isMiddleMousePanning) {
            isMiddleMousePanning = false;
            isPanning = false;
            canvasViewport.classList.remove('is-panning');
            if (previousToolBeforePan) {
                setTool(previousToolBeforePan);
                previousToolBeforePan = null;
            }
        }
        if (isPanning) {
            isPanning = false;
            if (!isSpacePressed) canvasViewport.classList.remove('is-panning');
        }
        if (isMarqueeSelecting) {
            scheduleSelectionPaint.flush();
            isMarqueeSelecting = false;
            if (selectionMarquee) selectionMarquee.classList.remove('active');
            updateSelectionToolbar();
        }
        if (isDrawingStroke) endStroke();
        if (isDraggingElement) endElementDrag();
        if (isTransformingElement) endElementTransform();
    };

    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    // --- Unified Group Selection Bounding Box for Multi-Selection ---
    let groupSelectionBox = document.getElementById('group-selection-box');
    if (!groupSelectionBox) {
        groupSelectionBox = document.createElement('div');
        groupSelectionBox.id = 'group-selection-box';
        groupSelectionBox.className = 'group-selection-box';
        groupSelectionBox.innerHTML = `
            <div class="transform-handle handle-nw" data-handle="nw"></div>
            <div class="transform-handle handle-ne" data-handle="ne"></div>
            <div class="transform-handle handle-se" data-handle="se"></div>
            <div class="transform-handle handle-sw" data-handle="sw"></div>
            <div class="transform-handle handle-rotate" data-handle="rotate"></div>
        `;
        elementsContainer.appendChild(groupSelectionBox);
    }

    groupSelectionBox.addEventListener('pointerdown', (e) => {
        if (!activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode')) return;
        if (activeTool !== 'select') return;
        if (e.button !== 0) return;
        if (activeTouches.size >= 2 || (e.pointerType === 'touch' && activeTouches.size > 1)) return;

        const handle = e.target.closest('.transform-handle');
        if (handle) {
            e.stopPropagation();
            startElementTransform({ id: 'group' }, handle.dataset.handle, e);
            return;
        }

        e.stopPropagation();
        startElementDrag({ id: 'group' }, e);
    });

    // Build an index only for bulk operations. A single drag needs just one lookup.
    function lookupItems(items, count) {
        if (count < 4) return id => items?.find(item => item.id === id);
        const index = new Map();
        for (const item of items || []) index.set(item.id, item);
        return id => index.get(id);
    }

    // Helper: Compute aggregate bounding box enclosing all selected elements & drawings
    const computeSelectionBoundingBox = () => {
        if (selectedElementIds.size <= 1 || !activeBoardData) return null;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let count = 0;

        const findElement = lookupItems(activeBoardData.elements, selectedElementIds.size);
        const findPath = lookupItems(activeBoardData.drawingPaths, selectedElementIds.size);
        selectedElementIds.forEach(id => {
            const el = findElement(id);
            if (el) {
                const w = Number(el.width) || 100;
                const h = Number(el.height) || 100;
                const rot = (Number(el.rotation) || 0) * (Math.PI / 180);
                const cos = Math.abs(Math.cos(rot));
                const sin = Math.abs(Math.sin(rot));
                const bw = w * cos + h * sin;
                const bh = w * sin + h * cos;
                const cx = el.x + w / 2;
                const cy = el.y + h / 2;

                minX = Math.min(minX, cx - bw / 2);
                minY = Math.min(minY, cy - bh / 2);
                maxX = Math.max(maxX, cx + bw / 2);
                maxY = Math.max(maxY, cy + bh / 2);
                count++;
            }
            const path = findPath(id);
            if (path && path.points && path.points.length > 0) {
                const box = getPathBoundingBox(path);
                if (box) {
                    minX = Math.min(minX, box.x);
                    minY = Math.min(minY, box.y);
                    maxX = Math.max(maxX, box.x + box.width);
                    maxY = Math.max(maxY, box.y + box.height);
                    count++;
                }
            }
        });

        if (count <= 1 || !isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) return null;

        const pad = 6;
        return {
            x: Math.round(minX - pad),
            y: Math.round(minY - pad),
            width: Math.max(20, Math.round(maxX - minX + pad * 2)),
            height: Math.max(20, Math.round(maxY - minY + pad * 2))
        };
    };

    // Render interactive selection boxes for selected vector drawing strokes
    function updateDrawingSelectionBoxes() {
        // If more than 1 item is selected, individual drawing boxes are hidden (group box encloses them)
        if (selectedElementIds.size > 1) {
            document.querySelectorAll('.board-element-drawing').forEach(el => el.remove());
            return;
        }

        // Remove boxes for drawings that are no longer selected
        document.querySelectorAll('.board-element-drawing').forEach(el => {
            if (!selectedElementIds.has(el.dataset.id)) {
                el.remove();
            }
        });

        selectedElementIds.forEach(id => {
            const path = activeBoardData?.drawingPaths?.find(p => p.id === id);
            if (!path || !path.points || path.points.length === 0) {
                const oldEl = elementsContainer.querySelector(`.board-element-drawing[data-id="${id}"]`);
                if (oldEl) oldEl.remove();
                return;
            }
            const box = getPathBoundingBox(path);
            if (!box) return;

            let el = elementsContainer.querySelector(`.board-element-drawing[data-id="${path.id}"]`);
            if (el) {
                el.style.left = `${box.x}px`;
                el.style.top = `${box.y}px`;
                el.style.width = `${box.width}px`;
                el.style.height = `${box.height}px`;
                return;
            }

            el = document.createElement('div');
            el.className = 'board-element board-element-drawing is-selected';
            el.dataset.id = path.id;
            el.style.left = `${box.x}px`;
            el.style.top = `${box.y}px`;
            el.style.width = `${box.width}px`;
            el.style.height = `${box.height}px`;
            el.style.zIndex = 30;

            el.innerHTML = `
                <div class="transform-handle handle-nw" data-handle="nw"></div>
                <div class="transform-handle handle-ne" data-handle="ne"></div>
                <div class="transform-handle handle-se" data-handle="se"></div>
                <div class="transform-handle handle-sw" data-handle="sw"></div>
                <div class="transform-handle handle-rotate" data-handle="rotate"></div>
            `;

            el.addEventListener('pointerdown', (e) => {
                if (!activeBoardCanEdit || activeTool !== 'select') return;
                if (e.button !== 0) return;
                if (activeTouches.size >= 2 || (e.pointerType === 'touch' && activeTouches.size > 1)) return;

                const handle = e.target.closest('.transform-handle');
                if (handle) {
                    e.stopPropagation();
                    startElementTransform({ id: path.id, isDrawing: true, ...box }, handle.dataset.handle, e);
                    return;
                }

                e.stopPropagation();
                if (!selectedElementIds.has(path.id)) {
                    selectElement(path.id, e.shiftKey);
                }
                startElementDrag({ id: path.id, isDrawing: true }, e);
            });

            elementsContainer.appendChild(el);
        });
    };

    // --- DOM Elements Rendering with In-Place Element Recycling (Eliminates Image Flickering) ---
    const canvasNodes = new Map();
    const renderCanvasElements = (elements = [], placed = null) => {
        const activeEl = document.activeElement;
        const isEditingText = activeEl && activeEl.classList.contains('editable-text');
        const activeEditingId = isEditingText && activeEl.closest('.board-element') ? 
            activeEl.closest('.board-element').dataset.id : null;
        const cursorSelectionStart = isEditingText ? activeEl.selectionStart : null;
        const cursorSelectionEnd = isEditingText ? activeEl.selectionEnd : null;

        const currentIds = new Set(elements.map(it => String(it.id)));
        for (const [id, node] of canvasNodes) {
            if (!currentIds.has(id)) {
                images.remove(node.querySelector('img'));
                node.remove();
                canvasNodes.delete(id);
            }
        }

        elements.forEach(item => {
            let el = canvasNodes.get(String(item.id));
            if (el) {
                // Update properties in-place without unmounting or resetting <img>
                el.style.left = `${item.x}px`;
                el.style.top = `${item.y}px`;
                el.style.width = `${item.width}px`;
                el.style.height = `${item.height}px`;
                el.style.transform = `rotate(${item.rotation || 0}deg)`;
                el.style.zIndex = item.zIndex || 10;

                if (item.type === 'text') {
                    const textarea = el.querySelector('.editable-text');
                    if (textarea) {
                        if (textarea !== activeEl && textarea.value !== (item.content || '')) {
                            textarea.value = item.content || '';
                        }
                        textarea.readOnly = !activeBoardCanEdit;
                        textarea.disabled = !activeBoardCanEdit;
                    }
                    const noteBody = el.querySelector('.note-body');
                    if (noteBody) {
                        const preset = item.stylePreset || 'note-dark';
                        noteBody.className = `note-body ${preset !== 'note-custom' ? preset : ''}`;
                        noteBody.style.background = item.customBg || '';
                        noteBody.style.color = item.customColor || '';
                        noteBody.style.fontSize = item.fontSize ? `${item.fontSize}px` : '';
                        noteBody.style.fontWeight = item.fontBold ? '700' : '';
                        noteBody.style.fontStyle = item.fontItalic ? 'italic' : '';
                    }
                } else if (item.type === 'image') {
                    const img = el.querySelector('img');
                    if (img) images.set(img, item, activeBoardId);
                }
                return;
            }

            // Create new DOM element if it does not yet exist
            el = document.createElement('div');
            el.className = 'board-element';
            el.dataset.id = item.id;
            el.style.left = `${item.x}px`;
            el.style.top = `${item.y}px`;
            el.style.width = `${item.width}px`;
            el.style.height = `${item.height}px`;
            el.style.transform = `rotate(${item.rotation || 0}deg)`;
            el.style.zIndex = item.zIndex || 10;

            if (item.type === 'image') {
                el.classList.add('board-element-image');
                el.innerHTML = `
                    <div class="img-inner" style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; overflow:hidden;">
                        <img alt="Moodboard image" style="width:100%; height:100%; object-fit:contain; pointer-events:none; display:block;" decoding="async">
                    </div>
                `;
            } else if (item.type === 'text') {
                const preset = item.stylePreset || 'note-dark';
                el.classList.add('board-element-text');

                const bodyBg = item.customBg || '';
                const bodyColor = item.customColor || '';
                const bodyFontSize = item.fontSize ? `${item.fontSize}px` : '';
                const bodyFontWeight = item.fontBold ? '700' : '';
                const bodyFontStyle = item.fontItalic ? 'italic' : '';
                const presetClass = (preset !== 'note-custom') ? preset : '';

                el.innerHTML = `
                    <div class="note-body ${presetClass}"
                         style="${bodyBg ? 'background:'+bodyBg+';' : ''}${bodyColor ? 'color:'+bodyColor+';' : ''}${bodyFontSize ? 'font-size:'+bodyFontSize+';' : ''}${bodyFontWeight ? 'font-weight:'+bodyFontWeight+';' : ''}${bodyFontStyle ? 'font-style:'+bodyFontStyle+';' : ''}">
                        <textarea class="editable-text" placeholder="Type notes or labels..."></textarea>
                    </div>
                `;

                const textarea = el.querySelector('.editable-text');
                textarea.value = item.content || '';
                textarea.readOnly = !activeBoardCanEdit;
                textarea.disabled = !activeBoardCanEdit;

                if (bodyColor) textarea.style.color = bodyColor;
                if (bodyFontSize) textarea.style.fontSize = bodyFontSize;
                if (bodyFontWeight) textarea.style.fontWeight = bodyFontWeight;
                if (bodyFontStyle) textarea.style.fontStyle = bodyFontStyle;

                let initialTextContent = null;
                textarea.addEventListener('focus', () => {
                    if (!activeBoardCanEdit) return;
                    initialTextContent = textarea.value;
                });
                textarea.addEventListener('blur', () => {
                    if (!activeBoardCanEdit) return;
                    if (initialTextContent !== null && initialTextContent !== textarea.value) {
                        const liveItem = (activeBoardData?.elements || []).find(it => it.id === item.id);
                        if (liveItem) {
                            liveItem.content = textarea.value;
                        }
                        recordAction({
                            type: 'TEXT_CHANGE',
                            id: item.id,
                            from: initialTextContent,
                            to: textarea.value
                        });
                        initialTextContent = null;
                        queueSaveBoard();
                    }
                });

                textarea.addEventListener('input', () => {
                    if (!activeBoardCanEdit) return;
                    const liveItem = (activeBoardData?.elements || []).find(it => it.id === item.id);
                    if (liveItem) {
                        liveItem.content = textarea.value;
                    }
                    queueSaveBoard();
                });
            }

            // Selection & Drag Initiation
            el.addEventListener('pointerdown', (e) => {
                if (!activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode')) return;
                if (activeTool !== 'select') return;
                if (e.button !== 0) return;
                if (activeTouches.size >= 2 || (e.pointerType === 'touch' && activeTouches.size > 1)) {
                    return;
                }
                
                const handle = e.target.closest('.transform-handle');
                if (handle) {
                    e.stopPropagation();
                    startElementTransform(item, handle.dataset.handle, e);
                    return;
                }

                if (['TEXTAREA', 'BUTTON', 'INPUT'].includes(e.target.tagName)) {
                    if (activeTouches.size < 2) {
                        selectElement(item.id, e.shiftKey);
                    }
                    return;
                }

                e.stopPropagation();
                if (!selectedElementIds.has(item.id)) {
                    selectElement(item.id, e.shiftKey);
                }
                startElementDrag(item, e);
            });

            elementsContainer.appendChild(el);
            canvasNodes.set(el.dataset.id, el);
            if (item.type === 'image') images.set(el.querySelector('img'), item, activeBoardId, placed);
        });

        // Also update selection visuals & bounding box
        updateSelectedDOM();

        // Exact cursor and focus restoration
        if (activeEditingId) {
            const el = canvasNodes.get(activeEditingId)?.querySelector('textarea');
            if (el) {
                el.focus();
                if (cursorSelectionStart !== null && cursorSelectionEnd !== null) {
                    el.setSelectionRange(cursorSelectionStart, cursorSelectionEnd);
                }
            }
        }
    };

    // Handles are hidden on unselected items. Create them on first selection
    // so viewers and large boards avoid five to nine extra nodes per item.
    function ensureTransformHandles(el) {
        if (el.querySelector('.transform-handle')) return;
        const handles = ['nw', 'ne', 'se', 'sw'];
        if (el.classList.contains('board-element-text')) handles.push('n', 's', 'e', 'w');
        handles.push('rotate');
        for (const name of handles) {
            const handle = document.createElement('div');
            handle.className = 'transform-handle handle-' + name;
            handle.dataset.handle = name;
            el.appendChild(handle);
        }
    }

    function updateSelectedDOM() {
        const isMulti = selectedElementIds.size > 1;
        
        canvasNodes.forEach((el, id) => {
            const isSel = selectedElementIds.has(id) || id === selectedElementId;
            if (isSel && !isMulti) ensureTransformHandles(el);
            el.classList.toggle('is-selected', isSel);
            el.classList.toggle('is-multi-selected', isSel && isMulti);
        });

        if (isMulti) {
            document.querySelectorAll('.board-element-drawing').forEach(el => el.remove());
            const bbox = computeSelectionBoundingBox();
            if (bbox && groupSelectionBox) {
                groupSelectionBox.style.left = `${bbox.x}px`;
                groupSelectionBox.style.top = `${bbox.y}px`;
                groupSelectionBox.style.width = `${bbox.width}px`;
                groupSelectionBox.style.height = `${bbox.height}px`;
                groupSelectionBox.style.transformOrigin = '50% 50%';
                groupSelectionBox.style.transform = 'rotate(0deg)';
                groupSelectionBox.classList.add('is-active');
            } else if (groupSelectionBox) {
                groupSelectionBox.classList.remove('is-active');
            }
        } else {
            if (groupSelectionBox) {
                groupSelectionBox.style.transform = 'rotate(0deg)';
                groupSelectionBox.classList.remove('is-active');
            }
            updateDrawingSelectionBoxes();
        }
    }

    function selectElement(id, addToSelection = false) {
        if (canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode')) return;
        if (activeTouches.size >= 2) return;
        if (!addToSelection) {
            selectedElementIds.clear();
        }
        if (id) {
            selectedElementIds.add(id);
        }
        selectedElementId = id || (selectedElementIds.size > 0 ? Array.from(selectedElementIds)[0] : null);
        updateSelectedDOM();
        updateSelectionToolbar();
    }

    function deselectAll() {
        selectedElementIds.clear();
        selectedElementId = null;
        updateSelectedDOM();
        updateSelectionToolbar();
    }


    // Multi-Element & Drawing Drag Handling
    let dragItemInitialPositions = new Map();
    let dragPathInitialPoints = new Map();
    let dragGroupInitialBbox = null;
    let touchDrag = null;

    const startElementDrag = (item, e) => {
        if (!activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode')) return;
        if (activeTouches.size >= 2) return;
        if (e && e.button !== undefined && e.button !== 0) return;
        isDraggingElement = true;
        elementsContainer.classList.add('is-dragging-active');

        if (item && item.id && item.id !== 'group') {
            if (!selectedElementIds.has(item.id)) {
                if (e.shiftKey) {
                    selectedElementIds.add(item.id);
                } else {
                    selectedElementIds.clear();
                    selectedElementIds.add(item.id);
                }
                selectedElementId = item.id;
                updateSelectedDOM();
                updateSelectionToolbar();
            }
        }

        const worldPos = screenToWorld(e.clientX, e.clientY);
        dragStartX = worldPos.x;
        dragStartY = worldPos.y;

        dragItemInitialPositions.clear();
        dragPathInitialPoints.clear();
        dragGroupInitialBbox = computeSelectionBoundingBox();

        selectedElementIds.forEach(id => {
            const elItem = activeBoardData?.elements?.find(it => it.id === id);
            if (elItem) {
                dragItemInitialPositions.set(id, { x: elItem.x, y: elItem.y });
            }
            const pathItem = activeBoardData?.drawingPaths?.find(p => p.id === id);
            if (pathItem && pathItem.points) {
                dragPathInitialPoints.set(id, pathItem.points.map(pt => ({ x: pt.x, y: pt.y })));
            }
        });
        if (e.pointerType === 'touch' && !dragPathInitialPoints.size) {
            touchDrag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
        }
    };

    // A touch drag can turn into a pinch. Move cards visually first, then
    // commit coordinates once on release or restore them if a pinch takes over.
    function previewTouchDrag(e) {
        const drag = touchDrag;
        drag.dx = Math.round((e.clientX - drag.x) / viewportScale);
        drag.dy = Math.round((e.clientY - drag.y) / viewportScale);
        const offset = drag.dx + 'px ' + drag.dy + 'px';
        for (const id of dragItemInitialPositions.keys()) {
            const node = canvasNodes.get(String(id));
            if (node) node.style.translate = offset;
        }
        if (dragGroupInitialBbox && selectedElementIds.size > 1) groupSelectionBox.style.translate = offset;
    }

    function finishTouchDrag(commit) {
        if (!touchDrag) return;
        const { dx, dy } = touchDrag;
        touchDrag = null;
        groupSelectionBox.style.translate = '';
        const find = lookupItems(activeBoardData?.elements || [], dragItemInitialPositions.size);
        dragItemInitialPositions.forEach((start, id) => {
            const node = canvasNodes.get(String(id));
            if (!node) return;
            node.style.translate = '';
            const item = find(id);
            if (!commit || !item) return;
            item.x = start.x + dx;
            item.y = start.y + dy;
            node.style.left = item.x + 'px';
            node.style.top = item.y + 'px';
        });
    }

    const handleElementDragMove = frameTask((e) => {
        if (!isDraggingElement || (dragItemInitialPositions.size === 0 && dragPathInitialPoints.size === 0) || !activeBoardData) return;
        const worldPos = screenToWorld(e.clientX, e.clientY);
        const dx = Math.round(worldPos.x - dragStartX);
        const dy = Math.round(worldPos.y - dragStartY);

        const findElement = lookupItems(activeBoardData.elements, dragItemInitialPositions.size);
        const findPath = lookupItems(activeBoardData.drawingPaths, dragPathInitialPoints.size);
        // Move DOM elements directly
        dragItemInitialPositions.forEach((startPos, id) => {
            const item = findElement(id);
            if (item) {
                item.x = startPos.x + dx;
                item.y = startPos.y + dy;
                const el = canvasNodes.get(String(id));
                if (el) {
                    el.style.left = `${item.x}px`;
                    el.style.top = `${item.y}px`;
                }
            }
        });

        // Move Drawing Strokes
        dragPathInitialPoints.forEach((initialPts, id) => {
            const path = findPath(id);
            if (path) {
                path.points = initialPts.map(pt => ({
                    x: Math.round(pt.x + dx),
                    y: Math.round(pt.y + dy)
                }));
            }
        });

        // Move Group Selection Box in sync
        if (dragGroupInitialBbox && groupSelectionBox && selectedElementIds.size > 1) {
            groupSelectionBox.style.left = `${dragGroupInitialBbox.x + dx}px`;
            groupSelectionBox.style.top = `${dragGroupInitialBbox.y + dy}px`;
        }

        if (dragPathInitialPoints.size > 0) {
            renderDrawingPaths(activeBoardData.drawingPaths);
            updateDrawingSelectionBoxes();
        }
    });

    const endElementDrag = () => {
        handleElementDragMove.flush();
        finishTouchDrag(true);
        elementsContainer.classList.remove('is-dragging-active');
        if (!isDraggingElement) return;
        isDraggingElement = false;
        dragGroupInitialBbox = null;

        if ((dragItemInitialPositions.size > 0 || dragPathInitialPoints.size > 0) && activeBoardData) {
            const moves = [];
            dragItemInitialPositions.forEach((startPos, id) => {
                const item = activeBoardData.elements.find(it => it.id === id);
                if (item && (item.x !== startPos.x || item.y !== startPos.y)) {
                    moves.push({
                        id: id,
                        isDrawing: false,
                        from: { ...startPos },
                        to: { x: item.x, y: item.y }
                    });
                }
            });
            dragPathInitialPoints.forEach((initialPts, id) => {
                const path = activeBoardData.drawingPaths.find(p => p.id === id);
                if (path) {
                    moves.push({
                        id: id,
                        isDrawing: true,
                        fromPoints: initialPts,
                        toPoints: path.points.map(pt => ({ x: pt.x, y: pt.y }))
                    });
                }
            });

            if (moves.length > 0) {
                recordAction({
                    type: 'MOVE_ITEMS',
                    moves: moves
                });
            }
        }
        dragItemInitialPositions.clear();
        dragPathInitialPoints.clear();
        updateSelectedDOM();
        queueSaveBoard();
    };

    // --- Unified Element & Group Transform Handling ---
    let transformInitialGroupRect = null;
    let transformAnchorPoint = null;
    let transformGroupElements = new Map(); // id -> { id, x, y, width, height, rotation, fontSize, type }
    let transformGroupDrawings = new Map(); // id -> { id, points: [{x,y}], size, box }
    let transformInitialAngle = 0;
    let transformGroupCenter = { x: 0, y: 0 };

    const startElementTransform = (item, handleType, e) => {
        if (!activeBoardCanEdit || canvasViewport.classList.contains('is-viewer-mode') || document.body.classList.contains('is-viewer-mode')) return;
        if (activeTouches.size >= 2) return;
        if (e && e.button !== undefined && e.button !== 0) return;
        isTransformingElement = true;
        transformAction = handleType;
        elementsContainer.classList.add('is-dragging-active');
        const worldPos = screenToWorld(e.clientX, e.clientY);
        dragStartX = worldPos.x;
        dragStartY = worldPos.y;

        // If the manipulated item is a specific element and not in selectedElementIds, select it
        if (item && item.id && item.id !== 'group' && !selectedElementIds.has(item.id)) {
            selectElement(item.id);
        }

        transformGroupElements.clear();
        transformGroupDrawings.clear();

        let gMinX = Infinity, gMinY = Infinity, gMaxX = -Infinity, gMaxY = -Infinity;

        selectedElementIds.forEach(id => {
            const el = activeBoardData?.elements?.find(it => it.id === id);
            if (el) {
                const w = Number(el.width) || 100;
                const h = Number(el.height) || 100;
                transformGroupElements.set(id, {
                    id: el.id,
                    x: el.x,
                    y: el.y,
                    width: w,
                    height: h,
                    rotation: el.rotation || 0,
                    fontSize: el.fontSize || 14,
                    type: el.type,
                    aspectRatio: w / h
                });
                gMinX = Math.min(gMinX, el.x);
                gMinY = Math.min(gMinY, el.y);
                gMaxX = Math.max(gMaxX, el.x + w);
                gMaxY = Math.max(gMaxY, el.y + h);
            }
            const path = activeBoardData?.drawingPaths?.find(p => p.id === id);
            if (path && path.points && path.points.length > 0) {
                const box = getPathBoundingBox(path);
                transformGroupDrawings.set(id, {
                    id: path.id,
                    points: path.points.map(pt => ({ x: pt.x, y: pt.y })),
                    size: path.size || 6,
                    box: box
                });
                if (box) {
                    gMinX = Math.min(gMinX, box.x);
                    gMinY = Math.min(gMinY, box.y);
                    gMaxX = Math.max(gMaxX, box.x + box.width);
                    gMaxY = Math.max(gMaxY, box.y + box.height);
                }
            }
        });

        if (!isFinite(gMinX) || !isFinite(gMinY) || !isFinite(gMaxX) || !isFinite(gMaxY)) {
            gMinX = item.x || 0;
            gMinY = item.y || 0;
            gMaxX = gMinX + (item.width || 100);
            gMaxY = gMinY + (item.height || 100);
        }

        const gWidth = Math.max(20, gMaxX - gMinX);
        const gHeight = Math.max(20, gMaxY - gMinY);
        transformInitialGroupRect = { minX: gMinX, minY: gMinY, maxX: gMaxX, maxY: gMaxY, width: gWidth, height: gHeight };
        transformGroupCenter = { x: (gMinX + gMaxX) / 2, y: (gMinY + gMaxY) / 2 };
        transformInitialAngle = Math.atan2(dragStartY - transformGroupCenter.y, dragStartX - transformGroupCenter.x);

        // Pick anchor point opposite to the dragged handle corner
        switch (handleType) {
            case 'se':
                transformAnchorPoint = { x: gMinX, y: gMinY };
                break;
            case 'sw':
                transformAnchorPoint = { x: gMaxX, y: gMinY };
                break;
            case 'ne':
                transformAnchorPoint = { x: gMinX, y: gMaxY };
                break;
            case 'nw':
                transformAnchorPoint = { x: gMaxX, y: gMaxY };
                break;
            case 'n':
                transformAnchorPoint = { x: (gMinX + gMaxX) / 2, y: gMaxY };
                break;
            case 's':
                transformAnchorPoint = { x: (gMinX + gMaxX) / 2, y: gMinY };
                break;
            case 'w':
                transformAnchorPoint = { x: gMaxX, y: (gMinY + gMaxY) / 2 };
                break;
            case 'e':
                transformAnchorPoint = { x: gMinX, y: (gMinY + gMaxY) / 2 };
                break;
            default:
                transformAnchorPoint = { x: transformGroupCenter.x, y: transformGroupCenter.y };
                break;
        }

        if (selectedElementIds.size > 1 && groupSelectionBox) {
            const bbox = computeSelectionBoundingBox();
            if (bbox) {
                groupSelectionBox.style.left = `${bbox.x}px`;
                groupSelectionBox.style.top = `${bbox.y}px`;
                groupSelectionBox.style.width = `${bbox.width}px`;
                groupSelectionBox.style.height = `${bbox.height}px`;
                groupSelectionBox.style.transformOrigin = '50% 50%';
                groupSelectionBox.style.transform = 'rotate(0deg)';
            }
        }
    };

    const handleElementTransformMove = frameTask((e) => {
        if (!isTransformingElement || !activeBoardData) return;
        const worldPos = screenToWorld(e.clientX, e.clientY);

        const findElement = lookupItems(activeBoardData.elements, transformGroupElements.size);
        const findPath = lookupItems(activeBoardData.drawingPaths, transformGroupDrawings.size);
        if (transformAction === 'rotate') {
            const currentAngle = Math.atan2(worldPos.y - transformGroupCenter.y, worldPos.x - transformGroupCenter.x);
            const dTheta = currentAngle - transformInitialAngle;
            const cos = Math.cos(dTheta);
            const sin = Math.sin(dTheta);
            const dDeg = Math.round(dTheta * (180 / Math.PI));

            const isSingleItem = (transformGroupElements.size === 1 && transformGroupDrawings.size === 0);
            const isSingleDrawing = (transformGroupElements.size === 0 && transformGroupDrawings.size === 1);

            // Rotate DOM elements
            transformGroupElements.forEach((init, id) => {
                const el = findElement(id);
                if (!el) return;

                if (isSingleItem) {
                    el.rotation = (init.rotation + dDeg) % 360;
                } else {
                    const elCenterX = init.x + init.width / 2;
                    const elCenterY = init.y + init.height / 2;
                    const rx = transformGroupCenter.x + (elCenterX - transformGroupCenter.x) * cos - (elCenterY - transformGroupCenter.y) * sin;
                    const ry = transformGroupCenter.y + (elCenterX - transformGroupCenter.x) * sin + (elCenterY - transformGroupCenter.y) * cos;
                    el.x = Math.round(rx - el.width / 2);
                    el.y = Math.round(ry - el.height / 2);
                    el.rotation = (init.rotation + dDeg) % 360;
                }

                const domEl = canvasNodes.get(String(id));
                if (domEl) {
                    domEl.style.left = `${el.x}px`;
                    domEl.style.top = `${el.y}px`;
                    domEl.style.transform = `rotate(${el.rotation}deg)`;
                }
            });

            // Rotate Drawing paths
            transformGroupDrawings.forEach((init, id) => {
                const path = findPath(id);
                if (!path || !init.points) return;
                const center = (isSingleDrawing && init.box) ? { x: init.box.cx, y: init.box.cy } : transformGroupCenter;

                path.points = init.points.map(pt => ({
                    x: Math.round(center.x + (pt.x - center.x) * cos - (pt.y - center.y) * sin),
                    y: Math.round(center.y + (pt.x - center.x) * sin + (pt.y - center.y) * cos)
                }));
            });

            if (transformGroupDrawings.size > 0) {
                renderDrawingPaths(activeBoardData.drawingPaths);
                updateDrawingSelectionBoxes();
            }

            // Rotate the Group Selection Box with the rotation transform
            if (selectedElementIds.size > 1 && groupSelectionBox) {
                groupSelectionBox.style.transform = `rotate(${dDeg}deg)`;
            }
        } else {
            // Check if this is a single text note being resized
            const isSingleNote = transformGroupElements.size === 1 &&
                                 transformGroupDrawings.size === 0 &&
                                 Array.from(transformGroupElements.values())[0].type === 'text';

            if (isSingleNote) {
                // Non-proportional 2D free-form resizing for text notes
                const singleNoteInit = Array.from(transformGroupElements.values())[0];
                const el = activeBoardData.elements.find(it => it.id === singleNoteInit.id);
                if (el) {
                    const rot = Number(singleNoteInit.rotation) || 0;
                    const rad = rot * (Math.PI / 180);
                    const cos = Math.cos(rad);
                    const sin = Math.sin(rad);

                    const dx = worldPos.x - dragStartX;
                    const dy = worldPos.y - dragStartY;

                    // Project dx, dy onto note's local coordinate axes
                    const localDx = dx * cos + dy * sin;
                    const localDy = -dx * sin + dy * cos;

                    const w0 = singleNoteInit.width;
                    const h0 = singleNoteInit.height;
                    const x0 = singleNoteInit.x;
                    const y0 = singleNoteInit.y;

                    const MIN_W = 100;
                    const MIN_H = 50;

                    let newW = w0;
                    let newH = h0;
                    let newX = x0;
                    let newY = y0;

                    switch (transformAction) {
                        case 'se':
                            newW = Math.max(MIN_W, Math.round(w0 + localDx));
                            newH = Math.max(MIN_H, Math.round(h0 + localDy));
                            break;
                        case 'e':
                            newW = Math.max(MIN_W, Math.round(w0 + localDx));
                            break;
                        case 's':
                            newH = Math.max(MIN_H, Math.round(h0 + localDy));
                            break;
                        case 'sw': {
                            newW = Math.max(MIN_W, Math.round(w0 - localDx));
                            newH = Math.max(MIN_H, Math.round(h0 + localDy));
                            const Ax = x0 + w0 * cos;
                            const Ay = y0 + w0 * sin;
                            newX = Math.round(Ax - newW * cos);
                            newY = Math.round(Ay - newW * sin);
                            break;
                        }
                        case 'w': {
                            newW = Math.max(MIN_W, Math.round(w0 - localDx));
                            const Ax = x0 + w0 * cos;
                            const Ay = y0 + w0 * sin;
                            newX = Math.round(Ax - newW * cos);
                            newY = Math.round(Ay - newW * sin);
                            break;
                        }
                        case 'ne': {
                            newW = Math.max(MIN_W, Math.round(w0 + localDx));
                            newH = Math.max(MIN_H, Math.round(h0 - localDy));
                            const Bx = x0 - h0 * sin;
                            const By = y0 + h0 * cos;
                            newX = Math.round(Bx + newH * sin);
                            newY = Math.round(By - newH * cos);
                            break;
                        }
                        case 'n': {
                            newH = Math.max(MIN_H, Math.round(h0 - localDy));
                            const Bx = x0 - h0 * sin;
                            const By = y0 + h0 * cos;
                            newX = Math.round(Bx + newH * sin);
                            newY = Math.round(By - newH * cos);
                            break;
                        }
                        case 'nw': {
                            newW = Math.max(MIN_W, Math.round(w0 - localDx));
                            newH = Math.max(MIN_H, Math.round(h0 - localDy));
                            const Cx = x0 + w0 * cos - h0 * sin;
                            const Cy = y0 + w0 * sin + h0 * cos;
                            newX = Math.round(Cx - newW * cos + newH * sin);
                            newY = Math.round(Cy - newW * sin - newH * cos);
                            break;
                        }
                    }

                    el.width = newW;
                    el.height = newH;
                    el.x = newX;
                    el.y = newY;

                    const domEl = canvasNodes.get(String(el.id));
                    if (domEl) {
                        domEl.style.left = `${el.x}px`;
                        domEl.style.top = `${el.y}px`;
                        domEl.style.width = `${el.width}px`;
                        domEl.style.height = `${el.height}px`;
                    }
                }
            } else {
                // Proportional Multi-Item / Element Scaling
                const anchor = transformAnchorPoint || { x: transformInitialGroupRect.minX, y: transformInitialGroupRect.minY };

                let diagX = 1, diagY = 1;
                if (transformAction === 'nw') { diagX = -1; diagY = -1; }
                else if (transformAction === 'ne') { diagX = 1; diagY = -1; }
                else if (transformAction === 'sw') { diagX = -1; diagY = 1; }
                else if (transformAction === 'se') { diagX = 1; diagY = 1; }
                else if (transformAction === 'w') { diagX = -1; diagY = 0; }
                else if (transformAction === 'e') { diagX = 1; diagY = 0; }
                else if (transformAction === 'n') { diagX = 0; diagY = -1; }
                else if (transformAction === 's') { diagX = 0; diagY = 1; }

                const dx = (worldPos.x - dragStartX) * diagX;
                const dy = (worldPos.y - dragStartY) * diagY;
                const avgDelta = (diagX !== 0 && diagY !== 0) ? (dx + dy) / 2 : (dx || dy);
                const baseDimension = Math.max(50, (transformInitialGroupRect.width + transformInitialGroupRect.height) / 2);
                const scale = Math.max(0.08, Math.min(12, 1 + avgDelta / baseDimension));

                // Scale DOM elements proportionally relative to group anchor
                transformGroupElements.forEach((init, id) => {
                    const el = findElement(id);
                    if (!el) return;
                    el.width = Math.max(40, Math.round(init.width * scale));
                    el.height = Math.max(30, Math.round(init.height * scale));
                    el.x = Math.round(anchor.x + (init.x - anchor.x) * scale);
                    el.y = Math.round(anchor.y + (init.y - anchor.y) * scale);

                    const domEl = canvasNodes.get(String(id));
                    if (domEl) {
                        domEl.style.left = `${el.x}px`;
                        domEl.style.top = `${el.y}px`;
                        domEl.style.width = `${el.width}px`;
                        domEl.style.height = `${el.height}px`;
                    }
                });

                // Scale Vector Drawing strokes proportionally relative to group anchor
                transformGroupDrawings.forEach((init, id) => {
                    const path = findPath(id);
                    if (!path || !init.points) return;
                    path.points = init.points.map(pt => ({
                        x: Math.round(anchor.x + (pt.x - anchor.x) * scale),
                        y: Math.round(anchor.y + (pt.y - anchor.y) * scale)
                    }));
                    path.size = Math.max(1, Math.round((init.size || 6) * scale));
                });

                if (transformGroupDrawings.size > 0) {
                    renderDrawingPaths(activeBoardData.drawingPaths);
                    updateDrawingSelectionBoxes();
                }

                if (selectedElementIds.size > 1 && groupSelectionBox) {
                    const bbox = computeSelectionBoundingBox();
                    if (bbox) {
                        groupSelectionBox.style.left = `${bbox.x}px`;
                        groupSelectionBox.style.top = `${bbox.y}px`;
                        groupSelectionBox.style.width = `${bbox.width}px`;
                        groupSelectionBox.style.height = `${bbox.height}px`;
                    }
                }
            }
        }
    });

    const endElementTransform = () => {
        handleElementTransformMove.flush();
        elementsContainer.classList.remove('is-dragging-active');
        if (!isTransformingElement) return;
        isTransformingElement = false;
        transformAction = null;

        const elemChanges = [];
        transformGroupElements.forEach((init, id) => {
            const el = activeBoardData?.elements?.find(it => it.id === id);
            if (el && (el.x !== init.x || el.y !== init.y || el.width !== init.width || el.height !== init.height || el.rotation !== init.rotation)) {
                elemChanges.push({
                    id,
                    from: { x: init.x, y: init.y, width: init.width, height: init.height, rotation: init.rotation },
                    to: { x: el.x, y: el.y, width: el.width, height: el.height, rotation: el.rotation }
                });
            }
        });

        const drawChanges = [];
        transformGroupDrawings.forEach((init, id) => {
            const path = activeBoardData?.drawingPaths?.find(p => p.id === id);
            if (path && init.points) {
                drawChanges.push({
                    id,
                    fromPoints: init.points,
                    toPoints: path.points.map(pt => ({ ...pt })),
                    fromSize: init.size,
                    toSize: path.size
                });
            }
        });

        if (elemChanges.length > 0 || drawChanges.length > 0) {
            recordAction({
                type: 'TRANSFORM_ITEMS',
                elements: elemChanges,
                drawings: drawChanges
            });
        }

        transformGroupElements.clear();
        transformGroupDrawings.clear();
        transformInitialGroupRect = null;
        transformAnchorPoint = null;
        if (groupSelectionBox) {
            groupSelectionBox.style.transform = 'rotate(0deg)';
        }
        updateSelectedDOM();
        queueSaveBoard();
    };

    // Add New Text Note
    const addNewTextElement = () => {
        if (!activeBoardCanEdit) return;
        if (!activeBoardData) {
            activeBoardData = getOrCreateLocalBoard();
            activeBoardId = activeBoardData.id;
        }
        // Position near center of user's current viewport
        const centerPos = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);

        const newId = 'elem_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const newItem = {
            id: newId,
            type: 'text',
            content: 'Double click to add notes or styling concepts...',
            x: Math.round(centerPos.x - 120),
            y: Math.round(centerPos.y - 60),
            width: 260,
            height: 140,
            rotation: 0,
            stylePreset: 'note-dark',
            zIndex: ((activeBoardData.elements && activeBoardData.elements.length) || 0) + 10
        };

        if (!activeBoardData.elements) activeBoardData.elements = [];
        activeBoardData.elements.push(newItem);
        recordAction({ type: 'ADD_ELEMENT', element: { ...newItem } });
        renderCanvasElements(activeBoardData.elements);
        selectElement(newId);
        queueSaveBoard();
        showToast('Text note added.');
    };

    toolAddText.addEventListener('click', addNewTextElement);

    const deleteSelectedElements = async () => {
        if (!activeBoardCanEdit || !activeBoardData) return;
        if (selectedElementIds.size === 0 && selectedElementId) {
            selectedElementIds.add(selectedElementId);
        }
        if (selectedElementIds.size === 0) return;

        const toDeleteElements = (activeBoardData.elements || []).filter(it => selectedElementIds.has(it.id));
        const toDeleteDrawings = (activeBoardData.drawingPaths || []).filter(p => selectedElementIds.has(p.id));

        if (toDeleteElements.length === 0 && toDeleteDrawings.length === 0) return;

        recordAction({
            type: 'DELETE_ITEMS',
            elements: toDeleteElements.map(it => ({ ...it })),
            drawings: toDeleteDrawings.map(p => ({ ...p, points: p.points.map(pt => ({ ...pt })) }))
        });

        activeBoardData.elements = (activeBoardData.elements || []).filter(it => !selectedElementIds.has(it.id));
        activeBoardData.drawingPaths = (activeBoardData.drawingPaths || []).filter(p => !selectedElementIds.has(p.id));

        // Prune deleted elements from groups and remove empty groups
        if (activeBoardData.groups) {
            activeBoardData.groups.forEach(g => {
                g.elementIds = (g.elementIds || []).filter(id => !selectedElementIds.has(id));
            });
            activeBoardData.groups = activeBoardData.groups.filter(g => g.elementIds && g.elementIds.length > 0);
        }

        const totalDeleted = toDeleteElements.length + toDeleteDrawings.length;
        deselectAll();
        renderCanvasElements(activeBoardData.elements);
        renderDrawingPaths(activeBoardData.drawingPaths);
        renderGroupTags();
        await queueSaveBoard();
        showToast(`Deleted ${totalDeleted} item${totalDeleted === 1 ? '' : 's'}.`);
    };


    // Load only the localized library UI on first use. Role checks and private
    // requests stay in the shared pose viewer and end when the picker closes.
    let poseModule, poseSession;
    async function loadPoseLibrary() {
        const content = document.getElementById('board-poses-content');
        const response = await fetch(window.zhLocale.path('/poses/'), { mode: 'same-origin' });
        if (!response.ok) throw Error('Pose library unavailable');
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        const studies = html.getElementById('studies');
        if (!studies?.querySelector('#board-picker')) throw Error('Missing pose controls');
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = '/poses/poses.7a0440a26d40.css?v=5';
        await new Promise((resolve, reject) => {
            style.onload = resolve;
            style.onerror = () => { style.remove(); reject(Error('Pose styles unavailable')); };
            document.head.append(style);
        });
        content.replaceChildren(studies);
        return import('/poses/poses.3ced358d4878.js?v=6');
    }

    function endPosePicker() {
        poseSession?.dispose?.();
        poseSession = null;
        if (poseLibrary.open) poseLibrary.close();
    }
    document.getElementById('close-board-poses').onclick = endPosePicker;
    poseLibrary.onclose = () => { if (!poseLibrary.open) endPosePicker(); };
    poseLibrary.onclick = event => {
        if (event.target !== poseLibrary) return;
        const r = poseLibrary.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
            endPosePicker();
    };
    toolAddPose.onclick = async () => {
        if (toolAddPose.hidden || !activeBoardCanEdit || !currentIsAdmin || !activeBoardData || poseLibrary.open) return;
        const user = currentUser;
        const gen = boardGeneration;
        const board = { id: activeBoardId, title: activeBoardData.title, shared: activeBoardData.viewViaUrl === true };
        const session = poseSession = {};
        const current = () => poseSession === session && poseLibrary.open && gen === boardGeneration &&
            currentIsAdmin && activeBoardCanEdit && user === currentUser && user === auth.currentUser && activeBoardId === board.id;
        stopViewportAnimation();
        document.getElementById('pose-board-name').textContent = board.title || window.zhLocale.text('Untitled Board');
        poseStatus.hidden = false;
        poseStatus.textContent = window.zhLocale.text('Loading poses…');
        poseLibrary.showModal();
        poseLibrary.scrollTop = 0;
        try {
            poseModule ??= loadPoseLibrary();
            const { browseForBoard } = await poseModule;
            if (!current()) return;
            poseStatus.hidden = true;
            session.dispose = browseForBoard({
                user, board,
                async prepare(ratio) {
                    if (!current()) throw Error('Board changed');
                    if (await cleanAndSaveBoard(true) === false) throw Error('Board save failed');
                    if (!current() || board.shared !== (activeBoardData.viewViaUrl === true)) throw Error('Board changed');
                    const rect = canvasViewport.getBoundingClientRect();
                    const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
                    const h = Math.min(1200, rect.height * .45 / viewportScale, rect.width * .72 / viewportScale / ratio);
                    return { width: Math.round(h * ratio), height: Math.round(h),
                        x: Math.round(center.x - h * ratio / 2), y: Math.round(center.y - h / 2) };
                },
                placed(item, src) {
                    if (!current()) return;
                    endPosePicker();
                    // The atomic append may already have arrived via the live listener.
                    if (!activeBoardData.elements.some(el => el.id === item.id)) activeBoardData.elements.push(item);
                    recordAction({ type: 'ADD_ELEMENT', element: { ...item } });
                    setTool('select');
                    renderCanvasElements(activeBoardData.elements, { frame: item.poseFrame, src });
                    selectElement(item.id);
                    showToast('Pose added to moodboard.');
                }
            });
        } catch {
            poseModule = null;
            if (current()) poseStatus.textContent = window.zhLocale.text('The library could not load. Please reload the page.');
        }
    };

    // Add Image Element Helper (Calculates Exact Natural Aspect Ratio & Viewport Scale)
    const insertImageElement = (imageUrl, thumbUrl) => {
        if (!imageUrl) return;

        if (!activeBoardData) {
            activeBoardData = getOrCreateLocalBoard();
            activeBoardId = activeBoardData.id;
        }

        const img = new Image();
        const preview = canvasSource(imageUrl, thumbUrl);
        const boardId = activeBoardId;
        img.onload = () => {
            if (boardId !== activeBoardId || !activeBoardCanEdit) return;
            const naturalW = img.naturalWidth || 800;
            const naturalH = img.naturalHeight || 600;
            const aspect = naturalW / naturalH;

            // Target size relative to current viewport: ~38% of visible screen height
            const vpRect = canvasViewport.getBoundingClientRect();
            const targetVisibleHeight = Math.max(260, Math.min(480, (vpRect.height || 600) * 0.42));
            
            // Adjust for current canvas zoom level
            let elementH = targetVisibleHeight / viewportScale;
            let elementW = elementH * aspect;

            // Clamp reasonable bounds
            if (elementW > 1200) {
                elementW = 1200;
                elementH = elementW / aspect;
            }

            const centerPos = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
            const newId = 'elem_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
            const newItem = {
                id: newId,
                type: 'image',
                content: imageUrl,
                ...(thumbUrl && thumbUrl !== canvasSource(imageUrl) && thumbUrl !== imageUrl ? { thumbUrl } : {}),
                x: Math.round(centerPos.x - elementW / 2),
                y: Math.round(centerPos.y - elementH / 2),
                width: Math.round(elementW),
                height: Math.round(elementH),
                rotation: 0,
                zIndex: ((activeBoardData.elements && activeBoardData.elements.length) || 0) + 10
            };

            if (!activeBoardData.elements) activeBoardData.elements = [];
            activeBoardData.elements.push(newItem);
            recordAction({ type: 'ADD_ELEMENT', element: { ...newItem } });
            renderCanvasElements(activeBoardData.elements);
            selectElement(newId);
            queueSaveBoard();
            closeModal(modalAddPhoto);
            showToast('Photo placed onto moodboard in original ratio.');
        };

        img.onerror = () => {
            if (boardId !== activeBoardId || !activeBoardCanEdit) return;
            if (img.getAttribute('src') !== imageUrl) {
                thumbUrl = null;
                img.src = imageUrl;
                return;
            }
            const centerPos = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
            const newId = 'elem_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
            const newItem = {
                id: newId,
                type: 'image',
                content: imageUrl,
                x: Math.round(centerPos.x - 180),
                y: Math.round(centerPos.y - 180),
                width: 360,
                height: 360,
                rotation: 0,
                zIndex: ((activeBoardData.elements && activeBoardData.elements.length) || 0) + 10
            };
            if (!activeBoardData.elements) activeBoardData.elements = [];
            activeBoardData.elements.push(newItem);
            recordAction({ type: 'ADD_ELEMENT', element: { ...newItem } });
            renderCanvasElements(activeBoardData.elements);
            selectElement(newId);
            queueSaveBoard();
            closeModal(modalAddPhoto);
            showToast('Photo placed onto moodboard.');
        };

        img.src = preview;
    };

    // --- Photoshoot Library & Image Inserter Modal ---
    toolAddPhoto.addEventListener('click', () => {
        if (!activeBoardCanEdit) return;
        openModal(modalAddPhoto);
        loadPhotoshootPicker();
    });

    // Tab switcher in Photoshoot Modal
    document.querySelectorAll('.picker-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.picker-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-pane').forEach(p => p.style.display = 'none');
            btn.classList.add('active');

            const tab = btn.dataset.tab;
            const targetPane = document.getElementById(`tab-content-${tab}`);
            if (targetPane) targetPane.style.display = 'block';
        });
    });

    pickerPhotosGrid.addEventListener('click', (e) => {
        const card = e.target.closest('.picker-photo-card');
        if (!card) return;
        e.stopPropagation();
        insertImageElement(card.dataset.url, card.querySelector('img')?.getAttribute('src'));
    });

    // Load Photoshoots with Role Permissions
    let pageObserver, pickerRevision = 0;
    const loadPhotoshootPicker = async () => {
        const revision = ++pickerRevision;
        pageObserver?.disconnect();
        photoshootCategoryFilter.onchange = null;
        pickerPhotosGrid.innerHTML = '<div style="color: var(--mb-text-muted); grid-column: 1/-1; text-align: center; padding: 2rem;">Loading photoshoot library...</div>';
        photoshootCategoryFilter.innerHTML = '<option value="all">All Photoshoots</option>';

        try {
            let allPhotos = [];

            const [singleSnap, setsSnap] = await Promise.all([
                galleryDocuments('single_shots', currentIsAdmin),
                pickerSets(currentIsAdmin)
            ]);
            if (revision !== pickerRevision) return;
            singleSnap.forEach(docSnap => {
                const data = docSnap.data();
                if (data.url) {
                    const thumb = canvasSource(data.url, data.thumbUrl || data.thumbnailUrl);
                    allPhotos.push({
                        url: data.url,
                        thumbUrl: thumb || data.url,
                        title: 'Single Shot',
                        isArchived: false,
                        category: 'Single Shots'
                    });
                }
            });

            const categoriesFound = new Set(['Single Shots']);

            setsSnap.forEach(docSnap => {
                const data = docSnap.data();
                const isArchived = data.archived === true;

                // If regular user, exclude archived (except moodboard_images collection)
                const isMoodboardImagesSet = (docSnap.id === 'moodboard_images' || data.categoryName === 'moodboard_images');
                if (isArchived && !currentIsAdmin && !isMoodboardImagesSet) return;

                const catName = data.categoryName || 'Untitled Set';
                categoriesFound.add(catName);

                const setThumbUrls = { ...(data.thumbUrls || {}) };

                if (data.urls && Array.isArray(data.urls)) {
                    data.urls.forEach(url => {
                        const thumb = canvasSource(url, setThumbUrls[url]);
                        allPhotos.push({
                            url: url,
                            thumbUrl: thumb || url,
                            title: catName,
                            isArchived: isArchived,
                            category: catName
                        });
                    });
                }
            });

            // Populate category filter dropdown
            categoriesFound.forEach(cat => {
                const opt = document.createElement('option');
                opt.value = cat;
                opt.textContent = cat;
                photoshootCategoryFilter.appendChild(opt);
            });

            photoshootCountBadge.textContent = `${allPhotos.length} photos available`;

            // Render Photos
            const renderPickerGrid = (filtered) => {
                pageObserver?.disconnect();
                pickerPhotosGrid.replaceChildren();
                if (filtered.length === 0) {
                    pickerPhotosGrid.innerHTML = '<div style="color: var(--mb-text-muted); grid-column: 1/-1; text-align: center; padding: 2rem;">No photos match the filter.</div>';
                    return;
                }

                let offset = 0;
                function nextPage() {
                    if (revision !== pickerRevision || offset >= filtered.length) return;
                    pageObserver?.disconnect();
                    const cards = document.createDocumentFragment();
                    const slice = filtered.slice(offset, offset + 36);
                    offset += slice.length;
                    for (const photo of slice) cards.appendChild(photoCard(photo));
                    pickerPhotosGrid.appendChild(cards);
                    if (offset < filtered.length) pageObserver.observe(pickerPhotosGrid.lastElementChild);
                }
                function photoCard(photo) {
                    const card = document.createElement('div');
                    card.className = 'picker-photo-card';
                    card.dataset.url = photo.url;
                    const img = document.createElement('img');
                    img.alt = photo.title;
                    img.loading = 'lazy';
                    img.decoding = 'async';
                    if (photo.thumbUrl && photo.thumbUrl !== photo.url) {
                        img.addEventListener('error', () => { img.src = photo.url; }, { once: true });
                    }
                    img.src = photo.thumbUrl || photo.url;
                    card.appendChild(img);
                    if (photo.isArchived) {
                        const badge = document.createElement('span');
                        badge.className = 'picker-badge-archived';
                        badge.textContent = 'Archived';
                        card.appendChild(badge);
                    }
                    return card;
                }
                pageObserver = new IntersectionObserver(entries => {
                    if (entries.some(entry => entry.isIntersecting && entry.target === pickerPhotosGrid.lastElementChild)) nextPage();
                }, {root: pickerPhotosGrid, rootMargin: '320px'});
                nextPage();
            };

            renderPickerGrid(allPhotos);

            // Filter select handler
            photoshootCategoryFilter.onchange = () => {
                const selected = photoshootCategoryFilter.value;
                if (selected === 'all') renderPickerGrid(allPhotos);
                else renderPickerGrid(allPhotos.filter(p => p.category === selected));
            };

        } catch (err) {
            if (revision !== pickerRevision) return;
            console.error("Error loading photoshoot images:", err);
            pickerPhotosGrid.innerHTML = '<div style="color: var(--mb-danger); grid-column: 1/-1; text-align: center;">Error loading photos.</div>';
        }
    };

    // --- Helper: Detect Pinterest URLs ---
    const isPinterestUrl = (url) => {
        if (!url || typeof url !== 'string') return false;
        const clean = url.trim().toLowerCase();
        return (
            clean.includes('pinterest.') ||
            clean.includes('pin.it') ||
            clean.includes('pinimg.com')
        );
    };

    // Keep the source link so a missing smaller rendition can fall back to it.
    const resolvePinterestImage = async (rawUrl) => {
        let url = (rawUrl || '').trim();
        if (!url) throw new Error('Please enter or paste a valid URL.');

        // 1. Direct Pinterest image CDN URL
        if (/i\.pinimg\.com\//i.test(url)) {
            return url;
        }

        // 2. Resolve Pinterest pin or short link (pin.it or pinterest.com/pin/...)
        try {
            const microlinkUrl = `https://api.microlink.io/?url=${encodeURIComponent(url)}`;
            const res = await fetch(microlinkUrl, { signal: AbortSignal.timeout(9000) });
            if (res.ok) {
                const json = await res.json();
                const extractedImg = json?.data?.image?.url;
                if (extractedImg) {
                    return extractedImg;
                }
            }
        } catch (err) {
            console.warn('Microlink resolution error:', err);
        }

        // 3. Fallback: Check if numeric pin ID can be resolved via oEmbed proxy
        const pinIdMatch = url.match(/\/pin\/(\d+)/i);
        if (pinIdMatch) {
            const pinId = pinIdMatch[1];
            try {
                const oembedTarget = `https://www.pinterest.com/oembed.json?url=https://www.pinterest.com/pin/${pinId}/`;
                const proxyRes = await fetch(`https://corsproxy.org/?${encodeURIComponent(oembedTarget)}`, { signal: AbortSignal.timeout(6000) });
                if (proxyRes.ok) {
                    const oembedData = await proxyRes.json();
                    if (oembedData?.thumbnail_url) {
                        return oembedData.thumbnail_url;
                    }
                }
            } catch (e) {
                console.warn('oEmbed proxy fallback failed:', e);
            }
        }

        // 4. If URL ends with common image extensions, treat as direct image
        if (/\.(?:jpe?g|png|webp|gif|svg)(?:\?.*)?$/i.test(url)) {
            return url;
        }

        throw new Error('Unable to extract image from Pinterest link. Please ensure the pin is public, or copy the direct image address.');
    };

    // --- Helper: URL Status & Preview UI Handlers ---
    const showUrlStatus = (msg, type = 'info') => {
        if (!urlStatusText) return;
        urlStatusText.className = `url-status-banner ${type}`;
        urlStatusText.innerHTML = msg;
        urlStatusText.style.display = 'flex';
    };

    const hideUrlStatus = () => {
        if (!urlStatusText) return;
        urlStatusText.style.display = 'none';
        urlStatusText.textContent = '';
    };

    const updateUrlPreview = (imgUrl, badgeText = 'Image URL') => {
        if (!urlPreviewBox || !urlPreviewImg) return;
        if (!imgUrl) {
            urlPreviewBox.style.display = 'none';
            urlPreviewImg.src = '';
            if (urlPreviewBadge) urlPreviewBadge.textContent = '';
            return;
        }
        urlPreviewImg.src = imgUrl;
        if (urlPreviewBadge) {
            urlPreviewBadge.textContent = badgeText;
            urlPreviewBadge.style.display = badgeText ? 'block' : 'none';
        }
        urlPreviewBox.style.display = 'flex';
    };

    // --- Core Action: Process URL (Pinterest or Direct) and Insert onto Canvas ---
    const processAndInsertUrl = async (rawUrl) => {
        const url = (rawUrl || '').trim();
        if (!url) {
            showToast('Please enter or paste a valid URL.');
            showUrlStatus('Please enter or paste a valid URL.', 'error');
            return;
        }

        const isPinterest = isPinterestUrl(url);
        const loadingMsg = isPinterest
            ? 'Fetching & resolving Pinterest image...'
            : 'Verifying image URL...';
        showUrlStatus(loadingMsg, 'loading');

        if (btnInsertUrlImg) btnInsertUrlImg.disabled = true;
        if (btnPastePinterest) {
            btnPastePinterest.disabled = true;
            btnPastePinterest.classList.add('is-loading');
        }

        try {
            let finalImageUrl = url;
            if (isPinterest) {
                finalImageUrl = await resolvePinterestImage(url);
            }

            // Test pre-loading the final image to ensure it is valid
            await new Promise((resolve, reject) => {
                const testImg = new Image();
                const timeout = setTimeout(() => {
                    resolve(); // avoid indefinite freeze
                }, 5000);

                testImg.onload = () => {
                    clearTimeout(timeout);
                    resolve();
                };
                testImg.onerror = () => {
                    clearTimeout(timeout);
                    if (!isPinterest) {
                        reject(new Error('Image failed to load. Please verify the URL points directly to an image.'));
                    } else {
                        resolve();
                    }
                };
                testImg.src = canvasSource(finalImageUrl);
            });

            // Insert element onto canvas
            insertImageElement(finalImageUrl);

            // Reset modal state
            if (inputImgUrl) inputImgUrl.value = '';
            hideUrlStatus();
            updateUrlPreview(null);
            if (btnClearUrlInput) btnClearUrlInput.style.display = 'none';

        } catch (err) {
            console.error('Error inserting URL image:', err);
            showUrlStatus(err.message || 'Failed to load image. Please check the URL.', 'error');
            showToast(err.message || 'Failed to resolve image.');
        } finally {
            if (btnInsertUrlImg) btnInsertUrlImg.disabled = false;
            if (btnPastePinterest) {
                btnPastePinterest.disabled = false;
                btnPastePinterest.classList.remove('is-loading');
            }
        }
    };

    // 1. "Paste from Pinterest" Button Click Handler (Direct Clipboard Pull)
    if (btnPastePinterest) {
        btnPastePinterest.addEventListener('click', async () => {
            try {
                if (!navigator.clipboard || !navigator.clipboard.readText) {
                    showToast('Clipboard API not supported. Paste the URL manually.');
                    if (inputImgUrl) inputImgUrl.focus();
                    return;
                }

                let clipText = '';
                try {
                    clipText = await navigator.clipboard.readText();
                } catch (clipErr) {
                    console.warn('Clipboard read error:', clipErr);
                    showToast('Clipboard access was denied. Paste your link manually below.');
                    showUrlStatus('Clipboard access denied. Please paste your link manually with Ctrl+V below.', 'info');
                    if (inputImgUrl) {
                        inputImgUrl.focus();
                        inputImgUrl.select();
                    }
                    return;
                }

                clipText = (clipText || '').trim();
                if (!clipText) {
                    showToast('Clipboard is empty. Copy a Pinterest pin or image first!');
                    showUrlStatus('Clipboard is empty. Copy a link from Pinterest and try again.', 'info');
                    if (inputImgUrl) inputImgUrl.focus();
                    return;
                }

                if (!/^https?:\/\//i.test(clipText)) {
                    showToast('No valid URL found in clipboard.');
                    showUrlStatus('The text in your clipboard does not appear to be a web URL. Please copy a link from Pinterest.', 'error');
                    if (inputImgUrl) {
                        inputImgUrl.value = clipText;
                        inputImgUrl.focus();
                    }
                    return;
                }

                // Populate input field for user transparency
                if (inputImgUrl) {
                    inputImgUrl.value = clipText;
                    if (btnClearUrlInput) btnClearUrlInput.style.display = 'inline-block';
                }

                // Automatically resolve & insert onto canvas
                await processAndInsertUrl(clipText);

            } catch (err) {
                console.error('Paste from Pinterest error:', err);
                showToast('Failed to read Pinterest link from clipboard.');
            }
        });
    }

    // 2. Clipboard Paste Button inside Input Row
    if (btnPasteClipboardUrl) {
        btnPasteClipboardUrl.addEventListener('click', async () => {
            try {
                if (!navigator.clipboard || !navigator.clipboard.readText) {
                    showToast('Clipboard API not supported. Use Ctrl+V.');
                    if (inputImgUrl) inputImgUrl.focus();
                    return;
                }
                const text = (await navigator.clipboard.readText() || '').trim();
                if (text && inputImgUrl) {
                    inputImgUrl.value = text;
                    if (btnClearUrlInput) btnClearUrlInput.style.display = 'inline-block';
                    inputImgUrl.dispatchEvent(new Event('input'));
                    showToast('Link pasted from clipboard!');
                } else {
                    showToast('Clipboard is empty.');
                }
            } catch (err) {
                showToast('Clipboard access denied. Please paste with Ctrl+V.');
                if (inputImgUrl) inputImgUrl.focus();
            }
        });
    }

    // 3. Clear Button for Input
    if (btnClearUrlInput) {
        btnClearUrlInput.addEventListener('click', () => {
            if (inputImgUrl) inputImgUrl.value = '';
            hideUrlStatus();
            updateUrlPreview(null);
            btnClearUrlInput.style.display = 'none';
            if (inputImgUrl) inputImgUrl.focus();
        });
    }

    // 4. "Insert Onto Canvas" Button Click Handler
    if (btnInsertUrlImg) {
        btnInsertUrlImg.addEventListener('click', () => {
            processAndInsertUrl(inputImgUrl.value.trim());
        });
    }

    // 5. Input Field Keydown (Enter to insert) & Live Preview on Input
    if (inputImgUrl) {
        inputImgUrl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                processAndInsertUrl(inputImgUrl.value.trim());
            }
        });

        let previewDebounceTimer = null;
        inputImgUrl.addEventListener('input', () => {
            clearTimeout(previewDebounceTimer);
            const val = inputImgUrl.value.trim();
            if (btnClearUrlInput) {
                btnClearUrlInput.style.display = val ? 'inline-block' : 'none';
            }

            if (!val) {
                hideUrlStatus();
                updateUrlPreview(null);
                return;
            }

            if (isPinterestUrl(val)) {
                showUrlStatus('Pinterest link detected.', 'info');
                if (/i\.pinimg\.com\//i.test(val)) {
                    updateUrlPreview(canvasSource(val), 'Pinterest CDN');
                }
            } else if (/\.(?:jpe?g|png|webp|gif|svg)(?:\?.*)?$/i.test(val)) {
                hideUrlStatus();
                previewDebounceTimer = setTimeout(() => {
                    updateUrlPreview(canvasSource(val), 'Direct Image');
                }, 300);
            } else {
                hideUrlStatus();
            }
        });
    }

    // Helper: Save uploaded image URL to the archived photoshoot set 'moodboard_images'
    async function saveMoodboardImageToArchivedSet(imageUrl) {
        if (!imageUrl) return;
        try {
            const setRef = doc(db, 'photo_sets', 'moodboard_images');
            const nowIso = new Date().toISOString();
            const todayDate = nowIso.split('T')[0];

            let existingData = {};
            try {
                const snap = await getDoc(setRef);
                if (snap && snap.exists()) {
                    existingData = snap.data() || {};
                }
            } catch (_) {}

            await setDoc(setRef, {
                categoryName: existingData.categoryName || 'moodboard_images',
                title: existingData.title || 'moodboard_images',
                archived: true,
                urls: arrayUnion(imageUrl),
                modelName: existingData.modelName || 'Moodboard Images',
                theme: existingData.theme || 'Moodboard Local Uploads',
                date: existingData.date || todayDate,
                uploadedAt: existingData.uploadedAt || nowIso,
                updatedAt: nowIso
            }, { merge: true });

            console.log("✓ Saved moodboard image to archived set 'moodboard_images' in photo_sets:", imageUrl);
        } catch (err) {
            console.warn("Could not save to 'moodboard_images' photo_set:", err);
        }
    }

    // Upload a lightweight reference and archive its URL for reuse.
    const processLocalMoodboardImageUpload = async (file) => {
        if (!file) return;
        if (!file.type || !file.type.startsWith('image/')) {
            showToast('Please select a valid image file (JPEG, PNG, WebP).');
            return;
        }

        if (uploadStatusText) {
            uploadStatusText.style.display = 'block';
            uploadStatusText.style.color = 'var(--mb-accent)';
            uploadStatusText.textContent = 'Optimizing image…';
        }

        try {
            const optimizedBlob = await boardUpload(file);

            if (uploadStatusText) {
                uploadStatusText.textContent = 'Uploading to Cloudflare (moodboards bucket)...';
            }

            const formData = new FormData();
            const originalBase = (file.name || 'moodboard_image')
                .replace(/\.[^/.]+$/, '')
                .replace(/[^a-zA-Z0-9_-]/g, '_');
            const fileName = `moodboard_${originalBase}_${Date.now()}.webp`;

            formData.append('image', optimizedBlob, fileName);
            formData.append('bucket', 'moodboards');

            const workerUrl = `${CLOUDFLARE_WORKER_URL}?bucket=moodboards`;
            let uploadHeaders = {};
            if (currentUser) {
                try {
                    const idToken = await currentUser.getIdToken();
                    uploadHeaders['Authorization'] = `Bearer ${idToken}`;
                } catch (_) {}
            }
            const response = await fetch(workerUrl, {
                method: 'POST',
                headers: uploadHeaders,
                body: formData
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error || `HTTP ${response.status}`);
            }

            const data = await response.json();
            if (data.success && data.data && data.data.url) {
                const directImageUrl = data.data.url;

                if (uploadStatusText) {
                    uploadStatusText.textContent = 'Archiving image to moodboard_images set...';
                }
                await saveMoodboardImageToArchivedSet(directImageUrl);

                insertImageElement(directImageUrl);

                if (uploadStatusText) uploadStatusText.style.display = 'none';
                if (inputFileLocal) inputFileLocal.value = '';

                // Close the modal if open
                const modalAddPhoto = document.getElementById('modal-add-photo');
                if (modalAddPhoto) modalAddPhoto.classList.remove('active');

                showToast('Image uploaded and added to moodboard!');
            } else {
                throw new Error(data.error?.message || data.error || 'Upload failed');
            }
        } catch (err) {
            console.error("Direct moodboard upload error:", err);
            if (uploadStatusText) {
                uploadStatusText.textContent = 'Upload failed: ' + (err.message || 'Please try again.');
                uploadStatusText.style.color = '#f43f5e';
            }
            showToast('Upload failed: ' + (err.message || 'Error occurred'));
        }
    };

    // Local File Upload directly onto Moodboard via Cloudflare Worker -> moodboards bucket
    if (inputFileLocal) {
        inputFileLocal.addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (file) {
                await processLocalMoodboardImageUpload(file);
            }
        });
    }

    // Drag-and-drop on the upload tab area in modal
    const uploadTabPane = document.getElementById('tab-content-upload');
    if (uploadTabPane) {
        ['dragenter', 'dragover'].forEach(eventName => {
            uploadTabPane.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                uploadTabPane.classList.add('drag-active');
            });
        });
        ['dragleave', 'drop'].forEach(eventName => {
            uploadTabPane.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                uploadTabPane.classList.remove('drag-active');
            });
        });
        uploadTabPane.addEventListener('drop', async (e) => {
            const files = e.dataTransfer?.files;
            if (files && files.length > 0) {
                await processLocalMoodboardImageUpload(files[0]);
            }
        });
    }

    // Drag-and-drop image file directly onto the moodboard canvas
    if (canvasViewport) {
        ['dragenter', 'dragover'].forEach(eventName => {
            canvasViewport.addEventListener(eventName, (e) => {
                if (e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).includes('Files')) {
                    e.preventDefault();
                }
            });
        });
        canvasViewport.addEventListener('drop', async (e) => {
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const file = e.dataTransfer.files[0];
                if (file.type && file.type.startsWith('image/')) {
                    e.preventDefault();
                    e.stopPropagation();
                    await processLocalMoodboardImageUpload(file);
                }
            }
        });
    }

    // Helper: Check if current user is admin (only admin can change settings, title, desc, collaborators, and viewViaUrl)
    const isBoardAdmin = () => {
        return Boolean(currentUser && currentIsAdmin);
    };

    // --- Moodboard Settings Modal (Title, Description, Collaborators & View via URL) ---
    if (btnBoardSettings) {
        btnBoardSettings.addEventListener('click', () => {
            if (!activeBoardCanEdit || !isBoardAdmin()) {
                showToast('Only administrators can access and edit moodboard settings.');
                return;
            }
            if (!activeBoardData) {
                activeBoardData = getOrCreateLocalBoard();
                activeBoardId = activeBoardData.id;
            }
            const canEdit = isBoardAdmin();
            if (settingsBoardTitle) {
                settingsBoardTitle.value = activeBoardData.title || '';
                settingsBoardTitle.disabled = !canEdit;
            }
            if (settingsBoardDesc) {
                settingsBoardDesc.value = activeBoardData.description || '';
                settingsBoardDesc.disabled = !canEdit;
            }
            const collabControls = document.getElementById('collab-add-controls');
            if (collabControls) collabControls.style.display = canEdit ? 'flex' : 'none';
            if (btnSaveBoardSettings) btnSaveBoardSettings.style.display = canEdit ? '' : 'none';

            if (settingViewViaUrl) {
                settingViewViaUrl.checked = !!activeBoardData.viewViaUrl;
                settingViewViaUrl.disabled = !canEdit;
            }

            const shareUrl = activeBoardId && !activeBoardId.startsWith('local_')
                ? `${window.location.origin}${window.zhLocale.path('/moodboard/')}?id=${activeBoardId}`
                : `${window.location.origin}${window.zhLocale.path('/moodboard/')}`;
            if (inputShareUrl) inputShareUrl.value = shareUrl;
            if (shareLinkBox) shareLinkBox.style.display = activeBoardData.viewViaUrl ? 'block' : 'none';

            renderCollabChips(canEdit);
            openModal(modalBoardSettings);
        });
    }

    if (settingViewViaUrl) {
        settingViewViaUrl.addEventListener('change', async () => {
            const isChecked = settingViewViaUrl.checked;
            if (shareLinkBox) shareLinkBox.style.display = isChecked ? 'block' : 'none';
            if (activeBoardData && isBoardAdmin()) {
                activeBoardData.viewViaUrl = isChecked;
                if (activeBoardId && !activeBoardId.startsWith('local_')) {
                    try {
                        const boardRef = doc(db, 'moodboards', activeBoardId);
                        await updateDoc(boardRef, {
                            viewViaUrl: isChecked,
                            updatedAt: new Date().toISOString()
                        });
                        showToast(isChecked ? 'View via URL enabled!' : 'View via URL disabled.');
                    } catch (err) {
                        console.error("Error toggling viewViaUrl:", err);
                    }
                }
            } else if (!isBoardAdmin()) {
                showToast('Only administrators can change URL sharing.');
                settingViewViaUrl.checked = !isChecked;
            }
        });
    }

    if (btnCopyShareUrl) {
        btnCopyShareUrl.addEventListener('click', () => {
            if (inputShareUrl) {
                inputShareUrl.select();
                navigator.clipboard.writeText(inputShareUrl.value);
                showToast('Moodboard link copied to clipboard!');
            }
        });
    }

    if (btnSaveBoardSettings) {
        btnSaveBoardSettings.addEventListener('click', async () => {
            if (!activeBoardData) return;
            if (!isBoardAdmin()) {
                showToast('Only administrators can change moodboard name, description, or collaborators.');
                return;
            }
            const newTitle = settingsBoardTitle ? settingsBoardTitle.value.trim() : '';
            const newDesc = settingsBoardDesc ? settingsBoardDesc.value.trim() : '';

            activeBoardData.title = newTitle || 'Untitled Board';
            activeBoardData.description = newDesc;
            activeBoardData.viewViaUrl = settingViewViaUrl ? settingViewViaUrl.checked : false;
            if (activeBoardTitle) activeBoardTitle.textContent = activeBoardData.title;

            if (activeBoardId && !activeBoardId.startsWith('local_')) {
                try {
                    const boardRef = doc(db, 'moodboards', activeBoardId);
                    await updateDoc(boardRef, {
                        title: activeBoardData.title,
                        description: activeBoardData.description,
                        trustedEmails: activeBoardData.trustedEmails || [],
                        viewViaUrl: !!activeBoardData.viewViaUrl,
                        updatedAt: new Date().toISOString()
                    });
                } catch (err) {
                    console.error("Error saving board settings:", err);
                }
            } else {
                queueSaveBoard();
            }

            closeModal(modalBoardSettings);
            showToast('Moodboard settings saved!');
        });
    }

    const renderCollabChips = (canEdit = isBoardAdmin()) => {
        if (!collabChipsContainer) return;
        collabChipsContainer.innerHTML = '';
        const emails = (activeBoardData && activeBoardData.trustedEmails) || [];

        if (emails.length === 0) {
            collabChipsContainer.innerHTML = '<span style="color: var(--mb-text-muted); font-size: 0.85rem;">No collaborators added yet.</span>';
            return;
        }

        emails.forEach(email => {
            const chip = document.createElement('div');
            chip.className = 'collab-chip';
            chip.innerHTML = `
                <span>${escapeHtml(email)}</span>
                ${canEdit ? `<span class="remove-chip" title="Remove Collaborator">&times;</span>` : ''}
            `;

            if (canEdit) {
                const removeBtn = chip.querySelector('.remove-chip');
                if (removeBtn) {
                    removeBtn.addEventListener('click', async () => {
                        activeBoardData.trustedEmails = activeBoardData.trustedEmails.filter(e => e !== email);
                        renderCollabChips(canEdit);
                        if (activeBoardId && !activeBoardId.startsWith('local_')) {
                            try {
                                const boardRef = doc(db, 'moodboards', activeBoardId);
                                await updateDoc(boardRef, {
                                    trustedEmails: activeBoardData.trustedEmails || [],
                                    updatedAt: new Date().toISOString()
                                });
                            } catch (err) {
                                console.error("Error updating collaborators:", err);
                            }
                        } else {
                            await queueSaveBoard();
                        }
                        showToast(`Removed ${email}`);
                    });
                }
            }

            collabChipsContainer.appendChild(chip);
        });
    };

    if (btnAddCollabEmail) {
        btnAddCollabEmail.addEventListener('click', async () => {
            if (!isBoardAdmin()) {
                showToast('Only administrators can add collaborators.');
                return;
            }
            const email = inputAddCollabEmail.value.trim().toLowerCase();
            if (!email || !email.includes('@')) {
                alert('Please enter a valid email address.');
                return;
            }

            if (!activeBoardData.trustedEmails) activeBoardData.trustedEmails = [];
            if (activeBoardData.trustedEmails.includes(email)) {
                alert('User is already added to this board.');
                return;
            }

            activeBoardData.trustedEmails.push(email);
            inputAddCollabEmail.value = '';
            renderCollabChips(true);
            if (activeBoardId && !activeBoardId.startsWith('local_')) {
                try {
                    const boardRef = doc(db, 'moodboards', activeBoardId);
                    await updateDoc(boardRef, {
                        trustedEmails: activeBoardData.trustedEmails || [],
                        updatedAt: new Date().toISOString()
                    });
                } catch (err) {
                    console.error("Error persisting new collaborator:", err);
                }
            } else {
                await queueSaveBoard();
            }
            showToast(`Added ${email} to collaborators!`);
        });
    }

    // --- Clean Non-Existent/Empty Drawings and Firestore Persistence ---
    let savingBoard;
    const cleanAndSaveBoard = async (waitForSave = false) => {
        if (!activeBoardId || !activeBoardData) return;
        if (!activeBoardCanEdit) return;
        // A read-only visit or a second lifecycle event must never write an old
        // layout over a newly added pose or a collaborator's work.
        if (saveTimeout === null) return waitForSave && savingBoard?.id === activeBoardId ? savingBoard.result : undefined;
        clearTimeout(saveTimeout);
        saveTimeout = null;
        // Clean out any empty strokes (< 2 points) or invalid drawings
        if (activeBoardData.drawingPaths) {
            activeBoardData.drawingPaths = activeBoardData.drawingPaths.filter(
                p => p && p.points && p.points.length >= 2 && !p.isDeleted
            );
        }
        if (activeBoardId.startsWith('local_')) {
            localStorage.setItem('zhukov_local_board', JSON.stringify(activeBoardData));
            return;
        }
        try {
            const boardRef = doc(db, 'moodboards', activeBoardId);
            const updatePayload = {
                elements: activeBoardData.elements || [],
                poseFrameIds: (activeBoardData.elements || []).filter(it => it.type === 'image' && it.poseFrame).map(it => it.poseFrame),
                drawingPaths: activeBoardData.drawingPaths || [],
                groups: activeBoardData.groups || [],
                updatedAt: new Date().toISOString()
            };
            // Collaborators only modify canvas elements; admin can also update trustedEmails
            if (currentIsAdmin && activeBoardData.trustedEmails) {
                updatePayload.trustedEmails = activeBoardData.trustedEmails;
            }
            const result = updateDoc(boardRef, updatePayload).catch(err => {
                console.error("Error persisting cleaned moodboard:", err);
                return false;
            });
            savingBoard = { id: activeBoardId, result };
            const saved = await result;
            if (savingBoard?.result === result) savingBoard = null;
            return saved;
        } catch (err) {
            console.error("Error persisting cleaned moodboard:", err);
            return false;
        }
    };

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) cleanAndSaveBoard();
    });
    window.addEventListener('pagehide', () => {
        endPosePicker();
        images.clearFrames();
        cleanAndSaveBoard();
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted && activeBoardData) renderCanvasElements(activeBoardData.elements);
    });

    const queueSaveBoard = async () => {
        if (!activeBoardId || !activeBoardData) return;
        if (!activeBoardCanEdit) return;
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(async () => {
            await cleanAndSaveBoard();
        }, 300);
    };

    // Helper: HTML Escaper
    function escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Initialize default tool
    setTool('move');

    // --- URL-based Board Routing on Page Load ---
    const initialBoardId = getBoardIdFromUrl();
    if (initialBoardId) {
        moodboardLoader.show({ status: 'Connecting to atelier workspace...', initialProgress: 15 });
        // onAuthStateChanged opens it once the role is resolved. An early cached
        // private snapshot can otherwise redirect an admin on a slow phone.
    } else {
        moodboardLoader.hide();
    }
});
