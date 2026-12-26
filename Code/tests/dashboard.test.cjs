const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const page = readFileSync(join(__dirname, '../public/pages/dashboard.html'), 'utf8');
const source = readFileSync(join(__dirname, '../public/js/dashboard.js'), 'utf8');

function fixture(saved, { blocked = false, now = 100 } = {}) {
    let activeElement;
    function element(tag) {
        const handlers = new Map();
        return {
            tag, children: [], value: '', textContent: '', className: '', attrs: {},
            addEventListener(event, cb) { handlers.set(event, cb); },
            emit(event) { handlers.get(event)?.({ preventDefault() {} }); },
            setAttribute(name, value) { this.attrs[name] = value; },
            set innerHTML(value) { this.html = value; this.children = []; },
            appendChild(child) { this.children.push(child); },
            append(...children) { this.children.push(...children); },
            replaceChildren(...children) { this.children = children; },
            focus() { activeElement = this; },
        };
    }
    const taskList = element('ul');
    const input = element('input');
    const dueDate = element('input');
    const form = element('form');
    const status = element('p');
    const storage = new Map([['tasks', saved]]);
    const document = {
        querySelector: () => taskList,
        getElementById(id) {
            return ({
                newTaskInput: input, taskDueDate: dueDate, taskForm: form,
                taskStorageStatus: status,
            })[id] || taskList.children.map(item => item.children[0]).find(el => el.id === id);
        },
        createElement: element,
    };
    const sandbox = {
        document,
        Date: { now: () => now },
        localStorage: {
            getItem(key) {
                if (blocked) throw Error('Storage blocked');
                return storage.get(key) ?? null;
            },
            setItem(key, value) {
                if (blocked) throw Error('Storage blocked');
                storage.set(key, value);
            },
        },
    };
    const manager = runInNewContext(source + '\ntaskManager;', sandbox);
    return {
        manager, input, dueDate, taskList, form, status, storage,
        get activeElement() { return activeElement; },
        add(text, date = '2027-01-05') {
            input.value = text;
            dueDate.value = date;
            form.emit('submit');
        },
    };
}

test('dashboard entry page loads its task script and labels both inputs and storage status', () => {
    assert.match(page, /<script src="\.\.\/js\/dashboard\.js"><\/script>/);
    assert.match(page, /id="newTaskInput"[^>]*aria-label="New task"/);
    assert.match(page, /id="taskDueDate"[^>]*aria-label="Task due date"/);
    assert.match(page, /id="taskStorageStatus" role="status"/);
});

test('task and date strings are rendered as literal text and delete is accessible', () => {
    const f = fixture(JSON.stringify([{
        id: 1, text: 'Math < Geometry & Science', completed: false, dueDate: '<b>demo</b>',
    }]));
    const item = f.taskList.children[0];
    assert.equal(item.children[1].textContent, 'Math < Geometry & Science');
    assert.equal(item.children[2].textContent, '<b>demo</b>');
    assert.equal(item.children[1].htmlFor, item.children[0].id);
    assert.equal(item.children[3].attrs['aria-label'], 'Delete task: Math < Geometry & Science');
});

test('bad JSON and invalid stored shape leave the task form usable', () => {
    for (const data of ['not JSON', '{}']) {
        const f = fixture(data);
        assert.match(f.status.textContent, /could not be read/);
        assert.equal(f.manager.tasks.length, 0);
        f.add('Practice algebra');
        assert.equal(f.manager.tasks.length, 1);
        assert.equal(f.taskList.children[0].children[1].textContent, 'Practice algebra');
        assert.equal(f.status.textContent, '');
    }
});

test('same-millisecond tasks persist independently and checkbox/delete controls target the right task', () => {
    const f = fixture(null);
    f.add('First');
    f.add('Second');
    const [first, second] = f.manager.tasks;
    assert.notEqual(first.id, second.id);
    assert.equal(f.activeElement, f.input);
    f.taskList.children[1].children[0].emit('change');
    assert.equal(first.completed, false);
    assert.equal(second.completed, true);
    assert.equal(f.activeElement, f.taskList.children[1].children[0]);
    f.taskList.children[0].children[3].emit('click');
    const saved = JSON.parse(f.storage.get('tasks'));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].text, 'Second');
    assert.equal(saved[0].completed, true);
    assert.equal(f.activeElement, f.input);
});

test('old duplicated IDs are repaired without discarding valid entries', () => {
    const f = fixture(JSON.stringify([
        { id: 100, text: 'First', completed: false, dueDate: '2027-01-05' },
        { id: 100, text: 'Second', completed: true, dueDate: '2027-01-06' },
        { id: 101, text: 'Third', completed: true, dueDate: '2027-01-07' },
        null,
    ]));
    assert.equal(f.manager.tasks.length, 3);
    assert.equal(new Set(f.manager.tasks.map(task => task.id)).size, 3);
    assert.equal(f.manager.tasks[2].id, 101);
    assert.equal(f.manager.tasks[1].text, 'Second');
});

test('storage access failures allow in-memory operations and surface persistence warning', () => {
    const f = fixture(null, { blocked: true });
    f.add('Offline work');
    assert.equal(f.manager.tasks.length, 1);
    assert.match(f.status.textContent, /lost on reload/);
    assert.equal(f.taskList.children[0].children[1].textContent, 'Offline work');
});

test('blank task or missing due date does not create a task', () => {
    const f = fixture(null);
    f.add('   ');
    f.add('Valid text', '');
    assert.equal(f.manager.tasks.length, 0);
});
