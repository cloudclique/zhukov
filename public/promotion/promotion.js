// ==========================================================================
// ZHUKOV Studio — Promotion Page Block-Based Layout Builder Engine
// Full visual builder for Admin with clean native rendering for visitors
// ==========================================================================

import { app, db } from '../firebase-config.js';
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const auth = getAuth(app);
const provider = new GoogleAuthProvider();

const STORAGE_KEY = 'zhukov_promotion_builder_data';

// Default starter template for new visitors / reset
const DEFAULT_PAGE_DATA = [
    {
        id: 'row_' + Date.now() + '_1',
        layout: '1',
        spacing: 'none',
        paddingTop: 0,
        paddingRight: 0,
        paddingBottom: 0,
        paddingLeft: 0,
        bg: 'transparent',
        columns: [
            {
                id: 'col_1_1',
                blocks: [
                    {
                        id: 'b_hero_1',
                        type: 'hero',
                        tag: '01 / CONCEPT / EDITORIAL',
                        titleTop: 'CAPTURING',
                        titleItalic: 'THE',
                        titlePlain: 'UNSEEN',
                        titleWords: [
                            { text: 'CAPTURING', style: 'plain' },
                            { text: 'THE', style: 'italic' },
                            { text: 'UNSEEN', style: 'plain' }
                        ],
                        subdeck: 'Where darkness meets light. Exclusive, artistic, and sensual photography that redefines your perspective.',
                        buttons: [
                            { id: 'btn_hero_1', type: 'primary', label: 'EXPLORE PACKAGES →', linkUrl: '#packages' },
                            { id: 'btn_hero_2', type: 'secondary', label: 'INQUIRE NOW', linkUrl: '/contact/' }
                        ],
                        buttonLabel: 'EXPLORE PACKAGES →',
                        linkUrl: '#packages',
                        secButtonLabel: 'INQUIRE NOW',
                        secButtonLink: '/contact/',
                        imageUrl: '/_images/theme_main.jpg',
                        imageAlt: 'Stanislav Zhukov Editorial Photography'
                    }
                ]
            }
        ]
    },
    {
        id: 'row_' + Date.now() + '_2',
        layout: '2-equal',
        spacing: 'none',
        bg: 'card',
        columns: [
            {
                id: 'col_2_1',
                blocks: [
                    {
                        id: 'b_5',
                        type: 'image',
                        url: '/_images/theme_main.jpg',
                        alt: 'Editorial Fashion Shoot',
                        caption: 'High Fashion & Sensual Editorial Atmosphere',
                        ratio: '4-5',
                        linkUrl: '/photoshoots/'
                    }
                ]
            },
            {
                id: 'col_2_2',
                blocks: [
                    { id: 'b_6', type: 'badge', text: 'FEATURED PACKAGE', color: 'gold', align: 'left' },
                    { id: 'b_7', type: 'title', text: 'THE SIGNATURE EDITORIAL', level: 'h2', align: 'left' },
                    {
                        id: 'b_8',
                        type: 'text',
                        text: 'A fully tailored creative session exploring conceptual glamour, sensual portraiture, or high-fashion narrative. Includes collaborative moodboard direction, two distinct lighting setups, and magazine-grade retouching on all master deliverables.',
                        align: 'left'
                    },
                    { id: 'b_9', type: 'spacer', height: 16, line: 'subtle' },
                    {
                        id: 'b_10',
                        type: 'button',
                        label: 'INQUIRE THIS PACKAGE →',
                        linkUrl: '/contact/',
                        style: 'solid',
                        align: 'left',
                        targetBlank: false
                    }
                ]
            }
        ]
    },
    {
        id: 'row_' + Date.now() + '_3',
        layout: '3-equal',
        spacing: 'none',
        bg: 'transparent',
        columns: [
            {
                id: 'col_3_1',
                blocks: [
                    {
                        id: 'b_11',
                        type: 'pricing',
                        kicker: 'TIER I • ESSENTIAL',
                        title: 'PORTRAIT CAPSULE',
                        price: '€280',
                        period: 'per session',
                        subtitle: '90-Minute Daylight or Studio Portraiture',
                        desc: 'Ideal for agency model test shoots, personal portfolios, and natural confidence building.',
                        features: '✓ 90 Minutes shooting time\n✓ 1 Studio daylight lighting setup\n✓ 6 Magazine-grade retouched deliverables\n✓ Private digital proofs gallery\n✓ Commercial & personal usage release',
                        buttonLabel: 'BOOK CAPSULE',
                        linkUrl: '/contact/',
                        buttonStyle: 'outline',
                        isFeatured: false,
                        align: 'left'
                    }
                ]
            },
            {
                id: 'col_3_2',
                blocks: [
                    {
                        id: 'b_12',
                        type: 'pricing',
                        kicker: 'TIER II • GLAMOUR',
                        title: 'SENSUAL ATELIER',
                        price: '€650',
                        period: 'per session',
                        subtitle: '3-Hour Intimate Boudoir or Haute Glamour',
                        desc: 'Intimate boudoir or glamour production with custom shadow play and emotive fine-art color grading.',
                        features: '✓ 3 Hours comprehensive studio time\n✓ 2 Distinct creative lighting setups\n✓ 15 High-fashion master retouches\n✓ Collaborative moodboard styling\n✓ Private high-res delivery gallery',
                        buttonLabel: 'BOOK ATELIER',
                        linkUrl: '/contact/',
                        buttonStyle: 'gold',
                        isFeatured: true,
                        badge: 'MOST POPULAR',
                        align: 'left'
                    }
                ]
            },
            {
                id: 'col_3_3',
                blocks: [
                    {
                        id: 'b_13',
                        type: 'pricing',
                        kicker: 'TIER III • BESPOKE',
                        title: 'THEMATIC ODYSSEY',
                        price: '€1,200',
                        period: 'full day',
                        subtitle: 'Cinematic Cosplay & World-Building',
                        desc: 'Half-day cinematic cosplay, fantasy world-building, and special atmospheric lighting with composite retouching.',
                        features: '✓ Full half-day dedicated production\n✓ Special atmospheric FX lighting\n✓ 25 Master editorial art deliverables\n✓ Creative composite post-production\n✓ Direct creative director consultation',
                        buttonLabel: 'BOOK ODYSSEY',
                        linkUrl: '/contact/',
                        buttonStyle: 'outline',
                        isFeatured: false,
                        align: 'left'
                    }
                ]
            }
        ]
    },
    {
        id: 'row_' + Date.now() + '_4',
        layout: '1',
        spacing: 'none',
        bg: 'gold-tint',
        columns: [
            {
                id: 'col_4_1',
                blocks: [
                    {
                        id: 'b_14',
                        type: 'countdown',
                        kicker: 'SEASONAL EDITORIAL PROMOTION',
                        title: 'EXCLUSIVE PROMOTION SESSIONS CLOSE IN:',
                        targetDate: '2026-11-01T23:59',
                        note: 'Limited to 6 atelier commissions per month. Early booking ensures calendar priority.'
                    }
                ]
            }
        ]
    },
    {
        id: 'row_' + Date.now() + '_5',
        layout: '2-equal',
        spacing: 'none',
        bg: 'card',
        columns: [
            {
                id: 'col_5_1',
                blocks: [
                    { id: 'b_15', type: 'subtitle', text: 'FAQ & BOOKING POLICIES', color: 'crimson', align: 'left' },
                    { id: 'b_16', type: 'title', text: 'COMMON INQUIRIES', level: 'h2', align: 'left' },
                    {
                        id: 'b_17',
                        type: 'accordion',
                        items: [
                            { q: 'How do I reserve an editorial commission date?', a: 'You can submit an inquiry through our contact page. A 30% retainer confirms your selected date in our studio calendar.' },
                            { q: 'Are moodboards and styling direction included?', a: 'Yes. Every booking includes a private collaborative moodboard and styling guidance prior to shooting.' },
                            { q: 'When do I receive my retouched photographs?', a: 'Online preview proofs are shared within 48 hours. Master high-fashion retouches are delivered within 10 to 14 business days.' },
                            { q: 'Can we shoot on location or in studio?', a: 'Both options are available. We operate a dedicated atelier studio and also shoot on private location sets.' }
                        ]
                    }
                ]
            },
            {
                id: 'col_5_2',
                blocks: [
                    {
                        id: 'b_18',
                        type: 'image',
                        url: '/_images/location_studio.jpg',
                        alt: 'Studio Production Setup',
                        caption: 'Zhukov Atelier Studio Environment',
                        ratio: '4-5'
                    }
                ]
            }
        ]
    },
    {
        id: 'row_' + Date.now() + '_6',
        layout: '1',
        spacing: 'none',
        bg: 'transparent',
        columns: [
            {
                id: 'col_6_1',
                blocks: [
                    {
                        id: 'b_19',
                        type: 'quote',
                        text: '“Every photograph should evoke confidence, grace, and effortless cinematic allure.”',
                        author: 'Stanislav Zhukov — Creative Director',
                        align: 'center'
                    },
                    { id: 'b_20', type: 'spacer', height: 20, line: 'gold' },
                    {
                        id: 'b_21',
                        type: 'button',
                        label: 'GET IN TOUCH DIRECTLY',
                        linkUrl: '/contact/',
                        style: 'gold',
                        align: 'center',
                        targetBlank: false
                    }
                ]
            }
        ]
    }
];

const PRESETS_STORAGE_KEY = 'zhukov_promotion_presets';


// Initial built-in presets
const INITIAL_PRESETS = [
    {
        id: 'preset_signature_editorial',
        title: 'Signature Editorial',
        slug: 'signature-editorial',
        description: 'Complete high-fashion flagship promotion with 3-tier production packages and editorial narrative.',
        createdAt: '2026-09-01T12:00:00.000Z',
        updatedAt: '2026-09-30T12:00:00.000Z',
        isDefault: true,
        pageData: DEFAULT_PAGE_DATA
    },
    {
        id: 'preset_summer_atelier',
        title: 'Summer Atelier',
        slug: 'summer-atelier',
        description: 'Atmospheric daylight portraiture & seasonal commission campaign with side-by-side showcase.',
        createdAt: '2026-09-01T12:00:00.000Z',
        updatedAt: '2026-09-30T12:00:00.000Z',
        isDefault: false,
        pageData: [
            {
                id: 'row_sa_1',
                layout: '2-equal',
                spacing: 'none',
                bg: 'transparent',
                columns: [
                    {
                        id: 'col_sa_1_1',
                        blocks: [
                            { id: 'b_sa_1', type: 'badge', text: 'SEASONAL COMMISSION', color: 'crimson', align: 'left' },
                            { id: 'b_sa_2', type: 'title', text: 'SUMMER ATELIER COMMISSIONS', level: 'h1', align: 'left' },
                            { id: 'b_sa_3', type: 'subtitle', text: 'LIMITED EDITORIAL SLOTS • LOCATION & STUDIO', color: 'gold', align: 'left' },
                            { id: 'b_sa_4', type: 'text', text: 'Step into an intimate visual narrative with bespoke creative direction, natural golden-hour lighting setups, and high-end magazine retouching.', align: 'left' },
                            { id: 'b_sa_5', type: 'spacer', height: 16, line: 'subtle' },
                            { id: 'b_sa_6', type: 'button', label: 'RESERVE SUMMER SESSION →', linkUrl: '/contact/', style: 'solid', align: 'left' }
                        ]
                    },
                    {
                        id: 'col_sa_1_2',
                        blocks: [
                            { id: 'b_sa_7', type: 'image', url: '/_images/theme_concept_a.jpg', ratio: '4-5', alt: 'Summer Atelier Model' }
                        ]
                    }
                ]
            }
        ]
    }
];

// App State
let pageData = [];
let savedPresets = [];
let currentActivePreset = null;
let requestedPresetMissing = null;
let isPreviewMode = false;
let currentTargetColId = null;
let currentEditingBlockId = null;

// History & Usability State
let historyStack = [];
let historyIndex = -1;
let isUnsaved = false;
let previewViewport = 'desktop'; // 'desktop' | 'tablet' | 'mobile'
let presetsSearchTerm = '';
let currentMovingBlockInfo = null; // { colId, blockId }

function pushHistoryState() {
    if (historyIndex < historyStack.length - 1) {
        historyStack = historyStack.slice(0, historyIndex + 1);
    }
    historyStack.push(JSON.parse(JSON.stringify(pageData)));
    if (historyStack.length > 40) {
        historyStack.shift();
    } else {
        historyIndex++;
    }
    isUnsaved = true;
    setupAdminControls();
}
window.pushHistoryState = pushHistoryState;

window.undo = function () {
    if (historyIndex > 0) {
        historyIndex--;
        pageData = JSON.parse(JSON.stringify(historyStack[historyIndex]));
        savePageData(false);
        renderPage();
        setupAdminControls();
        showToast('Undo performed ↶');
    }
};

window.redo = function () {
    if (historyIndex < historyStack.length - 1) {
        historyIndex++;
        pageData = JSON.parse(JSON.stringify(historyStack[historyIndex]));
        savePageData(false);
        renderPage();
        setupAdminControls();
        showToast('Redo performed ↷');
    }
};

window.setPreviewViewport = function (device) {
    previewViewport = device;
    const main = document.querySelector('.vogue-promotion-main');
    if (main) {
        main.classList.remove('preview-mobile', 'preview-tablet');
        if (device === 'mobile') main.classList.add('preview-mobile');
        if (device === 'tablet') main.classList.add('preview-tablet');
    }
    setupAdminControls();
};

// Slugify text for clean public URLs (.../promotion/preset-title)
function slugify(text) {
    if (!text) return '';
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w\-]+/g, '')
        .replace(/\-\-+/g, '-')
        .replace(/^-+/, '')
        .replace(/-+$/, '');
}

// ── Firebase Auth & Role Verification ─────────────────────────────────────
let isUserVerifiedAdmin = false;

// Check Admin Status (verified Firebase role)
function checkIsAdmin() {
    return isUserVerifiedAdmin === true;
}

// Initialize Firebase Authentication & Role Check
function initPromotionAuth() {
    isUserVerifiedAdmin = false;

    onAuthStateChanged(auth, async (user) => {
        if (user) {
            localStorage.setItem('zhukov_logged_in', 'true');
            try {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                if (userDoc.exists() && userDoc.data().role === 'admin') {
                    isUserVerifiedAdmin = true;
                    localStorage.setItem('zhukov_is_admin', 'true');
                } else {
                    isUserVerifiedAdmin = false;
                    localStorage.removeItem('zhukov_is_admin');
                }
            } catch (err) {
                console.warn("Could not verify user admin role in Firestore:", err);
                isUserVerifiedAdmin = false;
                localStorage.removeItem('zhukov_is_admin');
            }
            if (window.updateHeaderAuthState) {
                window.updateHeaderAuthState(user, isUserVerifiedAdmin);
            }
        } else {
            localStorage.removeItem('zhukov_logged_in');
            isUserVerifiedAdmin = false;
            localStorage.removeItem('zhukov_is_admin');
            if (window.updateHeaderAuthState) {
                window.updateHeaderAuthState(null, false);
            }
        }
        setupAdminControls();
        renderPage();
    });

    // Delegated click listeners for header login/logout
    document.addEventListener('click', (e) => {
        const loginTarget = e.target.closest('#login-btn-header');
        if (loginTarget) {
            localStorage.setItem('zhukov_logged_in', 'true');
            signInWithPopup(auth, provider).catch(error => {
                console.error("Sign-in error:", error);
                showToast("Sign in error: " + (error.message || error));
            });
        }

        const logoutTarget = e.target.closest('#logout-btn');
        if (logoutTarget) {
            localStorage.removeItem('zhukov_logged_in');
            localStorage.removeItem('zhukov_is_admin');
            signOut(auth).then(() => {
                showToast("Logged out");
            }).catch(error => console.error(error));
        }
    });
}

// ── Preset Storage & URL Routing Helpers ─────────────────────────────────
function loadAllPresets() {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (raw) {
        try {
            savedPresets = JSON.parse(raw);
            if (!Array.isArray(savedPresets)) savedPresets = [];
        } catch (e) {
            console.error('Failed to parse saved presets:', e);
            savedPresets = [];
        }
    }
    if (!savedPresets || savedPresets.length === 0) {
        savedPresets = JSON.parse(JSON.stringify(INITIAL_PRESETS));
        try { localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(savedPresets)); } catch (_) {}
    }

    // Ensure built-in starter preset contains the latest pricing, countdown, and accordion showcases
    const sigPreset = savedPresets.find(p => p.id === 'preset_signature_editorial');
    const hasPricingBlock = sigPreset && (sigPreset.pageData || []).some(r => (r.columns || []).some(c => (c.blocks || []).some(b => b.type === 'pricing')));
    if (sigPreset && !hasPricingBlock) {
        sigPreset.pageData = JSON.parse(JSON.stringify(DEFAULT_PAGE_DATA));
        try { localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(savedPresets)); } catch (_) {}
    }

    window.savedPresets = savedPresets;
    return savedPresets;
}

// ── Firestore Cloud Sync Functions ─────────────────────────────────────────
async function syncSinglePresetToFirestore(preset) {
    if (!preset || !db) return;
    const cleanPayload = {
        id: preset.id,
        title: preset.title,
        slug: preset.slug,
        description: preset.description || '',
        isDefault: !!preset.isDefault,
        pageData: preset.pageData || [],
        createdAt: preset.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        updatedBy: auth.currentUser?.email || (checkIsAdmin() ? 'admin' : 'unknown')
    };

    const writes = [
        setDoc(doc(db, 'promotions', preset.slug), cleanPayload, { merge: true })
    ];
    if (preset.id && preset.id !== preset.slug) {
        writes.push(setDoc(doc(db, 'promotions', preset.id), cleanPayload, { merge: true }));
    }
    if (preset.isDefault) {
        writes.push(setDoc(doc(db, 'promotions', 'default'), cleanPayload, { merge: true }));
    }
    await Promise.all(writes);
}

async function syncPresetsToFirestore(presets) {
    if (!db) return;
    try {
        // 1. Sync full presets registry to settings/promotion_presets
        await setDoc(doc(db, 'settings', 'promotion_presets'), {
            presets: presets,
            updatedAt: new Date().toISOString(),
            updatedBy: auth.currentUser?.email || (checkIsAdmin() ? 'admin' : 'unknown')
        }, { merge: true });

        // 2. Also ensure each preset exists as a standalone document in /promotions/{slug}
        if (Array.isArray(presets)) {
            await Promise.all(presets.map(p => syncSinglePresetToFirestore(p)));
        }
    } catch (err) {
        console.error("Firestore syncPresets error:", err);
        throw err;
    }
}

async function saveDefaultPageToFirestore(showFeedback = true) {
    if (!db) return;
    try {
        const pagePayload = {
            id: 'default',
            slug: 'default',
            title: 'Editorial Promotion',
            isDefault: true,
            pageData: JSON.parse(JSON.stringify(pageData)),
            updatedAt: new Date().toISOString(),
            updatedBy: auth.currentUser?.email || (checkIsAdmin() ? 'admin' : 'unknown')
        };

        await Promise.all([
            setDoc(doc(db, 'promotions', 'default'), pagePayload, { merge: true }),
            setDoc(doc(db, 'settings', 'promotion_page'), pagePayload, { merge: true })
        ]);

        if (showFeedback) {
            showToast('Page layout saved to Firestore ✓');
        }
    } catch (err) {
        console.error("Failed to save default promotion page to Firestore:", err);
        if (showFeedback) {
            if (!auth.currentUser) {
                showToast('Saved locally in browser. (Sign in with Google in header to save to Firestore)', 4500);
            } else {
                showToast(`Saved locally (Firestore: ${err.code || err.message})`, 4500);
            }
        }
    }
}

async function saveAllPresets(presets, showNotice = false) {
    savedPresets = presets;
    try { localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets)); } catch (_) {}
    try {
        await syncPresetsToFirestore(presets);
        if (showNotice) {
            showToast('Presets synced to Firestore ✓');
        }
    } catch (err) {
        console.error("Firestore saveAllPresets error:", err);
        if (showNotice) {
            if (!auth.currentUser) {
                showToast('Saved locally in browser. (Sign in with Google in header to sync to Firestore)', 4500);
            } else {
                showToast(`Saved locally (Firestore notice: ${err.code || err.message})`, 4500);
            }
        }
        throw err;
    }
}

// Detect preset requested in URL via query, pathname segment, or hash
function getRequestedPresetQuery() {
    const urlParams = new URLSearchParams(window.location.search);
    const param = urlParams.get('preset') || urlParams.get('p') || urlParams.get('title');
    if (param) return decodeURIComponent(param).trim();

    // Check pathname segment e.g. /promotion/summer-special or /promotion/Summer%20Special
    const pathMatch = window.location.pathname.match(/\/promotion\/([^/]+)\/?$/i);
    if (pathMatch && pathMatch[1]) {
        const seg = decodeURIComponent(pathMatch[1]).trim();
        if (seg !== 'index.html' && seg.toLowerCase() !== 'promotion') {
            return seg;
        }
    }

    // Check hash e.g. #summer-special
    const hash = window.location.hash.replace(/^#\!?/, '').trim();
    if (hash && !['admin', 'edit', 'login', 'signup'].includes(hash.toLowerCase())) {
        return decodeURIComponent(hash);
    }

    return null;
}

function findPresetByQuery(query) {
    if (!query || !savedPresets || savedPresets.length === 0) return null;
    const clean = query.trim().toLowerCase();
    const slug = slugify(query);

    return savedPresets.find(p => {
        if (!p) return false;
        if (p.id && p.id.toLowerCase() === clean) return true;
        if (p.slug && p.slug.toLowerCase() === slug) return true;
        if (p.title && slugify(p.title) === slug) return true;
        if (p.title && p.title.toLowerCase() === clean) return true;
        return false;
    }) || null;
}

// ── 1. Initialization ─────────────────────────────────────────────────────
let loadingPresets = true;
function initPromotionApp() {
    initPromotionAuth();
    loadPageData();
    renderPage();
    setupAdminControls();

    // Background cloud sync without blocking 0ms render
    loadPresetsFromFirestore().then(() => {
        loadingPresets = false;
        const query = getRequestedPresetQuery();
        if (query) {
            loadPageData();
            renderPage();
            setupAdminControls();
        }
    }).catch(() => {});

    const urlParams = new URLSearchParams(window.location.search);
    const testModal = urlParams.get('test_modal');
    if (testModal === 'picker') {
        setTimeout(() => { if (pageData[0]?.columns[0]) openBlockPicker(pageData[0].columns[0].id); }, 100);
    } else if (testModal === 'row') {
        setTimeout(() => { if (pageData[0]) openRowSettingsModal(pageData[0].id); }, 100);
    } else if (testModal === 'presets') {
        setTimeout(() => { openTemplatesModal(); }, 100);
    } else if (testModal === 'save_preset') {
        setTimeout(() => { openSavePresetModal(); }, 100);
    } else if (testModal === 'presets_then_save') {
        setTimeout(() => {
            openTemplatesModal();
            setTimeout(() => {
                openSavePresetModal();
            }, 300);
        }, 100);
    } else if (testModal === 'json') {
        setTimeout(() => { openJsonModal(); }, 100);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPromotionApp);
} else {
    initPromotionApp();
}

function loadPageData() {
    loadAllPresets();

    const requestedQuery = getRequestedPresetQuery();
    if (requestedQuery) {
        const found = findPresetByQuery(requestedQuery);
        if (found) {
            currentActivePreset = found;
            pageData = JSON.parse(JSON.stringify(found.pageData || []));
            requestedPresetMissing = null;
            document.title = 'ZHUKOV — ' + found.title;

            // Reflect /promotion/<slug> cleanly in browser URL
            if (window.history && window.history.replaceState) {
                const extra = new URLSearchParams(window.location.search);
                extra.delete('preset');
                const targetPath = window.zhLocale.path('/promotion/') + encodeURIComponent(found.slug) +
                    (extra.size ? '?' + extra : '') + window.location.hash;
                if (!window.location.pathname.includes('/promotion/' + found.slug)) {
                    try { window.history.replaceState(null, '', targetPath); } catch (_) {}
                }
            }
            return;
        } else {
            // Requested a preset that does not exist
            requestedPresetMissing = requestedQuery;
            currentActivePreset = null;
            pageData = [];
            return;
        }
    }

    // No specific preset requested: load default preset or canvas data
    const defaultPreset = savedPresets.find(p => p.isDefault);
    const raw = localStorage.getItem(STORAGE_KEY);

    if (defaultPreset) {
        currentActivePreset = defaultPreset;
        pageData = JSON.parse(JSON.stringify(defaultPreset.pageData || []));
    } else if (raw) {
        try {
            pageData = JSON.parse(raw);
        } catch (e) {
            pageData = JSON.parse(JSON.stringify(DEFAULT_PAGE_DATA));
        }
    } else {
        pageData = JSON.parse(JSON.stringify(DEFAULT_PAGE_DATA));
    }

    const hasPricing = pageData.some(r => (r.columns || []).some(c => (c.blocks || []).some(b => b.type === 'pricing')));
    if (!hasPricing && (!raw || pageData.length <= 4)) {
        pageData = JSON.parse(JSON.stringify(DEFAULT_PAGE_DATA));
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pageData)); } catch (_) {}
    }

    historyStack = [JSON.parse(JSON.stringify(pageData))];
    historyIndex = 0;
    isUnsaved = false;
    window.pageData = pageData;
}

async function savePageData(showFeedback = true) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pageData)); } catch (_) {}
    isUnsaved = false;
    window.pageData = pageData;

    // If currently editing an existing preset, keep preset updated in sync
    if (currentActivePreset) {
        const idx = savedPresets.findIndex(p => p.id === currentActivePreset.id);
        if (idx !== -1) {
            savedPresets[idx].pageData = JSON.parse(JSON.stringify(pageData));
            savedPresets[idx].updatedAt = new Date().toISOString();
            try {
                await saveAllPresets(savedPresets, false);
                if (showFeedback) {
                    showToast(`Saved layout to preset "${savedPresets[idx].title}" & Firestore ✓`);
                }
            } catch (err) {
                if (showFeedback) {
                    if (!auth.currentUser) {
                        showToast(`Saved locally. (Sign in with Google in header to save to Firestore cloud)`, 4500);
                    } else {
                        showToast(`Saved locally (Firestore: ${err.code || err.message})`, 4500);
                    }
                }
            }
            setupAdminControls();
            return;
        }
    }

    // Saving default page to Firestore
    await saveDefaultPageToFirestore(showFeedback);
}
window.savePageData = savePageData;

// ── 2. Core Page Rendering ────────────────────────────────────────────────
function renderPage() {
    const canvas = document.getElementById('builder-canvas');
    if (!canvas) return;

    const isAdmin = checkIsAdmin();
    const isEditActive = isAdmin && !isPreviewMode;

    document.body.classList.toggle('is-builder-active', isEditActive);

    // Preset Not Found Fallback Notice
    if (requestedPresetMissing) {
        // A known public cover is already visible while the preset is in flight.
        if (window.promotionCover && loadingPresets) return;
        canvas.innerHTML = `
            <div class="preset-not-found-card">
                <span class="preset-not-found-kicker">PROMOTION PRESET NOT FOUND</span>
                <h2 class="preset-not-found-title">LOOKING FOR “${escapeHtml(requestedPresetMissing)}”?</h2>
                <p class="preset-not-found-desc">
                    The requested promotion page could not be located or may have been renamed.
                    Discover our current featured editorial packages or get in touch for custom commissions.
                </p>
                <div style="display:flex; justify-content:center; gap:1rem; flex-wrap:wrap;">
                    <a href="/promotion/" class="pub-btn style-solid">VIEW ACTIVE PROMOTION</a>
                    <a href="/contact/" class="pub-btn style-outline">INQUIRE DIRECTLY →</a>
                </div>
            </div>
        `;
        return;
    }

    // Empty State
    if (!pageData || pageData.length === 0) {
        canvas.innerHTML = `
            <div class="empty-canvas-prompt">
                <h3 class="empty-canvas-title">NO CONTENT YET</h3>
                <p class="empty-canvas-desc">${isEditActive ? 'Click below to add your first row container and start building.' : 'This page is currently being curated. Check back soon.'}</p>
                ${isEditActive ? `<button type="button" class="pub-btn style-solid" onclick="addNewRow()">+ ADD YOUR FIRST ROW</button>` : ''}
            </div>
        `;
        return;
    }

    let html = '';

    if (isEditActive) {
        html += `
            <div class="promo-banner-admin-notice">
                <span>✦ SITE PROMOTION BANNERS</span>
                <button type="button" class="promo-quick-manage-banners-btn" onclick="openBannerManagerModal()">
                    <span>🖼️ MANAGE SITE BANNERS</span>
                </button>
            </div>
        `;
    }

    pageData.forEach((row, rowIndex) => {
        html += renderRow(row, rowIndex, isEditActive);
    });

    // Final bottom add row zone for admin
    if (isEditActive) {
        html += `
            <div class="add-row-zone">
                <button type="button" class="add-row-btn" onclick="addNewRow(${pageData.length})">
                    <span>+</span> ADD ROW AT BOTTOM
                </button>
            </div>
        `;
    }

    // Keep the existing cover through auth, translation and Firestore renders.
    // An inert template avoids a second request for a must-revalidate image.
    const cover = canvas.querySelector('.hero-diagonal-cut-wrapper img');
    if (cover) {
        const layout = document.createElement('template');
        layout.innerHTML = html;
        const next = layout.content.querySelector('.pub-hero-img');
        let placeholder;
        if (next && next.getAttribute('src') === cover.getAttribute('src')) {
            cover.alt = next.alt;
            cover.className = next.className;
            cover.id = next.id;
            cover.style.cssText = next.style.cssText;
            // Moving a live image into a template's separate document restarts it.
            placeholder = document.createComment('cover');
            next.replaceWith(placeholder);
        }
        canvas.replaceChildren(layout.content);
        placeholder?.replaceWith(cover);
    } else {
        canvas.innerHTML = html;
    }

    // Attach inline contenteditable listeners in edit mode
    if (isEditActive) {
        attachInlineEditListeners();
    }
}

function renderRow(row, rowIndex, isEditActive) {
    const addRowBefore = isEditActive && rowIndex > 0 ? `
        <div class="add-row-zone">
            <button type="button" class="add-row-btn" onclick="addNewRow(${rowIndex})">
                <span>+</span> INSERT ROW HERE
            </button>
        </div>
    ` : '';

    const numCols = (row.columns || []).length || 1;
    let colWidths = Array.isArray(row.colWidths) && row.colWidths.length === numCols
        ? row.colWidths.map(Number)
        : Array(numCols).fill(100 / numCols);

    const totalW = colWidths.reduce((a, b) => a + b, 0);
    if (Math.abs(totalW - 100) > 0.5 && totalW > 0) {
        colWidths = colWidths.map(w => (w / totalW) * 100);
    }

    const colGap = typeof row.colGap === 'number' ? row.colGap : 0;

    let colHtml = '';
    (row.columns || []).forEach((col, colIndex) => {
        // Draggable resizer line between adjacent columns with gap button
        if (colIndex > 0 && isEditActive) {
            colHtml += `
                <div class="col-resizer-line" data-row-id="${row.id}" data-split-index="${colIndex - 1}">
                    <div class="col-resizer-hitbox" onmousedown="initColResize(event, '${row.id}', ${colIndex - 1})">
                        <div class="col-resizer-visual-bar"></div>
                    </div>
                    <button type="button" class="col-divider-gap-btn" onclick="toggleColumnGapPopover(event, '${row.id}', ${colIndex - 1})" title="Adjust Column Spacing / Gap">
                        <span class="gap-icon">↔</span>
                        <span class="gap-label">${colGap}px</span>
                    </button>
                </div>
            `;
        }

        colHtml += renderColumn(col, row.id, colIndex, isEditActive, colWidths[colIndex], numCols);
    });

    const hasTitle = (row.columns || []).some(col => (col.blocks || []).some(b => b.type === 'title'));
    const isValignCenter = row.valign === 'center' || (hasTitle && row.valign !== 'stretch');
    const valignClass = isValignCenter ? 'valign-center' : '';
    const currentVDistance = typeof row.paddingTop === 'number' ? row.paddingTop : (row.spacing === 'compact' ? 28 : (row.spacing === 'medium' ? 56 : (row.spacing === 'spacious' ? 88 : 0)));

    const adminBar = isEditActive ? `
        <div class="row-admin-bar">
            <span style="font-size: 0.6rem; color: #a1a1aa; font-weight: 700; margin-right: 0.35rem;">ROW ${rowIndex + 1} (${numCols} COL${numCols > 1 ? 'S' : ''})</span>
            <button type="button" class="row-action-btn" title="Add Column to the Right" onclick="addColumnToRow('${row.id}', ${numCols - 1}, 'right')">+ Column</button>
            <button type="button" class="row-action-btn" title="Row Padding & Atmosphere" onclick="openRowSettingsModal('${row.id}')">📐 Padding &amp; Layout</button>
            ${hasTitle ? `
                <button type="button" class="row-action-btn" style="color:var(--pub-gold, #c5a059); border-color:rgba(197,160,89,0.4);" title="Adjust Title Row Distance & Centering" onclick="openRowSettingsModal('${row.id}')">
                    ↕ Distance: ${currentVDistance}px ${isValignCenter ? '• Centered' : ''}
                </button>
            ` : ''}
            <button type="button" class="row-action-btn" title="Move Up" onclick="moveRow(${rowIndex}, -1)" ${rowIndex === 0 ? 'disabled style="opacity:0.3;"' : ''}>↑</button>
            <button type="button" class="row-action-btn" title="Move Down" onclick="moveRow(${rowIndex}, 1)" ${rowIndex === pageData.length - 1 ? 'disabled style="opacity:0.3;"' : ''}>↓</button>
            <button type="button" class="row-action-btn" title="Duplicate Row" onclick="duplicateRow('${row.id}')">⧉</button>
            <button type="button" class="row-action-btn btn-danger" title="Delete Row" onclick="deleteRow('${row.id}')">🗑</button>
        </div>
    ` : '';

    // Calculate individual row padding
    const customPaddingStyles = [];
    if (typeof row.paddingTop === 'number') customPaddingStyles.push(`padding-top: ${row.paddingTop}px !important`);
    if (typeof row.paddingRight === 'number') customPaddingStyles.push(`padding-right: ${row.paddingRight}px !important`);
    if (typeof row.paddingBottom === 'number') customPaddingStyles.push(`padding-bottom: ${row.paddingBottom}px !important`);
    if (typeof row.paddingLeft === 'number') customPaddingStyles.push(`padding-left: ${row.paddingLeft}px !important`);
    const rowInlineStyle = customPaddingStyles.length > 0 ? `style="${customPaddingStyles.join('; ')};"` : '';

    return `
        ${addRowBefore}
        <section class="pub-row spacing-${row.spacing || 'none'} bg-${row.bg || 'transparent'} ${valignClass}" id="${row.id}" data-row-id="${row.id}" ${rowInlineStyle}>
            ${adminBar}
            <div class="pub-row-inner" style="gap: ${colGap}px;">
                ${colHtml}
            </div>
        </section>
    `;
}

