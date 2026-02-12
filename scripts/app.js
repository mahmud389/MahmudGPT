// ==========================================
// MAIN APPLICATION CONTROLLER (APEX v7.0)
// ==========================================

class App {
    constructor() {
        window.app = this;
        this.currentMode = 'assistant';
        this.currentTheme = this.loadTheme();
        this.messageCount = this.loadMessageCount();
        this.maxMessages = 30;

        // Peak Reliability Initialization
        this.initialize();
        setTimeout(() => this.initialize(), 500);
        this.startWatchdog();
    }

    initialize() {
        this.applyTheme(this.currentTheme);
        this.updateQuotaDisplay();
        this.bindAllEvents();

        // Auto-Initialize Mode UI
        if (window.MODES && window.MODES[this.currentMode]) {
            const modeData = window.MODES[this.currentMode];
            this.switchMode(this.currentMode, modeData.color);
        }

        console.log("💎 MahmudGPT Apex v9 - Sovereignty Restored");
    }

    startWatchdog() {
        // Automatically fix broken UI states
        setInterval(() => {
            const welcome = document.querySelector('.welcome-message');
            const chips = document.querySelector('.suggestion-chips');
            const messages = document.querySelectorAll('.message');
            const app = document.getElementById('app');

            // 1. Force App Shell Visibility
            if (app) app.style.backgroundColor = 'transparent';

            // 2. Welcome Screen Pulse
            if (welcome && (getComputedStyle(welcome).opacity === '0' || getComputedStyle(welcome).visibility === 'hidden')) {
                welcome.style.setProperty('opacity', '1', 'important');
                welcome.style.setProperty('visibility', 'visible', 'important');
                welcome.style.setProperty('display', 'flex', 'important');
            }

            // 3. Ensure added messages are visible
            messages.forEach(msg => {
                if (getComputedStyle(msg).opacity === '0' || getComputedStyle(msg).visibility === 'hidden') {
                    msg.style.setProperty('opacity', '1', 'important');
                    msg.style.setProperty('visibility', 'visible', 'important');
                    msg.style.setProperty('transform', 'translateY(0)', 'important');
                }
            });

            // 4. Ghost Overlay Detection (Removing invisible blockers)
            const bodyChildren = document.body.children;
            for (let child of bodyChildren) {
                if (child.id !== 'app' && child.className !== 'background-layer' && child.id !== 'particle-canvas' && child.id !== 'build-popup' && child.id !== 'subscription-modal') {
                    const style = getComputedStyle(child);
                    if (style.position === 'fixed' || style.position === 'absolute') {
                        if (style.opacity === '0' || parseInt(style.zIndex) > 50) {
                            // If it's zero opacity but has a high z-index, it's a blocker
                            console.log("🚫 Ghost Overlay Removed");
                            child.style.pointerEvents = 'none';
                        }
                    }
                }
            }

            if (chips && chips.children.length === 0 && window.MODES && window.MODES[this.currentMode]) {
                this.updateSuggestionChips(window.MODES[this.currentMode].prompts);
            }
        }, 3000);
    }

    bindAllEvents() {
        // 1. Navbar: Theme Toggle
        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) {
            themeToggle.onclick = (e) => {
                e.preventDefault();
                this.toggleTheme();
            };
        }

        // 2. Navbar: Mobile Menu Hub
        const menuBtn = document.getElementById('mobile-menu-toggle');
        const sidebar = document.getElementById('mode-selector');
        if (menuBtn && sidebar) {
            menuBtn.onclick = (e) => {
                e.preventDefault();
                sidebar.classList.toggle('active');
                const i = menuBtn.querySelector('i');
                if (i) {
                    i.classList.toggle('fa-bars');
                    i.classList.toggle('fa-times');
                }
            };
        }

        // 3. Sidebar: Mode Selection
        const modeButtons = document.querySelectorAll('.mode-btn');
        modeButtons.forEach(btn => {
            btn.onclick = (e) => {
                const mode = btn.dataset.mode;
                const color = btn.dataset.color || '#bb86fc';
                this.switchMode(mode, color);

                modeButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                if (window.innerWidth <= 768 && sidebar) {
                    sidebar.classList.remove('active');
                    const i = menuBtn?.querySelector('i');
                    if (i) {
                        i.classList.add('fa-bars');
                        i.classList.remove('fa-times');
                    }
                }
            };
        });

