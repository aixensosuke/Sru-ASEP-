const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../public/js/whiteboard.js'), 'utf8');
const page = readFileSync(join(__dirname, '../public/pages/whiteboard.html'), 'utf8');

function emitter() {
    const listeners = new Map();
    return {
        addEventListener(name, callback) {
            if (!listeners.has(name)) listeners.set(name, []);
            listeners.get(name).push(callback);
        },
        count(name) { return (listeners.get(name) || []).length; },
        emit(name, event) { for (const cb of listeners.get(name) || []) cb(event); },
    };
}

// Canvas bitmap assignments discard pixels, as in a browser. Track their
// effect along with drawing coordinates and the copied bitmap.
function canvasFixture(rect) {
    let width = 300, height = 150, painted = false;
    const points = [];
    let capturedPointer = null;
    const ctx = {
        beginPath() {}, closePath() {},
        moveTo(x, y) { points.push([x, y]); },
        lineTo(x, y) { points.push([x, y]); },
        stroke() { painted = true; },
        clearRect() { painted = false; },
        drawImage(other) { painted = other.painted; },
    };
    return {
        ...emitter(),
        getContext() { return ctx; },
        setPointerCapture(id) { capturedPointer = id; },
        hasPointerCapture(id) { return capturedPointer === id; },
        releasePointerCapture(id) {
            assert.equal(capturedPointer, id);
            capturedPointer = null;
        },
        getBoundingClientRect() { return { ...rect }; },
        parentElement: { clientWidth: 640, clientHeight: 640 },
        offsetLeft: 5, offsetTop: 5,
        points,
        get painted() { return painted; },
        get width() { return width; },
        set width(value) { width = value; painted = false; },
        get height() { return height; },
        set height(value) { height = value; painted = false; },
    };
}

function fixture() {
    const rect = { left: 250, top: 150, width: 480, height: 300 };
    const canvas = canvasFixture(rect);
    const boardEvents = emitter();
    const window = emitter();
    const buttons = Object.fromEntries(['clearBoard', 'saveBoard', 'colorPicker', 'brushSize'].map(id => [id, emitter()]));
    buttons.colorPicker.value = '#000000';
    buttons.brushSize.value = '2';
    const document = Object.assign(boardEvents, {
        getElementById: id => id === 'whiteboard' ? canvas : buttons[id],
        querySelectorAll: () => [],
        createElement: tag => {
            assert.equal(tag, 'canvas');
            return canvasFixture({ left: 0, top: 0, width: 0, height: 0 });
        },
    });
    const sandbox = { document, window, Chatbot: class {} };
    runInNewContext(source, sandbox);
    // The actual page may register extra instances using an inline script.
    for (const [, script] of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
        runInNewContext(script, sandbox);
    }
    document.emit('DOMContentLoaded');
    return { canvas, rect, window };
}

function pointerEvent(clientX, clientY, overrides = {}) {
    return { clientX, clientY, pointerId: 1, pointerType: 'mouse',
        isPrimary: true, button: 0, buttons: 1, ...overrides };
}

test('whiteboard page installs one copy of the drawing handlers', () => {
    const { canvas, window } = fixture();
    assert.equal(canvas.count('pointerdown'), 1);
    assert.equal(window.count('resize'), 1);
});

test('drawing coordinates account for the canvas viewport position', () => {
    const { canvas } = fixture();
    canvas.emit('pointerdown', pointerEvent(300, 200));
    canvas.emit('pointermove', pointerEvent(350, 225));
    assert.deepEqual(canvas.points[0], [50, 50]);
    assert.deepEqual(canvas.points[1], [100, 75]);
});

test('canvas dimensions match its own display area rather than the toolbar container', () => {
    const { canvas } = fixture();
    assert.equal(canvas.width, 480);
    assert.equal(canvas.height, 300);
});

test('same-size and changed-size window events preserve a drawn stroke', () => {
    const { canvas, rect, window } = fixture();
    canvas.emit('pointerdown', pointerEvent(300, 200));
    canvas.emit('pointermove', pointerEvent(350, 225));
    canvas.emit('pointerup', pointerEvent(350, 225, { buttons: 0 }));
    assert.ok(canvas.painted);
    window.emit('resize');
    assert.ok(canvas.painted, 'same-size resize must not erase artwork');
    rect.width = 360;
    rect.height = 240;
    window.emit('resize');
    assert.equal(canvas.width, 360);
    assert.equal(canvas.height, 240);
    assert.ok(canvas.painted, 'resize must preserve artwork');
});