function renderColumn(col, rowId, colIndex, isEditActive, colWidthPct, totalCols) {
    let blocksHtml = '';
    (col.blocks || []).forEach((block, blockIndex) => {
        blocksHtml += renderBlock(block, col.id, blockIndex, isEditActive);
    });

    const colWidthFormatted = Math.round(colWidthPct || (100 / totalCols));

    const colAdminBar = isEditActive ? `
        <div class="col-admin-bar">
            <button type="button" class="col-quick-add-btn" onclick="addColumnToRow('${rowId}', ${colIndex}, 'left')" title="Add column to the left of this column">
                <span>+</span> Left
            </button>
            <span class="col-meta-pill" title="Column proportion">
                Col ${colIndex + 1} • ${colWidthFormatted}%
            </span>
            ${totalCols > 1 ? `
                <button type="button" class="col-quick-del-btn" onclick="deleteColumnFromRow('${rowId}', ${colIndex})" title="Remove this column">
                    ✕
                </button>
            ` : ''}
            <button type="button" class="col-quick-add-btn" onclick="addColumnToRow('${rowId}', ${colIndex}, 'right')" title="Add column to the right of this column">
                <span>+</span> Right
            </button>
        </div>
    ` : '';

    const addBlockBtn = isEditActive ? `
        <button type="button" class="col-add-block-btn" onclick="openBlockPicker('${col.id}')">
            <span>+</span> ADD ELEMENT
        </button>
    ` : '';

    // Clickable edge triggers for quick side adding
    const edgeTriggers = isEditActive ? `
        <div class="col-edge-trigger edge-left" onclick="addColumnToRow('${rowId}', ${colIndex}, 'left')" title="Click to add column on left">
            <span>+</span>
        </div>
        <div class="col-edge-trigger edge-right" onclick="addColumnToRow('${rowId}', ${colIndex}, 'right')" title="Click to add column on right">
            <span>+</span>
        </div>
    ` : '';

    return `
        <div class="pub-col" id="${col.id}" data-col-id="${col.id}" data-col-index="${colIndex}"
             style="flex: ${colWidthPct} ${colWidthPct} 0px;">
            ${colAdminBar}
            ${edgeTriggers}
            ${blocksHtml}
            ${addBlockBtn}
        </div>
    `;
}

function getHeroButtons(block) {
    if (Array.isArray(block.buttons)) {
        return block.buttons;
    }
    const btns = [];
    if (block.showButton !== false) {
        btns.push({
            id: 'hbtn_' + (block.id || '1') + '_1',
            type: 'primary',
            label: block.buttonLabel || 'EXPLORE PORTFOLIO',
            linkUrl: block.linkUrl || '#packages'
        });
    }
    if (block.showSecondaryButton) {
        btns.push({
            id: 'hbtn_' + (block.id || '1') + '_2',
            type: 'secondary',
            label: block.secButtonLabel || 'INQUIRE NOW',
            linkUrl: block.secButtonLink || '/contact/'
        });
    }
    return btns;
}

function getHeroTitleWords(block) {
    if (!block) return [];
    if (Array.isArray(block.titleWords) && block.titleWords.length > 0) {
        return block.titleWords.map((w, idx) => ({
            text: typeof w === 'string' ? w : (w.text || ''),
            style: typeof w === 'string' ? 'plain' : (w.style || 'plain'),
            newRow: typeof w === 'object' && typeof w.newRow === 'boolean'
                ? w.newRow
                : (idx === 2 && block.titleWords.length === 3)
        }));
    }
    const words = [];
    const top = (block.titleTop !== undefined ? block.titleTop : 'CAPTURING').trim();
    const italic = (block.titleItalic !== undefined ? block.titleItalic : 'THE').trim();
    const plain = (block.titlePlain !== undefined ? block.titlePlain : 'UNSEEN').trim();
    if (top) words.push({ text: top, style: 'plain', newRow: false });
    if (italic) words.push({ text: italic, style: 'italic', newRow: false });
    if (plain) words.push({ text: plain, style: 'plain', newRow: true });
    return words.length > 0 ? words : [
        { text: 'CAPTURING', style: 'plain', newRow: false },
        { text: 'THE', style: 'italic', newRow: false },
        { text: 'UNSEEN', style: 'plain', newRow: true }
    ];
}

window.toggleHeroWordNewRow = function (blockId, wordIdx) {
    const block = findBlockById(blockId);
    if (!block) return;
    pushHistoryState();
    const words = getHeroTitleWords(block);
    if (words[wordIdx]) {
        words[wordIdx].newRow = !words[wordIdx].newRow;
        block.titleWords = words;
        savePageData();
        renderPage();
        showToast(words[wordIdx].newRow ? `Word "${words[wordIdx].text}" moved to new row ↵` : `Word "${words[wordIdx].text}" kept on current row`);
    }
};

window.changeHeroWordStyle = function (blockId, wordIdx, newStyle) {
    const block = findBlockById(blockId);
    if (!block) return;
    pushHistoryState();
    const words = getHeroTitleWords(block);
    if (words[wordIdx]) {
        words[wordIdx].style = newStyle;
        block.titleWords = words;
        savePageData();
        renderPage();
        showToast(`Styled word "${words[wordIdx].text}" as ${newStyle} ✓`);
    }
};

window.updateHeroWordText = function (blockId, wordIdx, newText) {
    const block = findBlockById(blockId);
    if (!block) return;
    const words = getHeroTitleWords(block);
    if (words[wordIdx]) {
        words[wordIdx].text = newText;
        block.titleWords = words;
        savePageData(false);
    }
};

// Work on a display copy only. Editing, history and Firestore keep the English source.
function localizedBlock(block) {
    const { copy } = window.zhLocale;
    const result = { ...block };
    for (const key of ['tag', 'text', 'title', 'subtitle', 'subdeck', 'badge', 'badgeText', 'extraNote',
        'label', 'caption', 'kicker', 'period', 'desc', 'note', 'buttonLabel', 'secButtonLabel']) {
        if (typeof block[key] === 'string') result[key] = copy(block[key]);
    }
    if (Array.isArray(block.buttons)) {
        result.buttons = block.buttons.map(btn => ({ ...btn, label: copy(btn.label) }));
    }
    if (Array.isArray(block.items)) {
        result.items = block.items.map(item => {
            const translated = { ...item };
            for (const key of ['title', 'desc', 'q', 'a', 'question', 'answer']) {
                if (typeof item[key] === 'string') translated[key] = copy(item[key]);
            }
            return translated;
        });
    }
    if (block.features) {
        const lines = Array.isArray(block.features) ? block.features : block.features.split('\n');
        result.features = lines.map(line => copy(line.trim().replace(/^✓\s*/, '')));
    }
    if (block.type === 'hero') {
        const words = getHeroTitleWords(block);
        const title = words.map(w => w.text).join(' ');
        const translated = copy(title);
        if (translated !== title) {
            // Translate the sentence together. Distribute its words over the original styles.
            const tokens = translated.split(/\s+/);
            result.titleWords = tokens.map((text, i) => {
                const slot = Math.floor(i * words.length / tokens.length);
                return { text, style: words[slot].style, newRow: i > 0 && words[slot].newRow &&
                    Math.floor((i - 1) * words.length / tokens.length) !== slot };
            });
        }
    }
    return result;
}

function renderBlock(block, colId, blockIndex, isEditActive) {
    // Translation clones the block, so identify the leading image first.
    const first = pageData[0]?.columns?.[0]?.blocks?.[0] === block;
    if (!isEditActive && window.zhLocale.code !== 'en') block = localizedBlock(block);
    let contentHtml = '';
    const alignClass = `align-${block.align || 'left'}`;

    switch (block.type) {
        case 'hero':
            const heroTag = block.tag || '01 / CONCEPT / EDITORIAL';
            const heroSubdeck = block.subdeck || 'Where darkness meets light. Exclusive, artistic, and sensual photography that redefines your perspective.';
            const hint = first && !isEditActive && window.promotionCover;
            const heroImg = (hint && (loadingPresets || (!getRequestedPresetQuery() && block.id === 'b_hero_1'))
                && hint.url) || block.imageUrl || '/_images/theme_main.jpg';
            const heroAlt = block.imageAlt || 'Editorial Hero Photography';

            // Hero image alignment
            const heroImgAlign = block.imageAlign || 'center';
            let heroImgValign = '20%';
            if (block.imageValign === 'top') heroImgValign = 'top';
            else if (block.imageValign === 'center') heroImgValign = 'center';
            else if (block.imageValign === 'bottom') heroImgValign = 'bottom';
            else if (block.imageValign === 'editorial') heroImgValign = '20%';
            const heroImgPosition = `${heroImgAlign} ${heroImgValign}`;

            // Left section modular elements
            const showTag = block.showTag !== false;
            const showTitle = block.showTitle !== false;
            const showSubdeck = block.showSubdeck !== false;
            const showBadge = !!block.showBadge;
            const showNote = !!block.showExtraNote;

            const tagHtml = showTag ? `
                <div class="pub-hero-item-wrapper hero-elem-tag">
                    <span class="pub-hero-issue-tag hero-issue-tag" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="tag"` : ''}>
                        ${escapeHtml(heroTag)}
                    </span>
                    ${isEditActive ? `<button type="button" class="hero-item-del-btn" onclick="removeHeroElement('${block.id}', 'tag')" title="Remove Issue Tag">✕</button>` : ''}
                </div>
            ` : '';

            const badgeHtml = showBadge ? `
                <div class="pub-hero-item-wrapper hero-elem-badge" style="margin-bottom:0.75rem;">
                    <span class="pub-badge color-${block.badgeColor || 'gold'}">
                        ${escapeHtml(block.badgeText || 'SPECIAL FEATURE')}
                    </span>
                    ${isEditActive ? `<button type="button" class="hero-item-del-btn" onclick="removeHeroElement('${block.id}', 'badge')" title="Remove Badge">✕</button>` : ''}
                </div>
            ` : '';

            const heroWords = getHeroTitleWords(block);
            const titleRowGap = typeof block.titleRowGap === 'number' ? block.titleRowGap : 20;
            const titleLineHeight = block.titleLineHeight ? block.titleLineHeight : '1.02';
            const titleVMargin = typeof block.titleVMargin === 'number' ? block.titleVMargin : 24;
            const isTitleVCentered = block.titleVerticallyCentered !== false;
            const titleAlign = block.titleAlign || 'left';

            const heroTitleStyles = [
                `row-gap: ${titleRowGap}px !important`,
                `column-gap: 0.28em !important`,
                `line-height: ${titleLineHeight} !important`,
                `justify-content: ${titleAlign === 'center' ? 'center' : 'flex-start'} !important`,
                `text-align: ${titleAlign} !important`
            ];
            if (isTitleVCentered) {
                heroTitleStyles.push(`margin-top: ${titleVMargin}px !important`);
                heroTitleStyles.push(`margin-bottom: ${titleVMargin}px !important`);
            } else {
                heroTitleStyles.push(`margin-top: 0px !important`);
                heroTitleStyles.push(`margin-bottom: ${titleVMargin}px !important`);
            }
            const inlineHeroTitleStyle = `style="${heroTitleStyles.join('; ')};"`;

            const titleHtml = showTitle ? `
                <div class="pub-hero-item-wrapper hero-elem-title ${isTitleVCentered ? 'is-vertically-centered' : ''}">
                    <h1 class="pub-hero-main-title hero-main-title single-line-title ${isTitleVCentered ? 'is-vertically-centered' : ''}" data-hero-block-id="${block.id}" ${inlineHeroTitleStyle}>
                        ${heroWords.map((word, wIdx) => `
                            ${word.newRow ? `<span class="pub-hero-title-row-break" aria-hidden="true"></span>` : ''}
                            <span class="pub-hero-title-word word-style-${word.style || 'plain'}" data-word-idx="${wIdx}" data-block-id="${block.id}">
                                <span class="pub-hero-word-text" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="heroTitleWordText" data-word-idx="${wIdx}" title="Click to edit text"` : ''}>${escapeHtml(word.text)}</span>
                                ${isEditActive ? `
                                    <div class="hero-title-word-toolbar" onclick="event.stopPropagation()">
                                        <button type="button" class="hero-word-style-chip ${word.style === 'plain' || !word.style ? 'active' : ''}" onclick="changeHeroWordStyle('${block.id}', ${wIdx}, 'plain')" title="Serif Standard">Serif</button>
                                        <button type="button" class="hero-word-style-chip ${word.style === 'italic' ? 'active' : ''}" onclick="changeHeroWordStyle('${block.id}', ${wIdx}, 'italic')" title="Italic Serif">Italic</button>
                                        <button type="button" class="hero-word-style-chip ${word.style === 'gold' ? 'active' : ''}" onclick="changeHeroWordStyle('${block.id}', ${wIdx}, 'gold')" title="Luxury Gold">Gold</button>
                                        <button type="button" class="hero-word-style-chip ${word.style === 'gold-italic' ? 'active' : ''}" onclick="changeHeroWordStyle('${block.id}', ${wIdx}, 'gold-italic')" title="Gold Italic Serif">Gold Italic</button>
                                        <button type="button" class="hero-word-style-chip ${word.style === 'crimson' ? 'active' : ''}" onclick="changeHeroWordStyle('${block.id}', ${wIdx}, 'crimson')" title="Crimson Accent">Crimson</button>
                                        <button type="button" class="hero-word-style-chip ${word.style === 'sans' ? 'active' : ''}" onclick="changeHeroWordStyle('${block.id}', ${wIdx}, 'sans')" title="Modern Sans">Sans</button>
                                        <button type="button" class="hero-word-style-chip ${word.style === 'outline' ? 'active' : ''}" onclick="changeHeroWordStyle('${block.id}', ${wIdx}, 'outline')" title="Outline Serif">Outline</button>
                                        ${wIdx > 0 ? `
                                            <button type="button" class="hero-word-style-chip ${word.newRow ? 'active' : ''}" onclick="toggleHeroWordNewRow('${block.id}', ${wIdx})" title="Toggle breaking this word to a new row" style="color:var(--pub-gold, #c5a059); border-color:rgba(197,160,89,0.5);">
                                                ↵ ${word.newRow ? 'Row 2+' : 'New Row'}
                                            </button>
                                        ` : ''}
                                    </div>
                                ` : ''}
                            </span>
                        `).join(' ')}
                    </h1>
                    ${isEditActive ? `
                        <div style="display:flex; gap:0.35rem; align-items:center; margin-top:0.35rem; flex-wrap:wrap;">
                            <button type="button" class="pub-btn style-outline" onclick="openBlockSettingsModal('${block.id}')" style="font-size:0.65rem; padding:0.22rem 0.6rem; width:auto;">
                                ✍️ Words &amp; Styling
                            </button>
                            <button type="button" class="pub-btn style-outline" onclick="openHeroTitleDistanceModal('${block.id}')" style="font-size:0.65rem; padding:0.22rem 0.6rem; width:auto; color:var(--pub-gold, #c5a059); border-color:rgba(197,160,89,0.4);" title="Adjust Hero Title Vertical Row Distance &amp; Centering">
                                ↕ Row Distance: ${titleRowGap}px ${isTitleVCentered ? '• Centered' : ''}
                            </button>
                            <button type="button" class="hero-item-del-btn" style="position:static; opacity:1; pointer-events:auto;" onclick="removeHeroElement('${block.id}', 'title')" title="Remove Title">✕</button>
                        </div>
                    ` : ''}
                </div>
            ` : '';

            const subdeckHtml = showSubdeck ? `
                <div class="pub-hero-item-wrapper hero-elem-subdeck">
                    <p class="pub-hero-subdeck hero-subdeck" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="subdeck"` : ''}>
                        ${escapeHtml(heroSubdeck)}
                    </p>
                    ${isEditActive ? `<button type="button" class="hero-item-del-btn" onclick="removeHeroElement('${block.id}', 'subdeck')" title="Remove Subdeck">✕</button>` : ''}
                </div>
            ` : '';

            const noteHtml = showNote ? `
                <div class="pub-hero-item-wrapper hero-elem-note" style="margin-bottom:1rem; font-size:0.8rem; color:#888; font-style:italic;">
                    <span ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="extraNote"` : ''}>
                        ${escapeHtml(block.extraNote || 'Limited editorial sessions available each season.')}
                    </span>
                    ${isEditActive ? `<button type="button" class="hero-item-del-btn" onclick="removeHeroElement('${block.id}', 'extraNote')" title="Remove Note">✕</button>` : ''}
                </div>
            ` : '';

            // Buttons list (supports multiple primary and secondary buttons)
            const heroButtons = getHeroButtons(block);
            const buttonsHtml = heroButtons.length > 0 ? `
                <div class="pub-hero-action-container hero-action-container" style="display:flex; gap:0.75rem; flex-wrap:wrap; align-items:center;">
                    ${heroButtons.map((btn, bIndex) => {
                        const isPrimary = btn.type === 'primary';
                        const btnClass = isPrimary ? 'pub-hero-action-btn hero-action-btn' : 'pub-btn style-outline';
                        const extraStyle = !isPrimary ? 'font-size:0.75rem; padding:0.6rem 1.4rem; letter-spacing:0.12em;' : '';
                        return `
                            <div class="pub-hero-item-wrapper hero-elem-btn" data-hero-btn-id="${btn.id}">
                                <a href="${isEditActive ? '#' : sanitizeUrl(btn.linkUrl || '#')}"
                                   class="${btnClass}"
                                   style="${extraStyle}"
                                   ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-btn-index="${bIndex}" data-field="heroButtonLabel"` : ''}>
                                    ${escapeHtml(btn.label || (isPrimary ? 'PRIMARY ACTION' : 'SECONDARY ACTION'))}
                                </a>
                                ${isEditActive ? `<button type="button" class="hero-item-del-btn" onclick="removeHeroButton('${block.id}', ${bIndex})" title="Remove this ${btn.type} button">✕</button>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : '';

            const addElementMenu = isEditActive ? `
                <div class="hero-add-element-bar" style="margin-top: 1.5rem; position: relative;">
                    <button type="button" class="hero-add-elem-btn" onclick="toggleHeroAddMenu(event, '${block.id}')" title="Add elements to the hero left section">
                        <span>+</span> Add Element to Hero Left Section ▾
                    </button>
                    <div id="hero-add-menu-${block.id}" class="hero-add-dropdown-menu" style="display: none;">
                        <button type="button" class="hero-menu-opt" onclick="addHeroButton('${block.id}', 'primary')">🔘 + Add Primary Action Button</button>
                        <button type="button" class="hero-menu-opt" onclick="addHeroButton('${block.id}', 'secondary')">🔘 + Add Secondary Action Button</button>
                        ${!showTag ? `<button type="button" class="hero-menu-opt" onclick="addHeroElement('${block.id}', 'tag')">🏷️ + Issue / Concept Tag</button>` : ''}
                        ${!showBadge ? `<button type="button" class="hero-menu-opt" onclick="addHeroElement('${block.id}', 'badge')">✦ + Concept Badge</button>` : ''}
                        ${!showTitle ? `<button type="button" class="hero-menu-opt" onclick="addHeroElement('${block.id}', 'title')">🔤 + Main Editorial Title</button>` : ''}
                        ${!showSubdeck ? `<button type="button" class="hero-menu-opt" onclick="addHeroElement('${block.id}', 'subdeck')">📝 + Subdeck Description</button>` : ''}
                        ${!showNote ? `<button type="button" class="hero-menu-opt" onclick="addHeroElement('${block.id}', 'extraNote')">💬 + Editorial Note / Extra Text</button>` : ''}
                    </div>
                </div>
            ` : '';

            contentHtml = `
                <div class="pub-editorial-hero" id="hero-${block.id}">
                    <div class="pub-hero-text-container hero-text-container">
                        <div class="pub-hero-editorial-card hero-editorial-card">
                            ${tagHtml}
                            ${badgeHtml}
                            ${titleHtml}
                            ${subdeckHtml}
                            ${noteHtml}
                            ${buttonsHtml}
                            ${addElementMenu}
                        </div>
                    </div>
                    <div class="pub-hero-diagonal-cut-wrapper hero-diagonal-cut-wrapper"
                        ${hint && hint.url === heroImg && hint.sample ? `style="background:url(${hint.sample}) ${hint.position} / cover"` : ''}>
                        <img src="${escapeHtml(heroImg)}" alt="${escapeHtml(heroAlt)}" class="pub-hero-img" id="hero-img" loading="${first ? 'eager' : 'lazy'}" fetchpriority="${first ? 'high' : 'auto'}" decoding="async" style="object-position: ${heroImgPosition} !important;">
                        ${isEditActive ? `
                            <button type="button" class="pub-hero-photo-btn" onclick="openBlockSettingsModal('${block.id}')" title="Change Hero Image & Alignment">
                                📷 Hero Image & Alignment
                            </button>
                        ` : ''}
                    </div>
                </div>
            `;
            break;

        case 'title':
            const vPad = typeof block.verticalPadding === 'number' ? block.verticalPadding : 0;
            const isVCentered = block.verticallyCentered !== false;
            const titleCustomStyles = [];
            if (vPad > 0) {
                titleCustomStyles.push(`padding-top: ${vPad}px`);
                titleCustomStyles.push(`padding-bottom: ${vPad}px`);
            }
            if (isVCentered) {
                titleCustomStyles.push(`margin-bottom: 0 !important`);
            }
            const inlineTitleStyle = titleCustomStyles.length > 0 ? `style="${titleCustomStyles.join('; ')};"` : '';
            contentHtml = `
                <${block.level || 'h2'} class="pub-title level-${block.level || 'h2'} ${alignClass} ${isVCentered ? 'is-vertically-centered' : ''}" ${inlineTitleStyle}
                    ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="text"` : ''}>
                    ${escapeHtml(block.text || 'Untitled Heading')}
                </${block.level || 'h2'}>
            `;
            break;

        case 'subtitle':
            contentHtml = `
                <div class="pub-subtitle color-${block.color || 'crimson'} ${alignClass}"
                    ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="text"` : ''}>
                    ${escapeHtml(block.text || 'SUBTITLE')}
                </div>
            `;
            break;

        case 'text':
            contentHtml = `
                <div class="pub-text ${alignClass}"
                    ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="text"` : ''}>
                    ${escapeHtml(block.text || 'Click to edit your paragraph text here...')}
                </div>
            `;
            break;

        case 'pricing':
            const isFeatured = !!block.isFeatured;
            const featuredClass = isFeatured ? 'is-featured' : '';
            const badgeText = block.badge || (isFeatured ? 'MOST POPULAR' : '');
            const rawFeatures = Array.isArray(block.features) 
                ? block.features 
                : (typeof block.features === 'string' ? block.features.split('\n') : []);
            const featuresList = rawFeatures.map(f => f.trim()).filter(Boolean);
            const isPriceStrikethrough = !!block.strikethroughPrice;
            const hasOrigPrice = !!block.originalPrice;
            const hasDiscount = !!block.discount;

            contentHtml = `
                <div class="pub-pricing-card ${featuredClass} ${alignClass}">
                    ${badgeText ? `<div class="pub-pricing-badge-slot">${escapeHtml(badgeText)}</div>` : ''}
                    ${block.kicker ? `<div class="pub-pricing-kicker" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="kicker"` : ''}>${escapeHtml(block.kicker)}</div>` : ''}
                    <h3 class="pub-pricing-title" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="title"` : ''}>${escapeHtml(block.title || 'PACKAGE NAME')}</h3>
                    <div class="pub-pricing-price-wrap">
                        ${hasOrigPrice ? `
                            <span class="pub-pricing-original-price" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="originalPrice" title="Original Strikethrough Price"` : ''}>${escapeHtml(block.originalPrice)}</span>
                        ` : ''}
                        <span class="pub-pricing-price ${isPriceStrikethrough ? 'is-strikethrough' : ''}" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="price"` : ''}>${escapeHtml(block.price || '€450')}</span>
                        ${block.period ? `<span class="pub-pricing-period" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="period"` : ''}>${escapeHtml(block.period)}</span>` : ''}
                        ${hasDiscount ? `
                            <span class="pub-pricing-discount-tag" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="discount" title="Promotional Discount"` : ''}>${escapeHtml(block.discount)}</span>
                        ` : ''}
                    </div>
                    ${block.subtitle ? `<div class="pub-pricing-subtitle" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="subtitle"` : ''}>${escapeHtml(block.subtitle)}</div>` : ''}
                    ${block.desc ? `<div class="pub-pricing-desc" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="desc"` : ''}>${escapeHtml(block.desc)}</div>` : ''}
                    ${featuresList.length > 0 ? `
                        <ul class="pub-pricing-features-list">
                            ${featuresList.map(item => `
                                <li class="pub-pricing-feature-item">
                                    <span class="pub-pricing-feature-icon">✓</span>
                                    <span>${escapeHtml(item.replace(/^✓\s*/, ''))}</span>
                                </li>
                            `).join('')}
                        </ul>
                    ` : ''}
                    <div style="margin-top: auto; padding-top: 0.5rem;">
                        <a href="${isEditActive ? '#' : sanitizeUrl(block.linkUrl || '/contact/')}"
                           class="pub-btn style-${block.buttonStyle || (isFeatured ? 'gold' : 'solid')}"
                           style="width: 100%; box-sizing: border-box; text-align: center;">
                            ${escapeHtml(block.buttonLabel || 'BOOK THIS PACKAGE →')}
                        </a>
                    </div>
                </div>
            `;
            break;

        case 'countdown':
            const targetDate = block.targetDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
            contentHtml = `
                <div class="pub-countdown-block" data-target-date="${targetDate}">
                    ${block.kicker ? `<div class="pub-countdown-kicker">${escapeHtml(block.kicker)}</div>` : ''}
                    <h2 class="pub-countdown-title">${escapeHtml(block.title || 'EXCLUSIVE OFFER CLOSES IN:')}</h2>
                    <div class="pub-countdown-grid">
                        <div class="pub-countdown-unit">
                            <span class="pub-countdown-number cd-days">00</span>
                            <span class="pub-countdown-label">Days</span>
                        </div>
                        <div class="pub-countdown-unit">
                            <span class="pub-countdown-number cd-hours">00</span>
                            <span class="pub-countdown-label">Hours</span>
                        </div>
                        <div class="pub-countdown-unit">
                            <span class="pub-countdown-number cd-mins">00</span>
                            <span class="pub-countdown-label">Mins</span>
                        </div>
                        <div class="pub-countdown-unit">
                            <span class="pub-countdown-number cd-secs">00</span>
                            <span class="pub-countdown-label">Secs</span>
                        </div>
                    </div>
                    ${block.note ? `<p style="font-size:0.75rem; color:#888; margin-top:1rem; letter-spacing:0.05em;">${escapeHtml(block.note)}</p>` : ''}
                </div>
            `;
            break;

        case 'accordion':
            const accordionItems = Array.isArray(block.items) && block.items.length > 0 ? block.items : [
                { q: 'How do I reserve a date for an editorial commission?', a: 'You can submit an inquiry via our contact form. A 30% retainer confirms your selected date in our studio calendar.' },
                { q: 'Are wardrobe direction and moodboards included?', a: 'Yes. Every booking includes a private collaborative moodboard and styling consultation prior to shooting.' },
                { q: 'What is the delivery timeline for retouched deliverables?', a: 'High-resolution preview selections are available within 48 hours. Master high-fashion retouches are delivered within 10 to 14 business days.' }
            ];

            contentHtml = `
                <div class="pub-accordion" id="acc_${block.id}">
                    ${accordionItems.map((item, idx) => `
                        <div class="pub-accordion-item ${idx === 0 ? 'is-open' : ''}">
                            <button type="button" class="pub-accordion-header" onclick="toggleAccordionItem(this)">
                                <span>${escapeHtml(item.q || item.question || 'Question')}</span>
                                <span class="pub-accordion-icon">+</span>
                            </button>
                            <div class="pub-accordion-content">
                                <p style="margin:0;">${escapeHtml(item.a || item.answer || 'Answer')}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
            break;

        case 'features':
            const featItems = Array.isArray(block.items) && block.items.length > 0 ? block.items : [
                { icon: '✦', title: 'Haute Couture Direction', desc: 'Personalized visual narrative with curated moodboard alignment.' },
                { icon: '◈', title: 'Master Lighting Setups', desc: 'Two distinct atmospheric setups in daylight or cinema strobes.' },
                { icon: '⚜', title: 'Magazine Deliverables', desc: 'High-end color grading and Vogue-standard skin retouching.' }
            ];

            contentHtml = `
                <div class="pub-features-grid">
                    ${featItems.map(item => `
                        <div class="pub-feature-item">
                            <div class="pub-feature-icon">${escapeHtml(item.icon || '✦')}</div>
                            <h4 class="pub-feature-title">${escapeHtml(item.title || 'Feature Title')}</h4>
                            <p class="pub-feature-desc">${escapeHtml(item.desc || 'Feature description details.')}</p>
                        </div>
                    `).join('')}
                </div>
            `;
            break;

        case 'image':
            let horizAlign = block.align || 'center';
            let vertAlign = block.valign || 'center';
            let focalPos = block.focal || 'center';

            // Support direct top/bottom values if passed in align
            if (block.align === 'top') { vertAlign = 'top'; horizAlign = 'center'; }
            else if (block.align === 'bottom') { vertAlign = 'bottom'; horizAlign = 'center'; }
            else if (block.align === 'center-top') { vertAlign = 'top'; focalPos = 'top'; horizAlign = 'center'; }
            else if (block.align === 'center-bottom') { vertAlign = 'bottom'; focalPos = 'bottom'; horizAlign = 'center'; }

            const imgRatio = `ratio-${block.ratio || 'auto'}`;
            const imgWidth = block.width || '100%';
            const imgValign = `valign-${vertAlign}`;
            const imgFocal = `focal-${focalPos}`;
            const imgAlignClass = `align-${horizAlign}`;
            const isTopBlockImage = (blockIndex === 0);
            const naturalRatio = window.zhImageRatio?.(block.url) || 1.5;
            const sizeHint = imgRatio === 'ratio-auto' ? 'style="aspect-ratio:auto ' + naturalRatio + ';height:auto"' : '';
            const imgLoadAttr = isTopBlockImage ? 'loading="eager" fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
            const imageCore = `
                <div class="pub-image-wrapper ${imgRatio}">
                    <img src="${block.url || '/_images/theme_main.jpg'}" alt="${block.alt || 'Photography image'}" class="pub-image ${imgFocal}" ${sizeHint} ${imgLoadAttr}>
                </div>
            `;
            const imageWrapped = block.linkUrl && !isEditActive
                ? `<a href="${sanitizeUrl(block.linkUrl)}" class="pub-image-link" style="display:block; width:100%;">${imageCore}</a>`
                : imageCore;

            contentHtml = `
                <div class="pub-image-align-container ${imgAlignClass} ${imgValign}">
                    <div class="pub-image-outer" style="max-width: ${imgWidth}; width: 100%;">
                        ${imageWrapped}
                        ${block.caption ? `<div class="pub-image-caption">${escapeHtml(block.caption)}</div>` : ''}
                    </div>
                </div>
            `;
            break;

        case 'button':
            contentHtml = `
                <div class="pub-button-wrapper ${alignClass}">
                    <a href="${isEditActive ? '#' : sanitizeUrl(block.linkUrl || '#')}"
                       class="pub-btn style-${block.style || 'solid'}"
                       ${block.targetBlank && !isEditActive ? 'target="_blank" rel="noopener noreferrer"' : ''}
                       ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="label"` : ''}>
                        ${escapeHtml(block.label || 'CLICK HERE')}
                    </a>
                </div>
            `;
            break;

        case 'spacer':
            const height = block.height || 32;
            const lineClass = block.line && block.line !== 'none' ? `pub-divider-line line-${block.line}` : '';
            contentHtml = `
                <div class="pub-spacer" style="height: ${height}px; display: flex; align-items: center;">
                    ${lineClass ? `<hr class="${lineClass}">` : ''}
                </div>
            `;
            break;

        case 'badge':
            contentHtml = `
                <div style="display: flex; justify-content: ${block.align === 'center' ? 'center' : (block.align === 'right' ? 'flex-end' : 'flex-start')};">
                    <span class="pub-badge color-${block.color || 'crimson'}"
                          ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="text"` : ''}>
                        ${escapeHtml(block.text || 'BADGE')}
                    </span>
                </div>
            `;
            break;

        case 'quote':
            contentHtml = `
                <div class="pub-quote ${alignClass}">
                    <div class="pub-quote-text" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="text"` : ''}>
                        ${escapeHtml(block.text || '“Quote goes here”')}
                    </div>
                    ${block.author ? `
                        <div class="pub-quote-author" ${isEditActive ? `contenteditable="true" data-block-id="${block.id}" data-field="author"` : ''}>
                            ${escapeHtml(block.author)}
                        </div>
                    ` : ''}
                </div>
            `;
            break;

        case 'video':
            const embedUrl = getEmbedUrl(block.videoUrl);
            contentHtml = `
                <div class="pub-video-wrapper">
                    ${embedUrl ? `<iframe class="pub-video-iframe" src="${embedUrl}" allowfullscreen></iframe>` : '<div style="color:#aaa; padding:2rem; text-align:center;">No valid video URL set</div>'}
                </div>
            `;
            break;

        default:
            contentHtml = `<div class="pub-text">Unknown block type</div>`;
    }

    const adminToolbar = isEditActive ? `
        <div class="block-admin-toolbar">
            <button type="button" class="block-tool-btn" title="Edit Properties" onclick="openBlockSettingsModal('${block.id}')">⚙️</button>
            <button type="button" class="block-tool-btn" title="Move Up" onclick="moveBlock('${colId}', ${blockIndex}, -1)">↑</button>
            <button type="button" class="block-tool-btn" title="Move Down" onclick="moveBlock('${colId}', ${blockIndex}, 1)">↓</button>
            <button type="button" class="block-tool-btn" title="Move to Column / Row" onclick="openMoveBlockModal('${colId}', '${block.id}')">⇄</button>
            <button type="button" class="block-tool-btn" title="Duplicate" onclick="duplicateBlock('${colId}', '${block.id}')">⧉</button>
            <button type="button" class="block-tool-btn btn-delete" title="Delete" onclick="deleteBlock('${colId}', '${block.id}')">🗑</button>
        </div>
    ` : '';

    return `
        <div class="block-item" id="${block.id}" data-block-type="${block.type}">
            ${adminToolbar}
            ${contentHtml}
        </div>
    `;
}

// ── 3. Inline Editing Handlers ────────────────────────────────────────────
function attachInlineEditListeners() {
    document.querySelectorAll('[contenteditable="true"]').forEach(el => {
        el.addEventListener('blur', () => {
            const blockId = el.getAttribute('data-block-id');
            const field = el.getAttribute('data-field');
            const btnIdx = el.getAttribute('data-btn-index');
            const wordIdx = el.getAttribute('data-word-idx');
            const text = el.innerText.trim();
            if (blockId && field === 'heroButtonLabel' && btnIdx !== null) {
                updateHeroButtonField(blockId, parseInt(btnIdx, 10), 'label', text);
            } else if (blockId && field === 'heroTitleWordText' && wordIdx !== null) {
                updateHeroWordText(blockId, parseInt(wordIdx, 10), text);
            } else if (blockId && field) {
                updateBlockField(blockId, field, text);
            }
        });

        // Prevent Enter causing unformatted div nesting on single-line headings
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3' || el.classList.contains('pub-subtitle') || el.classList.contains('pub-btn') || el.classList.contains('pub-hero-issue-tag') || el.classList.contains('pub-hero-line-top') || el.classList.contains('pub-hero-line-italic') || el.classList.contains('pub-hero-line-plain') || el.classList.contains('pub-hero-action-btn') || el.classList.contains('pub-hero-word-text'))) {
                e.preventDefault();
                el.blur();
            }
        });
    });
}