        // 4. Action Center: Build with Mahmud
        const actionHub = document.getElementById('build-popup');
        if (actionHub) {
            actionHub.onclick = () => {
                window.open('https://wa.me/8801782242874', '_blank');
            };
        }

        // 5. Sidebar: Collapse (Double Click)
        if (sidebar) {
            sidebar.ondblclick = (e) => {
                if (e.target === sidebar || e.target.closest('.sidebar-top')) {
                    sidebar.classList.toggle('collapsed');
                }
            };
        }

        // 6. Generic Link Fixer
        document.querySelectorAll('a[href="#"]').forEach(a => {
            a.onclick = (e) => e.preventDefault();
        });
    }

    switchMode(mode, color) {
        if (window.MODES && window.MODES[mode] && window.MODES[mode].locked) {
            this.showSubscriptionModal();
            return;
        }

        this.currentMode = mode;
        this.updateAccentColor(color);

        if (window.chatManager) {
            window.chatManager.setMode(mode);
        }

        if (window.canvasManager) {
            window.canvasManager.hideCanvas();
        }

        if (window.MODES && window.MODES[mode]) {
            this.updateSuggestionChips(window.MODES[mode].prompts);
        }
        console.log(`🎯 Mode Active: ${mode}`);
    }

    showSubscriptionModal() {
        const modal = document.getElementById('subscription-modal');
        if (modal) {
            modal.style.display = 'flex';
            modal.onclick = (e) => {
                if (e.target === modal || e.target.closest('.modal-close-btn')) {
                    modal.style.display = 'none';
                }
            };
        }
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
        this.applyTheme(this.currentTheme);
        localStorage.setItem('theme', this.currentTheme);
    }

    applyTheme(theme) {
        document.body.dataset.theme = theme;
        const icon = document.querySelector('#theme-toggle i');
        if (icon) {
            icon.className = theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
        }
    }

    updateAccentColor(color) {
        if (!color) return;
        document.documentElement.style.setProperty('--color-accent', color);
        document.documentElement.style.setProperty('--color-accent-glow', `${color}33`);

        if (window.particleSystem) {
            window.particleSystem.updateColors(color);
        }
    }

    updateSuggestionChips(prompts) {
        const container = document.querySelector('.suggestion-chips');
        if (!container || !prompts) return;

        container.style.opacity = '0';
        setTimeout(() => {
            container.innerHTML = prompts.map(p => {
                const text = typeof p === 'string' ? p : p.text;
                const icon = typeof p === 'object' && p.icon ? `<i class="fas ${p.icon}"></i>` : '';
                return `<button class="chip" onclick="window.app.setInput('${text}')">${icon}${text}</button>`;
            }).join('');
            container.style.opacity = '1';
        }, 300);
    }

    setInput(text) {
        const input = document.getElementById('message-input');
        if (input) {
            input.value = text;
            input.focus();
            input.dispatchEvent(new Event('input'));
        }
    }

    incrementMessageCount() {
        this.messageCount++;
        localStorage.setItem('mahmud_quota', JSON.stringify({
            count: this.messageCount,
            date: new Date().toDateString()
        }));
        this.updateQuotaDisplay();
        return true;
    }

    loadMessageCount() {
        const data = JSON.parse(localStorage.getItem('mahmud_quota') || '{"count": 0, "date": ""}');
        return data.date === new Date().toDateString() ? data.count : 0;
    }

    updateQuotaDisplay() {
        const fill = document.querySelector('.quota-fill');
        const text = document.querySelector('.quota-count');
        if (fill && text) {
            const percent = (this.messageCount / this.maxMessages) * 100;
            fill.style.width = `${percent}%`;
            text.textContent = `${this.messageCount}/${this.maxMessages}`;
        }
    }

    loadTheme() { return localStorage.getItem('theme') || 'dark'; }
}

// Global Initialization
document.addEventListener('DOMContentLoaded', () => {
    new App();
});

// Global Helpers
window.setInput = (t) => window.app?.setInput(t);
