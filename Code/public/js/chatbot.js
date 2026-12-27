class Chatbot {
    constructor() {
        this.container = document.createElement('div');
        this.container.className = 'chatbot-container';
        this.init();
    }

    init() {
        this.container.innerHTML = `
            <button type="button" class="chatbot-toggle" aria-label="AcadBot help" aria-expanded="false" aria-controls="acadbot-panel">
                <span aria-hidden="true">?</span>
            </button>
            <section class="chatbot-panel" id="acadbot-panel" aria-labelledby="acadbot-title" hidden>
                <div class="chatbot-header">
                    <h3 id="acadbot-title">AcadBot Helper</h3>
                    <button type="button" class="close-chat" aria-label="Close AcadBot help">×</button>
                </div>
                <p class="chatbot-note">Offline page guide, not an AI service. Messages stay in this panel until the page closes.</p>
                <div class="chat-messages" role="log" aria-label="AcadBot conversation" aria-live="polite"></div>
                <form class="chat-input">
                    <input type="text" aria-label="Ask about a demo feature" placeholder="Ask about a feature...">
                    <button type="submit" aria-label="Send question">➤</button>
                </form>
            </section>
        `;
        document.body.appendChild(this.container);
        this.setupEventListeners();
        this.setOpen(false, false);
    }

    setupEventListeners() {
        const toggle = this.container.querySelector('.chatbot-toggle');
        const panel = this.container.querySelector('.chatbot-panel');
        const close = this.container.querySelector('.close-chat');
        const input = this.container.querySelector('.chat-input input');
        const form = this.container.querySelector('.chat-input');

        toggle.addEventListener('click', () => this.setOpen(panel.hidden));
        close.addEventListener('click', () => this.setOpen(false));
        panel.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                this.setOpen(false);
            }
        });
        form.addEventListener('submit', event => {
            event.preventDefault();
            this.sendMessage(input.value);
        });
    }

    setOpen(open, moveFocus = true) {
        const panel = this.container.querySelector('.chatbot-panel');
        const toggle = this.container.querySelector('.chatbot-toggle');
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        if (moveFocus) {
            (open ? this.container.querySelector('.chat-input input') : toggle).focus();
        }
    }

    sendMessage(message) {
        const question = message.trim();
        if (!question) return;
        this.addMessage('user', question);
        this.container.querySelector('.chat-input input').value = '';
        this.addMessage('bot', this.guideAnswer(question));
    }

    guideAnswer(question) {
        const topics = [
            [/\b(whiteboard|draw|drawing|canvas|eraser)\b/i, 'Whiteboard: use the pen to draw, choose a color and brush size, or select the eraser. Use Save to download the canvas image.'],
            [/\b(dashboard|tasks?|due)\b/i, 'Dashboard: enter a task and due date, then choose Add Task. Tasks are kept in this browser when storage is available.'],
            [/\b(messages?|chat|contacts?)\b/i, 'Messages: select the demo contact and enter a message. The demo keeps conversations locally, not in a live messaging service.'],
            [/\b(forum|doubts?|discussions?)\b/i, 'Doubt Forum: preview discussion features from the home page. Live posting requires the forum backend.'],
            [/\b(study|materials?|documents?|resources?)\b/i, 'Study Materials: the page is included, but browsing and uploading are not available in this prototype.'],
            [/\b(login|sign[ -]?in|register|account)\b/i, 'Account features require a running backend. Use only fictional account details when experimenting with the prototype.'],
        ];
        const match = topics.find(([pattern]) => pattern.test(question));
        return match ? match[1] : 'This local guide covers the dashboard, tasks, messages, whiteboard, study materials, forum and account pages. It cannot answer general questions.';
    }

    addMessage(type, content) {
        const messagesContainer = this.container.querySelector('.chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `chat-message ${type}-message`;
        messageDiv.textContent = content;
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

// Each page that loads this script creates exactly one local helper.
document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('.chatbot-container')) new Chatbot();
});