test('a touch stroke captures its pointer and ignores competing contact', () => {
    const { canvas } = fixture();
    canvas.emit('pointerdown', pointerEvent(300, 200, { pointerType: 'touch', pointerId: 4 }));
    assert.equal(canvas.hasPointerCapture(4), true);
    canvas.emit('pointerdown', pointerEvent(490, 400, { pointerType: 'touch', pointerId: 9, isPrimary: false }));
    canvas.emit('pointermove', pointerEvent(500, 410, { pointerType: 'touch', pointerId: 9 }));
    canvas.emit('pointerup', pointerEvent(500, 410, { pointerType: 'touch', pointerId: 9, buttons: 0 }));
    assert.equal(canvas.hasPointerCapture(4), true);
    // Captured pointer can move outside the viewport bounds of the board.
    canvas.emit('pointermove', pointerEvent(800, 225, { pointerType: 'touch', pointerId: 4 }));
    assert.deepEqual(canvas.points, [[50, 50], [550, 75]]);
    canvas.emit('pointerup', pointerEvent(800, 225, { pointerType: 'touch', pointerId: 4, buttons: 0 }));
    assert.equal(canvas.hasPointerCapture(4), false);
});

test('pen cancellation and lost capture end strokes without stray marks', () => {
    const { canvas } = fixture();
    canvas.emit('pointerdown', pointerEvent(300, 200, { pointerType: 'pen' }));
    canvas.emit('pointermove', pointerEvent(350, 225, { pointerType: 'pen' }));
    canvas.emit('pointercancel', pointerEvent(350, 225, { pointerType: 'pen', buttons: 0 }));
    assert.equal(canvas.hasPointerCapture(1), false);
    canvas.emit('pointermove', pointerEvent(400, 250, { pointerType: 'pen' }));
    assert.deepEqual(canvas.points, [[50, 50], [100, 75]]);
    canvas.emit('pointerdown', pointerEvent(310, 200, { pointerType: 'pen' }));
    canvas.releasePointerCapture(1); // Simulate browser-initiated loss.
    canvas.emit('lostpointercapture', pointerEvent(310, 200, { pointerType: 'pen' }));
    canvas.emit('pointermove', pointerEvent(400, 250, { pointerType: 'pen' }));
    assert.deepEqual(canvas.points, [[50, 50], [100, 75], [60, 50]]);
});

test('secondary mouse button cannot draw, and left-button release ends a chorded stroke', () => {
    const { canvas } = fixture();
    canvas.emit('pointerdown', pointerEvent(300, 200, { button: 2, buttons: 2 }));
    canvas.emit('pointermove', pointerEvent(350, 225, { buttons: 2 }));
    assert.deepEqual(canvas.points, []);
    assert.equal(canvas.hasPointerCapture(1), false);
    canvas.emit('pointerdown', pointerEvent(300, 200));
    canvas.emit('pointermove', pointerEvent(350, 225, { buttons: 3 }));
    canvas.emit('pointermove', pointerEvent(400, 250, { buttons: 2 }));
    assert.deepEqual(canvas.points, [[50, 50], [100, 75]]);
    assert.equal(canvas.hasPointerCapture(1), false);
});

test('resizing releases the active pointer while preserving artwork', () => {
    const { canvas, rect, window } = fixture();
    canvas.emit('pointerdown', pointerEvent(300, 200));
    canvas.emit('pointermove', pointerEvent(350, 225));
    rect.width = 360;
    window.emit('resize');
    assert.equal(canvas.hasPointerCapture(1), false);
    assert.equal(canvas.painted, true);
    canvas.emit('pointermove', pointerEvent(400, 250));
    assert.deepEqual(canvas.points, [[50, 50], [100, 75]]);
});

test('whiteboard alone opts out of scrolling gestures during drawing', () => {
    const css = readFileSync(join(__dirname, '../public/styles/whiteboard.css'), 'utf8');
    assert.match(css, /#whiteboard\s*\{[^}]*touch-action:\s*none\s*;/);
});
