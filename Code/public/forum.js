let currentQuestions = [];
let currentFilter = '';
let currentQuery = '';
let questionsState = 'loading';

function displayQuestionStatus(message) {
    const questionsList = document.getElementById('questionsList');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = message;
    questionsList.replaceChildren(status);
}

document.addEventListener('DOMContentLoaded', () => {
    loadQuestions();
    setupEventListeners();
});

function setupEventListeners() {
    // Category filter
    document.getElementById('categoryFilter').addEventListener('change', (e) => {
        currentFilter = e.target.value;
        filterQuestions();
    });
    
    // Search input
    document.querySelector('.search-bar input').addEventListener('input', debounce((e) => {
        searchQuestions(e.target.value);
    }, 300));


}

async function loadQuestions() {
    questionsState = 'loading';
    filterQuestions();
    try {
        const response = await fetch('/api/forum/questions');
        if (!response.ok) throw new Error('Unexpected forum response');
        const questions = await response.json();
        if (!Array.isArray(questions)) throw new Error('Expected question list');
        currentQuestions = questions.filter(question => question && typeof question === 'object' && !Array.isArray(question));
        questionsState = 'ready';
        filterQuestions();
    } catch (error) {
        currentQuestions = [];
        questionsState = 'failed';
        console.error('Error loading questions:', error);
        filterQuestions();
    }
}

function makeElement(tagName, className, value) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
}

function asText(value, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}

function asArray(value) {
    return Array.isArray(value) ? value : [];
}

function addMeta(parent, ...values) {
    const meta = makeElement('div', 'question-meta');
    values.forEach(value => meta.appendChild(makeElement('span', '', value)));
    parent.appendChild(meta);
}

function voteCount(value) {
    return Number.isInteger(value) && value >= 0 ? String(value) : 'Unknown';
}

function displayQuestions(questions) {
    const questionsList = document.getElementById('questionsList');
    questionsList.replaceChildren();

    questions.forEach(question => {
        const answers = asArray(question.answers).filter(answer => answer && typeof answer === 'object' && !Array.isArray(answer));
        const card = makeElement('article', 'question-card');
        const header = makeElement('div', 'question-header');
        header.appendChild(makeElement('h3', 'question-title', asText(question.title, 'Untitled question')));
        header.appendChild(makeElement('span', 'question-category', asText(question.category, 'Uncategorized')));
        card.appendChild(header);
        addMeta(card, asText(question.author, 'Unknown author'), formatDate(question.timestamp),
            `${answers.length} answers`, `Votes: ${voteCount(question.votes)}`);
        card.appendChild(makeElement('div', 'question-content', asText(question.content)));

        const tags = makeElement('div', 'tag-list');
        asArray(question.tags).filter(tag => typeof tag === 'string').forEach(tag => {
            tags.appendChild(makeElement('span', 'tag', tag));
        });
        card.appendChild(tags);

        if (answers.length > 0) {
            const section = makeElement('div', 'answers-section');
            answers.forEach(answer => {
                const answerCard = makeElement('div', 'answer-card');
                addMeta(answerCard, asText(answer.author, 'Unknown author'), formatDate(answer.timestamp),
                    `Votes: ${voteCount(answer.votes)}`);
                answerCard.appendChild(makeElement('div', 'question-content', asText(answer.content)));
                section.appendChild(answerCard);
            });
            card.appendChild(section);
        }

        questionsList.appendChild(card);
    });
}

function filterQuestions() {
    if (questionsState === 'loading') {
        displayQuestionStatus('Loading questions…');
        return;
    }
    if (questionsState === 'failed') {
        displayQuestionStatus('Could not load questions. Start the forum backend and reload this page.');
        return;
    }
    const query = currentQuery.trim().toLowerCase();
    const filtered = currentQuestions.filter(question => {
        if (currentFilter && question.category !== currentFilter) return false;
        return !query ||
            [question.title, question.content, ...asArray(question.tags)]
                .some(value => typeof value === 'string' && value.toLowerCase().includes(query));
    });
    if (filtered.length === 0) {
        displayQuestionStatus(currentFilter || query ? 'No questions match your filters.' : 'No questions have been posted yet.');
        return;
    }
    displayQuestions(filtered);
}

function searchQuestions(query) {
    currentQuery = query;
    filterQuestions();
}

// Utility functions
function formatDate(timestamp) {
    const date = typeof timestamp === 'string' || typeof timestamp === 'number' ? new Date(timestamp) : null;
    if (!date || Number.isNaN(date.getTime())) return 'Unknown date';
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}
