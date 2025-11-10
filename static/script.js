document.addEventListener('DOMContentLoaded', () => {
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const chatBox = document.getElementById('chat-box');
    const clearBtn = document.getElementById('clear-chat');

    // 1. Отправка сообщения
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const userMessage = userInput.value.trim();
        if (!userMessage) return;

        // Блокируем ввод и показываем индикатор загрузки
        userInput.disabled = true;
        const loadingMsg = createMessageElement('LLM is typing...', 'llm', 'loading');
        chatBox.appendChild(loadingMsg);
        chatBox.scrollTop = chatBox.scrollHeight;

        try {
            // Отправляем на сервер
            const response = await fetch('/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: userMessage })
            });

            if (!response.ok) {
                throw new Error('Server error');
            }

            const data = await response.json();

            // Удаляем индикатор загрузки
            loadingMsg.remove();

            // Добавляем сообщение пользователя
            const userMsg = createMessageElement(userMessage, 'user');
            chatBox.appendChild(userMsg);

            // Добавляем ответ LLM
            const llmMsg = createMessageElement(data.reply, 'llm');
            chatBox.appendChild(llmMsg);

            // Прокручиваем к последнему сообщению
            chatBox.scrollTop = chatBox.scrollHeight;
        } catch (error) {
            console.error('Error:', error);
            const errorMsg = createMessageElement('Sorry, something went wrong.', 'llm', 'error');
            chatBox.appendChild(errorMsg);
            chatBox.scrollTop = chatBox.scrollHeight;
        }

        // Очищаем поле ввода и снимаем блокировку
        userInput.value = '';
        userInput.disabled = false;
        userInput.focus();
    });

    // 2. Очистка чата с анимацией
    clearBtn.addEventListener('click', () => {
        const messages = chatBox.querySelectorAll('.message');
        messages.forEach((msg, index) => {
            msg.classList.add('fade-out');
            setTimeout(() => msg.remove(), 300);
        });
        // Полностью очищаем через 0.5 сек
        setTimeout(() => {
            chatBox.innerHTML = '';
        }, 500);
    });

    // 3. Создание элемента сообщения с форматированием
    function createMessageElement(text, role, extraClass = '') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role} ${extraClass}`;

        const contentSpan = document.createElement('span');
        contentSpan.className = 'formatted-text';

        // Форматируем текст: ссылки, изображения, жирный/курсив, списки
        const formattedText = formatText(text);
        contentSpan.innerHTML = formattedText;

        messageDiv.appendChild(contentSpan);
        messageDiv.classList.add('fade-in'); // Анимация появления


        return messageDiv;
    }

    // 4. Форматирование текста (Markdown → HTML)
    function formatText(text) {
        // Защищаем от XSS: заменяем < и > на HTML-сущности (кроме разрешённых тегов)
        let safeText = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // Восстанавливаем разрешённые теги после экранирования
        safeText = safeText
            // Жирный: **текст**
            .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
            // Курсив: *текст*
            .replace(/\*(.*?)\*/g, '<i>$1</i>')
            // Ссылки: http(s)://...
            .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank">$1</a>');

        // Обрабатываем изображения: ![альт](url)
        safeText = safeText.replace(
            /!\[([^\]]*)\]\(([^)]+)\)/g,
            '<img src="$2" alt="$1" class="chat-image">'
        );

        // Обрабатываем маркированные списки: - пункт
        // Разбиваем на строки, обрабатываем каждую
        const lines = safeText.split('\n');
        let listBuffer = []; // Для накопления элементов списка
        let resultLines = [];

        lines.forEach(line => {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('- ')) {
                // Это элемент списка
                const item = trimmedLine.slice(2).trim();
                listBuffer.push(`<li>${item}</li>`);
            } else {
                // Не элемент списка — закрываем текущий список (если есть) и добавляем строку
                if (listBuffer.length > 0) {
                    resultLines.push(`<ul>${listBuffer.join('')}</ul>`);
                    listBuffer = [];
                }
                resultLines.push(line);
            }
        });

        // Закрываем незавершённый список
        if (listBuffer.length > 0) {
            resultLines.push(`<ul>${listBuffer.join('')}</ul>`);
        }

        return resultLines.join('\n');
    }
});