function updateHeroButtonField(blockId, btnIndex, field, value) {
    const block = findBlockById(blockId);
    if (!block) return;
    const btns = getHeroButtons(block);
    if (btns[btnIndex]) {
        btns[btnIndex][field] = value;
        block.buttons = btns;
        const firstPrimary = btns.find(b => b.type === 'primary');
        const firstSec = btns.find(b => b.type === 'secondary');
        if (firstPrimary) {
            block.buttonLabel = firstPrimary.label;
            block.linkUrl = firstPrimary.linkUrl;
            block.showButton = true;
        }
        if (firstSec) {
            block.secButtonLabel = firstSec.label;
            block.secButtonLink = firstSec.linkUrl;
            block.showSecondaryButton = true;
        }
        savePageData(false);
    }
}

function updateBlockField(blockId, field, value) {
    const block = findBlockById(blockId);
    if (block) {
        block[field] = value;
        savePageData(false);
    }
}

// ── 4. Helper Finders ─────────────────────────────────────────────────────
function findBlockById(blockId) {
    for (const row of pageData) {
        for (const col of row.columns || []) {
            const b = (col.blocks || []).find(it => it.id === blockId);
            if (b) return b;
        }
    }
    return null;
}

function findColById(colId) {
    for (const row of pageData) {
        const c = (row.columns || []).find(it => it.id === colId);
        if (c) return c;
    }
    return null;
}

function findRowById(rowId) {
    return pageData.find(it => it.id === rowId);
}

// ── 5. Row Manipulation ───────────────────────────────────────────────────
window.addNewRow = function (insertAtIndex = null) {
    pushHistoryState();
    const newRow = {
        id: 'row_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        layout: 'dynamic',
        colWidths: [100],
        colGap: 0,
        spacing: 'none',
        bg: 'transparent',
        columns: [
            {
                id: 'col_' + Date.now() + '_1',
                blocks: [
                    { id: 'b_' + Date.now(), type: 'title', text: 'NEW SECTION HEADING', level: 'h2', align: 'center' }
                ]
            }
        ]
    };

    if (insertAtIndex !== null && insertAtIndex >= 0 && insertAtIndex <= pageData.length) {
        pageData.splice(insertAtIndex, 0, newRow);
    } else {
        pageData.push(newRow);
    }

    savePageData();
    renderPage();
};

window.deleteRow = async function (rowId) {
    const confirmed = await window.showConfirmModal({
        title: "Delete Section Row",
        message: "Are you sure you want to delete this row and all its contents?",
        confirmText: "Delete Row",
        confirmVariant: "red"
    });
    if (!confirmed) return;
    pushHistoryState();
    pageData = pageData.filter(r => r.id !== rowId);
    savePageData();
    renderPage();
    showToast('Row deleted ✓');
};

window.moveRow = function (index, direction) {
    const target = index + direction;
    if (target < 0 || target >= pageData.length) return;
    pushHistoryState();
    const temp = pageData[index];
    pageData[index] = pageData[target];
    pageData[target] = temp;
    savePageData();
    renderPage();
};

window.duplicateRow = function (rowId) {
    const index = pageData.findIndex(r => r.id === rowId);
    if (index === -1) return;
    pushHistoryState();
    const clone = JSON.parse(JSON.stringify(pageData[index]));
    clone.id = 'row_' + Date.now();
    (clone.columns || []).forEach(col => {
        col.id = 'col_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3);
        (col.blocks || []).forEach(b => {
            b.id = 'b_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3);
        });
    });
    pageData.splice(index + 1, 0, clone);
    savePageData();
    renderPage();
};

// ── 6. Dynamic Column Operations (Add, Remove, Proportion Resize, Gap) ────
window.addColumnToRow = function (rowId, colIndex, side = 'right') {
    const row = findRowById(rowId);
    if (!row) return;

    pushHistoryState();
    row.columns = row.columns || [];

    const newColId = 'col_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
    const newCol = {
        id: newColId,
        blocks: []
    };

    const targetIndex = side === 'left' ? colIndex : colIndex + 1;
    row.columns.splice(targetIndex, 0, newCol);

    const numCols = row.columns.length;
    row.colWidths = Array(numCols).fill(100 / numCols);
    if (typeof row.colGap !== 'number') row.colGap = 0;

    savePageData();
    renderPage();
    showToast(`Added column (${numCols} total) ✓`);
};

window.deleteColumnFromRow = async function (rowId, colIndex) {
    const row = findRowById(rowId);
    if (!row || !row.columns || row.columns.length <= 1) return;

    const col = row.columns[colIndex];
    if (col && col.blocks && col.blocks.length > 0) {
        const confirmed = await window.showConfirmModal({
            title: `Delete Column ${colIndex + 1}`,
            message: `Delete Column ${colIndex + 1} and its ${col.blocks.length} element(s)?`,
            confirmText: "Delete Column",
            confirmVariant: "red"
        });
        if (!confirmed) return;
    }

    pushHistoryState();
    row.columns.splice(colIndex, 1);

    const numCols = row.columns.length;
    row.colWidths = Array(numCols).fill(100 / numCols);

    savePageData();
    renderPage();
    showToast(`Removed column (${numCols} remaining) ✓`);
};

window.resetCurrentRowToSingleColumn = function () {
    const modal = document.getElementById('row-settings-modal');
    const rowId = modal ? modal.getAttribute('data-target-row-id') : null;
    const row = findRowById(rowId);
    if (!row) return;

    if (row.columns && row.columns.length > 1) {
        const allBlocks = [];
        row.columns.forEach(c => {
            (c.blocks || []).forEach(b => allBlocks.push(b));
        });
        row.columns = [
            {
                id: row.columns[0].id || ('col_' + Date.now()),
                blocks: allBlocks
            }
        ];
    }
    row.colWidths = [100];
    row.colGap = 0;

    savePageData();
    renderPage();
    closeAllModals();
    showToast('Reset row to 1 column ✓');
};

// Interactive Drag Resizer Engine
let activeResizeState = null;

window.initColResize = function (e, rowId, splitIndex) {
    e.preventDefault();
    e.stopPropagation();

    const row = findRowById(rowId);
    if (!row || !row.columns || row.columns.length <= splitIndex + 1) return;

    const rowEl = document.getElementById(rowId);
    if (!rowEl) return;
    const innerEl = rowEl.querySelector('.pub-row-inner');
    if (!innerEl) return;

    const colEls = innerEl.querySelectorAll('.pub-col');
    const leftColEl = colEls[splitIndex];
    const rightColEl = colEls[splitIndex + 1];
    if (!leftColEl || !rightColEl) return;

    const numCols = row.columns.length;
    let colWidths = Array.isArray(row.colWidths) && row.colWidths.length === numCols
        ? [...row.colWidths.map(Number)]
        : Array(numCols).fill(100 / numCols);

    const leftColRect = leftColEl.getBoundingClientRect();
    const rightColRect = rightColEl.getBoundingClientRect();
    const pairWidthPx = leftColRect.width + rightColRect.width;
    const combinedPct = colWidths[splitIndex] + colWidths[splitIndex + 1];

    const tooltip = document.getElementById('col-resize-tooltip');
    const tooltipText = document.getElementById('col-resize-tooltip-text');

    activeResizeState = {
        rowId,
        splitIndex,
        startX: e.clientX,
        leftColEl,
        rightColEl,
        pairWidthPx,
        combinedPct,
        initialLeftPct: colWidths[splitIndex],
        initialRightPct: colWidths[splitIndex + 1],
        colWidths,
        tooltip,
        tooltipText
    };

    if (tooltip && tooltipText) {
        tooltip.style.display = 'block';
        tooltip.style.left = (e.clientX + 14) + 'px';
        tooltip.style.top = (e.clientY - 36) + 'px';
        tooltipText.textContent = `${Math.round(colWidths[splitIndex])}% ⬌ ${Math.round(colWidths[splitIndex + 1])}%`;
    }

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handleEl = e.currentTarget.closest('.col-resizer-line');
    if (handleEl) handleEl.classList.add('is-dragging');

    window.addEventListener('mousemove', onColResizeMove);
    window.addEventListener('mouseup', onColResizeEnd);
};

function onColResizeMove(e) {
    if (!activeResizeState) return;
    const { startX, leftColEl, rightColEl, pairWidthPx, combinedPct, initialLeftPct, tooltip, tooltipText, splitIndex } = activeResizeState;

    const deltaX = e.clientX - startX;
    const deltaPct = (deltaX / pairWidthPx) * combinedPct;

    const minPct = 10;
    let newLeftPct = Math.max(minPct, Math.min(combinedPct - minPct, initialLeftPct + deltaPct));
    let newRightPct = combinedPct - newLeftPct;

    newLeftPct = Math.round(newLeftPct * 10) / 10;
    newRightPct = Math.round(newRightPct * 10) / 10;

    leftColEl.style.flex = `${newLeftPct} ${newLeftPct} 0px`;
    rightColEl.style.flex = `${newRightPct} ${newRightPct} 0px`;

    const leftMeta = leftColEl.querySelector('.col-meta-pill');
    if (leftMeta) leftMeta.textContent = `Col ${splitIndex + 1} • ${Math.round(newLeftPct)}%`;
    const rightMeta = rightColEl.querySelector('.col-meta-pill');
    if (rightMeta) rightMeta.textContent = `Col ${splitIndex + 2} • ${Math.round(newRightPct)}%`;

    if (tooltip && tooltipText) {
        tooltip.style.left = (e.clientX + 14) + 'px';
        tooltip.style.top = (e.clientY - 36) + 'px';
        tooltipText.textContent = `${Math.round(newLeftPct)}% ⬌ ${Math.round(newRightPct)}%`;
    }

    activeResizeState.currentLeftPct = newLeftPct;
    activeResizeState.currentRightPct = newRightPct;
}

function onColResizeEnd(e) {
    if (!activeResizeState) return;
    const { rowId, splitIndex, colWidths, currentLeftPct, currentRightPct, tooltip } = activeResizeState;

    window.removeEventListener('mousemove', onColResizeMove);
    window.removeEventListener('mouseup', onColResizeEnd);

    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    if (tooltip) tooltip.style.display = 'none';

    document.querySelectorAll('.col-resizer-line.is-dragging').forEach(el => el.classList.remove('is-dragging'));

    if (currentLeftPct !== undefined && currentRightPct !== undefined) {
        const row = findRowById(rowId);
        if (row) {
            pushHistoryState();
            colWidths[splitIndex] = currentLeftPct;
            colWidths[splitIndex + 1] = currentRightPct;
            row.colWidths = colWidths;
            savePageData();
            showToast(`Column proportions saved: ${Math.round(currentLeftPct)}% / ${Math.round(currentRightPct)}% ✓`);
        }
    }

    activeResizeState = null;
}

// Column Gap / Spacing Popover Handlers
window.toggleColumnGapPopover = function (e, rowId, splitIndex) {
    e.preventDefault();
    e.stopPropagation();

    const popover = document.getElementById('col-gap-popover');
    if (!popover) return;

    const row = findRowById(rowId);
    if (!row) return;

    popover.setAttribute('data-target-row-id', rowId);
    popover.setAttribute('data-split-index', splitIndex);

    const btnRect = e.currentTarget.getBoundingClientRect();
    popover.style.display = 'flex';

    let left = btnRect.left - 80;
    if (left < 10) left = 10;
    if (left + 230 > window.innerWidth) left = window.innerWidth - 240;

    let top = btnRect.bottom + 8;
    if (top + 160 > window.innerHeight) {
        top = btnRect.top - 170;
    }

    popover.style.left = left + 'px';
    popover.style.top = top + 'px';
};

window.closeColumnGapPopover = function () {
    const popover = document.getElementById('col-gap-popover');
    if (popover) popover.style.display = 'none';
};

window.applyColumnGap = function (gapPx) {
    const popover = document.getElementById('col-gap-popover');
    const rowId = popover ? popover.getAttribute('data-target-row-id') : null;
    const row = findRowById(rowId);
    if (!row) return;

    pushHistoryState();
    row.colGap = gapPx;
    savePageData();
    renderPage();
    closeColumnGapPopover();
    showToast(`Column spacing set to ${gapPx}px ✓`);
};

document.addEventListener('click', (e) => {
    const popover = document.getElementById('col-gap-popover');
    if (popover && popover.style.display !== 'none') {
        if (!popover.contains(e.target) && !e.target.closest('.col-divider-gap-btn')) {
            closeColumnGapPopover();
        }
    }
});

// ── 7. Block Manipulation ─────────────────────────────────────────────────
window.openBlockPicker = function (colId) {
    currentTargetColId = colId;
    const modal = document.getElementById('block-picker-modal');
    if (modal) {
        modal.classList.add('is-open');
    }
};

window.insertBlock = function (type) {
    if (!currentTargetColId) return;
    const col = findColById(currentTargetColId);
    if (!col) return;

    pushHistoryState();
    const newId = 'b_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
    let newBlock = { id: newId, type: type };

    switch (type) {
        case 'hero':
            newBlock.tag = '01 / CONCEPT / EDITORIAL';
            newBlock.titleTop = 'CAPTURING';
            newBlock.titleItalic = 'THE';
            newBlock.titlePlain = 'UNSEEN';
            newBlock.subdeck = 'Where darkness meets light. Exclusive, artistic, and sensual photography that redefines your perspective.';
            newBlock.buttons = [
                { id: 'btn_' + Date.now() + '_1', type: 'primary', label: 'EXPLORE PACKAGES →', linkUrl: '#packages' },
                { id: 'btn_' + Date.now() + '_2', type: 'secondary', label: 'INQUIRE NOW', linkUrl: '/contact/' }
            ];
            newBlock.buttonLabel = 'EXPLORE PACKAGES →';
            newBlock.linkUrl = '#packages';
            newBlock.secButtonLabel = 'INQUIRE NOW';
            newBlock.secButtonLink = '/contact/';
            newBlock.showButton = true;
            newBlock.showSecondaryButton = true;
            newBlock.imageUrl = '/_images/theme_main.jpg';
            newBlock.imageAlt = 'Stanislav Zhukov Editorial Photography';
            break;
        case 'title':
            newBlock.text = 'NEW EDITORIAL TITLE';
            newBlock.level = 'h2';
            newBlock.align = 'center';
            break;
        case 'subtitle':
            newBlock.text = 'SECTION KICKER';
            newBlock.color = 'crimson';
            newBlock.align = 'center';
            break;
        case 'text':
            newBlock.text = 'Enter your custom editorial text description here. Share stories, session instructions, or vision highlights.';
            newBlock.align = 'left';
            break;
        case 'pricing':
            newBlock.kicker = 'TIER II • MOST POPULAR';
            newBlock.title = 'THE SENSUAL ATELIER';
            newBlock.price = '€650';
            newBlock.originalPrice = '€850';
            newBlock.discount = 'SAVE €200';
            newBlock.strikethroughPrice = false;
            newBlock.period = 'per session';
            newBlock.subtitle = '3-Hour Private Studio Production';
            newBlock.desc = 'Intimate boudoir or fine-art glamour session with custom shadow play, 2 wardrobe changes, and master retouching.';
            newBlock.features = '✓ Collaborative moodboard direction\n✓ 2 Distinct lighting configurations\n✓ 15 Magazine-grade master deliverables\n✓ Private high-res online gallery\n✓ Commercial & personal usage release';
            newBlock.buttonLabel = 'BOOK ATELIER PACKAGE →';
            newBlock.linkUrl = '/contact/';
            newBlock.buttonStyle = 'gold';
            newBlock.isFeatured = true;
            newBlock.badge = 'RECOMMENDED';
            newBlock.align = 'left';
            break;
        case 'countdown':
            newBlock.kicker = 'SEASONAL EDITORIAL PROMOTION';
            newBlock.title = 'EXCLUSIVE COMMISSIONS CLOSE IN:';
            newBlock.targetDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 16);
            newBlock.note = 'Limited to 6 atelier commissions per month. Early booking recommended.';
            break;
        case 'accordion':
            newBlock.items = [
                { q: 'How do I secure my date in the studio calendar?', a: 'Submit an inquiry through our contact page. A 30% retainer reserves your preferred date and time.' },
                { q: 'Can I bring my own wardrobe or moodboard ideas?', a: 'Absolutely. We develop a shared digital moodboard prior to the shoot and guide your outfit choices.' },
                { q: 'When do I receive the finished master photographs?', a: 'Online preview proofs are shared within 48 hours. Master high-fashion retouches are delivered within 10–14 days.' }
            ];
            break;
        case 'features':
            newBlock.items = [
                { icon: '✦', title: 'Fine-Art Creative Direction', desc: 'Bespoke storytelling tailored to your confidence and vision.' },
                { icon: '◈', title: 'Pro Studio & Natural Light', desc: 'Access to professional studio lighting and cinematic strobe gear.' },
                { icon: '⚜', title: 'Magazine-Grade Retouching', desc: 'Vogue-caliber frequency separation and nuanced color harmony.' }
            ];
            break;
        case 'image':
            newBlock.url = '/_images/theme_main.jpg';
            newBlock.alt = 'Photoshoot Showcase';
            newBlock.ratio = '4-5';
            newBlock.caption = '';
            newBlock.width = '100%';
            newBlock.align = 'center';
            newBlock.valign = 'center';
            newBlock.focal = 'center';
            break;
        case 'button':
            newBlock.label = 'INQUIRE NOW →';
            newBlock.linkUrl = '/contact/';
            newBlock.style = 'solid';
            newBlock.align = 'left';
            newBlock.targetBlank = false;
            break;
        case 'spacer':
            newBlock.height = 36;
            newBlock.line = 'none';
            break;
        case 'badge':
            newBlock.text = 'LIMITED TIME';
            newBlock.color = 'gold';
            newBlock.align = 'left';
            break;
        case 'quote':
            newBlock.text = '“A photograph is a secret about a secret. The more it tells you, the less you know.”';
            newBlock.author = 'Diane Arbus';
            newBlock.align = 'left';
            break;
        case 'video':
            newBlock.videoUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
            break;
    }

    col.blocks = col.blocks || [];
    col.blocks.push(newBlock);
    savePageData();
    renderPage();
    closeAllModals();
};

window.deleteBlock = function (colId, blockId) {
    const col = findColById(colId);
    if (!col) return;
    pushHistoryState();
    col.blocks = (col.blocks || []).filter(b => b.id !== blockId);
    savePageData();
    renderPage();
};

window.moveBlock = function (colId, index, direction) {
    const col = findColById(colId);
    if (!col) return;
    const target = index + direction;
    if (target < 0 || target >= col.blocks.length) return;
    pushHistoryState();
    const temp = col.blocks[index];
    col.blocks[index] = col.blocks[target];
    col.blocks[target] = temp;
    savePageData();
    renderPage();
};

window.duplicateBlock = function (colId, blockId) {
    const col = findColById(colId);
    if (!col) return;
    const index = col.blocks.findIndex(b => b.id === blockId);
    if (index === -1) return;
    pushHistoryState();
    const clone = JSON.parse(JSON.stringify(col.blocks[index]));
    clone.id = 'b_' + Date.now();
    col.blocks.splice(index + 1, 0, clone);
    savePageData();
    renderPage();
};

window.removeHeroElement = function (blockId, elemType) {
    const block = findBlockById(blockId);
    if (!block) return;
    pushHistoryState();
    if (elemType === 'tag') block.showTag = false;
    else if (elemType === 'title') block.showTitle = false;
    else if (elemType === 'subdeck') block.showSubdeck = false;
    else if (elemType === 'button') {
        block.showButton = false;
        block.buttons = getHeroButtons(block).filter(b => b.type !== 'primary');
    } else if (elemType === 'secButton') {
        block.showSecondaryButton = false;
        block.buttons = getHeroButtons(block).filter(b => b.type !== 'secondary');
    } else if (elemType === 'badge') block.showBadge = false;
    else if (elemType === 'extraNote') block.showExtraNote = false;
    savePageData(false);
    renderPage();
    showToast(`Removed element from hero section`);
};

window.addHeroElement = function (blockId, elemType) {
    const block = findBlockById(blockId);
    if (!block) return;
    pushHistoryState();
    if (elemType === 'tag') {
        block.showTag = true;
        if (!block.tag) block.tag = '01 / CONCEPT / EDITORIAL';
    } else if (elemType === 'title') {
        block.showTitle = true;
        if (!block.titleTop) block.titleTop = 'CAPTURING';
        if (!block.titleItalic) block.titleItalic = 'THE';
        if (!block.titlePlain) block.titlePlain = 'UNSEEN';
    } else if (elemType === 'subdeck') {
        block.showSubdeck = true;
        if (!block.subdeck) block.subdeck = 'Where darkness meets light. Exclusive, artistic, and sensual photography that redefines your perspective.';
    } else if (elemType === 'button') {
        window.addHeroButton(blockId, 'primary');
        return;
    } else if (elemType === 'secButton') {
        window.addHeroButton(blockId, 'secondary');
        return;
    } else if (elemType === 'badge') {
        block.showBadge = true;
        if (!block.badgeText) block.badgeText = 'SPECIAL FEATURE';
        if (!block.badgeColor) block.badgeColor = 'gold';
    } else if (elemType === 'extraNote') {
        block.showExtraNote = true;
        if (!block.extraNote) block.extraNote = 'Limited editorial sessions available each season.';
    }
    savePageData(false);
    renderPage();
    showToast(`Added element to hero section`);
};

window.addHeroButton = function (blockId, type = 'primary') {
    const block = findBlockById(blockId);
    if (!block) return;
    pushHistoryState();
    const btns = getHeroButtons(block);
    const newBtn = {
        id: 'btn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        type: type === 'secondary' ? 'secondary' : 'primary',
        label: type === 'secondary' ? 'INQUIRE NOW' : 'EXPLORE PACKAGES →',
        linkUrl: type === 'secondary' ? '/contact/' : '#packages'
    };
    btns.push(newBtn);
    block.buttons = btns;
    if (type === 'primary') {
        block.showButton = true;
        block.buttonLabel = newBtn.label;
        block.linkUrl = newBtn.linkUrl;
    }
    if (type === 'secondary') {
        block.showSecondaryButton = true;
        block.secButtonLabel = newBtn.label;
        block.secButtonLink = newBtn.linkUrl;
    }
    savePageData(false);
    renderPage();
    showToast(`Added ${newBtn.type} button to hero section`);
};

window.removeHeroButton = function (blockId, btnIndex) {
    const block = findBlockById(blockId);
    if (!block) return;
    pushHistoryState();
    const btns = getHeroButtons(block);
    if (btnIndex >= 0 && btnIndex < btns.length) {
        btns.splice(btnIndex, 1);
        block.buttons = btns;
        const firstPrimary = btns.find(b => b.type === 'primary');
        const firstSec = btns.find(b => b.type === 'secondary');
        block.showButton = !!firstPrimary;
        if (firstPrimary) {
            block.buttonLabel = firstPrimary.label;
            block.linkUrl = firstPrimary.linkUrl;
        }
        block.showSecondaryButton = !!firstSec;
        if (firstSec) {
            block.secButtonLabel = firstSec.label;
            block.secButtonLink = firstSec.linkUrl;
        }
        savePageData(false);
        renderPage();
        showToast(`Removed button from hero section`);
    }
};

window.updateHeroModalTitlePreview = function () {
    const previewContainer = document.getElementById('hero-modal-title-preview');
    if (!previewContainer) return;
    const wordItemEls = document.querySelectorAll('#hero-modal-title-words-list .hero-modal-title-word-item');
    const words = [];
    wordItemEls.forEach(el => {
        const text = el.querySelector('.hero-modal-word-text')?.value || '';
        const style = el.querySelector('.hero-modal-word-style')?.value || 'plain';
        const newRow = el.querySelector('.hero-modal-word-newrow')?.checked || false;
        if (text.trim()) {
            words.push({ text: text.trim(), style: style, newRow: !!newRow });
        }
    });

    const rowGapInput = document.getElementById('hero-title-row-distance-num');
    const rowGap = rowGapInput ? parseInt(rowGapInput.value, 10) : 20;
    const lhSelect = document.getElementById('hero-title-line-height-select');
    const lh = lhSelect ? lhSelect.value : '1.02';

    previewContainer.style.rowGap = `${Math.max(0, Math.round((isNaN(rowGap) ? 20 : rowGap) * 0.45))}px`;
    previewContainer.style.lineHeight = lh;

    let previewHtml = '';
    words.forEach(w => {
        if (w.newRow) {
            previewHtml += `<span style="flex-basis:100%; width:100%; height:0; display:block;"></span>`;
        }
        previewHtml += `<span class="pub-hero-title-word word-style-${w.style || 'plain'}">${escapeHtml(w.text)}</span> `;
    });
    previewContainer.innerHTML = previewHtml || '<span style="color:#aaa; font-style:italic;">(No words entered)</span>';
};

window.applyHeroTitleRowGap = function (val) {
    const num = parseInt(val, 10);
    if (isNaN(num)) return;
    const range = document.getElementById('hero-title-row-distance-range');
    const numInput = document.getElementById('hero-title-row-distance-num');
    if (range) range.value = num;
    if (numInput) numInput.value = num;

    const heroTitle = document.querySelector('.pub-hero-main-title');
    if (heroTitle) {
        heroTitle.style.setProperty('row-gap', `${num}px`, 'important');
    }
    const preview = document.getElementById('hero-modal-title-preview');
    if (preview) {
        preview.style.setProperty('row-gap', `${Math.max(0, Math.round(num * 0.45))}px`, 'important');
    }
};

window.applyHeroTitleLineHeight = function (val) {
    const select = document.getElementById('hero-title-line-height-select');
    if (select) select.value = val;
    const heroTitle = document.querySelector('.pub-hero-main-title');
    if (heroTitle) {
        heroTitle.style.setProperty('line-height', val, 'important');
    }
    const preview = document.getElementById('hero-modal-title-preview');
    if (preview) {
        preview.style.setProperty('line-height', val, 'important');
    }
};

window.applyHeroTitleVMargin = function (val) {
    const num = Math.max(0, parseInt(val, 10) || 0);
    const numInput = document.getElementById('hero-title-v-margin-num');
    if (numInput) numInput.value = num;
    const isCentered = document.getElementById('hero-title-valign-center')?.checked !== false;
    const heroTitle = document.querySelector('.pub-hero-main-title');
    if (heroTitle) {
        if (isCentered) {
            heroTitle.style.setProperty('margin-top', `${num}px`, 'important');
            heroTitle.style.setProperty('margin-bottom', `${num}px`, 'important');
        } else {
            heroTitle.style.setProperty('margin-top', '0px', 'important');
            heroTitle.style.setProperty('margin-bottom', `${num}px`, 'important');
        }
    }
};

window.applyHeroTitleVCenter = function (isCentered) {
    const vMargin = parseInt(document.getElementById('hero-title-v-margin-num')?.value || '24', 10);
    const heroTitle = document.querySelector('.pub-hero-main-title');
    if (heroTitle) {
        if (isCentered) {
            heroTitle.classList.add('is-vertically-centered');
            heroTitle.style.setProperty('margin-top', `${vMargin}px`, 'important');
            heroTitle.style.setProperty('margin-bottom', `${vMargin}px`, 'important');
        } else {
            heroTitle.classList.remove('is-vertically-centered');
            heroTitle.style.setProperty('margin-top', '0px', 'important');
            heroTitle.style.setProperty('margin-bottom', `${vMargin}px`, 'important');
        }
    }
};

window.openHeroTitleDistanceModal = function (blockId) {
    openBlockSettingsModal(blockId);
    setTimeout(() => {
        const card = document.getElementById('hero-title-distance-control-card');
        if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.style.transition = 'box-shadow 0.3s ease, border-color 0.3s ease';
            card.style.boxShadow = '0 0 0 3px rgba(197, 160, 89, 0.45)';
            card.style.borderColor = 'var(--pub-gold, #c5a059)';
            setTimeout(() => {
                card.style.boxShadow = '';
            }, 1500);
        }
    }, 120);
};

window.addHeroTitleWordFromModal = function (blockId) {
    const block = findBlockById(blockId);
    if (!block) return;
    syncHeroModalInputsToBlock(block);
    const words = getHeroTitleWords(block);
    words.push({ text: 'EDITORIAL', style: 'plain', newRow: false });
    block.titleWords = words;
    window.openBlockSettingsModal(blockId);
};

window.removeHeroTitleWordFromModal = function (blockId, wordIndex) {
    const block = findBlockById(blockId);
    if (!block) return;
    syncHeroModalInputsToBlock(block);
    const words = getHeroTitleWords(block);
    if (words[wordIndex]) {
        words.splice(wordIndex, 1);
        block.titleWords = words;
        window.openBlockSettingsModal(blockId);
    }
};

window.moveHeroTitleWordFromModal = function (blockId, wordIndex, direction) {
    const block = findBlockById(blockId);
    if (!block) return;
    syncHeroModalInputsToBlock(block);
    const words = getHeroTitleWords(block);
    const targetIndex = wordIndex + direction;
    if (targetIndex >= 0 && targetIndex < words.length) {
        const temp = words[wordIndex];
        words[wordIndex] = words[targetIndex];
        words[targetIndex] = temp;
        block.titleWords = words;
        window.openBlockSettingsModal(blockId);
    }
};

window.splitHeroTitleIntoWordsFromModal = function (blockId) {
    const block = findBlockById(blockId);
    if (!block) return;
    syncHeroModalInputsToBlock(block);
    const input = document.getElementById('hero-modal-title-quick-input');
    const text = input ? input.value.trim() : '';
    if (!text) {
        showToast('Please type a title to split into words');
        return;
    }
    const lines = text.split(/\r?\n|\s*\/\s*/);
    const words = [];
    lines.forEach((line, lineIdx) => {
        const lineParts = line.trim().split(/\s+/).filter(Boolean);
        lineParts.forEach((part, partIdx) => {
            words.push({
                text: part.toUpperCase(),
                style: (lineIdx === 0 && partIdx === 1) ? 'italic' : 'plain',
                newRow: lineIdx > 0 && partIdx === 0
            });
        });
    });
    block.titleWords = words;
    window.openBlockSettingsModal(blockId);
    showToast(`Converted title into ${words.length} words ✓`);
};

function syncHeroModalInputsToBlock(block) {
    if (!block) return;
    const tagInput = document.getElementById('edit-block-hero-tag');
    if (tagInput) block.tag = tagInput.value;
    const tagCheck = document.getElementById('edit-hero-show-tag');
    if (tagCheck) block.showTag = tagCheck.checked;

    const badgeCheck = document.getElementById('edit-hero-show-badge');
    if (badgeCheck) block.showBadge = badgeCheck.checked;
    const badgeText = document.getElementById('edit-hero-badge-text');
    if (badgeText) block.badgeText = badgeText.value;
    const badgeColor = document.getElementById('edit-hero-badge-color');
    if (badgeColor) block.badgeColor = badgeColor.value;

    const titleCheck = document.getElementById('edit-hero-show-title');
    if (titleCheck) block.showTitle = titleCheck.checked;

    const rowGapInput = document.getElementById('hero-title-row-distance-num');
    if (rowGapInput) block.titleRowGap = parseInt(rowGapInput.value, 10) || 0;
    const lhSelect = document.getElementById('hero-title-line-height-select');
    if (lhSelect) block.titleLineHeight = lhSelect.value;
    const vMarginInput = document.getElementById('hero-title-v-margin-num');
    if (vMarginInput) block.titleVMargin = parseInt(vMarginInput.value, 10) || 0;
    const vCenterInput = document.getElementById('hero-title-valign-center');
    if (vCenterInput) block.titleVerticallyCentered = vCenterInput.checked;

    const wordItemEls = document.querySelectorAll('#hero-modal-title-words-list .hero-modal-title-word-item');
    if (wordItemEls.length > 0) {
        const words = [];
        wordItemEls.forEach(el => {
            const text = el.querySelector('.hero-modal-word-text')?.value || '';
            const style = el.querySelector('.hero-modal-word-style')?.value || 'plain';
            const newRow = el.querySelector('.hero-modal-word-newrow')?.checked || false;
            if (text.trim()) {
                words.push({ text: text.trim(), style: style, newRow: !!newRow });
            }
        });
        if (words.length > 0) {
            block.titleWords = words;
            block.titleTop = words[0]?.text || '';
            block.titleItalic = words[1]?.text || '';
            block.titlePlain = words.slice(2).map(w => w.text).join(' ') || '';
        }
    }

    const subdeckCheck = document.getElementById('edit-hero-show-subdeck');
    if (subdeckCheck) block.showSubdeck = subdeckCheck.checked;
    const subdeck = document.getElementById('edit-block-hero-subdeck');
    if (subdeck) block.subdeck = subdeck.value;

    const noteCheck = document.getElementById('edit-hero-show-note');
    if (noteCheck) block.showExtraNote = noteCheck.checked;
    const noteText = document.getElementById('edit-hero-extra-note');
    if (noteText) block.extraNote = noteText.value;

    const imgInput = document.getElementById('edit-block-hero-img');
    if (imgInput) block.imageUrl = imgInput.value;
    const altInput = document.getElementById('edit-block-hero-alt');
    if (altInput) block.imageAlt = altInput.value;
    const alignSelect = document.getElementById('edit-hero-img-align');
    if (alignSelect) block.imageAlign = alignSelect.value;
    const valignSelect = document.getElementById('edit-hero-img-valign');
    if (valignSelect) block.imageValign = valignSelect.value;

    // Read current buttons from modal
    const btnItemEls = document.querySelectorAll('#hero-modal-buttons-list .hero-modal-btn-item');
    if (btnItemEls.length > 0 || document.getElementById('hero-modal-buttons-list')) {
        const curButtons = [];
        btnItemEls.forEach((el, index) => {
            curButtons.push({
                id: 'btn_' + Date.now() + '_' + index,
                type: el.querySelector('.hero-modal-btn-type')?.value || 'primary',
                label: el.querySelector('.hero-modal-btn-label')?.value || '',
                linkUrl: el.querySelector('.hero-modal-btn-link')?.value || ''
            });
        });
        block.buttons = curButtons;
    }
}

window.addHeroButtonFromModal = function (blockId, type = 'primary') {
    const block = findBlockById(blockId);
    if (!block) return;
    syncHeroModalInputsToBlock(block);
    const btns = getHeroButtons(block);
    btns.push({
        id: 'btn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        type: type === 'secondary' ? 'secondary' : 'primary',
        label: type === 'secondary' ? 'INQUIRE NOW' : 'EXPLORE PACKAGES →',
        linkUrl: type === 'secondary' ? '/contact/' : '#packages'
    });
    block.buttons = btns;
    openBlockSettingsModal(blockId);
};

