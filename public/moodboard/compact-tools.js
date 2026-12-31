// Move the existing controls so shortcuts, permissions and selection state
// survive rotation between the full and compact layouts.
export function compactTools() {
    const phone = matchMedia('(max-width: 768px), (pointer: coarse) and (max-width: 1024px) and (max-height: 550px)');
    const byId = id => document.getElementById(id);
    const view = byId('canvas-view');
    const add = byId('board-add-menu');
    const options = byId('board-options');
    const addButton = byId('board-add-toggle');
    const moreButton = byId('board-options-toggle');
    const groups = byId('groups-sidebar');
    const language = document.querySelector('[data-language-picker]');
    const summary = options.querySelector('.board-summary');
    const homes = new Map();
    let active;

    function move(control, parent) {
        if (!control) return;
        const anchor = document.createComment('board control');
        control.before(anchor);
        homes.set(control, anchor);
        parent.append(control);
    }

    function close(focus = false) {
        if (!active) return;
        const { panel, button } = active;
        active = null;
        if (language?.querySelector('.language-trigger[aria-expanded="true"]')) {
            language.querySelector('.language-trigger').click();
        }
        panel.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        if (focus) button.focus({ preventScroll: true });
    }

    function toggle(panel, button) {
        const wasOpen = active?.panel === panel;
        close();
        if (wasOpen || !phone.matches) return;
        if (groups.style.display === 'flex') byId('btn-close-groups').click();
        byId('board-options-title').textContent = byId('active-board-title').textContent;
        active = { panel, button };
        panel.hidden = false;
        panel.scrollTop = 0;
        button.setAttribute('aria-expanded', 'true');
        panel.querySelector('button:not([disabled],[hidden])')?.focus({ preventScroll: true });
    }

    function layout() {
        close();
        view.classList.toggle('is-compact', phone.matches);
        if (!phone.matches) {
            for (const [control, anchor] of homes) anchor.replaceWith(control);
            homes.clear();
            return;
        }
        for (const id of ['tool-add-photo', 'tool-add-pose', 'tool-add-text']) move(byId(id), add);
        move(byId('active-board-role-badge'), summary);
        move(view.querySelector('.hud-controls'), options);
        move(byId('btn-toggle-groups'), options);
        move(byId('btn-board-settings'), options);
        move(language, options);
        move(byId('btn-clear-drawing'), options);
    }
    phone.addEventListener('change', layout);
    layout();
    addButton.onclick = () => toggle(add, addButton);
    moreButton.onclick = () => toggle(options, moreButton);
    add.addEventListener('click', e => {
        if (!e.target.closest('button')) return;
        close();
        // Keep a pen/eraser drawer from covering the new item's selection tools.
        if (view.querySelector('.tool-options-drawer.show')) byId('tool-select').click();
    });
    options.addEventListener('click', e => {
        if (e.target.closest('#btn-toggle-groups,#btn-board-settings,#btn-clear-drawing,#hud-reset-view')) close();
    });
    document.addEventListener('pointerdown', e => {
        if (!active || active.panel.contains(e.target) || active.button.contains(e.target)) return;
        close();
        // A tap to dismiss the menu must not also draw a stroke underneath.
        if (e.target.closest('#canvas-viewport')) e.stopPropagation();
    }, { capture: true, passive: true });
    document.addEventListener('keydown', e => {
        if (active && e.key === 'Escape') {
            e.stopPropagation();
            close(true);
        }
    });
    return { close, isOpen: () => !!active };
}
