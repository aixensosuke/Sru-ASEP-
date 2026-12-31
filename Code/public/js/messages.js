class MessageSystem {
    constructor() {
        this.messages = {};
        this.currentContact = null;
        this.messageContainer = document.querySelector('.messages');
        this.messageInput = document.querySelector('.message-input input');
        this.sendButton = document.querySelector('.send-btn');
        this.storageStatus = document.querySelector('#storage-status');
        this.storageReadable = true;
        this.init();
    }

    init() {
        this.loadMessages();
        this.attachEventListeners();
        this.setupContacts();
    }

    loadMessages() {
        let raw = null;
        try {
            raw = localStorage.getItem('messages');
        } catch {
            // Do not overwrite saved messages we were unable to read.
            this.storageReadable = false;
            this.showStorageWarning();
        }
        try {
            const saved = JSON.parse(raw);
            if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
                this.messages = saved;
                return;
            }
        } catch {
            // Malformed JSON should not block the demo.
        }
        this.messages = {
            'contact1': [
                { sent: true, text: 'Hello!', timestamp: new Date().toISOString() },
                { sent: false, text: 'Hi there!', timestamp: new Date().toISOString() }
            ]
        };
    }

    setupContacts() {
        const firstContact = document.querySelectorAll('.contact[data-id]')[0];
        if (firstContact) this.switchContact(firstContact.dataset.id);
    }

    attachEventListeners() {
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });

        document.querySelectorAll('.contact').forEach(contact => {
            contact.addEventListener('click', () => {
                this.switchContact(contact.dataset.id);
            });
        });
    }

    sendMessage() {
        const text = this.messageInput.value.trim();
        if (text && this.currentContact) {
            const message = {
                sent: true,
                text: text,
                timestamp: new Date().toISOString()
            };
            
            if (!Array.isArray(this.messages[this.currentContact])) {
                this.messages[this.currentContact] = [];
            }
            
            this.messages[this.currentContact].push(message);
            this.saveMessages();
            this.renderMessages();
            this.messageInput.value = '';
        }
    }

    switchContact(contactId) {
        if (!contactId) return;
        this.currentContact = contactId;
        document.querySelectorAll('.contact').forEach(c => 
            c.classList.toggle('active', c.dataset.id === contactId)
        );
        this.renderMessages();
    }

    renderMessages() {
        if (!this.currentContact) return;
        
        const messages = this.messages[this.currentContact];
        this.messageContainer.replaceChildren();
        for (const msg of Array.isArray(messages) ? messages : []) {
            if (!msg || typeof msg.text !== 'string') continue;
            const bubble = document.createElement('div');
            bubble.className = `message ${msg.sent ? 'sent' : 'received'}`;
            const content = document.createElement('div');
            content.className = 'message-content';
            content.appendChild(document.createTextNode(msg.text));

            const time = document.createElement('span');
            time.className = 'message-time';
            time.textContent = new Date(msg.timestamp).toLocaleTimeString();
            content.appendChild(time);
            bubble.appendChild(content);
            this.messageContainer.appendChild(bubble);
        }

        this.messageContainer.scrollTop = this.messageContainer.scrollHeight;
    }

    showStorageWarning() {
        this.storageStatus.textContent = 'Changes are not saved. Messages remain in this tab but may be lost on reload.';
        this.storageStatus.hidden = false;
    }

    saveMessages() {
        if (!this.storageReadable) return;
        try {
            localStorage.setItem('messages', JSON.stringify(this.messages));
            this.storageStatus.hidden = true;
        } catch {
            // Keep rendering the in-memory message even if persistence fails.
            this.showStorageWarning();
        }
    }
}

const messageSystem = new MessageSystem();