window.removeHeroButtonFromModal = function (blockId, idx) {
    const block = findBlockById(blockId);
    if (!block) return;
    syncHeroModalInputsToBlock(block);
    const btns = getHeroButtons(block);
    if (idx >= 0 && idx < btns.length) {
        btns.splice(idx, 1);
        block.buttons = btns;
        openBlockSettingsModal(blockId);
    }
};

window.toggleHeroAddMenu = function (e, blockId) {
    e.stopPropagation();
    const menu = document.getElementById(`hero-add-menu-${blockId}`);
    if (menu) {
        const isShown = menu.style.display === 'flex';
        document.querySelectorAll('.hero-add-dropdown-menu').forEach(m => m.style.display = 'none');
        menu.style.display = isShown ? 'none' : 'flex';
    }
};

document.addEventListener('click', () => {
    document.querySelectorAll('.hero-add-dropdown-menu').forEach(m => m.style.display = 'none');
});

// ── 8. Settings Modals ────────────────────────────────────────────────────
window.openRowSettingsModal = function (rowId) {
    const row = findRowById(rowId);
    if (!row) return;

    const modal = document.getElementById('row-settings-modal');
    if (!modal) return;

    modal.setAttribute('data-target-row-id', rowId);

    const colsCountEl = document.getElementById('row-modal-cols-count');
    const numCols = (row.columns || []).length || 1;
    if (colsCountEl) {
        colsCountEl.textContent = `${numCols} Column${numCols > 1 ? 's' : ''}`;
    }

    const gapSelect = document.getElementById('row-gap-select');
    if (gapSelect) gapSelect.value = String(typeof row.colGap === 'number' ? row.colGap : 0);

    const bgSelect = document.getElementById('row-bg-select');
    if (bgSelect) bgSelect.value = row.bg || 'transparent';

    // Populate individual padding values (Top, Right, Bottom, Left)
    const ptInput = document.getElementById('row-padding-top');
    const prInput = document.getElementById('row-padding-right');
    const pbInput = document.getElementById('row-padding-bottom');
    const plInput = document.getElementById('row-padding-left');

    let defTop = 0, defBottom = 0;
    if (row.spacing === 'compact') { defTop = 28; defBottom = 28; }
    else if (row.spacing === 'medium') { defTop = 56; defBottom = 56; }
    else if (row.spacing === 'spacious') { defTop = 88; defBottom = 88; }

    const curTop = typeof row.paddingTop === 'number' ? row.paddingTop : defTop;
    const curBottom = typeof row.paddingBottom === 'number' ? row.paddingBottom : defBottom;

    if (ptInput) ptInput.value = curTop;
    if (prInput) prInput.value = typeof row.paddingRight === 'number' ? row.paddingRight : 0;
    if (pbInput) pbInput.value = curBottom;
    if (plInput) plInput.value = typeof row.paddingLeft === 'number' ? row.paddingLeft : 0;

    // Symmetric vertical distance slider & input
    const vDistance = Math.round((curTop + curBottom) / 2) || curTop || 0;
    const vRange = document.getElementById('row-v-distance-range');
    const vNum = document.getElementById('row-v-distance-num');
    if (vRange) vRange.value = vDistance;
    if (vNum) vNum.value = vDistance;

    // Check if row contains a title block or is single-column
    const hasTitle = (row.columns || []).some(c => (c.blocks || []).some(b => b.type === 'title'));
    const vAlignCheck = document.getElementById('row-valign-center');
    if (vAlignCheck) {
        if (typeof row.valign === 'string') {
            vAlignCheck.checked = (row.valign === 'center');
        } else {
            vAlignCheck.checked = hasTitle || (row.columns && row.columns.length === 1);
        }
    }

    modal.classList.add('is-open');
};

window.applyRowVDistance = function (val) {
    const num = Math.max(0, parseInt(val, 10) || 0);
    const vRange = document.getElementById('row-v-distance-range');
    const vNum = document.getElementById('row-v-distance-num');
    const ptInput = document.getElementById('row-padding-top');
    const pbInput = document.getElementById('row-padding-bottom');

    if (vRange) vRange.value = num;
    if (vNum) vNum.value = num;
    if (ptInput) ptInput.value = num;
    if (pbInput) pbInput.value = num;
};

window.applyTitleVDistancePreset = function (val) {
    const range = document.getElementById('edit-title-v-distance-range');
    const num = document.getElementById('edit-title-v-distance-num');
    if (range) range.value = val;
    if (num) num.value = val;
};

window.applyRowPaddingPreset = function (top, right, bottom, left) {
    const ptInput = document.getElementById('row-padding-top');
    const prInput = document.getElementById('row-padding-right');
    const pbInput = document.getElementById('row-padding-bottom');
    const plInput = document.getElementById('row-padding-left');
    if (ptInput) ptInput.value = top;
    if (prInput) prInput.value = right;
    if (pbInput) pbInput.value = bottom;
    if (plInput) plInput.value = left;

    const vRange = document.getElementById('row-v-distance-range');
    const vNum = document.getElementById('row-v-distance-num');
    const avg = Math.round((top + bottom) / 2);
    if (vRange) vRange.value = avg;
    if (vNum) vNum.value = avg;
};

window.saveRowSettings = function () {
    const modal = document.getElementById('row-settings-modal');
    const rowId = modal ? modal.getAttribute('data-target-row-id') : null;
    const row = findRowById(rowId);
    if (!row) return;

    pushHistoryState();

    const gap = parseInt(document.getElementById('row-gap-select')?.value || '0', 10);
    const bg = document.getElementById('row-bg-select')?.value || 'transparent';

    const pt = parseInt(document.getElementById('row-padding-top')?.value || '0', 10);
    const pr = parseInt(document.getElementById('row-padding-right')?.value || '0', 10);
    const pb = parseInt(document.getElementById('row-padding-bottom')?.value || '0', 10);
    const pl = parseInt(document.getElementById('row-padding-left')?.value || '0', 10);

    const vAlignCheck = document.getElementById('row-valign-center');

    row.colGap = isNaN(gap) ? 0 : gap;
    row.bg = bg;
    row.paddingTop = isNaN(pt) ? 0 : pt;
    row.paddingRight = isNaN(pr) ? 0 : pr;
    row.paddingBottom = isNaN(pb) ? 0 : pb;
    row.paddingLeft = isNaN(pl) ? 0 : pl;
    row.valign = vAlignCheck && vAlignCheck.checked ? 'center' : 'stretch';
    row.spacing = 'custom';

    savePageData();
    renderPage();
    closeAllModals();
    showToast('Row padding & layout applied ✓');
};

