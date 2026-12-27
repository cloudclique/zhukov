// Share pointer handlers across the grid. Only the latest position can be painted.
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
let target = null;
let frame = null;
let clientX, clientY;

function paint() {
    frame = null;
    const element = target;
    target = null;
    if (!element?.isConnected) return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const deltaX = (x - centerX) / centerX;
    const deltaY = (y - centerY) / centerY;

    // Scale tilt inversely with element size — big images tilt less
    const maxTilt = Math.max(1.5, Math.min(10, 1800 / (rect.width + rect.height)));
    const rotateX = (-deltaY * maxTilt).toFixed(2);
    const rotateY = (deltaX * maxTilt).toFixed(2);

    element.classList.add('is-tilting');
    element.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.03, 1.03, 1.03)`;
}

function move(event) {
    target = event.currentTarget;
    clientX = event.clientX;
    clientY = event.clientY;
    if (frame === null) frame = requestAnimationFrame(paint);
}

function leave(event) {
    const element = event.currentTarget;
    if (target === element) {
        if (frame !== null) cancelAnimationFrame(frame);
        target = frame = null;
    }
    element.classList.remove('is-tilting');
    element.style.transform = '';
}

export function attachTiltEffect(element) {
    if (!canHover) return;
    element.classList.add('tilt-card');
    element.addEventListener('mousemove', move);
    element.addEventListener('mouseleave', leave);
}
