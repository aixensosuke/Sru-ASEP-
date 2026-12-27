const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const root = join(__dirname, '../public');
const script = readFileSync(join(root, 'js/chatbot.js'), 'utf8');
const home = readFileSync(join(root, 'index.html'), 'utf8');
const whiteboard = readFileSync(join(root, 'pages/whiteboard.html'), 'utf8');

function fixture() {
    const callbacks = [];
    const controls = {};
    const state = { focus: null, widgets: [] };
    function element() {
        const listeners = {};
        const attrs = {};
        const classes = new Set();
        return {
            children: [], value: '', textContent: '', className: '', hidden: false,
            addEventListener(name, listener) { listeners[name] = listener; },
            dispatch(name, event = {}) { return listeners[name]?.({ preventDefault() {}, ...event }); },
            appendChild(child) { this.children.push(child); },
            setAttribute(name, value) { attrs[name] = value; },
            getAttribute(name) { return attrs[name]; },
            focus() { state.focus = this; },
            querySelector(selector) { return controls[selector]; },
            classList: {
                add(name) { classes.add(name); },
                remove(name) { classes.delete(name); },
                contains(name) { return classes.has(name); },
                toggle(name) { if (classes.has(name)) classes.delete(name); else classes.add(name); },
            },
        };
    }
    for (const selector of ['.chatbot-toggle', '.chatbot-panel', '.close-chat',
        '.chat-input input', '.chat-input button', '.chat-messages', '.chat-input']) {
        controls[selector] = element();
    }
    const body = { appendChild(node) { state.widgets.push(node); } };
    const document = {
        body, createElement: element,
        addEventListener(name, cb) { if (name === 'DOMContentLoaded') callbacks.push(cb); },
        querySelector(selector) { if (selector === '.chatbot-container') return state.widgets[0] || null; },
    };
    const sandbox = { document, window: {}, fetch() { throw new Error('unexpected network call'); } };
    runInNewContext(script, sandbox);
    return { controls, state, callbacks, sandbox };
}

test('home and whiteboard each load one self-initializing helper script', () => {
    for (const page of [home, whiteboard]) {
        assert.equal((page.match(/<script src="[^"]*js\/chatbot\.js"/g) || []).length, 1);
        assert.doesNotMatch(page, /new Chatbot\s*\(/);
    }
    const f = fixture();
    f.callbacks.forEach(cb => cb());
    assert.equal(f.state.widgets.length, 1);
    f.callbacks.forEach(cb => cb());
    assert.equal(f.state.widgets.length, 1);
});

test('input returns honest, offline page guidance and renders literal user text', () => {
    const { controls, callbacks } = fixture();
    callbacks.forEach(cb => cb());
    const input = controls['.chat-input input'];
    const log = controls['.chat-messages'];
    const form = controls['.chat-input'];
    input.value = '  How do I use the whiteboard? <example>  ';
    form.dispatch('submit');
    assert.equal(input.value, '');
    assert.equal(log.children.at(-2).textContent, 'How do I use the whiteboard? <example>');
    assert.match(log.children.at(-1).textContent, /Whiteboard.*draw/i);
    const count = log.children.length;
    input.value = '   ';
    form.dispatch('submit');
    assert.equal(log.children.length, count);
    input.value = 'Something else';
    form.dispatch('submit');
    assert.match(log.children.at(-1).textContent, /local|offline/i);
});

test('toggle, close and Escape synchronize expanded state and keyboard focus', () => {
    const { controls, callbacks, state } = fixture();
    callbacks.forEach(cb => cb());
    const toggle = controls['.chatbot-toggle'];
    const panel = controls['.chatbot-panel'];
    const input = controls['.chat-input input'];
    assert.equal(panel.hidden, true);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    toggle.dispatch('click');
    assert.equal(panel.hidden, false);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(state.focus, input);
    panel.dispatch('keydown', { key: 'Escape' });
    assert.equal(panel.hidden, true);
    assert.equal(state.focus, toggle);
    toggle.dispatch('click');
    controls['.close-chat'].dispatch('click');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(state.focus, toggle);
});

test('rendered widget uses native controls, explicit names and live message log', () => {
    assert.match(script, /<button type="button" class="chatbot-toggle"[^>]*aria-label=/);
    assert.match(script, /aria-controls="acadbot-panel"/);
    assert.match(script, /<form class="chat-input">/);
    assert.match(script, /<input[^>]*aria-label=/);
    assert.match(script, /role="log"/);
    assert.match(script, /<button type="submit"[^>]*aria-label=/);
});