window.openBlockSettingsModal = function (blockId) {
    currentEditingBlockId = blockId;
    const block = findBlockById(blockId);
    if (!block) return;

    const modal = document.getElementById('block-settings-modal');
    const bodyContainer = document.getElementById('block-settings-fields');
    if (!modal || !bodyContainer) return;

    document.getElementById('block-settings-title').textContent = `EDIT ${block.type.toUpperCase()} ELEMENT`;

    let fieldsHtml = '';

    // Common Alignment (Image uses its own dedicated multi-axis alignment panel)
    if (block.type !== 'spacer' && block.type !== 'video' && block.type !== 'image') {
        fieldsHtml += `
            <div class="builder-form-group">
                <label class="builder-label">Alignment</label>
                <select id="edit-block-align" class="builder-select">
                    <option value="left" ${block.align === 'left' ? 'selected' : ''}>Left</option>
                    <option value="center" ${block.align === 'center' ? 'selected' : ''}>Center</option>
                    <option value="right" ${block.align === 'right' ? 'selected' : ''}>Right</option>
                </select>
            </div>
        `;
    }

    switch (block.type) {
        case 'hero':
            fieldsHtml += `
                <div class="builder-form-group" style="background:rgba(197,160,89,0.06); border:1px solid rgba(197,160,89,0.22); border-radius:6px; padding:0.85rem; margin-bottom:1rem;">
                    <label class="builder-label" style="color:var(--pub-gold, #c5a059); font-weight:600; margin-bottom:0.6rem; display:block; letter-spacing:0.08em; font-size:0.75rem;">
                        📷 HERO COVER IMAGE & ALIGNMENT
                    </label>
                    <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.75rem;">
                        <button type="button" class="pub-btn style-solid" onclick="openStudioGalleryModal()" style="font-size:0.72rem; padding:0.45rem 0.85rem; width:auto;">
                            <span>🖼️ Choose from Studio Photo Library</span>
                        </button>
                    </div>
                    <div id="block-settings-hero-img-preview" style="text-align:center; padding:0.5rem; background:rgba(0,0,0,0.04); border-radius:4px; margin-bottom:0.75rem;">
                        <img src="${escapeHtml(block.imageUrl || '/_images/theme_main.jpg')}" alt="Hero Preview" style="max-height:140px; border-radius:4px; object-fit:cover; border:1px solid rgba(197,160,89,0.3);">
                    </div>
                    <div class="builder-form-group">
                        <label class="builder-label">Hero Image URL</label>
                        <input type="text" id="edit-block-hero-img" class="builder-input" value="${escapeHtml(block.imageUrl || '')}" placeholder="/_images/theme_main.jpg" oninput="const p = document.querySelector('#block-settings-hero-img-preview img'); if (p) p.src = this.value;">
                    </div>
                    <div class="builder-form-group">
                        <label class="builder-label">Image Alt Text</label>
                        <input type="text" id="edit-block-hero-alt" class="builder-input" value="${escapeHtml(block.imageAlt || '')}" placeholder="Stanislav Zhukov Editorial Photography">
                    </div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.75rem; margin-top:0.75rem;">
                        <div>
                            <label class="builder-label" style="font-size:0.72rem;">Horizontal Alignment</label>
                            <select id="edit-hero-img-align" class="builder-select" style="font-size:0.75rem;">
                                <option value="center" ${block.imageAlign === 'center' || !block.imageAlign ? 'selected' : ''}>Center</option>
                                <option value="left" ${block.imageAlign === 'left' ? 'selected' : ''}>Left</option>
                                <option value="right" ${block.imageAlign === 'right' ? 'selected' : ''}>Right</option>
                            </select>
                        </div>
                        <div>
                            <label class="builder-label" style="font-size:0.72rem;">Vertical Alignment</label>
                            <select id="edit-hero-img-valign" class="builder-select" style="font-size:0.75rem;">
                                <option value="editorial" ${block.imageValign === 'editorial' || !block.imageValign ? 'selected' : ''}>Upper 20% (Editorial Focus)</option>
                                <option value="top" ${block.imageValign === 'top' ? 'selected' : ''}>Top (Face / Head)</option>
                                <option value="center" ${block.imageValign === 'center' ? 'selected' : ''}>Center (Middle)</option>
                                <option value="bottom" ${block.imageValign === 'bottom' ? 'selected' : ''}>Bottom (Body / Lower)</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div class="builder-form-group" style="background:rgba(197,160,89,0.06); border:1px solid rgba(197,160,89,0.22); border-radius:6px; padding:0.85rem; margin-bottom:1rem;">
                    <label class="builder-label" style="color:var(--pub-gold, #c5a059); font-weight:600; margin-bottom:0.6rem; display:block; letter-spacing:0.08em; font-size:0.75rem;">
                        🗂️ HERO LEFT SECTION ELEMENTS (ADD / REMOVE & EDIT)
                    </label>

                    <!-- Element 1: Issue Tag -->
                    <div style="border-bottom:1px solid rgba(0,0,0,0.06); padding-bottom:0.75rem; margin-bottom:0.75rem;">
                        <label class="builder-label" style="display:flex; align-items:center; gap:0.5rem; cursor:pointer;">
                            <input type="checkbox" id="edit-hero-show-tag" ${block.showTag !== false ? 'checked' : ''} onchange="document.getElementById('edit-hero-tag-fields').style.display = this.checked ? 'block' : 'none';">
                            <span style="font-weight:600;">🏷️ Issue / Concept Tag</span>
                        </label>
                        <div id="edit-hero-tag-fields" style="display:${block.showTag !== false ? 'block' : 'none'}; margin-top:0.4rem;">
                            <input type="text" id="edit-block-hero-tag" class="builder-input" value="${escapeHtml(block.tag || '01 / CONCEPT / EDITORIAL')}" placeholder="e.g. 01 / CONCEPT / EDITORIAL">
                        </div>
                    </div>

                    <!-- Element 2: Concept Badge -->
                    <div style="border-bottom:1px solid rgba(0,0,0,0.06); padding-bottom:0.75rem; margin-bottom:0.75rem;">
                        <label class="builder-label" style="display:flex; align-items:center; gap:0.5rem; cursor:pointer;">
                            <input type="checkbox" id="edit-hero-show-badge" ${block.showBadge ? 'checked' : ''} onchange="document.getElementById('edit-hero-badge-fields').style.display = this.checked ? 'grid' : 'none';">
                            <span style="font-weight:600;">✦ Concept Badge</span>
                        </label>
                        <div id="edit-hero-badge-fields" style="display:${block.showBadge ? 'grid' : 'none'}; grid-template-columns: 2fr 1fr; gap:0.5rem; margin-top:0.4rem;">
                            <input type="text" id="edit-hero-badge-text" class="builder-input" value="${escapeHtml(block.badgeText || 'SPECIAL FEATURE')}" placeholder="Badge Text">
                            <select id="edit-hero-badge-color" class="builder-select">
                                <option value="gold" ${block.badgeColor === 'gold' ? 'selected' : ''}>Gold</option>
                                <option value="crimson" ${block.badgeColor === 'crimson' ? 'selected' : ''}>Crimson</option>
                                <option value="dark" ${block.badgeColor === 'dark' ? 'selected' : ''}>Dark</option>
                            </select>
                        </div>
                    </div>

                    <!-- Element 3: Main Title & Row Distance -->
                    <div style="border-bottom:1px solid rgba(0,0,0,0.06); padding-bottom:0.75rem; margin-bottom:0.75rem;">
                        <label class="builder-label" style="display:flex; align-items:center; gap:0.5rem; cursor:pointer;">
                            <input type="checkbox" id="edit-hero-show-title" ${block.showTitle !== false ? 'checked' : ''} onchange="document.getElementById('edit-hero-title-fields').style.display = this.checked ? 'block' : 'none';">
                            <span style="font-weight:600;">🔤 Main Editorial Title &amp; Row Distance</span>
                        </label>
                        <div id="edit-hero-title-fields" style="display:${block.showTitle !== false ? 'block' : 'none'}; margin-top:0.6rem;">

                            <!-- DEDICATED HERO TITLE VERTICAL ROW DISTANCE & CENTERING CARD -->
                            <div id="hero-title-distance-control-card" style="background:rgba(197,160,89,0.07); border:1px solid rgba(197,160,89,0.3); border-radius:6px; padding:0.85rem; margin-bottom:0.9rem;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.55rem;">
                                    <label class="builder-label" style="color:var(--pub-gold, #c5a059); font-weight:700; font-size:0.75rem; margin:0; letter-spacing:0.06em;">
                                        ↕ HERO TITLE VERTICAL ROW DISTANCE
                                    </label>
                                    <span style="font-size:0.68rem; color:#888;">Space between title lines</span>
                                </div>

                                <!-- Slider & Exact px Input -->
                                <div style="display:flex; align-items:center; gap:0.75rem; margin-bottom:0.65rem;">
                                    <input type="range" id="hero-title-row-distance-range" min="-16" max="90" step="2" value="${typeof block.titleRowGap === 'number' ? block.titleRowGap : 20}" oninput="applyHeroTitleRowGap(this.value)" style="flex:1; accent-color:var(--pub-gold, #c5a059); cursor:pointer;">
                                    <div style="display:flex; align-items:center; gap:0.25rem; width:80px;">
                                        <input type="number" id="hero-title-row-distance-num" class="builder-input" min="-24" max="150" step="2" value="${typeof block.titleRowGap === 'number' ? block.titleRowGap : 20}" oninput="applyHeroTitleRowGap(this.value)" style="padding:0.35rem 0.5rem; font-size:0.8rem; text-align:center;">
                                        <span style="font-size:0.72rem; color:#888;">px</span>
                                    </div>
                                </div>

                                <!-- Quick 1-Click Row Distance Presets -->
                                <div style="display:flex; gap:0.3rem; flex-wrap:wrap; margin-bottom:0.75rem;">
                                    <button type="button" class="pub-btn style-outline" onclick="applyHeroTitleRowGap(-8)" style="font-size:0.65rem; padding:0.22rem 0.45rem; width:auto;">Tucked (-8px)</button>
                                    <button type="button" class="pub-btn style-outline" onclick="applyHeroTitleRowGap(0)" style="font-size:0.65rem; padding:0.22rem 0.45rem; width:auto;">Flush (0px)</button>
                                    <button type="button" class="pub-btn style-outline" onclick="applyHeroTitleRowGap(12)" style="font-size:0.65rem; padding:0.22rem 0.45rem; width:auto;">Compact (12px)</button>
                                    <button type="button" class="pub-btn style-outline" onclick="applyHeroTitleRowGap(20)" style="font-size:0.65rem; padding:0.22rem 0.45rem; width:auto;">Standard (20px)</button>
                                    <button type="button" class="pub-btn style-outline" onclick="applyHeroTitleRowGap(36)" style="font-size:0.65rem; padding:0.22rem 0.45rem; width:auto;">Spacious (36px)</button>
                                    <button type="button" class="pub-btn style-outline" onclick="applyHeroTitleRowGap(56)" style="font-size:0.65rem; padding:0.22rem 0.45rem; width:auto;">Airy (56px)</button>
                                </div>

                                <!-- Line Height & Vertical Spacing Row -->
                                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.65rem; margin-bottom:0.75rem; border-top:1px dashed rgba(197,160,89,0.22); padding-top:0.65rem;">
                                    <div>
                                        <label class="builder-label" style="font-size:0.68rem; margin-bottom:0.25rem;">Title Line Height</label>
                                        <select id="hero-title-line-height-select" class="builder-select" onchange="applyHeroTitleLineHeight(this.value)" style="font-size:0.75rem;">
                                            <option value="0.88" ${block.titleLineHeight === '0.88' ? 'selected' : ''}>0.88 (Condensed)</option>
                                            <option value="0.94" ${block.titleLineHeight === '0.94' ? 'selected' : ''}>0.94 (Tight)</option>
                                            <option value="1.00" ${block.titleLineHeight === '1.00' ? 'selected' : ''}>1.00 (Single)</option>
                                            <option value="1.02" ${block.titleLineHeight === '1.02' || !block.titleLineHeight ? 'selected' : ''}>1.02 (Standard)</option>
                                            <option value="1.12" ${block.titleLineHeight === '1.12' ? 'selected' : ''}>1.12 (Relaxed)</option>
                                            <option value="1.25" ${block.titleLineHeight === '1.25' ? 'selected' : ''}>1.25 (Expanded)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="builder-label" style="font-size:0.68rem; margin-bottom:0.25rem;">Vertical Spacing (Top &amp; Bottom)</label>
                                        <div style="display:flex; align-items:center; gap:0.25rem;">
                                            <input type="number" id="hero-title-v-margin-num" class="builder-input" min="0" max="120" step="4" value="${typeof block.titleVMargin === 'number' ? block.titleVMargin : 24}" oninput="applyHeroTitleVMargin(this.value)" style="padding:0.35rem 0.5rem; font-size:0.75rem; text-align:center;">
                                            <span style="font-size:0.72rem; color:#888;">px</span>
                                        </div>
                                    </div>
                                </div>

                                <!-- Vertical Centering Toggle -->
                                <div style="padding-top:0.5rem; border-top:1px dashed rgba(197,160,89,0.22);">
                                    <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.75rem; cursor:pointer;">
                                        <input type="checkbox" id="hero-title-valign-center" ${block.titleVerticallyCentered !== false ? 'checked' : ''} onchange="applyHeroTitleVCenter(this.checked)">
                                        <span style="font-weight:600; color:inherit;">☑️ Keep title vertically centered in hero section</span>
                                    </label>
                                </div>
                            </div>

                            <!-- Live preview with row breaks and live row distance -->
                            <div style="background:rgba(0,0,0,0.04); border-radius:4px; padding:0.65rem; margin-bottom:0.6rem; text-align:left;">
                                <span style="font-size:0.65rem; color:#888; text-transform:uppercase; letter-spacing:0.08em; display:block; margin-bottom:0.25rem;">Live Title Preview:</span>
                                <div id="hero-modal-title-preview" style="display:flex; flex-wrap:wrap; align-items:baseline; column-gap:0.28em; row-gap:${Math.max(0, Math.round((typeof block.titleRowGap === 'number' ? block.titleRowGap : 20) * 0.45))}px; line-height:${block.titleLineHeight || '1.02'}; font-size:1.25rem;">
                                    ${getHeroTitleWords(block).map(w => `${w.newRow ? '<span style="flex-basis:100%; width:100%; height:0; display:block;"></span>' : ''}<span class="pub-hero-title-word word-style-${w.style || 'plain'}">${escapeHtml(w.text)}</span>`).join(' ')}
                                </div>
                            </div>

                            <!-- Quick Sentence Splitter -->
                            <div style="display:flex; gap:0.4rem; margin-bottom:0.75rem;">
                                <input type="text" id="hero-modal-title-quick-input" class="builder-input" placeholder="Type title; use / or newlines for rows (e.g. CAPTURING THE / UNSEEN)..." style="font-size:0.75rem;">
                                <button type="button" class="pub-btn style-outline" onclick="splitHeroTitleIntoWordsFromModal('${block.id}')" style="font-size:0.68rem; padding:0.35rem 0.65rem; width:auto; white-space:nowrap;">
                                    Split into Words
                                </button>
                            </div>

                            <!-- Word-by-word list -->
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem;">
                                <label class="builder-label" style="font-size:0.68rem; font-weight:600; margin:0;">Words &amp; Styling (${getHeroTitleWords(block).length} Words):</label>
                                <button type="button" class="pub-btn style-solid" onclick="addHeroTitleWordFromModal('${block.id}')" style="font-size:0.65rem; padding:0.25rem 0.55rem; width:auto;">
                                    + Add Word
                                </button>
                            </div>
                            <div id="hero-modal-title-words-list" style="display:flex; flex-direction:column; gap:0.45rem;">
                                ${getHeroTitleWords(block).map((word, wIdx, arr) => `
                                    <div class="hero-modal-title-word-item" data-word-idx="${wIdx}" style="display:flex; gap:0.4rem; align-items:center; background:rgba(0,0,0,0.02); border:1px solid rgba(0,0,0,0.08); border-radius:4px; padding:0.4rem; flex-wrap:wrap;">
                                        <span style="font-size:0.65rem; font-weight:700; color:var(--pub-gold, #c5a059); min-width:18px;">#${wIdx + 1}</span>
                                        <input type="text" class="builder-input hero-modal-word-text" value="${escapeHtml(word.text)}" placeholder="Word" style="flex:2; min-width:90px; font-size:0.75rem; padding:0.3rem 0.5rem;" oninput="updateHeroModalTitlePreview()">
                                        <select class="builder-select hero-modal-word-style" style="flex:2; min-width:110px; font-size:0.72rem; padding:0.3rem 0.4rem;" onchange="updateHeroModalTitlePreview()">
                                            <option value="plain" ${word.style === 'plain' || !word.style ? 'selected' : ''}>Serif (Standard)</option>
                                            <option value="italic" ${word.style === 'italic' ? 'selected' : ''}>Italic Serif (*The*)</option>
                                            <option value="gold" ${word.style === 'gold' ? 'selected' : ''}>Luxury Gold</option>
                                            <option value="gold-italic" ${word.style === 'gold-italic' ? 'selected' : ''}>Gold Italic (*Gold*)</option>
                                            <option value="crimson" ${word.style === 'crimson' ? 'selected' : ''}>Crimson Accent</option>
                                            <option value="sans" ${word.style === 'sans' ? 'selected' : ''}>Modern Sans (Bold)</option>
                                            <option value="outline" ${word.style === 'outline' ? 'selected' : ''}>Outlined Serif</option>
                                        </select>
                                        <label style="display:flex; align-items:center; gap:0.25rem; font-size:0.68rem; margin:0; cursor:pointer;" title="Break this word onto a new row">
                                            <input type="checkbox" class="hero-modal-word-newrow" ${word.newRow ? 'checked' : ''} onchange="updateHeroModalTitlePreview()">
                                            <span style="font-size:0.65rem; white-space:nowrap; color:var(--pub-gold, #c5a059); font-weight:600;">↵ New Row</span>
                                        </label>
                                        <button type="button" class="row-action-btn" onclick="moveHeroTitleWordFromModal('${block.id}', ${wIdx}, -1)" ${wIdx === 0 ? 'disabled style="opacity:0.3;"' : ''} title="Move left">◀</button>
                                        <button type="button" class="row-action-btn" onclick="moveHeroTitleWordFromModal('${block.id}', ${wIdx}, 1)" ${wIdx === arr.length - 1 ? 'disabled style="opacity:0.3;"' : ''} title="Move right">▶</button>
                                        <button type="button" class="hero-item-del-btn" style="position:static; opacity:1; pointer-events:auto; width:20px; height:20px; font-size:0.65rem;" onclick="removeHeroTitleWordFromModal('${block.id}', ${wIdx})" title="Delete Word">✕</button>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>

                    <!-- Element 4: Subdeck -->
                    <div style="border-bottom:1px solid rgba(0,0,0,0.06); padding-bottom:0.75rem; margin-bottom:0.75rem;">
                        <label class="builder-label" style="display:flex; align-items:center; gap:0.5rem; cursor:pointer;">
                            <input type="checkbox" id="edit-hero-show-subdeck" ${block.showSubdeck !== false ? 'checked' : ''} onchange="document.getElementById('edit-hero-subdeck-fields').style.display = this.checked ? 'block' : 'none';">
                            <span style="font-weight:600;">📝 Subdeck Description</span>
                        </label>
                        <div id="edit-hero-subdeck-fields" style="display:${block.showSubdeck !== false ? 'block' : 'none'}; margin-top:0.4rem;">
                            <textarea id="edit-block-hero-subdeck" class="builder-textarea" style="min-height:60px;">${escapeHtml(block.subdeck || '')}</textarea>
                        </div>
                    </div>

                    <!-- Element 5 & 6: Action Buttons Manager (Multiple Primary & Secondary) -->
                    <div style="border-bottom:1px solid rgba(0,0,0,0.06); padding-bottom:0.75rem; margin-bottom:0.75rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
                            <label class="builder-label" style="font-weight:600; margin-bottom:0; display:flex; align-items:center; gap:0.4rem;">
                                <span>🔘 Action Buttons (${getHeroButtons(block).length})</span>
                            </label>
                            <div style="display:flex; gap:0.4rem;">
                                <button type="button" class="pub-btn style-solid" onclick="addHeroButtonFromModal('${block.id}', 'primary')" style="font-size:0.68rem; padding:0.3rem 0.65rem; width:auto;">
                                    + Primary
                                </button>
                                <button type="button" class="pub-btn style-outline" onclick="addHeroButtonFromModal('${block.id}', 'secondary')" style="font-size:0.68rem; padding:0.3rem 0.65rem; width:auto;">
                                    + Secondary
                                </button>
                            </div>
                        </div>
                        <div id="hero-modal-buttons-list" style="display:flex; flex-direction:column; gap:0.6rem;">
                            ${getHeroButtons(block).map((btn, idx) => `
                                <div class="hero-modal-btn-item" data-btn-idx="${idx}" style="background:rgba(0,0,0,0.03); border:1px solid rgba(197,160,89,0.25); border-radius:4px; padding:0.6rem;">
                                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem;">
                                        <div style="display:flex; align-items:center; gap:0.5rem;">
                                            <span style="font-size:0.7rem; font-weight:700; color:var(--pub-gold, #c5a059);">#${idx + 1}</span>
                                            <select class="builder-select hero-modal-btn-type" style="padding:0.2rem 0.4rem; font-size:0.7rem; height:auto; width:auto;">
                                                <option value="primary" ${btn.type === 'primary' ? 'selected' : ''}>Primary (Solid)</option>
                                                <option value="secondary" ${btn.type === 'secondary' ? 'selected' : ''}>Secondary (Outline)</option>
                                            </select>
                                        </div>
                                        <button type="button" class="hero-item-del-btn" style="position:static; opacity:1; pointer-events:auto; width:20px; height:20px; font-size:0.65rem;" onclick="removeHeroButtonFromModal('${block.id}', ${idx})" title="Delete Button">✕</button>
                                    </div>
                                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.4rem;">
                                        <div>
                                            <label class="builder-label" style="font-size:0.65rem;">Button Label</label>
                                            <input type="text" class="builder-input hero-modal-btn-label" value="${escapeHtml(btn.label || '')}" placeholder="Button Label">
                                        </div>
                                        <div>
                                            <label class="builder-label" style="font-size:0.65rem;">Destination URL</label>
                                            <input type="text" class="builder-input hero-modal-btn-link" value="${escapeHtml(btn.linkUrl || '')}" placeholder="Destination URL">
                                        </div>
                                    </div>
                                </div>
                            `).join('')}
                            ${getHeroButtons(block).length === 0 ? `<p style="font-size:0.75rem; color:#888; font-style:italic; margin:0.25rem 0;">No buttons added yet. Click "+ Primary" or "+ Secondary" above to add buttons.</p>` : ''}
                        </div>
                    </div>

                    <!-- Element 7: Editorial Note -->
                    <div>
                        <label class="builder-label" style="display:flex; align-items:center; gap:0.5rem; cursor:pointer;">
                            <input type="checkbox" id="edit-hero-show-note" ${block.showExtraNote ? 'checked' : ''} onchange="document.getElementById('edit-hero-note-fields').style.display = this.checked ? 'block' : 'none';">
                            <span style="font-weight:600;">💬 Editorial Note / Extra Text</span>
                        </label>
                        <div id="edit-hero-note-fields" style="display:${block.showExtraNote ? 'block' : 'none'}; margin-top:0.4rem;">
                            <input type="text" id="edit-hero-extra-note" class="builder-input" value="${escapeHtml(block.extraNote || 'Limited editorial sessions available each season.')}" placeholder="Extra note text...">
                        </div>
                    </div>
                </div>
            `;
            break;

        case 'title':
            const currentTitleVPad = typeof block.verticalPadding === 'number' ? block.verticalPadding : 0;
            const isTitleVCentered = block.verticallyCentered !== false;
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Title Text</label>
                    <input type="text" id="edit-block-text" class="builder-input" value="${escapeHtml(block.text || '')}">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Heading Level</label>
                    <select id="edit-block-level" class="builder-select">
                        <option value="h1" ${block.level === 'h1' ? 'selected' : ''}>H1 — Main Title (Large)</option>
                        <option value="h2" ${block.level === 'h2' ? 'selected' : ''}>H2 — Section Header (Medium)</option>
                        <option value="h3" ${block.level === 'h3' ? 'selected' : ''}>H3 — Subsection Header (Small)</option>
                    </select>
                </div>
                <div class="builder-form-group" style="background:rgba(197,160,89,0.06); border:1px solid rgba(197,160,89,0.25); border-radius:6px; padding:0.85rem; margin-top:0.75rem;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem; flex-wrap:wrap; gap:0.4rem;">
                        <label class="builder-label" style="color:var(--pub-gold, #c5a059); font-weight:600; margin-bottom:0; display:block; letter-spacing:0.08em; font-size:0.75rem;">
                            ↕ TITLE VERTICAL DISTANCE &amp; CENTERING
                        </label>
                        <div style="display:flex; gap:0.3rem; flex-wrap:wrap;">
                            <button type="button" class="pub-btn style-outline" onclick="applyTitleVDistancePreset(0)" style="font-size:0.65rem; padding:0.2rem 0.45rem; width:auto;">0px</button>
                            <button type="button" class="pub-btn style-outline" onclick="applyTitleVDistancePreset(20)" style="font-size:0.65rem; padding:0.2rem 0.45rem; width:auto;">20px</button>
                            <button type="button" class="pub-btn style-outline" onclick="applyTitleVDistancePreset(40)" style="font-size:0.65rem; padding:0.2rem 0.45rem; width:auto;">40px</button>
                            <button type="button" class="pub-btn style-outline" onclick="applyTitleVDistancePreset(60)" style="font-size:0.65rem; padding:0.2rem 0.45rem; width:auto;">60px</button>
                            <button type="button" class="pub-btn style-outline" onclick="applyTitleVDistancePreset(90)" style="font-size:0.65rem; padding:0.2rem 0.45rem; width:auto;">90px</button>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:0.75rem; margin-bottom:0.6rem;">
                        <input type="range" id="edit-title-v-distance-range" min="0" max="160" step="4" value="${currentTitleVPad}" oninput="document.getElementById('edit-title-v-distance-num').value = this.value;" style="flex:1; accent-color:var(--pub-gold, #c5a059); cursor:pointer;">
                        <div style="display:flex; align-items:center; gap:0.25rem; width:75px;">
                            <input type="number" id="edit-title-v-distance-num" class="builder-input" min="0" max="250" step="4" value="${currentTitleVPad}" oninput="document.getElementById('edit-title-v-distance-range').value = this.value;" style="padding:0.35rem 0.5rem; font-size:0.8rem; text-align:center;">
                            <span style="font-size:0.72rem; color:#888;">px</span>
                        </div>
                    </div>
                    <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.75rem; cursor:pointer;">
                        <input type="checkbox" id="edit-title-vertically-centered" ${isTitleVCentered ? 'checked' : ''}>
                        <span>Keep title vertically centered (removes bottom margin offset)</span>
                    </label>
                </div>
            `;
            break;

        case 'subtitle':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Subtitle Text</label>
                    <input type="text" id="edit-block-text" class="builder-input" value="${escapeHtml(block.text || '')}">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Color Style</label>
                    <select id="edit-block-color" class="builder-select">
                        <option value="crimson" ${block.color === 'crimson' ? 'selected' : ''}>Crimson Accent (#b32d2e)</option>
                        <option value="gold" ${block.color === 'gold' ? 'selected' : ''}>Luxury Gold (#c5a059)</option>
                        <option value="muted" ${block.color === 'muted' ? 'selected' : ''}>Muted Gray</option>
                        <option value="black" ${block.color === 'black' ? 'selected' : ''}>Dark / Theme Text</option>
                    </select>
                </div>
            `;
            break;

        case 'text':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Paragraph Text</label>
                    <textarea id="edit-block-text" class="builder-textarea">${escapeHtml(block.text || '')}</textarea>
                </div>
            `;
            break;

        case 'image':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Studio Photo Assets</label>
                    <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.75rem;">
                        <button type="button" class="pub-btn style-solid" onclick="openStudioGalleryModal()" style="font-size:0.72rem; padding:0.45rem 0.85rem; width:auto;">
                            <span>🖼️ Choose from Studio Photo Library</span>
                        </button>
                    </div>
                    <div id="block-settings-img-preview" style="text-align:center; padding:0.5rem; background:rgba(0,0,0,0.04); border-radius:4px; margin-bottom:0.75rem;">
                        <img src="${escapeHtml(block.url || '/_images/theme_main.jpg')}" alt="Preview" style="max-height:140px; border-radius:4px; object-fit:cover; border:1px solid rgba(197,160,89,0.3);">
                    </div>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Image URL</label>
                    <input type="text" id="edit-block-url" class="builder-input" value="${escapeHtml(block.url || '')}" placeholder="https://... or /_images/..." oninput="const p = document.querySelector('#block-settings-img-preview img'); if (p) p.src = this.value;">
                </div>

                <div class="builder-form-group" style="background:rgba(197,160,89,0.06); border:1px solid rgba(197,160,89,0.22); border-radius:6px; padding:0.85rem; margin-bottom:1rem;">
                    <label class="builder-label" style="color:var(--pub-gold, #c5a059); font-weight:600; margin-bottom:0.6rem; display:block; letter-spacing:0.08em; font-size:0.75rem;">
                        📐 IMAGE ALIGNMENT
                    </label>

                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.75rem;">
                        <div>
                            <label class="builder-label" style="font-size:0.72rem;">Horizontal Alignment</label>
                            <select id="edit-block-align" class="builder-select" style="font-size:0.75rem;">
                                <option value="left" ${block.align === 'left' ? 'selected' : ''}>Left</option>
                                <option value="center" ${block.align === 'center' || !block.align ? 'selected' : ''}>Center</option>
                                <option value="right" ${block.align === 'right' ? 'selected' : ''}>Right</option>
                            </select>
                        </div>
                        <div>
                            <label class="builder-label" style="font-size:0.72rem;">Vertical Alignment</label>
                            <select id="edit-block-valign" class="builder-select" style="font-size:0.75rem;">
                                <option value="top" ${block.valign === 'top' ? 'selected' : ''}>Top</option>
                                <option value="center" ${block.valign === 'center' || !block.valign ? 'selected' : ''}>Center</option>
                                <option value="bottom" ${block.valign === 'bottom' ? 'selected' : ''}>Bottom</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div class="builder-form-group">
                    <label class="builder-label">Image Width / Scale (Alignment will position this)</label>
                    <select id="edit-block-width" class="builder-select">
                        <option value="100%" ${block.width === '100%' || !block.width ? 'selected' : ''}>100% (Full Column Width)</option>
                        <option value="80%" ${block.width === '80%' ? 'selected' : ''}>80% Width</option>
                        <option value="60%" ${block.width === '60%' ? 'selected' : ''}>60% Width</option>
                        <option value="50%" ${block.width === '50%' ? 'selected' : ''}>50% Width (Half Column)</option>
                        <option value="40%" ${block.width === '40%' ? 'selected' : ''}>40% Width</option>
                        <option value="30%" ${block.width === '30%' ? 'selected' : ''}>30% Width</option>
                    </select>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Aspect Ratio</label>
                    <select id="edit-block-ratio" class="builder-select">
                        <option value="4-5" ${block.ratio === '4-5' ? 'selected' : ''}>4:5 (Editorial Portrait)</option>
                        <option value="3-2" ${block.ratio === '3-2' ? 'selected' : ''}>3:2 (Landscape)</option>
                        <option value="1-1" ${block.ratio === '1-1' ? 'selected' : ''}>1:1 (Square)</option>
                        <option value="16-9" ${block.ratio === '16-9' ? 'selected' : ''}>16:9 (Cinematic)</option>
                        <option value="auto" ${block.ratio === 'auto' ? 'selected' : ''}>Auto Height (Natural)</option>
                    </select>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Alt / Description</label>
                    <input type="text" id="edit-block-alt" class="builder-input" value="${escapeHtml(block.alt || '')}">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Optional Caption</label>
                    <input type="text" id="edit-block-caption" class="builder-input" value="${escapeHtml(block.caption || '')}">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Clickable Link Destination (Optional)</label>
                    <input type="text" id="edit-block-link" class="builder-input" value="${escapeHtml(block.linkUrl || '')}" placeholder="e.g. /photoshoots/ or https://...">
                </div>
            `;
            break;

        case 'pricing':
            const featText = Array.isArray(block.features)
                ? block.features.join('\n')
                : (block.features || '');
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Package Title / Name</label>
                    <input type="text" id="edit-block-title" class="builder-input" value="${escapeHtml(block.title || '')}" placeholder="e.g. THE SENSUAL ATELIER">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Kicker / Category Tag</label>
                    <input type="text" id="edit-block-kicker" class="builder-input" value="${escapeHtml(block.kicker || '')}" placeholder="e.g. TIER II • SIGNATURE">
                </div>
                <div class="builder-form-group" style="background:rgba(197,160,89,0.06); border:1px solid rgba(197,160,89,0.22); border-radius:6px; padding:0.85rem; margin-bottom:1rem;">
                    <label class="builder-label" style="color:var(--pub-gold, #c5a059); font-weight:600; margin-bottom:0.6rem; display:block; letter-spacing:0.08em; font-size:0.75rem;">
                        🏷️ PRICING & PROMOTIONAL DISCOUNT
                    </label>

                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.75rem; margin-bottom:0.6rem;">
                        <div class="builder-form-group" style="margin-bottom:0;">
                            <label class="builder-label">Price</label>
                            <input type="text" id="edit-block-price" class="builder-input" value="${escapeHtml(block.price || '')}" placeholder="e.g. €450 or €280">
                        </div>
                        <div class="builder-form-group" style="margin-bottom:0;">
                            <label class="builder-label">Period / Billing Note</label>
                            <input type="text" id="edit-block-period" class="builder-input" value="${escapeHtml(block.period || '')}" placeholder="e.g. per session">
                        </div>
                    </div>

                    <div style="margin-top:0.6rem; padding-top:0.6rem; border-top:1px dashed rgba(197,160,89,0.3);">
                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.75rem; margin-bottom:0.6rem;">
                            <div>
                                <label class="builder-label" style="font-size:0.72rem;">Original Price (Strikethrough)</label>
                                <input type="text" id="edit-block-orig-price" class="builder-input" value="${escapeHtml(block.originalPrice || '')}" placeholder="e.g. €350">
                                <span style="font-size:0.65rem; color:#888; display:block; margin-top:2px;">Crossed out before price (e.g. <span style="text-decoration:line-through;">€350</span> €280)</span>
                            </div>
                            <div>
                                <label class="builder-label" style="font-size:0.72rem;">Discount Badge / Text (Optional)</label>
                                <input type="text" id="edit-block-discount" class="builder-input" value="${escapeHtml(block.discount || '')}" placeholder="e.g. -20% OFF or SAVE €70">
                                <span style="font-size:0.65rem; color:#888; display:block; margin-top:2px;">Promotional badge next to price</span>
                            </div>
                        </div>

                        <div style="display:flex; align-items:center; gap:0.5rem; margin-top:0.5rem; background:rgba(0,0,0,0.03); padding:0.4rem 0.6rem; border-radius:4px;">
                            <label style="display:flex; align-items:center; gap:0.45rem; font-size:0.75rem; cursor:pointer;">
                                <input type="checkbox" id="edit-block-strikethrough-price" ${block.strikethroughPrice ? 'checked' : ''}>
                                <span style="font-weight:600;">Strikethrough price directly</span>
                            </label>
                            <span style="font-size:0.68rem; color:#888;">(Crosses out the price text)</span>
                        </div>
                    </div>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Duration / Subtitle</label>
                    <input type="text" id="edit-block-subtitle" class="builder-input" value="${escapeHtml(block.subtitle || '')}" placeholder="e.g. 3-Hour Private Studio Production">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Description</label>
                    <textarea id="edit-block-desc" class="builder-textarea" style="min-height:70px;">${escapeHtml(block.desc || '')}</textarea>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Included Features (One line per feature)</label>
                    <textarea id="edit-block-features" class="builder-textarea" style="min-height:100px;" placeholder="Collaborative moodboard direction\n2 Distinct lighting configurations\n15 Magazine-grade deliverables">${escapeHtml(featText)}</textarea>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.75rem;">
                    <div class="builder-form-group">
                        <label class="builder-label">Button Label</label>
                        <input type="text" id="edit-block-btn-label" class="builder-input" value="${escapeHtml(block.buttonLabel || 'BOOK THIS PACKAGE →')}">
                    </div>
                    <div class="builder-form-group">
                        <label class="builder-label">Button Style</label>
                        <select id="edit-block-btn-style" class="builder-select">
                            <option value="gold" ${block.buttonStyle === 'gold' ? 'selected' : ''}>Luxury Gold Accent</option>
                            <option value="solid" ${block.buttonStyle === 'solid' ? 'selected' : ''}>Solid Vogue Black / White</option>
                            <option value="outline" ${block.buttonStyle === 'outline' ? 'selected' : ''}>Minimal Hairline Outline</option>
                        </select>
                    </div>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Button Link URL</label>
                    <input type="text" id="edit-block-btn-link" class="builder-input" value="${escapeHtml(block.linkUrl || '/contact/')}">
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.75rem;">
                    <div class="builder-form-group">
                        <label class="builder-label">Highlight Badge Text</label>
                        <input type="text" id="edit-block-badge" class="builder-input" value="${escapeHtml(block.badge || '')}" placeholder="e.g. RECOMMENDED">
                    </div>
                    <div class="builder-form-group" style="display:flex; align-items:center; padding-top:1.5rem;">
                        <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.75rem; cursor:pointer;">
                            <input type="checkbox" id="edit-block-featured" ${block.isFeatured ? 'checked' : ''}>
                            <span>Highlight as Featured Tier (Gold border & glow)</span>
                        </label>
                    </div>
                </div>
            `;
            break;

        case 'countdown':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Kicker / Top Tag</label>
                    <input type="text" id="edit-block-kicker" class="builder-input" value="${escapeHtml(block.kicker || '')}" placeholder="e.g. SEASONAL EDITORIAL PROMOTION">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Headline Title</label>
                    <input type="text" id="edit-block-title" class="builder-input" value="${escapeHtml(block.title || '')}" placeholder="e.g. EXCLUSIVE COMMISSIONS CLOSE IN:">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Target Expiration Date & Time</label>
                    <input type="datetime-local" id="edit-block-target-date" class="builder-input" value="${block.targetDate || ''}">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Urgency Note / Footnote</label>
                    <input type="text" id="edit-block-note" class="builder-input" value="${escapeHtml(block.note || '')}" placeholder="e.g. Limited to 6 atelier commissions per month.">
                </div>
            `;
            break;

        case 'accordion':
            const accItems = Array.isArray(block.items) && block.items.length > 0 ? block.items : [
                { q: 'How do I secure my date in the studio calendar?', a: 'Submit an inquiry through our contact page. A 30% retainer reserves your date.' },
                { q: 'Can I bring my own wardrobe or moodboard ideas?', a: 'Absolutely. We develop a shared digital moodboard prior to shooting.' }
            ];
            const accFormatted = accItems.map(it => `Q: ${it.q || it.question || ''}\nA: ${it.a || it.answer || ''}`).join('\n\n');
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">FAQ Questions & Answers (Format: Q: Question followed by A: Answer)</label>
                    <textarea id="edit-block-accordion-items" class="builder-textarea" style="min-height:160px; font-size:0.75rem; line-height:1.5;">${escapeHtml(accFormatted)}</textarea>
                    <p style="font-size:0.68rem; color:#888; margin-top:0.35rem;">Separate multiple FAQ pairs with double newlines.</p>
                </div>
            `;
            break;

        case 'features':
            const featGridItems = Array.isArray(block.items) && block.items.length > 0 ? block.items : [
                { icon: '✦', title: 'Fine-Art Creative Direction', desc: 'Bespoke storytelling tailored to your confidence.' },
                { icon: '◈', title: 'Pro Studio & Natural Light', desc: 'Access to professional studio lighting.' },
                { icon: '⚜', title: 'Magazine-Grade Retouching', desc: 'Vogue-caliber frequency separation.' }
            ];
            const featFormatted = featGridItems.map(it => `${it.icon || '✦'} | ${it.title || ''} | ${it.desc || ''}`).join('\n');
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Feature Perks (Format: Icon | Title | Description)</label>
                    <textarea id="edit-block-features-items" class="builder-textarea" style="min-height:130px; font-size:0.75rem; line-height:1.5;">${escapeHtml(featFormatted)}</textarea>
                    <p style="font-size:0.68rem; color:#888; margin-top:0.35rem;">One feature perk per line. Example icons: ✦, ◈, ⚜, ❖, ◫</p>
                </div>
            `;
            break;

        case 'button':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Button Label</label>
                    <input type="text" id="edit-block-label" class="builder-input" value="${escapeHtml(block.label || '')}">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Destination URL</label>
                    <input type="text" id="edit-block-link" class="builder-input" value="${escapeHtml(block.linkUrl || '')}" placeholder="/contact/, mailto:..., https://...">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Button Style</label>
                    <select id="edit-block-style" class="builder-select">
                        <option value="solid" ${block.style === 'solid' ? 'selected' : ''}>Solid Vogue Black / White</option>
                        <option value="outline" ${block.style === 'outline' ? 'selected' : ''}>Minimal Outline</option>
                        <option value="gold" ${block.style === 'gold' ? 'selected' : ''}>Luxury Gold Accent</option>
                    </select>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label" style="display:flex; align-items:center; gap:0.5rem; cursor:pointer;">
                        <input type="checkbox" id="edit-block-target" ${block.targetBlank ? 'checked' : ''}>
                        <span>Open in new window / tab</span>
                    </label>
                </div>
            `;
            break;

        case 'spacer':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Vertical Space Height (px)</label>
                    <input type="number" id="edit-block-height" class="builder-input" value="${block.height || 32}" min="4" max="160" step="4">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Divider Line</label>
                    <select id="edit-block-line" class="builder-select">
                        <option value="none" ${block.line === 'none' ? 'selected' : ''}>No Line (Empty Space)</option>
                        <option value="subtle" ${block.line === 'subtle' ? 'selected' : ''}>Subtle Hairline Line</option>
                        <option value="accent" ${block.line === 'accent' ? 'selected' : ''}>Crimson Gradient Fade</option>
                        <option value="gold" ${block.line === 'gold' ? 'selected' : ''}>Gold Gradient Fade</option>
                    </select>
                </div>
            `;
            break;

        case 'badge':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Badge Text</label>
                    <input type="text" id="edit-block-text" class="builder-input" value="${escapeHtml(block.text || '')}">
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Badge Theme</label>
                    <select id="edit-block-color" class="builder-select">
                        <option value="crimson" ${block.color === 'crimson' ? 'selected' : ''}>Crimson (#b32d2e)</option>
                        <option value="gold" ${block.color === 'gold' ? 'selected' : ''}>Gold (#c5a059)</option>
                        <option value="dark" ${block.color === 'dark' ? 'selected' : ''}>Solid Dark</option>
                    </select>
                </div>
            `;
            break;

        case 'quote':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Quote Text</label>
                    <textarea id="edit-block-text" class="builder-textarea">${escapeHtml(block.text || '')}</textarea>
                </div>
                <div class="builder-form-group">
                    <label class="builder-label">Author / Attribution</label>
                    <input type="text" id="edit-block-author" class="builder-input" value="${escapeHtml(block.author || '')}">
                </div>
            `;
            break;

        case 'video':
            fieldsHtml += `
                <div class="builder-form-group">
                    <label class="builder-label">Video URL (YouTube or Vimeo)</label>
                    <input type="text" id="edit-block-video" class="builder-input" value="${escapeHtml(block.videoUrl || '')}" placeholder="https://www.youtube.com/watch?v=...">
                </div>
            `;
            break;
    }

    bodyContainer.innerHTML = fieldsHtml;
    modal.classList.add('is-open');
};

window.saveBlockSettings = function () {
    const block = findBlockById(currentEditingBlockId);
    if (!block) return;

    pushHistoryState();

    const align = document.getElementById('edit-block-align')?.value;
    if (align) block.align = align;
    const valign = document.getElementById('edit-block-valign')?.value;
    if (valign) {
        block.valign = valign;
        block.focal = valign;
    }

    switch (block.type) {
        case 'hero':
            block.showTag = !!document.getElementById('edit-hero-show-tag')?.checked;
            block.tag = document.getElementById('edit-block-hero-tag')?.value || '';
            block.showBadge = !!document.getElementById('edit-hero-show-badge')?.checked;
            block.badgeText = document.getElementById('edit-hero-badge-text')?.value || 'SPECIAL FEATURE';
            block.badgeColor = document.getElementById('edit-hero-badge-color')?.value || 'gold';
            block.showTitle = !!document.getElementById('edit-hero-show-title')?.checked;
            const rowGapInput = document.getElementById('hero-title-row-distance-num');
            if (rowGapInput) {
                block.titleRowGap = parseInt(rowGapInput.value, 10) || 0;
            }
            const lhSelect = document.getElementById('hero-title-line-height-select');
            if (lhSelect) {
                block.titleLineHeight = lhSelect.value;
            }
            const vMarginInput = document.getElementById('hero-title-v-margin-num');
            if (vMarginInput) {
                block.titleVMargin = parseInt(vMarginInput.value, 10) || 0;
            }
            const vCenterInput = document.getElementById('hero-title-valign-center');
            if (vCenterInput) {
                block.titleVerticallyCentered = vCenterInput.checked;
            }

            const wordItemEls = document.querySelectorAll('#hero-modal-title-words-list .hero-modal-title-word-item');
            if (wordItemEls.length > 0) {
                const words = [];
                wordItemEls.forEach(el => {
                    const text = el.querySelector('.hero-modal-word-text')?.value || '';
                    const style = el.querySelector('.hero-modal-word-style')?.value || 'plain';
                    const newRow = el.querySelector('.hero-modal-word-newrow')?.checked || false;
                    if (text.trim()) {
                        words.push({ text: text.trim(), style: style, newRow: !!newRow });
                    }
                });
                if (words.length > 0) {
                    block.titleWords = words;
                    block.titleTop = words[0]?.text || '';
                    block.titleItalic = words[1]?.text || '';
                    block.titlePlain = words.slice(2).map(w => w.text).join(' ') || '';
                }
            }
            block.showSubdeck = !!document.getElementById('edit-hero-show-subdeck')?.checked;
            block.subdeck = document.getElementById('edit-block-hero-subdeck')?.value || '';

            // Read dynamic buttons list from modal if present
            const btnItemEls = document.querySelectorAll('#hero-modal-buttons-list .hero-modal-btn-item');
            if (btnItemEls.length > 0 || document.getElementById('hero-modal-buttons-list')) {
                const parsedButtons = [];
                btnItemEls.forEach((el, index) => {
                    const type = el.querySelector('.hero-modal-btn-type')?.value || 'primary';
                    const label = el.querySelector('.hero-modal-btn-label')?.value || '';
                    const linkUrl = el.querySelector('.hero-modal-btn-link')?.value || '';
                    parsedButtons.push({
                        id: 'btn_' + Date.now() + '_' + index,
                        type: type,
                        label: label,
                        linkUrl: linkUrl
                    });
                });
                block.buttons = parsedButtons;
                const firstPrimary = parsedButtons.find(b => b.type === 'primary');
                const firstSec = parsedButtons.find(b => b.type === 'secondary');
                block.showButton = !!firstPrimary;
                if (firstPrimary) {
                    block.buttonLabel = firstPrimary.label;
                    block.linkUrl = firstPrimary.linkUrl;
                }
                block.showSecondaryButton = !!firstSec;
                if (firstSec) {
                    block.secButtonLabel = firstSec.label;
                    block.secButtonLink = firstSec.linkUrl;
                }
            }

            block.showExtraNote = !!document.getElementById('edit-hero-show-note')?.checked;
            block.extraNote = document.getElementById('edit-hero-extra-note')?.value || '';
            block.imageUrl = document.getElementById('edit-block-hero-img')?.value || '/_images/theme_main.jpg';
            block.imageAlt = document.getElementById('edit-block-hero-alt')?.value || 'Editorial Hero Photography';
            block.imageAlign = document.getElementById('edit-hero-img-align')?.value || 'center';
            block.imageValign = document.getElementById('edit-hero-img-valign')?.value || 'editorial';
            break;
        case 'title':
            block.text = document.getElementById('edit-block-text')?.value || '';
            block.level = document.getElementById('edit-block-level')?.value || 'h2';
            const titleVPadInput = document.getElementById('edit-title-v-distance-num');
            if (titleVPadInput) {
                block.verticalPadding = parseInt(titleVPadInput.value || '0', 10);
            }
            const titleVCenterInput = document.getElementById('edit-title-vertically-centered');
            if (titleVCenterInput) {
                block.verticallyCentered = titleVCenterInput.checked;
            }
            break;
        case 'subtitle':
            block.text = document.getElementById('edit-block-text')?.value || '';
            block.color = document.getElementById('edit-block-color')?.value || 'crimson';
            break;
        case 'text':
            block.text = document.getElementById('edit-block-text')?.value || '';
            break;
        case 'image':
            block.url = document.getElementById('edit-block-url')?.value || '';
            block.ratio = document.getElementById('edit-block-ratio')?.value || 'auto';
            block.width = document.getElementById('edit-block-width')?.value || '100%';
            block.alt = document.getElementById('edit-block-alt')?.value || '';
            block.caption = document.getElementById('edit-block-caption')?.value || '';
            block.linkUrl = document.getElementById('edit-block-link')?.value || '';
            block.align = document.getElementById('edit-block-align')?.value || 'center';
            block.valign = document.getElementById('edit-block-valign')?.value || 'center';
            block.focal = block.valign;
            break;
        case 'pricing':
            block.title = document.getElementById('edit-block-title')?.value || 'PACKAGE NAME';
            block.kicker = document.getElementById('edit-block-kicker')?.value || '';
            block.price = document.getElementById('edit-block-price')?.value || '€450';
            block.period = document.getElementById('edit-block-period')?.value || '';
            block.originalPrice = document.getElementById('edit-block-orig-price')?.value || '';
            block.discount = document.getElementById('edit-block-discount')?.value || '';
            block.strikethroughPrice = !!document.getElementById('edit-block-strikethrough-price')?.checked;
            block.subtitle = document.getElementById('edit-block-subtitle')?.value || '';
            block.desc = document.getElementById('edit-block-desc')?.value || '';
            block.features = document.getElementById('edit-block-features')?.value || '';
            block.buttonLabel = document.getElementById('edit-block-btn-label')?.value || 'BOOK THIS PACKAGE →';
            block.linkUrl = document.getElementById('edit-block-btn-link')?.value || '/contact/';
            block.buttonStyle = document.getElementById('edit-block-btn-style')?.value || 'gold';
            block.badge = document.getElementById('edit-block-badge')?.value || '';
            block.isFeatured = !!document.getElementById('edit-block-featured')?.checked;
            break;
        case 'countdown':
            block.kicker = document.getElementById('edit-block-kicker')?.value || '';
            block.title = document.getElementById('edit-block-title')?.value || 'OFFER CLOSES IN:';
            block.targetDate = document.getElementById('edit-block-target-date')?.value || '';
            block.note = document.getElementById('edit-block-note')?.value || '';
            break;
        case 'accordion':
            const rawAcc = document.getElementById('edit-block-accordion-items')?.value || '';
            const pairs = rawAcc.split(/\n\s*\n/).map(chunk => {
                const lines = chunk.trim().split('\n');
                let q = '';
                let a = '';
                lines.forEach(l => {
                    if (/^Q:\s*/i.test(l)) q = l.replace(/^Q:\s*/i, '').trim();
                    else if (/^A:\s*/i.test(l)) a = l.replace(/^A:\s*/i, '').trim();
                    else if (!q) q = l.trim();
                    else a += (a ? ' ' : '') + l.trim();
                });
                return { q, a };
            }).filter(p => p.q);
            if (pairs.length > 0) block.items = pairs;
            break;
        case 'features':
            const rawFeat = document.getElementById('edit-block-features-items')?.value || '';
            const parsedFeats = rawFeat.split('\n').map(line => {
                const parts = line.split('|').map(s => s.trim());
                if (parts.length >= 3) return { icon: parts[0], title: parts[1], desc: parts[2] };
                if (parts.length === 2) return { icon: '✦', title: parts[0], desc: parts[1] };
                if (parts.length === 1 && parts[0]) return { icon: '✦', title: parts[0], desc: '' };
                return null;
            }).filter(Boolean);
            if (parsedFeats.length > 0) block.items = parsedFeats;
            break;
        case 'button':
            block.label = document.getElementById('edit-block-label')?.value || '';
            block.linkUrl = document.getElementById('edit-block-link')?.value || '';
            block.style = document.getElementById('edit-block-style')?.value || 'solid';
            block.targetBlank = !!document.getElementById('edit-block-target')?.checked;
            break;
        case 'spacer':
            block.height = parseInt(document.getElementById('edit-block-height')?.value || '32', 10);
            block.line = document.getElementById('edit-block-line')?.value || 'none';
            break;
        case 'badge':
            block.text = document.getElementById('edit-block-text')?.value || '';
            block.color = document.getElementById('edit-block-color')?.value || 'crimson';
            break;
        case 'quote':
            block.text = document.getElementById('edit-block-text')?.value || '';
            block.author = document.getElementById('edit-block-author')?.value || '';
            break;
        case 'video':
            block.videoUrl = document.getElementById('edit-block-video')?.value || '';
            break;
    }

    savePageData();
    renderPage();
    closeAllModals();
};

// ── 9. Admin Studio Bar & Actions ─────────────────────────────────────────
function setupAdminControls() {
    const isAdmin = checkIsAdmin();
    const existingBar = document.getElementById('admin-builder-bar');
    if (existingBar) existingBar.remove();

    if (!isAdmin) return;

    const bar = document.createElement('div');
    bar.id = 'admin-builder-bar';
    bar.className = 'admin-builder-bar';
    bar.innerHTML = `
        <div class="admin-mode-pill">
            <span class="admin-pulse-dot"></span>
            <span>BUILDER MODE</span>
        </div>
        ${isUnsaved ? '<span class="admin-unsaved-badge" title="You have unsaved canvas edits">● Unsaved</span>' : '<span class="admin-saved-badge" title="All edits saved">✓ Saved</span>'}
        ${currentActivePreset ? `
            <div class="active-preset-pill" onclick="openSavePresetModal()" title="Click to view or edit preset details">
                <span>🔖</span>
                <span>PRESET: ${escapeHtml(currentActivePreset.title)}</span>
            </div>
        ` : ''}
        ${auth.currentUser ? `
            <div class="active-preset-pill" style="border-color:rgba(16,185,129,0.35); color:#10b981;" title="Connected to Firestore as ${escapeHtml(auth.currentUser.email || 'Admin')}">
                <span>☁️ Synced</span>
            </div>
        ` : `
            <button type="button" class="admin-bar-btn" onclick="document.getElementById('login-btn-header')?.click()" style="color:#cca353; border-color:rgba(204,163,83,0.4);" title="Sign in with Google to save directly to Firestore cloud">
                <span>☁️ Sign In (Cloud)</span>
            </button>
        `}
        <div class="admin-bar-divider"></div>
        <button type="button" class="admin-bar-btn" onclick="undo()" ${historyIndex <= 0 ? 'disabled' : ''} title="Undo (Ctrl+Z)">
            <span>↶ Undo</span>
        </button>
        <button type="button" class="admin-bar-btn" onclick="redo()" ${historyIndex >= historyStack.length - 1 ? 'disabled' : ''} title="Redo (Ctrl+Y)">
            <span>↷ Redo</span>
        </button>
        <button type="button" class="admin-bar-btn ${isPreviewMode ? 'btn-active' : ''}" id="btn-toggle-preview" onclick="toggleVisitorPreview()">
            <span>${isPreviewMode ? '✏️ Edit Mode' : '👁️ Preview'}</span>
        </button>
        ${isPreviewMode ? `
            <div class="device-viewport-group">
                <button type="button" class="device-btn ${previewViewport === 'desktop' ? 'is-active' : ''}" onclick="setPreviewViewport('desktop')" title="Desktop View">🖥️ Full</button>
                <button type="button" class="device-btn ${previewViewport === 'tablet' ? 'is-active' : ''}" onclick="setPreviewViewport('tablet')" title="Tablet View">📟 Tablet</button>
                <button type="button" class="device-btn ${previewViewport === 'mobile' ? 'is-active' : ''}" onclick="setPreviewViewport('mobile')" title="Mobile View">📱 Mobile</button>
            </div>
        ` : `
            <button type="button" class="admin-bar-btn" onclick="addNewRow()">
                <span>+ Add Row</span>
            </button>
        `}
        <button type="button" class="admin-bar-btn btn-primary" onclick="savePageData()">
            <span>💾 Save</span>
        </button>
        <button type="button" class="admin-bar-btn" onclick="openSavePresetModal()">
            <span>🔖 Save As Preset</span>
        </button>
        <button type="button" class="admin-bar-btn" onclick="openTemplatesModal()">
            <span>⚙️ Presets (${savedPresets.length})</span>
        </button>
        <button type="button" class="admin-bar-btn btn-banners" id="btn-manage-banners" onclick="openBannerManagerModal()" title="Manage Site Banners (Desktop, Mobile, Links & Slider)">
            <span>🖼️ Manage Banners</span>
        </button>
        <button type="button" class="admin-bar-btn" onclick="openJsonModal()">
            <span>⇄ JSON</span>
        </button>
        <button type="button" class="admin-bar-btn" onclick="clearEntirePage()" title="Wipe canvas clear">
            <span>🗑️</span>
        </button>
    `;
    document.body.appendChild(bar);
}

window.toggleVisitorPreview = function () {
    isPreviewMode = !isPreviewMode;
    if (!isPreviewMode) {
        setPreviewViewport('desktop');
    }
    renderPage();
    setupAdminControls();
    showToast(isPreviewMode ? 'Switched to visitor preview mode' : 'Switched to visual editor');
};

window.clearEntirePage = async function () {
    const confirmed = await window.showConfirmModal({
        title: "Clear Entire Canvas",
        message: "Are you sure you want to clear all rows on this page? All elements will be removed.",
        confirmText: "Clear Canvas",
        confirmVariant: "red"
    });
    if (!confirmed) return;
    pushHistoryState();
    pageData = [];
    savePageData();
    renderPage();
    showToast('Canvas cleared ✓');
};

// ── Preset Builder & Public URL Actions ──────────────────────────────────
window.openSavePresetModal = function () {
    // 1. Close Presets Manager modal so Save window never appears behind it
    const templatesModal = document.getElementById('templates-modal');
    if (templatesModal) templatesModal.classList.remove('is-open');

    const modal = document.getElementById('save-preset-modal');
    if (!modal) return;

    const titleInput = document.getElementById('preset-title-input');
    const descInput = document.getElementById('preset-desc-input');
    const defaultCheck = document.getElementById('preset-is-default-checkbox');
    const activeInfo = document.getElementById('save-modal-active-info');
    const activeTitle = document.getElementById('save-modal-active-title');
    const selectToUpdate = document.getElementById('select-preset-to-update');
    const btnUpdate = document.getElementById('btn-update-existing-preset');

    // Populate dropdown with existing presets
    if (selectToUpdate) {
        let opts = '<option value="">-- Choose Existing Preset to Overwrite/Update --</option>';
        savedPresets.forEach(p => {
            const isSel = currentActivePreset && currentActivePreset.id === p.id;
            opts += `<option value="${p.id}" ${isSel ? 'selected' : ''}>${escapeHtml(p.title)} (/promotion/${escapeHtml(p.slug)})</option>`;
        });
        selectToUpdate.innerHTML = opts;
    }

    if (currentActivePreset) {
        if (titleInput) titleInput.value = currentActivePreset.title || '';
        if (descInput) descInput.value = currentActivePreset.description || '';
        if (defaultCheck) defaultCheck.checked = !!currentActivePreset.isDefault;
        if (activeInfo) activeInfo.style.display = 'flex';
        if (activeTitle) activeTitle.textContent = currentActivePreset.title;
        if (btnUpdate) {
            btnUpdate.innerHTML = `<span>💾 Update "${escapeHtml(currentActivePreset.title)}"</span>`;
        }
    } else {
        if (titleInput) titleInput.value = '';
        if (descInput) descInput.value = '';
        if (defaultCheck) defaultCheck.checked = false;
        if (activeInfo) activeInfo.style.display = 'none';
        if (btnUpdate) {
            btnUpdate.innerHTML = `<span>💾 Update Selected Preset</span>`;
        }
    }

    window.updatePresetUrlPreview();
    modal.classList.add('is-open');
    if (titleInput) titleInput.focus();
};

window.onSelectPresetToUpdateChange = function () {
    const selectEl = document.getElementById('select-preset-to-update');
    const titleInput = document.getElementById('preset-title-input');
    const descInput = document.getElementById('preset-desc-input');
    const defaultCheck = document.getElementById('preset-is-default-checkbox');
    const btnUpdate = document.getElementById('btn-update-existing-preset');

    if (!selectEl) return;
    const selectedId = selectEl.value;
    const selectedPreset = savedPresets.find(p => p.id === selectedId);

    if (selectedPreset) {
        if (titleInput) titleInput.value = selectedPreset.title;
        if (descInput) descInput.value = selectedPreset.description || '';
        if (defaultCheck) defaultCheck.checked = !!selectedPreset.isDefault;
        if (btnUpdate) {
            btnUpdate.innerHTML = `<span>💾 Update "${escapeHtml(selectedPreset.title)}"</span>`;
        }
    } else {
        if (btnUpdate) {
            btnUpdate.innerHTML = `<span>💾 Update Existing Preset</span>`;
        }
    }
    window.updatePresetUrlPreview();
};

window.updatePresetUrlPreview = function () {
    const input = document.getElementById('preset-title-input');
    const slugEl = document.getElementById('preset-url-slug');
    const prefixEl = document.getElementById('preset-url-prefix');

    if (prefixEl) {
        prefixEl.textContent = window.location.origin + window.zhLocale.path('/promotion/');
    }

    if (slugEl) {
        const raw = input ? input.value : '';
        const slug = slugify(raw) || 'preset-title';
        slugEl.textContent = slug;
    }
};

window.createNewPresetFromCanvas = async function () {
    const titleInput = document.getElementById('preset-title-input');
    const descInput = document.getElementById('preset-desc-input');
    const defaultCheck = document.getElementById('preset-is-default-checkbox');

    const title = titleInput ? titleInput.value.trim() : '';
    if (!title) {
        window.showAlertModal({
            title: "Preset Title Required",
            message: "Please enter a preset title for your new build (e.g. Summer Special 2026).",
            variant: "amber"
        });
        if (titleInput) titleInput.focus();
        return;
    }

    let baseSlug = slugify(title);
    let finalSlug = baseSlug;
    let counter = 1;
    // Ensure new preset gets a unique slug
    while (savedPresets.some(p => p.slug === finalSlug)) {
        counter++;
        finalSlug = `${baseSlug}-${counter}`;
    }

    const desc = descInput ? descInput.value.trim() : '';
    const isDefault = defaultCheck ? !!defaultCheck.checked : false;

    if (isDefault) {
        savedPresets.forEach(p => p.isDefault = false);
    }

    const newPreset = {
        id: 'preset_' + Date.now(),
        title: title + (counter > 1 ? ` (${counter})` : ''),
        slug: finalSlug,
        description: desc,
        isDefault: isDefault,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pageData: JSON.parse(JSON.stringify(pageData))
    };

    savedPresets.unshift(newPreset);
    currentActivePreset = newPreset;

    const fullUrl = window.location.origin + window.zhLocale.path('/promotion/') + encodeURIComponent(finalSlug);
    try { navigator.clipboard.writeText(fullUrl); } catch (_) {}

    if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.zhLocale.path('/promotion/') + encodeURIComponent(finalSlug));
    }

    closeAllModals();
    setupAdminControls();

    try {
        await saveAllPresets(savedPresets);
        showToast(`Created preset "${newPreset.title}" & saved to Firestore! URL copied.`);
    } catch (err) {
        if (!auth.currentUser) {
            showToast(`Created preset "${newPreset.title}" locally! (Sign in to sync to Firestore cloud)`, 4500);
        } else {
            showToast(`Created preset locally (Firestore: ${err.code || err.message})`, 4500);
        }
    }
};

window.updateSelectedOrActivePreset = async function () {
    const selectEl = document.getElementById('select-preset-to-update');
    const titleInput = document.getElementById('preset-title-input');
    const descInput = document.getElementById('preset-desc-input');
    const defaultCheck = document.getElementById('preset-is-default-checkbox');

    let targetPreset = null;
    if (selectEl && selectEl.value) {
        targetPreset = savedPresets.find(p => p.id === selectEl.value);
    }
    if (!targetPreset && currentActivePreset) {
        targetPreset = savedPresets.find(p => p.id === currentActivePreset.id);
    }
    if (!targetPreset) {
        // Fallback: check if typed title matches any preset
        const typedTitle = titleInput ? titleInput.value.trim().toLowerCase() : '';
        if (typedTitle) {
            targetPreset = savedPresets.find(p => p.title.toLowerCase() === typedTitle || p.slug === slugify(typedTitle));
        }
    }

    if (!targetPreset) {
        window.showAlertModal({
            title: "Choose Existing Preset",
            message: "Please choose an existing preset to update from the dropdown, or click 'Save as New Preset' to create a new one.",
            variant: "amber"
        });
        if (selectEl) selectEl.focus();
        return;
    }

    const newTitle = titleInput ? titleInput.value.trim() : targetPreset.title;
    if (!newTitle) {
        window.showAlertModal({
            title: "Empty Preset Title",
            message: "Preset title cannot be empty.",
            variant: "amber"
        });
        return;
    }

    const desc = descInput ? descInput.value.trim() : (targetPreset.description || '');
    const isDefault = defaultCheck ? !!defaultCheck.checked : false;

    if (isDefault) {
        savedPresets.forEach(p => p.isDefault = false);
    }

    targetPreset.title = newTitle;
    targetPreset.slug = slugify(newTitle) || targetPreset.slug;
    targetPreset.description = desc;
    targetPreset.isDefault = isDefault;
    targetPreset.updatedAt = new Date().toISOString();
    targetPreset.pageData = JSON.parse(JSON.stringify(pageData));

    currentActivePreset = targetPreset;

    const fullUrl = window.location.origin + window.zhLocale.path('/promotion/') + encodeURIComponent(targetPreset.slug);
    try { navigator.clipboard.writeText(fullUrl); } catch (_) {}

    if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.zhLocale.path('/promotion/') + encodeURIComponent(targetPreset.slug));
    }

    closeAllModals();
    setupAdminControls();

    try {
        await saveAllPresets(savedPresets);
        showToast(`Updated preset "${targetPreset.title}" in Firestore! URL copied.`);
    } catch (err) {
        if (!auth.currentUser) {
            showToast(`Updated preset "${targetPreset.title}" locally! (Sign in to sync to Firestore cloud)`, 4500);
        } else {
            showToast(`Updated preset locally (Firestore: ${err.code || err.message})`, 4500);
        }
    }
};

// Backwards compatibility alias
window.saveCurrentBuildAsPreset = window.createNewPresetFromCanvas;

window.loadPresetIntoBuilder = async function (presetId) {
    const preset = savedPresets.find(p => p.id === presetId);
    if (!preset) return;

    const confirmed = await window.showConfirmModal({
        title: "Load Preset",
        message: `Load preset "${preset.title}" into the builder? This will replace the canvas with this preset's build.`,
        confirmText: "Load Preset",
        confirmVariant: "amber"
    });
    if (!confirmed) return;

    currentActivePreset = preset;
    pageData = JSON.parse(JSON.stringify(preset.pageData || []));
    requestedPresetMissing = null;

    if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.zhLocale.path('/promotion/') + encodeURIComponent(preset.slug));
    }

    savePageData(false);
    renderPage();
    setupAdminControls();
    closeAllModals();
    showToast(`Loaded preset "${preset.title}" into builder`);
};

