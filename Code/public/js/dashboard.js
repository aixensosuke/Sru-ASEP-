class TaskManager {
    constructor() {
        this.taskList = document.querySelector('.task-list');
        this.taskInput = document.getElementById('newTaskInput');
        this.dueDateInput = document.getElementById('taskDueDate');
        this.taskForm = document.getElementById('taskForm');
        this.storageStatus = document.getElementById('taskStorageStatus');
        this.tasks = this.loadTasks();
        this.init();
    }

    init() {
        this.renderTasks();
        this.taskForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.addTask();
        });
    }

    loadTasks() {
        try {
            const saved = JSON.parse(localStorage.getItem('tasks'));
            if (saved === null) return [];
            if (!Array.isArray(saved)) throw new TypeError('Invalid task list');

            // Ignore malformed entries; preserve valid tasks, including ones
            // that previously received the same millisecond-based ID.
            const valid = saved.filter(task =>
                task && Number.isSafeInteger(task.id) &&
                typeof task.text === 'string' &&
                typeof task.completed === 'boolean' &&
                typeof task.dueDate === 'string'
            );
            const used = new Set();
            const reserved = new Set(valid.map(task => task.id));
            return valid.map(task => {
                let id = task.id;
                if (used.has(id)) {
                    id = Date.now();
                    while (reserved.has(id) || used.has(id)) id++;
                }
                used.add(id);
                return { ...task, id };
            });
        } catch {
            this.storageStatus.textContent = 'Saved tasks could not be read. You can still add tasks.';
            return [];
        }
    }

    addTask() {
        const taskText = this.taskInput.value.trim();
        const dueDate = this.dueDateInput.value;
        if (!taskText || !dueDate) return;

        // Several submissions can arrive during the same millisecond.
        let id = Date.now();
        while (this.tasks.some(task => task.id === id)) id++;
        this.tasks.push({ id, text: taskText, completed: false, dueDate });
        this.saveTasks();
        this.renderTasks();
        this.taskInput.value = '';
        this.dueDateInput.value = '';
        this.taskInput.focus();
    }

    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.renderTasks();
            document.getElementById(`task-${id}`)?.focus();
        }
    }

    deleteTask(id) {
        this.tasks = this.tasks.filter(t => t.id !== id);
        this.saveTasks();
        this.renderTasks();
        this.taskInput.focus();
    }

    saveTasks() {
        try {
            localStorage.setItem('tasks', JSON.stringify(this.tasks));
            this.storageStatus.textContent = '';
        } catch {
            this.storageStatus.textContent = 'Tasks could not be saved on this device. Changes will be lost on reload.';
        }
    }

    renderTasks() {
        const items = this.tasks.map(task => {
            const item = document.createElement('li');
            item.className = `task-item${task.completed ? ' completed' : ''}`;

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `task-${task.id}`;
            checkbox.checked = task.completed;
            checkbox.addEventListener('change', () => this.toggleTask(task.id));

            const label = document.createElement('label');
            label.htmlFor = checkbox.id;
            label.textContent = task.text;

            const date = document.createElement('span');
            date.className = 'due-date';
            date.textContent = task.dueDate;

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'delete-task';
            button.setAttribute('aria-label', `Delete task: ${task.text}`);
            const icon = document.createElement('i');
            icon.className = 'fas fa-trash';
            icon.setAttribute('aria-hidden', 'true');
            button.appendChild(icon);
            button.addEventListener('click', () => this.deleteTask(task.id));

            item.append(checkbox, label, date, button);
            return item;
        });
        this.taskList.replaceChildren(...items);
    }
}

const taskManager = new TaskManager();
