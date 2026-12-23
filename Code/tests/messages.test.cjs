const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../public/js/messages.js'), 'utf8');
const page = readFileSync(join(__dirname, '../public/pages/messages.html'), 'utf8');

function element() {
    return {
        children: [], value: '', textContent: '', className: '', dataset: {},
        scrollHeight: 0, scrollTop: 0,
        classList: { toggle() {} },
        addEventListener() {},
        appendChild(child) { this.children.push(child); },
        replaceChildren() { this.children = []; },
        set innerHTML(value) { this.children = []; this.html = value; },
    };
}

function fixture(saved = null) {
    const contact = element();
    contact.dataset.id = 'contact1';
    const container = element();
    const input = element();
    const button = element();
    const storage = new Map([['messages', saved]]);
    const sandbox = {
        document: {
            querySelector(selector) {
                return { '.messages': container, '.message-input input': input, '.send-btn': button }[selector];
            },
            querySelectorAll: () => [contact],
            createElement: element,
            createTextNode(text) { return { textContent: text }; },
        },
        localStorage: {
            getItem: key => storage.get(key),
            setItem: (key, value) => storage.set(key, value),
        },
    };
    const system = runInNewContext(source + '\nmessageSystem;', sandbox);
    return { system, input, container, storage };
}

test('visible first contact is identified and selected on load', () => {
    assert.match(page, /class="contact active"[^>]*data-id="contact1"/);
    const { system, container } = fixture();
    assert.equal(system.currentContact, 'contact1');
    assert.equal(container.children.length, 2);
});

test('message text with angle brackets remains literal and persists', () => {
    const { system, input, container, storage } = fixture();
    system.switchContact('contact1');
    input.value = 'A < B & C > D';
    system.sendMessage();
    assert.equal(input.value, '');
    assert.equal(JSON.parse(storage.get('messages')).contact1.at(-1).text, 'A < B & C > D');
    const last = container.children.at(-1);
    assert.ok(last, 'rendered message element missing');
    assert.equal(last.children[0].children[0].textContent, 'A < B & C > D');
});

test('invalid stored JSON falls back to demo messages rather than breaking setup', () => {
    const { system } = fixture('invalid json');
    assert.equal(system.currentContact, 'contact1');
    assert.equal(system.messages.contact1.length, 2);
});