window.copyPresetPublicUrl = function (slug) {
    const url = window.location.origin + window.zhLocale.path('/promotion/') + encodeURIComponent(slug);
    if (navigator.clipboard) {
        navigator.clipboard.writeText(url);
    }
    showToast(`Copied public URL: /promotion/${slug}`);
};

window.setPresetAsDefault = async function (presetId) {
    savedPresets.forEach(p => {
        p.isDefault = (p.id === presetId);
    });
    try {
        await saveAllPresets(savedPresets);
    } catch (_) {}
    renderCustomPresetsList();
    const p = savedPresets.find(x => x.id === presetId);
    showToast(`Preset "${p ? p.title : ''}" is now the default /promotion/ page.`);
};

window.deleteCustomPreset = async function (presetId) {
    const p = savedPresets.find(x => x.id === presetId);
    if (!p) return;
    const confirmed = await window.showConfirmModal({
        title: "Delete Preset",
        message: `Are you sure you want to delete preset "${p.title}"? Normal users will no longer be able to access /promotion/${p.slug}.`,
        confirmText: "Delete Preset",
        confirmVariant: "red"
    });
    if (!confirmed) return;

    savedPresets = savedPresets.filter(x => x.id !== presetId);
    try { localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(savedPresets)); } catch (_) {}

    if (currentActivePreset && currentActivePreset.id === presetId) {
        currentActivePreset = null;
    }

    renderCustomPresetsList();
    setupAdminControls();

    try {
        await Promise.all([
            deleteDoc(doc(db, 'promotions', p.slug)),
            deleteDoc(doc(db, 'promotions', p.id)),
            setDoc(doc(db, 'settings', 'promotion_presets'), {
                presets: savedPresets,
                updatedAt: new Date().toISOString()
            }, { merge: true })
        ]);
        showToast(`Deleted preset "${p.title}" from Firestore`);
    } catch (err) {
        console.warn("Could not delete preset from Firestore:", err);
        showToast(`Deleted preset "${p.title}" locally`);
    }
};

window.onPresetsSearchInput = function (e) {
    presetsSearchTerm = (e.target.value || '').toLowerCase().trim();
    renderCustomPresetsList();
};

window.duplicateCustomPreset = async function (presetId) {
    const preset = savedPresets.find(p => p.id === presetId);
    if (!preset) return;

    let baseSlug = slugify(preset.title) + '-copy';
    let finalSlug = baseSlug;
    let counter = 1;
    while (savedPresets.some(p => p.slug === finalSlug)) {
        counter++;
        finalSlug = `${baseSlug}-${counter}`;
    }

    const clone = {
        id: 'preset_' + Date.now(),
        title: preset.title + ' (Copy)',
        slug: finalSlug,
        description: preset.description || '',
        isDefault: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pageData: JSON.parse(JSON.stringify(preset.pageData || []))
    };

    savedPresets.unshift(clone);
    renderCustomPresetsList();
    setupAdminControls();

    try {
        await saveAllPresets(savedPresets);
        showToast(`Duplicated preset as "${clone.title}" ✓`);
    } catch (_) {
        showToast(`Duplicated preset locally ✓`);
    }
};

function renderCustomPresetsList() {
    const container = document.getElementById('custom-presets-list');
    const countBadge = document.getElementById('custom-presets-count');
    if (!container) return;

    const filtered = presetsSearchTerm
        ? savedPresets.filter(p => (p.title || '').toLowerCase().includes(presetsSearchTerm) || (p.slug || '').toLowerCase().includes(presetsSearchTerm) || (p.description || '').toLowerCase().includes(presetsSearchTerm))
        : savedPresets;

    if (countBadge) {
        countBadge.textContent = `${filtered.length} of ${savedPresets.length} Preset${savedPresets.length === 1 ? '' : 's'}`;
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:1.5rem 1rem; color:#888; font-size:0.75rem;">
                ${presetsSearchTerm ? `No presets match "${escapeHtml(presetsSearchTerm)}".` : 'No custom presets saved yet. Build a layout and click "+ Save As Preset" to create your first public promotion link.'}
            </div>
        `;
        return;
    }

    let html = '';
    filtered.forEach(p => {
        const isCurrent = currentActivePreset && currentActivePreset.id === p.id;
        const totalRows = (p.pageData || []).length;
        const totalBlocks = (p.pageData || []).reduce((acc, row) => acc + (row.columns || []).reduce((cAcc, col) => cAcc + (col.blocks || []).length, 0), 0);

        html += `
            <div class="custom-preset-card ${isCurrent ? 'is-active-card' : ''}">
                <div class="preset-card-top">
                    <div class="preset-card-title-line">
                        <h4 class="preset-card-title">${escapeHtml(p.title)}</h4>
                        ${p.isDefault ? '<span class="preset-status-tag tag-default">Default Main</span>' : ''}
                        ${isCurrent ? '<span class="preset-status-tag tag-active">Currently Loaded</span>' : ''}
                    </div>
                </div>

                <div class="preset-card-url">
                    <span>Public URL:</span>
                    <a href="/promotion/${encodeURIComponent(p.slug)}" target="_blank" title="Visit public page">/promotion/${escapeHtml(p.slug)}</a>
                </div>

                ${p.description ? `<p style="font-size:0.72rem; color:#666; margin:0.1rem 0;">${escapeHtml(p.description)}</p>` : ''}

                <div class="preset-card-meta">
                    <span>${totalRows} row${totalRows === 1 ? '' : 's'} • ${totalBlocks} element${totalBlocks === 1 ? '' : 's'}</span>
                    <span> • Updated ${new Date(p.updatedAt || Date.now()).toLocaleDateString(window.zhLocale.tag)}</span>
                </div>

                <div class="preset-card-actions">
                    <button type="button" class="preset-btn btn-load" onclick="loadPresetIntoBuilder('${p.id}')">⚡ Load in Builder</button>
                    <button type="button" class="preset-btn" onclick="duplicateCustomPreset('${p.id}')">⧉ Clone</button>
                    <button type="button" class="preset-btn" onclick="copyPresetPublicUrl('${p.slug}')">📋 Copy Link</button>
                    <a href="/promotion/${encodeURIComponent(p.slug)}" target="_blank" class="preset-btn">↗ View Public</a>
                    ${!p.isDefault ? `<button type="button" class="preset-btn" onclick="setPresetAsDefault('${p.id}')">★ Set as Default</button>` : ''}
                    <button type="button" class="preset-btn btn-delete" onclick="deleteCustomPreset('${p.id}')">🗑</button>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

window.openTemplatesModal = function () {
    renderCustomPresetsList();
    const modal = document.getElementById('templates-modal');
    if (modal) modal.classList.add('is-open');
};

window.applyPresetTemplate = async function (type) {
    const confirmed = await window.showConfirmModal({
        title: "Apply Preset Template",
        message: "Applying this preset will replace the current page content. Proceed?",
        confirmText: "Apply Template",
        confirmVariant: "amber"
    });
    if (!confirmed) return;

    if (type === 'default') {
        pageData = JSON.parse(JSON.stringify(DEFAULT_PAGE_DATA));
    } else if (type === 'split') {
        pageData = [
            {
                id: 'row_' + Date.now() + '_1',
                layout: '2-equal',
                spacing: 'none',
                bg: 'transparent',
                columns: [
                    {
                        id: 'col_1_1',
                        blocks: [
                            { id: 'b_1', type: 'badge', text: 'EXCLUSIVE OFFER', color: 'crimson', align: 'left' },
                            { id: 'b_2', type: 'title', text: 'HIGH-FASHION EDITORIAL', level: 'h1', align: 'left' },
                            { id: 'b_3', type: 'subtitle', text: 'SUMMER & AUTUMN COMMISSIONS', color: 'gold', align: 'left' },
                            { id: 'b_4', type: 'text', text: 'Experience private master-crafted photography with fine-art direction and international caliber lighting.', align: 'left' },
                            { id: 'b_5', type: 'button', label: 'BOOK PHOTOSHOOT', linkUrl: '/contact/', style: 'solid', align: 'left' }
                        ]
                    },
                    {
                        id: 'col_1_2',
                        blocks: [
                            { id: 'b_6', type: 'image', url: '/_images/beh/editorial.jpg', ratio: '4-5' }
                        ]
                    }
                ]
            }
        ];
    } else if (type === 'blank') {
        pageData = [];
    }

    currentActivePreset = null;
    savePageData();
    renderPage();
    setupAdminControls();
    closeAllModals();
};

// ── Firestore Loading & Cloud Synchronization ──────────────────────────────
async function loadPresetsFromFirestore() {
    if (!db) return;
    try {
        let loadedFromCloud = false;

        // Read concurrently but keep the existing merge order and independent fallbacks.
        const [settings, promotions] = await Promise.allSettled([
            getDoc(doc(db, 'settings', 'promotion_presets')),
            getDocs(collection(db, 'promotions'))
        ]);
        try {
            if (settings.status === 'rejected') throw settings.reason;
            const presetsSnap = settings.value;
            if (presetsSnap.exists() && Array.isArray(presetsSnap.data()?.presets) && presetsSnap.data().presets.length > 0) {
                const cloudPresets = presetsSnap.data().presets;
                const localMap = new Map(savedPresets.map(p => [p.slug, p]));
                cloudPresets.forEach(cp => {
                    if (cp && cp.slug) localMap.set(cp.slug, cp);
                });
                savedPresets = Array.from(localMap.values());
                loadedFromCloud = true;
            }
        } catch (e) {
            console.warn("Could not read settings/promotion_presets:", e);
        }

        // 2. Fetch /promotions collection documents
        try {
            if (promotions.status === 'rejected') throw promotions.reason;
            const collSnap = promotions.value;
            if (!collSnap.empty) {
                const localMap = new Map(savedPresets.map(p => [p.slug, p]));
                collSnap.forEach(snap => {
                    const data = snap.data();
                    if (data && data.slug && Array.isArray(data.pageData)) {
                        if (data.slug === 'default') {
                            if (!getRequestedPresetQuery()) {
                                const localRaw = localStorage.getItem(STORAGE_KEY);
                                if (!localRaw || !checkIsAdmin()) {
                                    pageData = JSON.parse(JSON.stringify(data.pageData));
                                }
                            }
                        } else {
                            localMap.set(data.slug, data);
                        }
                    }
                });
                savedPresets = Array.from(localMap.values());
                loadedFromCloud = true;
            }
        } catch (collErr) {
            console.warn("Could not list /promotions collection:", collErr);
        }

        // 3. If a specific preset slug was requested and not yet in savedPresets, fetch directly
        const reqQuery = getRequestedPresetQuery();
        if (reqQuery) {
            const slug = slugify(reqQuery);
            if (!savedPresets.some(p => p.slug === slug || p.id === reqQuery)) {
                try {
                    const directSnap = await getDoc(doc(db, 'promotions', slug));
                    if (directSnap.exists() && directSnap.data()?.pageData) {
                        const directData = directSnap.data();
                        savedPresets.push(directData);
                        loadedFromCloud = true;
                    }
                } catch (e) {}
            }
        }

        if (loadedFromCloud) {
            try { localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(savedPresets)); } catch (_) {}
            renderCustomPresetsList();
            setupAdminControls();
        }
    } catch (err) {
        console.warn("Could not load presets from Firestore:", err);
    }
}

window.openJsonModal = function () {
    const modal = document.getElementById('json-modal');
    const textarea = document.getElementById('json-data-textarea');
    if (modal && textarea) {
        textarea.value = JSON.stringify(pageData, null, 2);
        modal.classList.add('is-open');
    }
};

window.importJsonData = function () {
    const textarea = document.getElementById('json-data-textarea');
    if (!textarea) return;
    try {
        const parsed = JSON.parse(textarea.value);
        if (Array.isArray(parsed)) {
            pageData = parsed;
            savePageData();
            renderPage();
            closeAllModals();
            showToast('Page layout imported successfully!');
        } else {
            window.showAlertModal({
                title: "Invalid JSON",
                message: "Invalid JSON: Must be an array of row objects.",
                variant: "red"
            });
        }
    } catch (e) {
        window.showAlertModal({
            title: "Invalid JSON Format",
            message: "Invalid JSON format: " + e.message,
            variant: "red"
        });
    }
};

// ── 10. Move Element & Studio Photo Library Handlers ──────────────────────
window.openMoveBlockModal = function (colId, blockId) {
    currentMovingBlockInfo = { colId, blockId };
    const modal = document.getElementById('move-block-modal');
    const select = document.getElementById('move-target-select');
    if (!modal || !select) return;

    let opts = '';
    pageData.forEach((row, rIdx) => {
        const rowTitle = `Row ${rIdx + 1} (${row.layout || '1'})`;
        (row.columns || []).forEach((c, cIdx) => {
            const isCurrent = c.id === colId;
            opts += `<option value="${c.id}" ${isCurrent ? 'disabled' : ''}>${rowTitle} — Column ${cIdx + 1} ${isCurrent ? '(Current)' : ''}</option>`;
        });
    });

    select.innerHTML = opts;
    modal.classList.add('is-open');
};

window.executeMoveBlock = function () {
    if (!currentMovingBlockInfo || !currentMovingBlockInfo.colId || !currentMovingBlockInfo.blockId) return;
    const targetColId = document.getElementById('move-target-select')?.value;
    if (!targetColId || targetColId === currentMovingBlockInfo.colId) {
        closeAllModals();
        return;
    }

    const srcCol = findColById(currentMovingBlockInfo.colId);
    const destCol = findColById(targetColId);
    if (!srcCol || !destCol) return;

    const blockIdx = (srcCol.blocks || []).findIndex(b => b.id === currentMovingBlockInfo.blockId);
    if (blockIdx === -1) return;

    pushHistoryState();
    const [movedBlock] = srcCol.blocks.splice(blockIdx, 1);
    destCol.blocks = destCol.blocks || [];
    destCol.blocks.push(movedBlock);

    currentMovingBlockInfo = null;
    savePageData();
    renderPage();
    closeAllModals();
    showToast('Element relocated successfully ⇄');
};

// ==========================================================================
// 10. STUDIO PHOTO ARCHIVE — MASTER-DETAIL ALBUM & IMAGE PICKER ENGINE
// ==========================================================================
let cachedStudioPhotoSets = null;
let activeStudioSetId = 'all'; // 'all', 'all_archived', 'single_shots', or set id
let activeStudioArchiveFilter = 'all'; // 'all', 'active', 'archived'
let activeStudioSelectedUrl = null;
let activeStudioGridDensity = 'normal'; // 'compact', 'normal', 'large'
let activeStudioSearchQuery = '';

// Helper: resolve thumbnail size for studio picker with full-res fallback
const getStudioThumbnailUrl = (url, set = null) => {
    if (!url || typeof url !== 'string') return url || '';
    if (set && set.thumbUrls && set.thumbUrls[url]) {
        return set.thumbUrls[url];
    }
    if (cachedStudioPhotoSets) {
        for (let i = 0; i < cachedStudioPhotoSets.length; i++) {
            const s = cachedStudioPhotoSets[i];
            if (s.thumbUrls && s.thumbUrls[url]) {
                return s.thumbUrls[url];
            }
        }
    }
    if (url.endsWith('.webp') && !url.endsWith('_thumb.webp')) {
        return url.replace(/\.webp$/, '_thumb.webp');
    }
    return url;
};

window.openStudioGalleryModal = async function () {
    const modal = document.getElementById('studio-gallery-modal');
    if (!modal) return;

    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';

    // Reset search
    activeStudioSearchQuery = '';
    const searchInput = document.getElementById('studio-library-search');
    const clearBtn = document.getElementById('studio-search-clear-btn');
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.style.display = 'none';

    // Reset selection state
    activeStudioSelectedUrl = null;
    updateStudioFooterSelection();

    // Check if we already have complete cached data with archive flags and thumbnails
    const hasArchivedData = cachedStudioPhotoSets && cachedStudioPhotoSets.length > 0 && cachedStudioPhotoSets.some(s => 'isArchived' in s) && cachedStudioPhotoSets.some(s => 'thumbUrls' in s);
    if (hasArchivedData) {
        renderStudioLibraryUI();
        return;
    }

    // Show loading state in both panels
    const sidebarList = document.getElementById('studio-sets-list');
    const photosGrid = document.getElementById('studio-photos-grid');
    const statsText = document.getElementById('studio-stats-text');
    const currentMeta = document.getElementById('studio-current-set-meta');

    if (sidebarList) {
        sidebarList.innerHTML = `
            <div style="padding: 2.5rem 1rem; text-align: center; color: #7e8ba3; font-family: 'Inter', sans-serif;">
                <div style="font-size: 1.4rem; margin-bottom: 0.6rem; animation: spin 1s linear infinite; display: inline-block; color: var(--pub-gold, #c5a059);">✦</div>
                <p style="font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase;">Loading sets & archives…</p>
            </div>
        `;
    }
    if (photosGrid) {
        photosGrid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 4rem 1rem; text-align: center; color: #7e8ba3; font-family: 'Inter', sans-serif;">
                <div style="font-size: 1.8rem; margin-bottom: 0.8rem; animation: spin 1s linear infinite; display: inline-block; color: var(--pub-gold, #c5a059);">✦</div>
                <p style="font-size: 0.8rem; letter-spacing: 0.1em; text-transform: uppercase;">Loading studio photoshoot archive…</p>
            </div>
        `;
    }
    if (statsText) statsText.textContent = 'Connecting to studio database…';
    if (currentMeta) currentMeta.textContent = 'Loading imagery…';

    try {
        const [setsSnap, singleSnap, orderDoc] = await Promise.all([
            getDocs(collection(db, 'photo_sets')).catch(err => {
                console.warn('Could not fetch photo_sets for studio picker:', err);
                return { empty: true, forEach: () => {} };
            }),
            getDocs(collection(db, 'single_shots')).catch(err => {
                console.warn('Could not fetch single_shots for studio picker:', err);
                return { empty: true, forEach: () => {} };
            }),
            getDoc(doc(db, 'settings', 'single_shots_order')).catch(() => null)
        ]);

        const sets = [];

        // 1. Process Photoshoot Sets (including archived sets & photos)
        if (setsSnap && !setsSnap.empty) {
            setsSnap.forEach(docSnap => {
                const data = docSnap.data();
                const rawUrls = Array.isArray(data.urls) ? data.urls.filter(Boolean) : [];
                if (rawUrls.length === 0) return;

                const archivedUrlsList = Array.isArray(data.archivedUrls) ? data.archivedUrls : (Array.isArray(data.archived_photos) ? data.archived_photos : []);
                const archivedUrlsSet = new Set(archivedUrlsList);
                const allPhotosArchived = rawUrls.length > 0 && rawUrls.every(u => archivedUrlsSet.has(u));
                const isSetArchived = Boolean(data.archived === true || allPhotosArchived);

                // Show newest to oldest
                const orderedUrls = [...rawUrls].reverse();
                const name = data.categoryName || data.title || docSnap.id || 'Photoshoot Set';
                const model = data.modelName && data.modelName !== 'Unknown' && data.modelName !== 'Mixed' && data.modelName !== '/' ? data.modelName.trim() : '';
                const theme = data.theme || '';
                const date = data.date || '';

                const archivedCount = isSetArchived ? orderedUrls.length : orderedUrls.filter(u => archivedUrlsSet.has(u)).length;

                // Collect thumbnail maps and derive thumbnails for WebP when available
                const setThumbUrls = { ...(data.thumbUrls || {}) };
                orderedUrls.forEach(u => {
                    if (!setThumbUrls[u] && typeof u === 'string' && u.endsWith('.webp') && !u.endsWith('_thumb.webp')) {
                        setThumbUrls[u] = u.replace(/\.webp$/, '_thumb.webp');
                    }
                });

                const coverUrl = data.coverUrl || orderedUrls[0] || '';
                const coverThumbUrl = setThumbUrls[coverUrl] || (coverUrl && coverUrl.endsWith('.webp') && !coverUrl.endsWith('_thumb.webp') ? coverUrl.replace(/\.webp$/, '_thumb.webp') : coverUrl);

                sets.push({
                    id: docSnap.id,
                    name: name,
                    model: model,
                    theme: theme,
                    date: date,
                    urls: orderedUrls,
                    thumbUrls: setThumbUrls,
                    archivedUrls: archivedUrlsSet,
                    isArchived: isSetArchived,
                    archivedCount: archivedCount,
                    coverUrl: coverUrl,
                    coverThumbUrl: coverThumbUrl
                });
            });
        }

        // 2. Process Single Shots (including archived single shots)
        if (singleSnap && !singleSnap.empty) {
            const singleItems = [];
            const singleArchivedUrls = new Set();
            const singleThumbUrls = {};

            singleSnap.forEach(docSnap => {
                const d = docSnap.data();
                if (d.url) {
                    singleItems.push(d);
                    if (d.archived === true) {
                        singleArchivedUrls.add(d.url);
                    }
                    const thumb = d.thumbUrl || d.thumbnailUrl || (typeof d.url === 'string' && d.url.endsWith('.webp') && !d.url.endsWith('_thumb.webp') ? d.url.replace(/\.webp$/, '_thumb.webp') : null);
                    if (thumb) {
                        singleThumbUrls[d.url] = thumb;
                    }
                }
            });

            const customOrder = (orderDoc && orderDoc.exists() && Array.isArray(orderDoc.data().order)) ? orderDoc.data().order : [];
            const orderMap = new Map();
            customOrder.forEach((url, idx) => orderMap.set(url, idx));

            singleItems.sort((a, b) => {
                const idxA = orderMap.has(a.url) ? orderMap.get(a.url) : -1;
                const idxB = orderMap.has(b.url) ? orderMap.get(b.url) : -1;
                if (idxA !== idxB) {
                    if (idxA === -1) return -1;
                    if (idxB === -1) return 1;
                    return idxA - idxB;
                }
                return new Date(b.date || 0) - new Date(a.date || 0);
            });

            const singleUrls = singleItems.map(item => item.url).filter(Boolean);
            if (singleUrls.length > 0) {
                const firstUrl = singleUrls[0];
                const firstThumb = singleThumbUrls[firstUrl] || (firstUrl && firstUrl.endsWith('.webp') && !firstUrl.endsWith('_thumb.webp') ? firstUrl.replace(/\.webp$/, '_thumb.webp') : firstUrl);
                sets.unshift({
                    id: 'single_shots',
                    name: 'Single Shots',
                    model: 'Editorial Portraits',
                    theme: 'Mixed',
                    date: '',
                    urls: singleUrls,
                    thumbUrls: singleThumbUrls,
                    archivedUrls: singleArchivedUrls,
                    isArchived: false,
                    archivedCount: singleArchivedUrls.size,
                    coverUrl: firstUrl || '',
                    coverThumbUrl: firstThumb || ''
                });
            }
        }

        // Fallbacks if no database items
        if (sets.length === 0) {
            sets.push(
                {
                    id: 'fallback_editorial',
                    name: 'Vogue Paris Editorial',
                    model: 'Elena V.',
                    theme: 'Haute Couture',
                    date: '2026-08-14',
                    urls: [
                        'https://i.ibb.co/d4Vrdj32/image-2.webp',
                        'https://i.ibb.co/PsZXrKDf/image-0.webp',
                        'https://i.ibb.co/yByqsxc7/image-5.webp',
                        'https://i.ibb.co/TxT3LCYZ/image-1.webp'
                    ],
                    archivedUrls: new Set(),
                    isArchived: false,
                    archivedCount: 0,
                    coverUrl: 'https://i.ibb.co/d4Vrdj32/image-2.webp'
                },
                {
                    id: 'fallback_archived_noir',
                    name: 'Haute Couture Monochrome Noir (Archived)',
                    model: 'Anastasia S.',
                    theme: 'Monochrome Film',
                    date: '2026-07-22',
                    urls: [
                        'https://i.ibb.co/hx18J6x6/image-8.webp',
                        'https://i.ibb.co/CKCTtpm0/image-2.webp',
                        'https://i.ibb.co/2YvP0Ggx/image-4.webp',
                        'https://i.ibb.co/gZgCv2SK/image-10.webp'
                    ],
                    archivedUrls: new Set(['https://i.ibb.co/hx18J6x6/image-8.webp', 'https://i.ibb.co/CKCTtpm0/image-2.webp']),
                    isArchived: true,
                    archivedCount: 4,
                    coverUrl: 'https://i.ibb.co/hx18J6x6/image-8.webp'
                }
            );
        }

        cachedStudioPhotoSets = sets;
        // Default active set
        if (!activeStudioSetId) {
            activeStudioSetId = 'all';
        }
        renderStudioLibraryUI();
    } catch (err) {
        console.error('Failed to load studio photo sets:', err);
        if (photosGrid) {
            photosGrid.innerHTML = `<div style="grid-column:1 / -1; padding:3rem; text-align:center; color:#f87171; font-family:'Inter',sans-serif;">Error connecting to photo library.</div>`;
        }
    }
};

function renderStudioLibraryUI() {
    if (!cachedStudioPhotoSets) return;

    const realSets = cachedStudioPhotoSets.filter(s => s.id !== 'single_shots');
    const totalActiveSets = realSets.filter(s => !s.isArchived).length;
    const totalArchivedSets = realSets.filter(s => s.isArchived).length;
    const totalPhotos = cachedStudioPhotoSets.reduce((sum, s) => sum + (s.urls ? s.urls.length : 0), 0);

    const statsText = document.getElementById('studio-stats-text');
    if (statsText) {
        statsText.textContent = `${totalActiveSets} Active Sets • ${totalArchivedSets} Archived Sets • ${totalPhotos} Total Photos`;
    }

    renderStudioSidebar();
    renderStudioPhotosCanvas();
}

window.setStudioArchiveFilter = function (filter) {
    activeStudioArchiveFilter = filter || 'all';

    // Update active tab buttons
    document.querySelectorAll('.studio-filter-tab').forEach(tab => {
        tab.classList.toggle('active', tab.getAttribute('data-filter') === activeStudioArchiveFilter);
    });

    // Smart set switching when filter changes
    if (activeStudioArchiveFilter === 'archived') {
        const currentSet = cachedStudioPhotoSets?.find(s => s.id === activeStudioSetId);
        if (!currentSet || (!currentSet.isArchived && activeStudioSetId !== 'all_archived')) {
            const firstArchived = cachedStudioPhotoSets?.find(s => s.isArchived);
            activeStudioSetId = firstArchived ? firstArchived.id : 'all_archived';
        }
    } else if (activeStudioArchiveFilter === 'active') {
        const currentSet = cachedStudioPhotoSets?.find(s => s.id === activeStudioSetId);
        if (currentSet && currentSet.isArchived) {
            activeStudioSetId = 'all';
        }
    }

    renderStudioSidebar();
    renderStudioPhotosCanvas();
};

function getAllArchivedPhotos() {
    if (!cachedStudioPhotoSets) return [];
    const archivedPhotos = [];
    const seen = new Set();
    cachedStudioPhotoSets.forEach(set => {
        set.urls.forEach(url => {
            if (!url || seen.has(url)) return;
            const isArchived = set.isArchived || (set.archivedUrls && set.archivedUrls.has(url));
            if (isArchived) {
                seen.add(url);
                const thumbUrl = getStudioThumbnailUrl(url, set);
                archivedPhotos.push({
                    url: url,
                    thumbUrl: thumbUrl,
                    setName: set.name,
                    isArchived: true
                });
            }
        });
    });
    return archivedPhotos;
}

function renderStudioSidebar() {
    const list = document.getElementById('studio-sets-list');
    const countBadge = document.getElementById('studio-sidebar-set-count');
    if (!list || !cachedStudioPhotoSets) return;

    const query = activeStudioSearchQuery.toLowerCase();

    // Filter sets by search and archive tab
    const filteredSets = cachedStudioPhotoSets.filter(set => {
        // Tab filter
        if (activeStudioArchiveFilter === 'active' && set.isArchived) return false;
        if (activeStudioArchiveFilter === 'archived' && !set.isArchived && set.archivedCount === 0) return false;

        // Search query
        if (!query) return true;
        const matchesName = (set.name || '').toLowerCase().includes(query);
        const matchesModel = (set.model || '').toLowerCase().includes(query);
        const matchesTheme = (set.theme || '').toLowerCase().includes(query);
        return matchesName || matchesModel || matchesTheme;
    });

    const allArchivedPhotos = getAllArchivedPhotos();

    if (countBadge) {
        if (activeStudioArchiveFilter === 'archived') {
            countBadge.textContent = `${filteredSets.length} archived set${filteredSets.length === 1 ? '' : 's'}`;
        } else if (activeStudioArchiveFilter === 'active') {
            countBadge.textContent = `${filteredSets.length} active set${filteredSets.length === 1 ? '' : 's'}`;
        } else {
            countBadge.textContent = `${filteredSets.length} set${filteredSets.length === 1 ? '' : 's'}`;
        }
    }

    const totalPhotos = cachedStudioPhotoSets.reduce((acc, s) => acc + s.urls.length, 0);

    let html = '';

    // Quick entry items (shown if no restrictive search query)
    if (!query) {
        if (activeStudioArchiveFilter === 'all' || activeStudioArchiveFilter === 'active') {
            const isAllActive = activeStudioSetId === 'all';
            html += `
                <div class="studio-set-item ${isAllActive ? 'is-active' : ''}" onclick="window.selectStudioSet('all')">
                    <div class="studio-set-item-thumb icon-thumb">✦</div>
                    <div class="studio-set-item-info">
                        <div class="studio-set-item-title">All Studio Photos</div>
                        <div class="studio-set-item-sub">Continuous Portfolio Stream</div>
                    </div>
                    <span class="studio-set-item-badge">${totalPhotos}</span>
                </div>
            `;
        }

        // Show "All Archived Photos" vault item if archived photos exist
        if (allArchivedPhotos.length > 0 && (activeStudioArchiveFilter === 'all' || activeStudioArchiveFilter === 'archived')) {
            const isArchivedVaultActive = activeStudioSetId === 'all_archived';
            html += `
                <div class="studio-set-item ${isArchivedVaultActive ? 'is-active' : ''}" onclick="window.selectStudioSet('all_archived')">
                    <div class="studio-set-item-thumb icon-thumb" style="color:#fbbf24; background:rgba(217,119,6,0.12); border-color:rgba(245,158,11,0.35);">📦</div>
                    <div class="studio-set-item-info">
                        <div class="studio-set-item-title" style="${isArchivedVaultActive ? 'color:#fbbf24;' : ''}">All Archived Photos</div>
                        <div class="studio-set-item-sub">Vault Collection (${allArchivedPhotos.length} photos)</div>
                    </div>
                    <span class="studio-set-item-badge badge-archived">${allArchivedPhotos.length}</span>
                </div>
            `;
        }
    }

    if (filteredSets.length === 0) {
        html += `
            <div style="padding: 2.5rem 1rem; text-align: center; color: #7e8ba3; font-family: 'Inter', sans-serif; font-size: 0.72rem;">
                ${activeStudioArchiveFilter === 'archived' ? 'No archived photoshoot sets match this criteria.' : `No photoshoot sets match "${escapeHtml(activeStudioSearchQuery)}".`}
            </div>
        `;
    } else {
        filteredSets.forEach(set => {
            const isActive = activeStudioSetId === set.id;
            const displayName = (set.name && set.name.trim() !== '-' && set.name.trim() !== '') ? set.name : (set.model ? `Photoshoot • ${set.model}` : 'Editorial Set');
            const modelPart = set.model ? `Model: ${escapeHtml(set.model)}` : (set.theme ? escapeHtml(set.theme) : `${set.urls.length} photos`);
            const subtitle = set.isArchived ? `📦 Archived Set • ${modelPart}` : modelPart;

            const badgeHtml = set.isArchived
                ? `<span class="studio-set-item-badge badge-archived">ARCHIVED (${set.urls.length})</span>`
                : (set.archivedCount > 0
                    ? `<span class="studio-set-item-badge">${set.urls.length} (${set.archivedCount} 📦)</span>`
                    : `<span class="studio-set-item-badge">${set.urls.length}</span>`);

            const coverUrl = set.coverUrl || '/_images/theme_main.jpg';
            const coverThumb = set.coverThumbUrl || getStudioThumbnailUrl(coverUrl, set);
            const coverFallback = (coverThumb && coverThumb !== coverUrl)
                ? ` data-full-url="${escapeHtml(coverUrl)}" onerror="this.onerror=null;if(this.dataset.fullUrl)this.src=this.dataset.fullUrl;"`
                : '';

            html += `
                <div class="studio-set-item ${isActive ? 'is-active' : ''} ${set.isArchived ? 'is-archived-item' : ''}" onclick="window.selectStudioSet('${escapeHtml(set.id)}')">
                    <img src="${escapeHtml(coverThumb || coverUrl)}" alt="${escapeHtml(displayName)}" class="studio-set-item-thumb" loading="lazy"${coverFallback}>
                    <div class="studio-set-item-info">
                        <div class="studio-set-item-title">${escapeHtml(displayName)}</div>
                        <div class="studio-set-item-sub">${subtitle}</div>
                    </div>
                    ${badgeHtml}
                </div>
            `;
        });
    }

    list.innerHTML = html;
}

function renderStudioPhotosCanvas() {
    const grid = document.getElementById('studio-photos-grid');
    const titleEl = document.getElementById('studio-current-set-title');
    const metaEl = document.getElementById('studio-current-set-meta');
    if (!grid || !cachedStudioPhotoSets) return;

    // Apply grid density class
    grid.className = `studio-photos-grid ${activeStudioGridDensity === 'compact' ? 'density-compact' : (activeStudioGridDensity === 'large' ? 'density-large' : '')}`;

    let photosToDisplay = [];
    let currentSetName = 'All Studio Photos';
    let currentSetMeta = '';

    const query = activeStudioSearchQuery.toLowerCase();

    if (query) {
        // When searching, find matching photos across all sets (respecting archive filter)
        currentSetName = `Search: "${escapeHtml(activeStudioSearchQuery)}"`;
        cachedStudioPhotoSets.forEach(set => {
            if (activeStudioArchiveFilter === 'active' && set.isArchived) return;
            if (activeStudioArchiveFilter === 'archived' && !set.isArchived && set.archivedCount === 0) return;
            const matchesSet = (set.name || '').toLowerCase().includes(query) || (set.model || '').toLowerCase().includes(query) || (set.theme || '').toLowerCase().includes(query);
            set.urls.forEach(u => {
                const isPhotoArchived = set.isArchived || (set.archivedUrls && set.archivedUrls.has(u));
                if (activeStudioArchiveFilter === 'active' && isPhotoArchived) return;
                if (activeStudioArchiveFilter === 'archived' && !isPhotoArchived) return;
                if (matchesSet || u.toLowerCase().includes(query)) {
                    photosToDisplay.push({
                        url: u,
                        thumbUrl: getStudioThumbnailUrl(u, set),
                        setName: set.name,
                        isArchived: isPhotoArchived
                    });
                }
            });
        });
        currentSetMeta = `${photosToDisplay.length} matching photos found across sets`;
    } else if (activeStudioSetId === 'all_archived') {
        currentSetName = 'All Archived Imagery';
        photosToDisplay = getAllArchivedPhotos();
        currentSetMeta = `Archived Vault • ${photosToDisplay.length} Total Hidden & Archived Photographs`;
    } else if (activeStudioSetId === 'all') {
        currentSetName = 'All Studio Photos';
        cachedStudioPhotoSets.forEach(set => {
            if (activeStudioArchiveFilter === 'active' && set.isArchived) return;
            if (activeStudioArchiveFilter === 'archived' && !set.isArchived && set.archivedCount === 0) return;
            set.urls.forEach(u => {
                const isPhotoArchived = set.isArchived || (set.archivedUrls && set.archivedUrls.has(u));
                if (activeStudioArchiveFilter === 'active' && isPhotoArchived) return;
                if (activeStudioArchiveFilter === 'archived' && !isPhotoArchived) return;
                photosToDisplay.push({
                    url: u,
                    thumbUrl: getStudioThumbnailUrl(u, set),
                    setName: set.name,
                    isArchived: isPhotoArchived
                });
            });
        });
        currentSetMeta = `Studio Archive • ${photosToDisplay.length} High-Resolution Photographs`;
    } else {
        const found = cachedStudioPhotoSets.find(s => s.id === activeStudioSetId);
        if (found) {
            currentSetName = (found.name && found.name.trim() !== '-' && found.name.trim() !== '') ? found.name : (found.model ? `Photoshoot • ${found.model}` : 'Editorial Set');
            const modelPart = found.model ? `Model: ${found.model} • ` : '';
            const themePart = found.theme ? `Theme: ${found.theme} • ` : '';
            const archivePart = found.isArchived ? '📦 ARCHIVED SET • ' : '';

            found.urls.forEach(u => {
                const isPhotoArchived = found.isArchived || (found.archivedUrls && found.archivedUrls.has(u));
                if (activeStudioArchiveFilter === 'active' && isPhotoArchived) return;
                if (activeStudioArchiveFilter === 'archived' && !isPhotoArchived) return;
                photosToDisplay.push({
                    url: u,
                    thumbUrl: getStudioThumbnailUrl(u, found),
                    setName: found.name,
                    isArchived: isPhotoArchived
                });
            });

            currentSetMeta = `${archivePart}${modelPart}${themePart}${photosToDisplay.length} Photographs`;
        } else {
            currentSetName = 'Photoshoot Set';
            currentSetMeta = 'No photos available';
        }
    }

    if (titleEl) titleEl.textContent = currentSetName;
    if (metaEl) metaEl.textContent = currentSetMeta;

    if (photosToDisplay.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 4rem 1rem; text-align: center; color: #7e8ba3; font-family: 'Inter', sans-serif;">
                <p style="font-size: 0.85rem; margin-bottom: 0.5rem;">No photographs found in this collection.</p>
                <p style="font-size: 0.72rem; color: #64748b;">Try clearing your search query or selecting another set from the sidebar.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = photosToDisplay.map(({ url, thumbUrl, setName, isArchived }) => {
        const isSelected = activeStudioSelectedUrl === url;
        const displaySrc = thumbUrl || url;
        const fallbackAttr = (displaySrc !== url)
            ? ` data-full-url="${escapeHtml(url)}" onerror="this.onerror=null;if(this.dataset.fullUrl)this.src=this.dataset.fullUrl;"`
            : '';
        return `
            <div class="studio-photo-card ${isSelected ? 'is-selected' : ''} ${isArchived ? 'is-archived' : ''}"
                 data-photo-url="${escapeHtml(url)}"
                 data-photo-thumb="${escapeHtml(displaySrc)}"
                 data-photo-set="${escapeHtml(setName)}"
                 data-photo-archived="${isArchived ? 'true' : 'false'}"
                 onclick="window.chooseStudioPhoto('${escapeHtml(url)}', false)"
                 ondblclick="window.chooseStudioPhoto('${escapeHtml(url)}', true)">
                <img src="${escapeHtml(displaySrc)}" alt="${escapeHtml(setName)}" loading="lazy"${fallbackAttr}>
                ${isArchived ? '<div class="studio-photo-card-archived-tag">📦 ARCHIVED</div>' : ''}
                <div class="studio-photo-card-check">✓</div>
                <div class="studio-photo-hover-tag">${isArchived ? '📦 Archived • Double-click to apply' : 'Double-click to apply'}</div>
            </div>
        `;
    }).join('');
}

window.selectStudioSet = function (setId) {
    activeStudioSetId = setId;
    renderStudioSidebar();
    renderStudioPhotosCanvas();

    // On mobile, switch view to canvas
    const body = document.querySelector('.studio-picker-body');
    if (body) body.classList.add('view-canvas');
};

window.switchStudioMobileView = function (view) {
    const body = document.querySelector('.studio-picker-body');
    if (body) {
        if (view === 'sidebar') {
            body.classList.remove('view-canvas');
        } else {
            body.classList.add('view-canvas');
        }
    }
};

window.filterStudioLibrarySets = function (query) {
    activeStudioSearchQuery = query || '';
    const clearBtn = document.getElementById('studio-search-clear-btn');
    if (clearBtn) {
        clearBtn.style.display = activeStudioSearchQuery ? 'block' : 'none';
    }
    renderStudioSidebar();
    renderStudioPhotosCanvas();
};

window.clearStudioSearch = function () {
    const searchInput = document.getElementById('studio-library-search');
    if (searchInput) searchInput.value = '';
    window.filterStudioLibrarySets('');
};

window.setStudioGridDensity = function (density) {
    activeStudioGridDensity = density || 'normal';
    document.querySelectorAll('.studio-density-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-density') === activeStudioGridDensity);
    });
    const grid = document.getElementById('studio-photos-grid');
    if (grid) {
        grid.className = `studio-photos-grid ${activeStudioGridDensity === 'compact' ? 'density-compact' : (activeStudioGridDensity === 'large' ? 'density-large' : '')}`;
    }
};

window.chooseStudioPhoto = function (url, isDoubleClick = false) {
    activeStudioSelectedUrl = url;

    // Update active highlight on cards
    document.querySelectorAll('.studio-photo-card').forEach(card => {
        const cardUrl = card.getAttribute('data-photo-url');
        card.classList.toggle('is-selected', cardUrl === url);
    });

    updateStudioFooterSelection();

    if (isDoubleClick) {
        window.confirmStudioSelection();
    }
};

function updateStudioFooterSelection() {
    const previewContainer = document.getElementById('studio-selected-preview');
    const applyBtn = document.getElementById('studio-apply-selection-btn');
    if (!previewContainer) return;

    if (!activeStudioSelectedUrl) {
        previewContainer.innerHTML = `<span class="studio-no-selection-hint">Click a photo to select • Double-click to apply immediately</span>`;
        if (applyBtn) {
            applyBtn.disabled = true;
            applyBtn.style.opacity = '0.4';
            applyBtn.style.cursor = 'not-allowed';
        }
        return;
    }

    const card = document.querySelector(`.studio-photo-card[data-photo-url="${activeStudioSelectedUrl}"]`);
    const setName = card ? card.getAttribute('data-photo-set') : 'Studio Photo';
    const isArchived = card ? card.getAttribute('data-photo-archived') === 'true' : false;
    const cardThumb = card ? card.getAttribute('data-photo-thumb') : null;
    const previewSrc = cardThumb || getStudioThumbnailUrl(activeStudioSelectedUrl);
    const previewFallback = (previewSrc && previewSrc !== activeStudioSelectedUrl)
        ? ` data-full-url="${escapeHtml(activeStudioSelectedUrl)}" onerror="this.onerror=null;if(this.dataset.fullUrl)this.src=this.dataset.fullUrl;"`
        : '';

    previewContainer.innerHTML = `
        <img src="${escapeHtml(previewSrc || activeStudioSelectedUrl)}" alt="Selected preview" class="studio-selected-preview-img"${previewFallback}>
        <div class="studio-selected-preview-info">
            <div class="studio-selected-preview-title">
                Selected Photo from "${escapeHtml(setName)}"
                ${isArchived ? '<span style="color:#fbbf24; font-size:0.65rem; margin-left:0.35rem;">[📦 ARCHIVED]</span>' : ''}
            </div>
            <div class="studio-selected-preview-desc">Ready to apply to active element</div>
        </div>
    `;

    if (applyBtn) {
        applyBtn.disabled = false;
        applyBtn.style.opacity = '1';
        applyBtn.style.cursor = 'pointer';
    }
}

window.confirmStudioSelection = function () {
    if (!activeStudioSelectedUrl) return;
    const url = activeStudioSelectedUrl;

    if (activeBannerImageTarget) {
        updateBannerSetField(activeBannerImageTarget.id, activeBannerImageTarget.field, url);
        renderBannerSetsList();
        activeBannerImageTarget = null;
        window.closeStudioGalleryModal();
        showToast('Applied studio photo to banner ✓');
        return;
    }

    const heroUrlInput = document.getElementById('edit-block-hero-img');
    const urlInput = document.getElementById('edit-block-url');

    if (heroUrlInput) {
        heroUrlInput.value = url;
        const previewImg = document.querySelector('#block-settings-hero-img-preview img');
        if (previewImg) previewImg.src = url;
    }
    if (urlInput) {
        urlInput.value = url;
        const previewImg = document.querySelector('#block-settings-img-preview img');
        if (previewImg) previewImg.src = url;
    }

    if (currentEditingBlockId) {
        const block = findBlockById(currentEditingBlockId);
        if (block && block.type === 'image') {
            pushHistoryState();
            block.url = url;
            savePageData();
            renderPage();
        } else if (block && block.type === 'hero') {
            pushHistoryState();
            block.imageUrl = url;
            savePageData();
            renderPage();
        }
    }

    window.closeStudioGalleryModal();
    showToast('Applied studio image ✓');
};

window.selectStudioLibraryImage = function (url) {
    activeStudioSelectedUrl = url;
    window.confirmStudioSelection();
};

window.closeStudioGalleryModal = function () {
    const modal = document.getElementById('studio-gallery-modal');
    if (modal) modal.classList.remove('is-open');

    // Only restore body overflow if no other modal is open
    const openModals = document.querySelectorAll('.builder-modal-backdrop.is-open');
    if (openModals.length === 0) {
        document.body.style.overflow = '';
    }
};

window.handleModalImageUpload = function (event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const status = document.getElementById('upload-status-indicator');
    if (status) status.textContent = 'Processing local image...';

    const reader = new FileReader();
    reader.onload = (e) => {
        const dataUrl = e.target.result;
        activeStudioSelectedUrl = dataUrl;
        if (status) status.textContent = '';
        window.confirmStudioSelection();
        showToast('Local image uploaded and applied ✓');
    };
    reader.onerror = () => {
        if (status) status.textContent = 'Failed to load file';
        showToast('Failed to read image file');
    };
    reader.readAsDataURL(file);
};

// ── 11. Interactive Accordion & Countdown Handlers ────────────────────────
window.toggleAccordionItem = function (buttonEl) {
    const item = buttonEl.closest('.pub-accordion-item');
    if (!item) return;
    const isOpen = item.classList.contains('is-open');
    const parentAccordion = item.closest('.pub-accordion');
    if (parentAccordion) {
        parentAccordion.querySelectorAll('.pub-accordion-item').forEach(it => it.classList.remove('is-open'));
    }
    if (!isOpen) {
        item.classList.add('is-open');
    }
};

function updateAllCountdowns() {
    const countdownBoxes = document.querySelectorAll('.pub-countdown-block');
    if (!countdownBoxes.length) return;

    const now = Date.now();
    countdownBoxes.forEach(box => {
        const targetDateStr = box.getAttribute('data-target-date');
        if (!targetDateStr) return;

        const targetTime = new Date(targetDateStr).getTime();
        const diff = targetTime - now;

        const daysEl = box.querySelector('.cd-days');
        const hoursEl = box.querySelector('.cd-hours');
        const minsEl = box.querySelector('.cd-mins');
        const secsEl = box.querySelector('.cd-secs');

        if (diff <= 0) {
            if (daysEl) daysEl.textContent = '00';
            if (hoursEl) hoursEl.textContent = '00';
            if (minsEl) minsEl.textContent = '00';
            if (secsEl) secsEl.textContent = '00';
            return;
        }

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diff % (1000 * 60)) / 1000);

        if (daysEl) daysEl.textContent = String(days).padStart(2, '0');
        if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
        if (minsEl) minsEl.textContent = String(mins).padStart(2, '0');
        if (secsEl) secsEl.textContent = String(secs).padStart(2, '0');
    });
}
setInterval(() => { if (!document.hidden) updateAllCountdowns(); }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateAllCountdowns(); });

// ── 12. Modals Universal Handlers & Keyboard Shortcuts ───────────────────
window.closeAllModals = function () {
    document.querySelectorAll('.builder-modal-backdrop, .studio-picker-backdrop').forEach(m => {
        m.classList.remove('is-open');
    });
    document.body.style.overflow = '';
};

document.addEventListener('click', (e) => {
    if (e.target && e.target.classList) {
        if (e.target.classList.contains('studio-picker-backdrop')) {
            window.closeStudioGalleryModal();
            return;
        }
        if (e.target.classList.contains('builder-modal-backdrop')) {
            closeAllModals();
        }
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const studioModal = document.getElementById('studio-gallery-modal');
        if (studioModal && studioModal.classList.contains('is-open')) {
            window.closeStudioGalleryModal();
            return;
        }
        closeAllModals();
        return;
    }

    if (!checkIsAdmin()) return;

    const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
            e.preventDefault();
            window.redo();
        } else if (!isInput) {
            e.preventDefault();
            window.undo();
        }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (!isInput) {
            e.preventDefault();
            window.redo();
        }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        savePageData();
    }
});

// ── 11. Utilities ─────────────────────────────────────────────────────────
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function sanitizeUrl(url) {
    if (!url || typeof url !== 'string') return '#';
    const trimmed = url.trim();
    if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed, window.location.origin);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') {
            return trimmed;
        }
    } catch (_) {}
    return '#';
}

function getEmbedUrl(url) {
    if (!url) return '';
    if (url.includes('youtube.com/watch')) {
        const id = new URL(url).searchParams.get('v');
        return id ? `https://www.youtube.com/embed/${id}` : '';
    }
    if (url.includes('youtu.be/')) {
        const id = url.split('youtu.be/')[1]?.split('?')[0];
        return id ? `https://www.youtube.com/embed/${id}` : '';
    }
    if (url.includes('vimeo.com/')) {
        const id = url.split('vimeo.com/')[1]?.split('?')[0];
        return id ? `https://player.vimeo.com/video/${id}` : '';
    }
    return url;
}

let toastTimer = null;
function showToast(message) {
    let toast = document.getElementById('builder-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'builder-toast';
        toast.style.cssText = `
            position: fixed;
            bottom: 5.5rem;
            left: 50%;
            transform: translateX(-50%) translateY(20px);
            background: #111111;
            color: #ffffff;
            padding: 0.65rem 1.5rem;
            border-radius: 9999px;
            font-family: 'Inter', sans-serif;
            font-size: 0.75rem;
            font-weight: 700;
            letter-spacing: 0.08em;
            box-shadow: 0 8px 30px rgba(0,0,0,0.3);
            border: 1px solid rgba(197, 160, 89, 0.4);
            z-index: 100001;
            opacity: 0;
            visibility: hidden;
            transition: all 0.25s ease;
        `;
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = '1';
    toast.style.visibility = 'visible';
    toast.style.transform = 'translateX(-50%) translateY(0)';

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.visibility = 'hidden';
        toast.style.transform = 'translateX(-50%) translateY(20px)';
    }, 2800);
}

