const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../public/forum.js'), 'utf8');
const page = readFileSync(join(__dirname, '../public/forum.html'), 'utf8');
const sample = {
    title: 'A < B', content: '<b>literal description</b>', author: 'Example < Student',
    category: 'physics', timestamp: '2026-01-01', votes: 2, tags: ['waves', '<demo>'],
    answers: [{ author: 'Example tutor', content: '<i>literal answer</i>', votes: 1, timestamp: '2026-01-01' }],
};

function element(tag = '') {
    return {
        tag, children: [], listeners: {}, textContent: '', className: '',
        setAttribute(name, value) { this[name] = value; },
        appendChild(child) { this.children.push(child); },
        replaceChildren(...children) { this.children = children; },
        addEventListener(name, callback) { this.listeners[name] = callback; },
        set innerHTML(value) { throw new Error('Forum must render literal text, not parse HTML'); },
    };
}
function fixture(fetcher) {
    const list = element(), category = element(), search = element();
    const document = {
        listeners: {},
        addEventListener(name, callback) { this.listeners[name] = callback; },
        createElement: element,
        getElementById(id) { return { questionsList: list, categoryFilter: category }[id]; },
        querySelector(selector) { assert.equal(selector, '.search-bar input'); return search; },
    };
    const sandbox = {
        document, fetch: fetcher,
        console: { error() {} },
        clearTimeout() {}, setTimeout(callback) { callback(); return 1; },
    };
    runInNewContext(source, sandbox);
    return { document, list, category, search, sandbox };
}
const fake = questions => async () => ({ ok: true, json: async () => questions });
const texts = node => [node.textContent, ...node.children.flatMap(texts)];
const flush = () => new Promise(resolve => setImmediate(resolve));

test('forum page is explicit about unavailable mutations and starts without missing handler', async () => {
    assert.match(page, /Posting, answering and voting are not implemented/);
    assert.doesNotMatch(page, /onclick=|questionForm|askQuestionBtn/);
    const f = fixture(fake([sample]));
    f.document.listeners.DOMContentLoaded();
    await flush();
    assert.equal(f.list.children.length, 1);
    assert.equal(f.list.children[0].tag, 'article');
    assert.ok(f.category.listeners.change);
    assert.ok(f.search.listeners.input);
});

test('question, tag and answer markup is shown as literal text', async () => {
    const f = fixture(fake([sample]));
    await f.sandbox.loadQuestions();
    for (const value of ['A < B', '<b>literal description</b>', 'Example < Student', '<demo>', '<i>literal answer</i>', 'Votes: 2']) {
        assert.ok(texts(f.list).includes(value), value);
    }
});

test('category and search filters combine and can be cleared', async () => {
    const f = fixture(fake([sample, { ...sample, title: 'Trees', tags: ['data'], category: 'computer-science' }]));
    f.document.listeners.DOMContentLoaded();
    await flush();
    f.category.listeners.change({ target: { value: 'computer-science' } });
    assert.ok(texts(f.list).includes('Trees'));
    f.search.listeners.input({ target: { value: 'waves' } });
    assert.ok(texts(f.list).includes('No questions match your filters.'));
    f.search.listeners.input({ target: { value: ' DATA ' } });
    assert.ok(texts(f.list).includes('Trees'));
    f.category.listeners.change({ target: { value: '' } });
    f.search.listeners.input({ target: { value: '' } });
    assert.equal(f.list.children.length, 2);
});

test('partial records and malformed arrays remain browseable and searchable', async () => {
    const f = fixture(fake([null, [], { title: 'Partial', tags: [1, 'example'], answers: [null, { content: 'Example answer' }] }, { title: 'Missing arrays' }]));
    await f.sandbox.loadQuestions();
    assert.equal(f.list.children.length, 2);
    assert.ok(texts(f.list).includes('Unknown date'));
    assert.ok(texts(f.list).includes('Unknown author'));
    assert.ok(texts(f.list).includes('Example answer'));
    f.sandbox.searchQuestions('example');
    assert.equal(f.list.children.length, 1);
    assert.ok(texts(f.list).includes('Partial'));
});

test('loading, empty and failed responses have distinct accessible messages', async () => {
    let resolve;
    const f = fixture(() => new Promise(r => { resolve = r; }));
    const loading = f.sandbox.loadQuestions();
    assert.equal(f.list.children[0].role, 'status');
    assert.ok(texts(f.list).includes('Loading questions…'));
    resolve({ ok: true, json: async () => [] });
    await loading;
    assert.ok(texts(f.list).includes('No questions have been posted yet.'));
    const failed = fixture(async () => ({ ok: false }));
    await failed.sandbox.loadQuestions();
    assert.ok(texts(failed.list).some(t => t.includes('Could not load questions')));
    failed.sandbox.searchQuestions('x');
    assert.ok(texts(failed.list).some(t => t.includes('Could not load questions')));
});
