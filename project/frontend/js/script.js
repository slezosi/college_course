// ===== Навигация между секциями =====
const API_URL = 'http://localhost:8000';
let authToken = localStorage.getItem('token') || null;
let currentChatId = null;

// Универсальный fetch
async function api(path, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
    };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

    const res = await fetch(API_URL + path, { ...options, headers });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Ошибка ${res.status}`);
    }
    return res.status === 204 ? null : res.json();
}

const navItems = document.querySelectorAll('.nav-item');
const sections = document.querySelectorAll('.section');

navItems.forEach(item => {
    item.addEventListener('click', () => {
        const targetSection = item.dataset.section;

        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');

        sections.forEach(s => s.classList.remove('active'));
        document.getElementById(`${targetSection}-section`).classList.add('active');
    });
});

// ===== Чат-бот =====
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const chatMessages = document.getElementById('chatMessages');
const chatSuggestions = document.getElementById('chatSuggestions');
const newChatBtn = document.getElementById('newChatBtn');
const attachBtn = document.getElementById('attachBtn');

// База ответов бота
const botResponses = {
    'проанализируй задачи': 'Проанализировал ваши задачи. Из 24 активных задач: 8 в работе, 10 ожидают, 6 выполнены. Рекомендую уделить внимание задачам с высоким приоритетом — их 5. Хотите получить детальный отчёт?',
    'оптимизируй процессы': 'На основе анализа я выявил 3 ключевых процесса для оптимизации:\n\n1. Онбординг новых сотрудников — можно сократить на 30%\n2. Отчётность — автоматизация сэкономит ~15 часов в неделю\n3. Согласование документов — внедрение электронного документооборота\n\nКакой процесс рассмотрим подробнее?',
    'покажи отчёты': 'Доступные отчёты:\n\n📊 Эффективность отдела продаж — +12% за месяц\n📈 KPI сотрудников — средний показатель 87%\n⏱ Затраты времени на процессы — снижение на 8%\n💰 Финансовые показатели — в норме\n\nКакой отчёт открыть?',
    'найди узкие места': 'Обнаружены следующие узкие места:\n\n⚠️ Согласование заявок занимает в среднем 2.5 дня (норма — 1 день)\n⚠️ 30% задач переносятся на следующий день\n⚠️ Время ответа поддержки — 4 часа (цель — 2 часа)\n\nРекомендую начать с оптимизации процесса согласования. Дать рекомендации?'
};

// Получить текущее время
function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

// Экранирование HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Добавить сообщение
function addMessage(text, isUser = false) {
    const message = document.createElement('div');
    message.className = `message ${isUser ? 'user-message' : 'bot-message'}`;

    const avatar = isUser
        ? '<div class="user-avatar" style="width:36px;height:36px;font-size:14px;">А</div>'
        : '<div class="message-avatar"><i class="fas fa-robot"></i></div>';

    message.innerHTML = `
        ${avatar}
        <div class="message-content">
            <div class="message-bubble">${escapeHtml(text)}</div>
            <div class="message-time">${getCurrentTime()}</div>
        </div>
    `;

    chatMessages.appendChild(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return message;
}

// Показать индикатор набора текста
function showTyping() {
    const typing = document.createElement('div');
    typing.className = 'message bot-message';
    typing.id = 'typingIndicator';
    typing.innerHTML = `
        <div class="message-avatar"><i class="fas fa-robot"></i></div>
        <div class="typing-indicator">
            <span></span><span></span><span></span>
        </div>
    `;
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return typing;
}

// Получить ответ бота
function getBotResponse(userText) {
    const lower = userText.toLowerCase().trim();

    for (const [key, response] of Object.entries(botResponses)) {
        if (lower.includes(key)) {
            return response;
        }
    }

    // Ответы на приветствия и общие вопросы
    if (lower.match(/привет|здравствуй|добрый|хай|hello/)) {
        return 'Здравствуйте! Рад вас видеть. Я готов помочь с оптимизацией рабочих процессов. Что вас интересует?';
    }
    if (lower.match(/спасибо|благодар|thanks/)) {
        return 'Всегда рад помочь! Если появятся ещё вопросы — обращайтесь.';
    }
    if (lower.match(/задач|task/)) {
        return 'У вас 24 активные задачи. Хотите получить детальный отчёт или рекомендации по приоритизации?';
    }

    // Дефолтные ответы
    const defaults = [
        'Понял ваш запрос. Могу проанализировать данные по этому направлению. Уточните, какой отдел или процесс вас интересует?',
        'Интересный вопрос. Рекомендую начать с анализа текущих метрик. Хотите, я сформирую отчёт по этому направлению?',
        'Я обработал ваш запрос. Для более точного ответа уточните детали или выберите один из предложенных вариантов действий.'
    ];
    return defaults[Math.floor(Math.random() * defaults.length)];
}

// Обработка отправки формы
chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    addMessage(text, true);
    chatInput.value = '';
    const typing = showTyping();

    try {
        const data = await api('/chat/message', {
            method: 'POST',
            body: JSON.stringify({ text, chat_id: currentChatId }),
        });
        currentChatId = data.bot_message.chat_id;
        typing.remove();
        addMessage(data.bot_message.text, false);
    } catch (err) {
        typing.remove();
        addMessage(`⚠️ Ошибка: ${err.message}`, false);
    }
});

// Клик по подсказке
if (chatSuggestions) {
    chatSuggestions.addEventListener('click', (e) => {
        const btn = e.target.closest('.suggestion-btn');
        if (!btn) return;
        chatInput.value = btn.textContent;
        chatForm.dispatchEvent(new Event('submit'));
    });
}

// Новый чат
if (newChatBtn) {
    newChatBtn.addEventListener('click', () => {
        chatMessages.innerHTML = `
            <div class="message bot-message">
                <div class="message-avatar"><i class="fas fa-robot"></i></div>
                <div class="message-content">
                    <div class="message-bubble">
                        Новый чат создан! Чем могу помочь?
                    </div>
                    <div class="message-time">${getCurrentTime()}</div>
                </div>
            </div>
        `;
        if (chatSuggestions) chatSuggestions.style.display = 'flex';
        chatInput.focus();
    });
}

// Кнопка прикрепления файла (демо)
if (attachBtn) {
    attachBtn.addEventListener('click', () => {
        // Создаём скрытый input для выбора файла
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                addMessage(`📎 Прикреплён файл: ${file.name}`, true);
                const typing = showTyping();
                setTimeout(() => {
                    typing.remove();
                    addMessage(`Файл "${file.name}" получен. Анализирую...\n\nГотово! Файл содержит данные, которые могут быть полезны для оптимизации процессов. Хотите получить анализ содержимого?`, false);
                }, 1200);
            }
        };
        fileInput.click();
    });
}

// Фокус на поле ввода при загрузке
chatInput.focus();

// ===== Добавление задачи (демо) =====
addTaskBtn?.addEventListener('click', async () => {
    const title = prompt('Название задачи:');
    if (!title) return;

    try {
        const task = await api('/tasks', {
            method: 'POST',
            body: JSON.stringify({ title, description: '', priority: 'medium' }),
        });
        renderTask(task);
    } catch (err) {
        alert('Не удалось создать задачу: ' + err.message);
    }
});

function renderTask(task) {
    const list = document.getElementById('tasksList');
    const el = document.createElement('div');
    el.className = 'task-item';
    el.dataset.priority = task.priority;
    el.innerHTML = `
        <div class="task-priority ${task.priority}"></div>
        <div class="task-content">
            <h4>${task.title}</h4>
            <p>${task.description || 'Без описания'}</p>
        </div>
        <span class="task-status ${task.status}">${task.status}</span>
    `;
    list.prepend(el);
}

// ===== Клик по истории =====
document.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
        const text = item.querySelector('p').textContent;
        // Переключаемся на чат
        document.querySelector('[data-section="chat"]').click();
        chatInput.value = text;
        chatForm.dispatchEvent(new Event('submit'));
    });
});

// ===== Мобильное меню =====
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const menuToggle = document.getElementById('menuToggle');
const closeSidebar = document.getElementById('closeSidebar');

function openSidebar() {
    sidebar.classList.add('open');
    sidebarOverlay.classList.add('active');
    document.body.style.overflow = 'hidden'; // блокируем скролл фона
}

function closeSidebarFn() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('active');
    document.body.style.overflow = '';
}

menuToggle?.addEventListener('click', openSidebar);
closeSidebar?.addEventListener('click', closeSidebarFn);
sidebarOverlay?.addEventListener('click', closeSidebarFn);

// Закрывать меню при выборе раздела на мобильных
navItems.forEach(item => {
    item.addEventListener('click', () => {
        if (window.innerWidth < 1024) closeSidebarFn();
    });
});

// Закрытие по Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSidebarFn();
});

async function loadInitialData() {
    if (!authToken) return;
    try {
        const tasks = await api('/tasks');
        tasks.forEach(renderTask);
        const analytics = await api('/analytics');

    } catch (e) {
        console.warn(e);
    }
}
loadInitialData();