// ==========================================================================
// 13. Site Banners Manager (Multiple Sets, Desktop & Mobile, Sliding Carousel, Links)
// ==========================================================================

let activeBannerSets = [];
let bannerAutoScrollSpeed = 6000;
let activeBannerImageTarget = null;

async function loadBannerSets() {
    // 1. Try reading from localStorage for 0ms initial load
    let loadedFromStorageOrCloud = false;
    try {
        const raw = localStorage.getItem('zhukov_site_banners');
        if (raw !== null) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                activeBannerSets = parsed;
                loadedFromStorageOrCloud = true;
            }
        }
        const rawSpeed = localStorage.getItem('zhukov_site_banner_speed');
        if (rawSpeed !== null) {
            bannerAutoScrollSpeed = parseInt(rawSpeed, 10) || 6000;
        }
    } catch (_) { }

    // 2. Fetch from Firestore doc(db, 'settings', 'site_banners')
    try {
        const snap = await getDoc(doc(db, 'settings', 'site_banners'));
        if (snap.exists() && Array.isArray(snap.data()?.banners)) {
            activeBannerSets = snap.data().banners;
            loadedFromStorageOrCloud = true;
            if (typeof snap.data()?.autoScrollInterval === 'number') {
                bannerAutoScrollSpeed = snap.data().autoScrollInterval;
            }
            localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
            localStorage.setItem('zhukov_site_banner_speed', String(bannerAutoScrollSpeed));
        }
    } catch (err) {
        console.warn("Could not load banners from Firestore, using local:", err);
    }

    // Default starter banner set ONLY if never initialized in storage or cloud
    if (!loadedFromStorageOrCloud && (!activeBannerSets || activeBannerSets.length === 0)) {
        activeBannerSets = [
            {
                id: 'banner_' + Date.now(),
                title: 'Editorial Showcase Banner',
                desktopUrl: '/_images/theme_main.jpg',
                mobileUrl: '',
                linkEnabled: true,
                linkUrl: '/promotion/',
                openInNewTab: false,
                altText: 'Stanislav Zhukov Photography Promotion',
                active: true,
                createdAt: new Date().toISOString()
            }
        ];
    }
}

let cachedBannerPhotoSets = null;

async function loadStudioPhotoSetsForBanners() {
    if (cachedBannerPhotoSets && cachedBannerPhotoSets.length > 0) {
        return cachedBannerPhotoSets;
    }
    try {
        const [snap, singleSnap, orderDoc] = await Promise.all([
            getDocs(collection(db, 'photo_sets')).catch(err => {
                console.warn("Could not fetch photo_sets for banner target selector:", err);
                return null;
            }),
            getDocs(collection(db, 'single_shots')).catch(err => {
                console.warn("Could not fetch single_shots for banner target selector:", err);
                return null;
            }),
            getDoc(doc(db, 'settings', 'single_shots_order')).catch(() => null)
        ]);

        const sets = [];

        // 1. Add Single Shots gallery set
        if (singleSnap && !singleSnap.empty) {
            const singlePhotos = [];
            let latestDate = '';
            singleSnap.forEach(dSnap => {
                const d = dSnap.data();
                if (d.url) {
                    singlePhotos.push(d.url);
                    if (d.date && (!latestDate || d.date > latestDate)) {
                        latestDate = d.date;
                    }
                }
            });

            if (singlePhotos.length > 0) {
                const singleName = (orderDoc && orderDoc.exists() && (orderDoc.data().categoryName || orderDoc.data().name))
                    ? (orderDoc.data().categoryName || orderDoc.data().name)
                    : 'Single Shots';
                const customOrder = (orderDoc && orderDoc.exists() && Array.isArray(orderDoc.data().order)) ? orderDoc.data().order : [];
                const cover = customOrder[0] || singlePhotos[0] || '';

                sets.push({
                    id: 'single-shots',
                    name: singleName,
                    model: 'Mixed Models',
                    date: latestDate || '',
                    photoCount: singlePhotos.length,
                    coverUrl: cover,
                    isArchived: false,
                    isSingleShots: true
                });
            }
        }

        // 2. Add Photoshoot Sets
        if (snap && !snap.empty) {
            snap.forEach(docSnap => {
                const d = docSnap.data();
                const urls = Array.isArray(d.urls) ? d.urls.filter(Boolean) : [];
                const name = d.categoryName || d.title || docSnap.id || 'Photoshoot Set';
                const model = d.modelName && d.modelName !== 'Unknown' && d.modelName !== 'Mixed' && d.modelName !== '/' ? d.modelName.trim() : '';
                const date = d.date || '';
                const cover = urls.length > 0 ? urls[urls.length - 1] : '';

                // Check if set is archived: either marked archived: true or all photos archived
                const archivedUrlsList = Array.isArray(d.archivedUrls) ? d.archivedUrls : (Array.isArray(d.archived_photos) ? d.archived_photos : []);
                const isArchived = Boolean(d.archived === true || (urls.length > 0 && urls.every(u => archivedUrlsList.includes(u))));

                sets.push({
                    id: docSnap.id,
                    name: name,
                    model: model,
                    date: date,
                    photoCount: urls.length,
                    coverUrl: cover,
                    isArchived: isArchived
                });
            });
        }

        // Sort: single-shots at top, then newest to oldest
        sets.sort((a, b) => {
            if (a.isSingleShots) return -1;
            if (b.isSingleShots) return 1;
            return (b.date || '').localeCompare(a.date || '') || a.name.localeCompare(b.name);
        });

        cachedBannerPhotoSets = sets;
        return sets;
    } catch (e) {
        console.warn("Error loading studio photo sets for banners:", e);
        return [];
    }
}

function getBannerVisibilityBadge(b) {
    if (!b.visibilityScope || b.visibilityScope === 'all') return '🌐 All Pages';
    const p = Array.isArray(b.targetPages) ? b.targetPages : [];
    if (p.length === 0) return '⚠️ No Pages Selected';
    if (p.length === 5 && (!b.galleriesScope || b.galleriesScope === 'all')) return '🌐 All Pages';
    let label = `${p.length} Page${p.length > 1 ? 's' : ''}`;
    if (p.includes('photoshoots')) {
        if (b.galleriesScope === 'specific') {
            const g = Array.isArray(b.targetGalleries) ? b.targetGalleries : [];
            label += ` (${g.length} galler${g.length === 1 ? 'y' : 'ies'})`;
        }
    }
    return `🎯 ${label}`;
}

// ── Schedule & Time Window Helpers (strictly UTC+0) ──
function parseUtcDateTime(str) {
    if (!str || typeof str !== 'string' || !str.trim()) return null;
    const clean = str.trim();
    const utcStr = clean.endsWith('Z') ? clean : (clean.includes('T') ? (clean.length === 16 ? clean + ':00Z' : clean + 'Z') : clean + 'T00:00:00Z');
    const t = Date.parse(utcStr);
    return isNaN(t) ? null : t;
}

