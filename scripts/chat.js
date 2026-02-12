// ==========================================
// CHAT FUNCTIONALITY
// ==========================================

class ChatManager {
    constructor() {
        this.messagesContainer = document.getElementById('chat-messages');
        this.messageInput = document.getElementById('message-input');
        this.chatForm = document.getElementById('chat-form');
        this.sendButton = document.getElementById('send-button');
        this.fileInput = document.getElementById('file-upload');
        this.attachButton = document.getElementById('attach-button');

        this.currentMode = 'assistant';
        this.chatHistory = this.loadChatHistory();
        this.selectedFiles = []; // Track pending files

        this.initializeEventListeners();
    }

    initializeEventListeners() {
        // Form submission
        this.chatForm.addEventListener('submit', (e) => {
            e.preventDefault();

            // GEM QUOTA CHECK
            if (window.app && !window.app.incrementMessageCount()) {
                return;
            }

            this.handleSendMessage();
        });

        // Input validation
        this.messageInput.addEventListener('input', () => {
            this.validateInput();
        });

        // Enter key handling
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });

        // File attach button click
        this.attachButton.addEventListener('click', () => {
            this.fileInput.click();
        });

        // File selection handling
        this.fileInput.addEventListener('change', (e) => {
            this.handleFileUpload(e.target.files);
        });
    }

    async handleFileUpload(files) {
        if (!files.length) return;

        for (const file of files) {
            const isImage = file.type.startsWith('image/');
            const reader = new FileReader();

            reader.onload = async (e) => {
                const base64Data = e.target.result.split(',')[1];
                this.selectedFiles.push({
                    name: file.name,
                    type: file.type,
                    data: base64Data,
                    preview: isImage ? e.target.result : null
                });

                // Visual feedback
                this.updateFileInputUI();
            };

            if (isImage) {
                reader.readAsDataURL(file);
            } else {
                // If it's a text/code file, we'll read as text too for prompt injection
                const textReader = new FileReader();
                textReader.onload = (et) => {
                    this.selectedFiles[this.selectedFiles.length - 1].textContents = et.target.result;
                };
                textReader.readAsText(file);
                reader.readAsDataURL(file); // Also get base64 for potential future use
            }
        }
    }

    updateFileInputUI() {
        // Simple visual indicator for now - can be enhanced later
        if (this.selectedFiles.length > 0) {
            this.attachButton.style.color = 'var(--color-accent)';
            this.attachButton.classList.add('breathe');
            this.messageInput.placeholder = `${this.selectedFiles.length} file(s) attached...`;
        } else {
            this.attachButton.style.color = '';
            this.attachButton.classList.remove('breathe');
            this.messageInput.placeholder = 'Type your message...';
        }
    }

    validateInput() {
        const hasContent = this.messageInput.value.trim().length > 0;
        this.sendButton.disabled = !hasContent;
    }

    handleSendMessage() {
        const message = this.messageInput.value.trim();
        const attachments = [...this.selectedFiles];

        if (!message && !attachments.length) return;

        // Clear input and files
        this.messageInput.value = '';
        this.selectedFiles = [];
        this.updateFileInputUI();
        this.validateInput();

        // Remove welcome message if present
        const welcomeMessage = this.messagesContainer.querySelector('.welcome-message');
        if (welcomeMessage) {
            fadeOut(welcomeMessage, 200, () => welcomeMessage.remove());
        }

        // Add user message (show filenames if attached)
        let displayMessage = message;
        if (attachments.length > 0) {
            const fileList = attachments.map(f => `[${f.name}]`).join(' ');
            displayMessage = `${message}\n\n*Files attached: ${fileList}*`;
        }
        this.addMessage(displayMessage, 'user');

        // Show typing indicator
        this.showTypingIndicator();

        // Prepare context if there are text files
        let finalPrompt = message;
        const imageAttachments = [];

        attachments.forEach(file => {
            if (file.type.startsWith('image/')) {
                imageAttachments.push({ mimeType: file.type, data: file.data });
            } else if (file.textContents) {
                finalPrompt += `\n\nContent of ${file.name}:\n${file.textContents}`;
            }
        });

        // Get bot response
        this.getBotResponse(finalPrompt, imageAttachments);
    }

    addMessage(text, sender = 'bot', animated = true) {
        const messageElement = document.createElement('div');
        messageElement.className = `message ${sender}`;

        const avatar = this.createAvatar(sender);
        const content = this.createMessageContent(text);

        if (sender === 'user') {
            messageElement.appendChild(content);
            messageElement.appendChild(avatar);
        } else {
            messageElement.appendChild(avatar);
            messageElement.appendChild(content);
        }

        // Add to container
        this.messagesContainer.appendChild(messageElement);

        // Animate if needed
        if (animated && !prefersReducedMotion()) {
            messageElement.style.opacity = '0';
            messageElement.style.transform = 'translateY(20px)';

            requestAnimationFrame(() => {
                messageElement.style.transition = 'opacity 400ms ease-out, transform 400ms ease-out';
                messageElement.style.opacity = '1';
                messageElement.style.transform = 'translateY(0)';
            });
        }

        // Scroll to bottom
        setTimeout(() => {
            smoothScrollToBottom(this.messagesContainer.parentElement);
        }, 100);

        // Render Math (Latex)
        if (window.renderMathInElement) {
            renderMathInElement(messageElement, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false },
                    { left: '\\(', right: '\\)', display: false },
                    { left: '\\[', right: '\\]', display: true }
                ],
                throwOnError: false
            });
        }

        // Save to history
        this.chatHistory.push({ text, sender, mode: this.currentMode, timestamp: Date.now() });
        this.saveChatHistory();
    }

    createAvatar(sender) {
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';

        if (sender === 'user') {
            avatar.textContent = '👤';
        } else {
            const mode = MODES[this.currentMode];
            avatar.textContent = mode ? mode.icon : '🤖';
        }

        return avatar;
    }

    createMessageContent(text) {
        const content = document.createElement('div');
        content.className = 'message-content';

        // Simple markdown-like formatting
        const formattedText = this.formatMessage(text);
        content.innerHTML = formattedText;

        return content;
    }

    formatMessage(text) {
        if (window.marked) {
            // Configure marked for tables and other features
            marked.setOptions({
                breaks: true,
                gfm: true,
                headerIds: false,
                mangle: false
            });

            // Parse markdown
            let html = marked.parse(text);

            // Post-process for syntax highlighting (only if not already done by marked)
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = html;
            const codeBlocks = tempDiv.querySelectorAll('pre code');
            codeBlocks.forEach(block => {
                if (window.hljs) {
                    window.hljs.highlightElement(block);
                }
            });

            return tempDiv.innerHTML;
        }

        // Fallback to simple formatting if marked is missing
        text = text.replace(/\n/g, '<br>');
        return text;
    }

    showTypingIndicator() {
        // Remove existing typing indicator if present
        this.hideTypingIndicator();

        const typingElement = document.createElement('div');
        typingElement.className = 'typing-message';
        typingElement.id = 'typing-indicator';

        const avatar = this.createAvatar('bot');
        const typingContent = document.createElement('div');
        typingContent.className = 'message-content';

        const typingIndicator = document.createElement('div');

        // Special animation for thinking mode
        if (this.currentMode === 'thinking') {
            typingIndicator.className = 'thinking-container';
            typingIndicator.innerHTML = `
                <div class="thinking-brain">🧠</div>
                <div class="thinking-text">Reasoning...</div>
            `;
        } else {
            typingIndicator.className = 'typing-indicator';
            typingIndicator.innerHTML = `
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            `;
        }

        typingContent.appendChild(typingIndicator);
        typingElement.appendChild(avatar);
        typingElement.appendChild(typingContent);

        this.messagesContainer.appendChild(typingElement);
        smoothScrollToBottom(this.messagesContainer.parentElement);
    }

    hideTypingIndicator() {
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    async getBotResponse(userMessage, images = []) {
        this.hideTypingIndicator();
        this.showTypingIndicator();

        const mode = MODES[this.currentMode];
        if (!mode) {
            this.hideTypingIndicator();
            return;
        }

        try {
            // Update mode getResponse call to support images
            const response = await mode.getResponse(userMessage, images);

            this.hideTypingIndicator();

            // Add bot message
            this.addMessage(response.text, 'bot');

            // Show canvas if response includes canvas content
            if (response.canvas && window.canvasManager) {
                setTimeout(() => {
                    window.canvasManager.showCanvas(response.canvas.type, response.canvas.content);
                }, 500);
            }
        } catch (error) {
            console.error('Error getting response:', error);
            this.hideTypingIndicator();
            this.addMessage('Sorry, I encountered an error regarding the API. Please check the console for details.', 'bot');
        }
    }

    setMode(mode) {
        this.currentMode = mode;
    }

    clearChat() {
        this.messagesContainer.innerHTML = `
      <div class="welcome-message animate-fade-in">
        <div class="welcome-icon breathe">👋</div>
        <h1 class="welcome-title">Welcome to Multi-Mode Chat</h1>
        <p class="welcome-subtitle">Choose a mode and start chatting!</p>
      </div>
    `;
        this.chatHistory = [];
        this.saveChatHistory();
    }

    loadChatHistory() {
        try {
            const history = sessionStorage.getItem('chatHistory');
            return history ? JSON.parse(history) : [];
        } catch (e) {
            console.error('Error loading chat history:', e);
            return [];
        }
    }

    saveChatHistory() {
        try {
            sessionStorage.setItem('chatHistory', JSON.stringify(this.chatHistory));
        } catch (e) {
            console.error('Error saving chat history:', e);
        }
    }
}

// Initialize chat manager when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.chatManager = new ChatManager();
    });
} else {
    window.chatManager = new ChatManager();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ChatManager;
}
