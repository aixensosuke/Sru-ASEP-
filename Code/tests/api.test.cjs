const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(path.join(__dirname, '../public/js/api.js'), 'utf8');

function createAPI(response) {
    const sandbox = {
        window: {},
        localStorage: { getItem: () => null },
        console: { error: () => {} },
        fetch: async () => response,
    };
    runInNewContext(source, sandbox);
    return sandbox.window.API;
}

test('non-JSON error reports the HTTP status rather than a JSON parse failure', async () => {
    const api = createAPI({
        ok: false, status: 503,
        json: async () => { throw new SyntaxError('Unexpected token'); },
    });
    await assert.rejects(api.getTasks(), /Server error \(HTTP 503\)/);
});

test('JSON errors retain the backend message', async () => {
    const api = createAPI({ ok: false, status: 400, json: async () => ({ message: 'Invalid data' }) });
    await assert.rejects(api.createTask({}), /Invalid data/);
});

test('a successful empty task deletion does not attempt to read JSON', async () => {
    const api = createAPI({
        ok: true, status: 204,
        json: async () => { throw new Error('Empty response'); },
    });
    assert.equal(await api.deleteTask('demo'), null);
});

test('success with JSON returns the original response', async () => {
    const tasks = [{ id: 'demo' }];
    const api = createAPI({ ok: true, status: 200, json: async () => tasks });
    assert.equal(await api.getTasks(), tasks);
});