function getUtcFormattedNow() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function formatUtcDisplay(str) {
    if (!str) return '';
    const ms = parseUtcDateTime(str);
    if (!ms) return str;
    const d = new Date(ms);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function getNowUtcInputString(offsetMinutes = 0) {
    const d = new Date(Date.now() + offsetMinutes * 60 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function getTomorrowZeroUtcInputString() {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T00:00`;
}

function getEndOfMonthUtcInputString() {
    const d = new Date();
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const lastDay = new Date(Date.UTC(year, month + 1, 0, 23, 59, 0));
    const pad = (n) => String(n).padStart(2, '0');
    return `${lastDay.getUTCFullYear()}-${pad(lastDay.getUTCMonth() + 1)}-${pad(lastDay.getUTCDate())}T23:59`;
}

function getBannerScheduleStatus(b) {
    if (!b || !b.scheduleEnabled) {
        return {
            status: 'always',
            badgeHtml: '● Always Visible',
            badgeClass: 'is-always',
            summaryText: 'Active continuously without time cutoff'
        };
    }

    const nowMs = Date.now();
    const startMs = parseUtcDateTime(b.scheduleStart);
    const endMs = parseUtcDateTime(b.scheduleEnd);

    if (startMs !== null && nowMs < startMs) {
        const diffHours = Math.round((startMs - nowMs) / (1000 * 60 * 60));
        const timeText = diffHours < 48 ? `in ${diffHours}h` : `in ${Math.round(diffHours / 24)}d`;
        return {
            status: 'upcoming',
            badgeHtml: `⏳ Upcoming (${timeText})`,
            badgeClass: 'is-upcoming',
            summaryText: `Starts on ${formatUtcDisplay(b.scheduleStart)}`
        };
    }

    if (endMs !== null && nowMs > endMs) {
        return {
            status: 'expired',
            badgeHtml: '⛔ Expired',
            badgeClass: 'is-expired',
            summaryText: `Expired on ${formatUtcDisplay(b.scheduleEnd)} (Hidden from site)`
        };
    }

    if (endMs !== null) {
        const remainingHours = Math.round((endMs - nowMs) / (1000 * 60 * 60));
        const timeText = remainingHours < 48 ? `${remainingHours}h remaining` : `${Math.round(remainingHours / 24)}d remaining`;
        return {
            status: 'active',
            badgeHtml: `🟢 Active (${timeText})`,
            badgeClass: 'is-active-window',
            summaryText: `Runs until ${formatUtcDisplay(b.scheduleEnd)}`
        };
    }

    return {
        status: 'active',
        badgeHtml: '🟢 Active (Open-Ended)',
        badgeClass: 'is-active-window',
        summaryText: b.scheduleStart ? `Started on ${formatUtcDisplay(b.scheduleStart)} (Runs indefinitely)` : 'Active now'
    };
}


function renderPhotoSetsGridHtml(banner) {
    if (!cachedBannerPhotoSets || cachedBannerPhotoSets.length === 0) {
        return `
            <div style="grid-column: 1/-1; text-align:center; padding:1.2rem; color:#888; font-size:0.72rem;">
                No photoshoot galleries found in database.
            </div>
        `;
    }
    const targetGalleries = Array.isArray(banner.targetGalleries) ? banner.targetGalleries : [];

    return cachedBannerPhotoSets.map(s => {
        const isChecked = targetGalleries.includes(s.id) || (s.id === 'single-shots' && targetGalleries.includes('single_shots'));
        const searchText = `${s.name} ${s.model || ''} ${s.isArchived ? 'archived' : ''}`.trim();
        return `
            <label class="banner-gallery-checkbox-card ${isChecked ? 'is-checked' : ''} ${s.isArchived ? 'is-archived-card' : ''}" data-banner-id="${banner.id}" data-gallery-id="${escapeHtml(s.id)}" data-search-text="${escapeHtml(searchText)}" title="${escapeHtml(s.name)} (${s.photoCount} photos)${s.isArchived ? ' [Archived Set]' : ''}">
                <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleBannerTargetGallery('${banner.id}', '${s.id}', this.checked)">
                ${s.coverUrl ? `<img class="gallery-card-thumb" src="${escapeHtml(s.coverUrl)}" alt="Cover" loading="lazy">` : `<div class="gallery-card-icon">${s.isSingleShots ? '🖼️' : '📷'}</div>`}
                <div class="gallery-card-info">
                    <div class="gallery-card-title-row">
                        <span class="gallery-card-name">${escapeHtml(s.name)}</span>
                        ${s.isArchived ? `<span class="gallery-archived-badge" title="This photoshoot set is archived in the vault">📦 Archived</span>` : ''}
                    </div>
                    <span class="gallery-card-sub">${escapeHtml(s.model ? `${s.model} • ` : '')}${s.photoCount} Photos</span>
                </div>
            </label>
        `;
    }).join('');
}

window.openBannerManagerModal = async function () {
    const templatesModal = document.getElementById('templates-modal');
    if (templatesModal) templatesModal.classList.remove('is-open');

    await Promise.all([loadBannerSets(), loadStudioPhotoSetsForBanners()]);
    renderBannerSetsList();

    const speedSelect = document.getElementById('banner-auto-scroll-speed');
    if (speedSelect) {
        speedSelect.value = String(bannerAutoScrollSpeed);
    }

    const modal = document.getElementById('banner-manager-modal');
    if (modal) {
        modal.classList.add('is-open');
        document.body.style.overflow = 'hidden';
    }
};

window.renderBannerSetsList = function () {
    const container = document.getElementById('banner-sets-list-container');
    const countBadge = document.getElementById('banner-sets-count-badge');
    if (!container) return;

    if (countBadge) {
        countBadge.textContent = `${activeBannerSets.length} Banner Set${activeBannerSets.length === 1 ? '' : 's'}`;
    }

    if (activeBannerSets.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:2rem 1rem; color:#888; font-size:0.8rem;">
                No banner sets configured yet. Click "+ Add Banner Set" to upload your first desktop &amp; mobile site banner.
            </div>
        `;
        return;
    }

    let html = '';
    activeBannerSets.forEach((b, idx) => {
        const isActive = b.active !== false;

        // Ensure defaults for page targeting
        if (!b.visibilityScope) b.visibilityScope = 'all';
        if (!Array.isArray(b.targetPages) || b.targetPages.length === 0) {
            b.targetPages = ['home', 'promotion', 'photoshoots', 'about', 'contact'];
        }
        if (!b.galleriesScope) b.galleriesScope = 'all';
        if (!Array.isArray(b.targetGalleries)) {
            b.targetGalleries = ['main_catalog'];
        }

        // Schedule defaults
        if (typeof b.scheduleEnabled !== 'boolean') b.scheduleEnabled = false;
        if (typeof b.scheduleStart !== 'string') b.scheduleStart = '';
        if (typeof b.scheduleEnd !== 'string') b.scheduleEnd = '';
        const scheduleStatus = getBannerScheduleStatus(b);
        const currentUtcFormatted = getUtcFormattedNow();

        const isSpecific = b.visibilityScope === 'specific';
        const hasPhotoshootsChecked = b.targetPages.includes('photoshoots');
        const isWhichGalleries = b.galleriesScope === 'specific';
        const selectedGalleriesCount = b.targetGalleries.filter(g => g !== 'single_shots').length;
        const totalGalleriesAvailable = (cachedBannerPhotoSets || []).length + 1; // +1 for main_catalog

        html += `
            <div class="banner-set-card ${!isActive ? 'is-inactive' : ''}" data-banner-id="${escapeHtml(b.id)}">
                <!-- Header: Set number, title, active toggle, reorder, delete -->
                <div class="banner-set-header">
                    <div class="banner-set-title-group">
                        <span class="banner-set-badge">SET #${idx + 1}</span>
                        ${b.scheduleEnabled ? `<span class="banner-schedule-status-badge ${scheduleStatus.badgeClass}" style="margin-left:0.35rem; font-size:0.6rem; padding:0.15rem 0.45rem;">${scheduleStatus.badgeHtml}</span>` : ''}
                        <input type="text" class="banner-set-title-input" value="${escapeHtml(b.title || `Promotion Banner Set ${idx + 1}`)}" placeholder="Banner Set Title..." oninput="updateBannerSetField('${b.id}', 'title', this.value)" title="Click to rename banner set">
                    </div>
                    <div class="banner-set-header-actions">
                        <button type="button" class="banner-btn-icon ${isActive ? 'is-active-toggle' : 'is-inactive-toggle'}" onclick="toggleBannerSetActive('${b.id}')" title="Toggle active status on site">
                            ${isActive ? '● Active' : '○ Paused'}
                        </button>
                        ${idx > 0 ? `<button type="button" class="banner-btn-icon" onclick="moveBannerSet('${b.id}', -1)" title="Move up in slide sequence">▲ Up</button>` : ''}
                        ${idx < activeBannerSets.length - 1 ? `<button type="button" class="banner-btn-icon" onclick="moveBannerSet('${b.id}', 1)" title="Move down in slide sequence">▼ Down</button>` : ''}
                        <div class="banner-delete-action-wrap" id="delete-action-wrap-${escapeHtml(b.id)}">
                            <button type="button" class="banner-btn-icon btn-delete-set" onclick="requestDeleteBannerSet('${escapeHtml(b.id)}', event)" title="Delete this entire banner set">
                                🗑️ Delete Set
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 2-Column: Desktop Banner & Mobile Banner -->
                <div class="banner-images-grid">
                    <!-- Column 1: Desktop Banner -->
                    <div class="banner-image-col">
                        <div class="banner-image-col-header">
                            <span class="banner-image-col-title">🖥️ Desktop Banner (Widescreen)</span>
                            <span style="font-size:0.65rem; color:#888;">> 768px</span>
                        </div>
                        <div class="banner-preview-box" id="preview-desktop-${b.id}">
                            ${b.desktopUrl ? `
                                <img src="${escapeHtml(b.desktopUrl)}" alt="Desktop Banner Preview" onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\\'banner-preview-empty\\'>⚠️ Image failed to load</div>';">
                            ` : `
                                <div class="banner-preview-empty">
                                    No Desktop Image Uploaded<br>
                                    <span style="font-size:0.64rem; color:#aaa;">Recommend: 1920×400 - 2560×500 px</span>
                                </div>
                            `}
                        </div>
                        <div class="banner-img-actions-row">
                            <label class="pub-btn style-solid" style="cursor:pointer;" title="Upload local image from computer">
                                <span>📤 Upload Local</span>
                                <input type="file" accept="image/*" style="display:none;" onchange="handleBannerFileUpload('${b.id}', 'desktopUrl', event)">
                            </label>
                            <button type="button" class="pub-btn style-outline" onclick="openStudioForBanner('${b.id}', 'desktopUrl')" title="Select from studio archive library">
                                <span>🖼️ Studio Library</span>
                            </button>
                            ${b.desktopUrl ? `
                                <button type="button" class="pub-btn style-outline" style="color:#ef4444; border-color:rgba(239,68,68,0.3);" onclick="clearBannerImage('${b.id}', 'desktopUrl')" title="Remove this image">
                                    <span>✕ Clear</span>
                                </button>
                            ` : ''}
                        </div>
                        <div class="banner-url-input-wrap">
                            <input type="text" class="builder-input" value="${escapeHtml(b.desktopUrl || '')}" placeholder="Paste image URL (https://... or /_images/...)" oninput="updateBannerSetField('${b.id}', 'desktopUrl', this.value); refreshBannerPreview('${b.id}', 'desktopUrl', this.value);" style="font-size:0.72rem; padding:0.35rem 0.6rem;">
                        </div>
                    </div>

                    <!-- Column 2: Mobile Banner -->
                    <div class="banner-image-col">
                        <div class="banner-image-col-header">
                            <span class="banner-image-col-title">📱 Mobile Banner (Phone)</span>
                            <span style="font-size:0.65rem; color:#888;">≤ 768px</span>
                        </div>
                        <div class="banner-preview-box" id="preview-mobile-${b.id}">
                            ${b.mobileUrl ? `
                                <img src="${escapeHtml(b.mobileUrl)}" alt="Mobile Banner Preview" onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\\'banner-preview-empty\\'>⚠️ Image failed to load</div>';">
                            ` : `
                                <div class="banner-preview-empty">
                                    No Mobile Image<br>
                                    <span style="font-size:0.64rem; color:#aaa;">(Optional — Desktop banner displays as fallback)</span>
                                </div>
                            `}
                        </div>
                        <div class="banner-img-actions-row">
                            <label class="pub-btn style-solid" style="cursor:pointer;" title="Upload mobile-optimized image">
                                <span>📤 Upload Local</span>
                                <input type="file" accept="image/*" style="display:none;" onchange="handleBannerFileUpload('${b.id}', 'mobileUrl', event)">
                            </label>
                            <button type="button" class="pub-btn style-outline" onclick="openStudioForBanner('${b.id}', 'mobileUrl')" title="Select from studio archive library">
                                <span>🖼️ Studio Library</span>
                            </button>
                            ${b.mobileUrl ? `
                                <button type="button" class="pub-btn style-outline" style="color:#ef4444; border-color:rgba(239,68,68,0.3);" onclick="clearBannerImage('${b.id}', 'mobileUrl')" title="Remove mobile image">
                                    <span>✕ Clear</span>
                                </button>
                            ` : ''}
                        </div>
                        <div class="banner-url-input-wrap">
                            <input type="text" class="builder-input" value="${escapeHtml(b.mobileUrl || '')}" placeholder="Paste mobile image URL (optional)" oninput="updateBannerSetField('${b.id}', 'mobileUrl', this.value); refreshBannerPreview('${b.id}', 'mobileUrl', this.value);" style="font-size:0.72rem; padding:0.35rem 0.6rem;">
                        </div>
                    </div>
                </div>

                <!-- Link Destination Box -->
                <div class="banner-link-settings-box">
                    <label class="banner-link-toggle-label">
                        <input type="checkbox" ${b.linkEnabled ? 'checked' : ''} onchange="updateBannerSetField('${b.id}', 'linkEnabled', this.checked); renderBannerSetsList();">
                        <span>🔗 Make this banner clickable (link to destination page)</span>
                    </label>

                    ${b.linkEnabled ? `
                        <div class="banner-link-details">
                            <div style="display:flex; gap:0.5rem; align-items:center;">
                                <input type="text" class="builder-input" value="${escapeHtml(b.linkUrl || '')}" placeholder="Destination URL (e.g. /promotion/ or /photoshoots/ or https://...)" oninput="updateBannerSetField('${b.id}', 'linkUrl', this.value)" style="font-size:0.76rem; padding:0.4rem 0.65rem;">
                                <label style="display:flex; align-items:center; gap:0.35rem; font-size:0.7rem; color:#666; white-space:nowrap; cursor:pointer;" title="Open in new browser tab">
                                    <input type="checkbox" ${b.openInNewTab ? 'checked' : ''} onchange="updateBannerSetField('${b.id}', 'openInNewTab', this.checked)">
                                    <span>New Tab</span>
                                </label>
                            </div>
                            <div class="banner-link-quick-presets">
                                <span style="font-size:0.65rem; color:#888; align-self:center;">Quick links:</span>
                                <button type="button" class="banner-link-preset-chip" onclick="applyBannerLinkPreset('${b.id}', '/promotion/')">/promotion/</button>
                                <button type="button" class="banner-link-preset-chip" onclick="applyBannerLinkPreset('${b.id}', '/photoshoots/')">/photoshoots/</button>
                                <button type="button" class="banner-link-preset-chip" onclick="applyBannerLinkPreset('${b.id}', '/contact/')">/contact/</button>
                                <button type="button" class="banner-link-preset-chip" onclick="applyBannerLinkPreset('${b.id}', '/about/')">/about/</button>
                                <button type="button" class="banner-link-preset-chip" onclick="applyBannerLinkPreset('${b.id}', '/mood-dash/')">/mood-dash/</button>
                            </div>
                        </div>
                    ` : `
                        <div style="font-size:0.7rem; color:#888; margin-top:0.35rem; font-family:'Inter', sans-serif;">
                            This banner is display-only. Visitors clicking it will not be redirected.
                        </div>
                    `}
                </div>

                <!-- Page Visibility & Targeting Settings -->
                <div class="banner-visibility-settings-box">
                    <div class="banner-visibility-header">
                        <span class="banner-visibility-title">👁️ Page Visibility &amp; Targeting</span>
                        <span class="banner-visibility-badge">${getBannerVisibilityBadge(b)}</span>
                    </div>

                    <!-- Scope Toggle: All Pages vs Specific Pages -->
                    <div class="banner-scope-toggle-row">
                        <label class="banner-scope-radio-label ${!isSpecific ? 'is-selected' : ''}">
                            <input type="radio" name="visibilityScope_${b.id}" value="all" ${!isSpecific ? 'checked' : ''} onchange="setBannerVisibilityScope('${b.id}', 'all')">
                            <span>🌐 All Pages</span>
                        </label>
                        <label class="banner-scope-radio-label ${isSpecific ? 'is-selected' : ''}">
                            <input type="radio" name="visibilityScope_${b.id}" value="specific" ${isSpecific ? 'checked' : ''} onchange="setBannerVisibilityScope('${b.id}', 'specific')">
                            <span>🎯 Choose Specific Pages</span>
                        </label>
                    </div>

                    ${isSpecific ? `
                        <div class="banner-pages-checklist-wrap">
                            <div class="banner-pages-checklist-title">Select which pages this promotion banner will appear on:</div>
                            <div class="banner-pages-checklist">
                                <label class="banner-page-check-item ${b.targetPages.includes('home') ? 'is-checked' : ''}">
                                    <input type="checkbox" ${b.targetPages.includes('home') ? 'checked' : ''} onchange="toggleBannerTargetPage('${b.id}', 'home', this.checked)">
                                    <span class="page-name">🏠 Home Page</span>
                                    <span class="page-url">/</span>
                                </label>
                                <label class="banner-page-check-item ${b.targetPages.includes('promotion') ? 'is-checked' : ''}">
                                    <input type="checkbox" ${b.targetPages.includes('promotion') ? 'checked' : ''} onchange="toggleBannerTargetPage('${b.id}', 'promotion', this.checked)">
                                    <span class="page-name">✦ Promotions Page</span>
                                    <span class="page-url">/promotion/</span>
                                </label>
                                <label class="banner-page-check-item ${b.targetPages.includes('photoshoots') ? 'is-checked' : ''}">
                                    <input type="checkbox" ${b.targetPages.includes('photoshoots') ? 'checked' : ''} onchange="toggleBannerTargetPage('${b.id}', 'photoshoots', this.checked)">
                                    <span class="page-name">📷 Galleries &amp; Photoshoots</span>
                                    <span class="page-url">/photoshoots/</span>
                                </label>
                                <label class="banner-page-check-item ${b.targetPages.includes('about') ? 'is-checked' : ''}">
                                    <input type="checkbox" ${b.targetPages.includes('about') ? 'checked' : ''} onchange="toggleBannerTargetPage('${b.id}', 'about', this.checked)">
                                    <span class="page-name">👤 About Me</span>
                                    <span class="page-url">/about/</span>
                                </label>
                                <label class="banner-page-check-item ${b.targetPages.includes('contact') ? 'is-checked' : ''}">
                                    <input type="checkbox" ${b.targetPages.includes('contact') ? 'checked' : ''} onchange="toggleBannerTargetPage('${b.id}', 'contact', this.checked)">
                                    <span class="page-name">✉️ Contact &amp; Booking</span>
                                    <span class="page-url">/contact/</span>
                                </label>
                            </div>

                            ${hasPhotoshootsChecked ? `
                                <!-- Galleries Sub-Selector (All Galleries vs Which Galleries) -->
                                <div class="banner-galleries-subselector">
                                    <div class="banner-galleries-subselector-header">
                                        <span class="subselector-title">GALLERY DISPLAY SCOPE:</span>
                                        <div class="banner-galleries-scope-radios">
                                            <label class="galleries-scope-radio ${!isWhichGalleries ? 'is-active' : ''}">
                                                <input type="radio" name="galleriesScope_${b.id}" value="all" ${!isWhichGalleries ? 'checked' : ''} onchange="setBannerGalleriesScope('${b.id}', 'all')">
                                                <span>All Galleries</span>
                                            </label>
                                            <label class="galleries-scope-radio ${isWhichGalleries ? 'is-active' : ''}">
                                                <input type="radio" name="galleriesScope_${b.id}" value="specific" ${isWhichGalleries ? 'checked' : ''} onchange="setBannerGalleriesScope('${b.id}', 'specific')">
                                                <span>Choose Which Galleries</span>
                                            </label>
                                        </div>
                                    </div>

                                    ${isWhichGalleries ? `
                                        <div class="banner-specific-galleries-panel">
                                            <!-- Quick Actions & Search Bar -->
                                            <div class="banner-galleries-toolbar">
                                                <div class="galleries-toolbar-left">
                                                    <button type="button" class="galleries-tool-btn" onclick="selectAllGalleriesForBanner('${b.id}')">✓ Select All</button>
                                                    <button type="button" class="galleries-tool-btn" onclick="clearAllGalleriesForBanner('${b.id}')">✕ Clear All</button>
                                                    <span class="galleries-selected-count" id="galleries-count-${b.id}">${selectedGalleriesCount} of ${totalGalleriesAvailable} selected</span>
                                                </div>
                                                <div class="galleries-toolbar-right">
                                                    <input type="text" class="galleries-search-input" placeholder="🔍 Search galleries or models..." oninput="filterGalleriesGrid('${b.id}', this.value)">
                                                </div>
                                            </div>

                                            <!-- Main Catalog Checkbox -->
                                            <div class="banner-main-catalog-check">
                                                <label class="banner-gallery-checkbox-card is-main-catalog ${b.targetGalleries.includes('main_catalog') ? 'is-checked' : ''}" data-banner-id="${b.id}" data-gallery-id="main_catalog" data-search-text="main photoshoots catalog overview" title="Main Photoshoots Overview Catalog (/photoshoots/)">
                                                    <input type="checkbox" ${b.targetGalleries.includes('main_catalog') ? 'checked' : ''} onchange="toggleBannerTargetGallery('${b.id}', 'main_catalog', this.checked)">
                                                    <div class="gallery-card-icon">📂</div>
                                                    <div class="gallery-card-info">
                                                        <span class="gallery-card-name">Main Photoshoots Overview Catalog</span>
                                                        <span class="gallery-card-sub">/photoshoots/ (Main Grid &amp; Category View)</span>
                                                    </div>
                                                </label>
                                            </div>

                                            <!-- Dynamic Grid of Photoshoot Sets -->
                                            <div class="banner-photo-sets-grid" id="banner-photo-sets-grid-${b.id}">
                                                ${renderPhotoSetsGridHtml(b)}
                                            </div>
                                        </div>
                                    ` : `
                                        <div class="banner-galleries-all-notice">
                                            ✓ Visible on main photoshoots catalog and every photoshoot gallery.
                                        </div>
                                    `}
                                </div>
                            ` : ''}
                        </div>
                    ` : ''}
                </div>

                <!-- Schedule & Time Window Settings (UTC+0) -->
                <div class="banner-schedule-settings-box">
                    <div class="banner-schedule-header">
                        <div class="banner-schedule-header-left">
                            <span class="banner-schedule-title">📅 Time Period &amp; Scheduling</span>
                            <span class="banner-utc-pill" title="Time reference is strictly +0 UTC">UTC+0</span>
                        </div>
                        <div class="banner-schedule-status-badge ${scheduleStatus.badgeClass}">
                            ${scheduleStatus.badgeHtml}
                        </div>
                    </div>

                    <!-- Mode Selection: Always Visible vs Scheduled Window -->
                    <div class="banner-scope-toggle-row">
                        <label class="banner-scope-radio-label ${!b.scheduleEnabled ? 'is-selected' : ''}">
                            <input type="radio" name="scheduleEnabled_${b.id}" value="always" ${!b.scheduleEnabled ? 'checked' : ''} onchange="setBannerScheduleMode('${b.id}', false)">
                            <span>♾️ Always Visible (No Expiration)</span>
                        </label>
                        <label class="banner-scope-radio-label ${b.scheduleEnabled ? 'is-selected' : ''}">
                            <input type="radio" name="scheduleEnabled_${b.id}" value="scheduled" ${b.scheduleEnabled ? 'checked' : ''} onchange="setBannerScheduleMode('${b.id}', true)">
                            <span>⏱️ Specific Time Window (UTC)</span>
                        </label>
                    </div>

                    ${b.scheduleEnabled ? `
                        <div class="banner-schedule-fields-wrap">
                            <div class="banner-schedule-info-row">
                                <span class="banner-clock-indicator">🕒 Current UTC: <strong>${currentUtcFormatted}</strong></span>
                                <span class="banner-schedule-helper-text">${scheduleStatus.summaryText}</span>
                            </div>

                            <div class="banner-schedule-inputs-grid">
                                <!-- Start Date & Time (UTC) -->
                                <div class="banner-schedule-field-col">
                                    <div class="banner-schedule-field-label">
                                        <span>▶ Start Date &amp; Time (UTC)</span>
                                        ${b.scheduleStart ? `<button type="button" class="banner-time-clear-btn" onclick="applyBannerSchedulePreset('${b.id}', 'clearStart')">Clear</button>` : ''}
                                    </div>
                                    <input type="datetime-local" class="builder-input banner-time-input" value="${escapeHtml(b.scheduleStart || '')}" onchange="updateBannerScheduleField('${b.id}', 'scheduleStart', this.value)">
                                    <div class="banner-schedule-presets-row">
                                        <span class="banner-preset-hint">Set to:</span>
                                        <button type="button" class="banner-link-preset-chip" onclick="applyBannerSchedulePreset('${b.id}', 'startNow')">Now</button>
                                        <button type="button" class="banner-link-preset-chip" onclick="applyBannerSchedulePreset('${b.id}', 'startTomorrow')">Tomorrow 00:00</button>
                                    </div>
                                </div>

                                <!-- End Date & Time (UTC) -->
                                <div class="banner-schedule-field-col">
                                    <div class="banner-schedule-field-label">
                                        <span>⏹ End Date &amp; Time (UTC)</span>
                                        ${b.scheduleEnd ? `<button type="button" class="banner-time-clear-btn" onclick="applyBannerSchedulePreset('${b.id}', 'clearEnd')">Clear</button>` : ''}
                                    </div>
                                    <input type="datetime-local" class="builder-input banner-time-input" value="${escapeHtml(b.scheduleEnd || '')}" onchange="updateBannerScheduleField('${b.id}', 'scheduleEnd', this.value)">
                                    <div class="banner-schedule-presets-row">
                                        <span class="banner-preset-hint">Quick end:</span>
                                        <button type="button" class="banner-link-preset-chip" onclick="applyBannerSchedulePreset('${b.id}', 'plus24h')">+24 Hours</button>
                                        <button type="button" class="banner-link-preset-chip" onclick="applyBannerSchedulePreset('${b.id}', 'plus7d')">+7 Days</button>
                                        <button type="button" class="banner-link-preset-chip" onclick="applyBannerSchedulePreset('${b.id}', 'endOfMonth')">End of Month</button>
                                    </div>
                                </div>
                            </div>

                            <div class="banner-schedule-note">
                                💡 Leave <strong>Start</strong> empty to begin immediately. Leave <strong>End</strong> empty to run indefinitely until paused or removed. All timestamps reference universal <strong>+0 UTC</strong>.
                            </div>
                        </div>
                    ` : `
                        <div style="font-size:0.7rem; color:#888; margin-top:0.35rem; font-family:'Inter', sans-serif;">
                            This banner is set to display continuously while active with no scheduled start or expiration cutoff.
                        </div>
                    `}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
};

window.addNewBannerSet = function () {
    const newSet = {
        id: 'banner_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        title: `Promotion Banner Set ${activeBannerSets.length + 1}`,
        desktopUrl: '',
        mobileUrl: '',
        linkEnabled: true,
        linkUrl: '/promotion/',
        openInNewTab: false,
        altText: 'Promotional Banner',
        active: true,
        visibilityScope: 'all',
        targetPages: ['home', 'promotion', 'photoshoots', 'about', 'contact'],
        galleriesScope: 'all',
        targetGalleries: ['main_catalog'],
        scheduleEnabled: false,
        scheduleStart: '',
        scheduleEnd: '',
        createdAt: new Date().toISOString()
    };
    activeBannerSets.push(newSet);
    renderBannerSetsList();

    // Scroll to bottom of list
    const container = document.getElementById('banner-sets-list-container');
    if (container) {
        setTimeout(() => { container.scrollTop = container.scrollHeight; }, 50);
    }
    showToast('+ Added new banner set');
};

window.requestDeleteBannerSet = async function (id, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    const idx = activeBannerSets.findIndex(b => b.id === id);
    const title = idx !== -1 ? (activeBannerSets[idx].title || `Banner Set #${idx + 1}`) : 'Banner Set';

    const confirmed = await window.showConfirmModal({
        title: "Delete Banner Set",
        message: `Are you sure you want to permanently delete "${title}"? This cannot be undone.`,
        confirmText: "Delete Set",
        confirmVariant: "red"
    });
    if (!confirmed) return;
    executeDeleteBannerSet(id, event);
};

window.cancelDeleteBannerSet = function (id, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    const wrap = document.getElementById(`delete-action-wrap-${id}`);
    if (!wrap) return;
    if (wrap._deleteTimeout) clearTimeout(wrap._deleteTimeout);
    wrap.innerHTML = `
        <button type="button" class="banner-btn-icon btn-delete-set" onclick="requestDeleteBannerSet('${id}', event)" title="Delete this entire banner set">
            🗑️ Delete Set
        </button>
    `;
};

window.executeDeleteBannerSet = async function (id, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    const idx = activeBannerSets.findIndex(b => b.id === id);
    if (idx === -1) return;

    const removed = activeBannerSets[idx];
    const title = removed.title || `Banner Set #${idx + 1}`;

    // 1. Remove from in-memory active sets
    activeBannerSets.splice(idx, 1);

    // 2. Persist immediately to localStorage
    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
        localStorage.setItem('zhukov_site_banner_speed', String(bannerAutoScrollSpeed));
    } catch (_) { }

    // 3. Immediately update live carousel across current page
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    } else if (window.updateSiteBannerSlots) {
        window.updateSiteBannerSlots();
    }

    // 4. Re-render list in modal
    renderBannerSetsList();

    // 5. Cloud sync to Firestore in background
    try {
        setDoc(doc(db, 'settings', 'site_banners'), {
            banners: activeBannerSets,
            bannersJson: JSON.stringify(activeBannerSets),
            autoScrollInterval: bannerAutoScrollSpeed,
            updatedAt: new Date().toISOString(),
            updatedBy: auth.currentUser?.email || (checkIsAdmin() ? 'admin' : 'unknown')
        }, { merge: true }).catch(err => {
            console.warn("Could not sync deletion to Firestore in background:", err);
        });
    } catch (_) { }

    showToast(`🗑️ Deleted "${title}"`);
};

window.deleteBannerSet = function (id, event) {
    window.requestDeleteBannerSet(id, event);
};

window.moveBannerSet = function (id, direction) {
    const idx = activeBannerSets.findIndex(b => b.id === id);
    if (idx === -1) return;

    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= activeBannerSets.length) return;

    const item = activeBannerSets.splice(idx, 1)[0];
    activeBannerSets.splice(targetIdx, 0, item);

    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }

    renderBannerSetsList();
};

window.toggleBannerSetActive = function (id) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;

    b.active = b.active === false ? true : false;

    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }

    renderBannerSetsList();
    showToast(b.active ? 'Banner set enabled' : 'Banner set paused');
};

window.updateBannerSetField = function (id, field, value) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;

    b[field] = value;
};

window.applyBannerLinkPreset = function (id, url) {
    updateBannerSetField(id, 'linkUrl', url);
    renderBannerSetsList();
};

window.setBannerVisibilityScope = function (id, scope) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;
    b.visibilityScope = scope;
    if (scope === 'specific' && (!Array.isArray(b.targetPages) || b.targetPages.length === 0)) {
        b.targetPages = ['home', 'promotion', 'photoshoots', 'about', 'contact'];
    }
    renderBannerSetsList();
};

window.toggleBannerTargetPage = function (id, pageKey, isChecked) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;
    if (!Array.isArray(b.targetPages)) b.targetPages = [];
    if (isChecked) {
        if (!b.targetPages.includes(pageKey)) b.targetPages.push(pageKey);
    } else {
        b.targetPages = b.targetPages.filter(p => p !== pageKey);
    }
    renderBannerSetsList();
};

window.setBannerGalleriesScope = function (id, scope) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;
    b.galleriesScope = scope;
    if (scope === 'specific' && (!Array.isArray(b.targetGalleries) || b.targetGalleries.length === 0)) {
        b.targetGalleries = ['main_catalog'];
    }
    renderBannerSetsList();
};

window.toggleBannerTargetGallery = function (id, galleryId, isChecked) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;
    if (!Array.isArray(b.targetGalleries)) b.targetGalleries = [];
    if (isChecked) {
        if (!b.targetGalleries.includes(galleryId)) b.targetGalleries.push(galleryId);
        if (galleryId === 'single-shots' && !b.targetGalleries.includes('single_shots')) {
            b.targetGalleries.push('single_shots');
        }
    } else {
        b.targetGalleries = b.targetGalleries.filter(g => g !== galleryId && !(galleryId === 'single-shots' && g === 'single_shots'));
    }

    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }

    // Direct DOM update for snappy responsiveness
    const card = document.querySelector(`.banner-gallery-checkbox-card[data-banner-id="${id}"][data-gallery-id="${galleryId}"]`);
    if (card) {
        card.classList.toggle('is-checked', isChecked);
        const input = card.querySelector('input[type="checkbox"]');
        if (input) input.checked = isChecked;
    }
    const countEl = document.getElementById(`galleries-count-${id}`);
    if (countEl) {
        const total = (cachedBannerPhotoSets || []).length + 1;
        const uniqueCount = b.targetGalleries.filter(g => g !== 'single_shots').length;
        countEl.textContent = `${uniqueCount} of ${total} selected`;
    }
};

window.selectAllGalleriesForBanner = function (id) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;
    const all = ['main_catalog'];
    if (Array.isArray(cachedBannerPhotoSets)) {
        cachedBannerPhotoSets.forEach(s => {
            all.push(s.id);
            if (s.id === 'single-shots') all.push('single_shots');
        });
    }
    b.targetGalleries = all;
    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }
    renderBannerSetsList();
};

window.clearAllGalleriesForBanner = function (id) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;
    b.targetGalleries = [];
    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }
    renderBannerSetsList();
};

window.setBannerScheduleMode = function (id, isScheduled) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;

    b.scheduleEnabled = isScheduled;
    if (isScheduled && !b.scheduleStart) {
        b.scheduleStart = getNowUtcInputString(0);
    }

    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }
    renderBannerSetsList();
    showToast(isScheduled ? 'Enabled scheduled window (UTC+0)' : 'Set to always visible');
};

window.updateBannerScheduleField = function (id, field, value) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;

    b[field] = (value || '').trim();

    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }
    renderBannerSetsList();
};

window.applyBannerSchedulePreset = function (id, preset) {
    const b = activeBannerSets.find(item => item.id === id);
    if (!b) return;

    if (preset === 'startNow') {
        b.scheduleStart = getNowUtcInputString(0);
    } else if (preset === 'startTomorrow') {
        b.scheduleStart = getTomorrowZeroUtcInputString();
    } else if (preset === 'clearStart') {
        b.scheduleStart = '';
    } else if (preset === 'plus24h') {
        b.scheduleEnd = getNowUtcInputString(24 * 60);
    } else if (preset === 'plus7d') {
        b.scheduleEnd = getNowUtcInputString(7 * 24 * 60);
    } else if (preset === 'endOfMonth') {
        b.scheduleEnd = getEndOfMonthUtcInputString();
    } else if (preset === 'clearEnd') {
        b.scheduleEnd = '';
    }

    try {
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
    } catch (_) { }
    if (window.updateSiteBanners) {
        window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
    }
    renderBannerSetsList();
    showToast('Updated schedule preset');
};

window.filterGalleriesGrid = function (id, query) {
    const grid = document.getElementById(`banner-photo-sets-grid-${id}`);
    if (!grid) return;
    const q = (query || '').toLowerCase().trim();
    grid.querySelectorAll('.banner-gallery-checkbox-card').forEach(card => {
        const text = (card.getAttribute('data-search-text') || '').toLowerCase();
        card.style.display = (!q || text.includes(q)) ? 'flex' : 'none';
    });
};

window.refreshBannerPreview = function (id, field, url) {
    const boxId = field === 'desktopUrl' ? `preview-desktop-${id}` : `preview-mobile-${id}`;
    const box = document.getElementById(boxId);
    if (!box) return;

    if (url && url.trim()) {
        box.innerHTML = `<img src="${escapeHtml(url.trim())}" alt="Banner Preview" onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\\'banner-preview-empty\\'>⚠️ Image failed to load</div>';">`;
    } else {
        box.innerHTML = field === 'desktopUrl'
            ? `<div class="banner-preview-empty">No Desktop Image Uploaded<br><span style="font-size:0.64rem; color:#aaa;">Recommend: 1920×400 - 2560×500 px</span></div>`
            : `<div class="banner-preview-empty">No Mobile Image<br><span style="font-size:0.64rem; color:#aaa;">(Optional — Desktop banner displays as fallback)</span></div>`;
    }
};

window.clearBannerImage = function (id, field) {
    updateBannerSetField(id, field, '');
    renderBannerSetsList();
    showToast(`Cleared ${field === 'desktopUrl' ? 'desktop' : 'mobile'} image`);
};

window.openStudioForBanner = function (id, field) {
    activeBannerImageTarget = { id, field };
    window.openStudioGalleryModal();
};

// Save uploaded banner image into an archived photo set called PROMO_BANNERS in Firestore
async function saveBannerToArchivedPromoSet(imageUrl) {
    if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('http')) return;

    try {
        let targetDocRef = null;
        let existingUrls = [];
        let existingData = {};

        // 1. Check if a set named PROMO_BANNERS already exists in photo_sets
        const allSetsSnap = await getDocs(collection(db, 'photo_sets')).catch(err => {
            console.warn("Could not query photo_sets for PROMO_BANNERS:", err);
            return null;
        });

        if (allSetsSnap && !allSetsSnap.empty) {
            for (const s of allSetsSnap.docs) {
                const d = s.data() || {};
                const cName = (d.categoryName || d.title || '').trim().toUpperCase();
                if (cName === 'PROMO_BANNERS' || s.id.toUpperCase() === 'PROMO_BANNERS') {
                    targetDocRef = doc(db, 'photo_sets', s.id);
                    existingUrls = Array.isArray(d.urls) ? [...d.urls] : [];
                    existingData = d;
                    break;
                }
            }
        }

        // 2. If no existing set found, default to document ID 'promo_banners'
        if (!targetDocRef) {
            targetDocRef = doc(db, 'photo_sets', 'promo_banners');
            const snap = await getDoc(targetDocRef).catch(() => null);
            if (snap && snap.exists()) {
                existingData = snap.data() || {};
                existingUrls = Array.isArray(existingData.urls) ? [...existingData.urls] : [];
            }
        }

        // 3. Add the uploaded image URL if not already present
        if (!existingUrls.includes(imageUrl)) {
            existingUrls.push(imageUrl);
        }

        const nowIso = new Date().toISOString();
        const todayDate = nowIso.split('T')[0];

        // 4. Save/update Firestore doc with archived: true
        await setDoc(targetDocRef, {
            ...existingData,
            categoryName: 'PROMO_BANNERS',
            title: 'PROMO_BANNERS',
            archived: true,
            urls: existingUrls,
            modelName: existingData.modelName || 'Promo Banners',
            theme: existingData.theme || 'Site Banners Archive',
            date: existingData.date || todayDate,
            uploadedAt: existingData.uploadedAt || nowIso,
            updatedAt: nowIso
        }, { merge: true });

        // 5. Invalidate caches so the Studio Picker and photo sets lists refresh
        cachedBannerPhotoSets = null;
        if (typeof cachedStudioPhotoSets !== 'undefined') {
            cachedStudioPhotoSets = null;
        }

        console.log(`✓ Saved banner image to archived set PROMO_BANNERS in photo_sets:`, imageUrl);
    } catch (err) {
        console.warn("Error saving banner image to archived set PROMO_BANNERS:", err);
    }
}

window.handleBannerFileUpload = async function (id, field, event) {
    const file = event.target.files?.[0];
    if (!file) return;

    // 1. Instant local FileReader preview
    const reader = new FileReader();
    reader.onload = (e) => {
        updateBannerSetField(id, field, e.target.result);
        renderBannerSetsList();
    };
    reader.readAsDataURL(file);

    showToast('Uploading banner to Cloudflare storage...');

    // 2. Upload to Cloudflare Worker
    try {
        const safeExt = file.name.split('.').pop() || 'webp';
        const safeName = `site_banner_${field}_${Date.now()}.${safeExt}`;
        const formData = new FormData();
        formData.append('image', file, safeName);

        let uploadHeaders = {};
        if (auth.currentUser) {
            try {
                const idToken = await auth.currentUser.getIdToken();
                uploadHeaders['Authorization'] = `Bearer ${idToken}`;
            } catch (_) {}
        }

        const res = await fetch('https://zhukov-studio.dener4826.workers.dev', {
            method: 'POST',
            headers: uploadHeaders,
            body: formData
        });

        if (res.ok) {
            const data = await res.json();
            if (data.success && data.data?.url) {
                const uploadedUrl = data.data.url;
                updateBannerSetField(id, field, uploadedUrl);

                // Auto-save local changes & update live banner
                try {
                    localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
                } catch (_) { }
                if (window.updateSiteBanners) {
                    window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
                }
                renderBannerSetsList();

                // Save to archived photoshoot set PROMO_BANNERS in Firestore
                await saveBannerToArchivedPromoSet(uploadedUrl);

                showToast(`${field === 'desktopUrl' ? 'Desktop' : 'Mobile'} banner uploaded & saved to PROMO_BANNERS archive ✓`);
                return;
            }
        }
        showToast('Kept local preview (Worker returned non-success)');
    } catch (err) {
        console.warn("Cloudflare worker upload failed, keeping local preview:", err);
        showToast('Kept local preview (cloud worker unreachable)');
    }
};

window.onBannerAutoSpeedChange = function (speed) {
    bannerAutoScrollSpeed = parseInt(speed, 10) || 0;
};

window.saveSiteBannersFromModal = async function () {
    const btn = document.getElementById('btn-save-banner-sets');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Publishing...';
    }

    try {
        // 1. Instant local persistence
        localStorage.setItem('zhukov_site_banners', JSON.stringify(activeBannerSets));
        localStorage.setItem('zhukov_site_banner_speed', String(bannerAutoScrollSpeed));

        // 2. Sync to Firestore settings/site_banners
        await setDoc(doc(db, 'settings', 'site_banners'), {
            banners: activeBannerSets,
            bannersJson: JSON.stringify(activeBannerSets),
            autoScrollInterval: bannerAutoScrollSpeed,
            updatedAt: new Date().toISOString(),
            updatedBy: auth.currentUser?.email || (checkIsAdmin() ? 'admin' : 'unknown')
        }, { merge: true });

        // 3. Immediately update active page banner slots
        if (window.updateSiteBanners) {
            window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
        } else if (window.updateSiteBannerSlots) {
            window.updateSiteBannerSlots();
        }

        showToast('Site banners saved & published live across site ✓');
        closeAllModals();
    } catch (err) {
        console.error("Error saving site banners to Firestore:", err);
        if (window.updateSiteBanners) {
            window.updateSiteBanners(activeBannerSets, bannerAutoScrollSpeed);
        }
        showToast('Saved locally and applied ✓');
        closeAllModals();
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '✓ Save & Apply Banners';
        }
    }
};
