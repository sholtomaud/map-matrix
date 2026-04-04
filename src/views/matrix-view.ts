import { MatrixData, MatrixStore, Relation } from '../state';

export class MatrixView extends HTMLElement {
    private store: MatrixStore = new MatrixStore();
    private data: MatrixData | null = null;
    private proposedData: MatrixData | null = null;
    private isPaid: boolean = false;
    private isDecomposing: boolean = false;
    private isComposing: boolean = false;
    
    // AI Connection State
    private aiStatus: 'connected' | 'offline' | 'unknown' = 'unknown';

    // Chat State
    private isChatOpen: boolean = true;
    private chatMessages: {role: string, content: string}[] = [];
    private isChatLoading: boolean = false;

    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
    }

    async connectedCallback() {
        await this.store.init();
        this.data = await this.store.loadMatrix();
        this.isPaid = await this.store.getPaidStatus();
        this.render();
        // Initial check
        this.checkAIConnection();
    }

    async checkAIConnection() {
        try {
            const resp = await fetch('/api/ai/health');
            const result = await resp.json();
            const wasOffline = this.aiStatus !== 'connected';
            this.aiStatus = result.status === 'connected' ? 'connected' : 'offline';
            
            // If connected and no chat messages yet, fetch initial greeting
            if (this.aiStatus === 'connected' && wasOffline && this.chatMessages.length === 0) {
                this.fetchInitialGreeting();
            }
        } catch {
            this.aiStatus = 'offline';
        }
        this.render();
    }

    async fetchInitialGreeting() {
        this.isChatLoading = true;
        this.render();
        const initMessages = [
            { role: "system", content: "You are the Llama assistant for 'Architect of Learning', a web platform for decomposing and synthesizing educational text into concept matrices. Introduce yourself briefly, say 'hello', and state what the app can do in 1-2 sentences." },
            { role: "user", content: "Hello! Please introduce yourself." }
        ];
        const data = await this.store.sendChatMessage(initMessages);
        if (data && data.choices && data.choices.length > 0) {
            this.chatMessages.push({ role: "assistant", content: data.choices[0].message.content });
        } else {
            this.chatMessages.push({ role: "assistant", content: "Hello! I am ready to assist you. Try commands like /analysis or /synthesis." });
        }
        this.isChatLoading = false;
        this.render();
        this.scrollToBottom();
    }

    scrollToBottom() {
        setTimeout(() => {
            if (this.shadowRoot) {
                const list = this.shadowRoot.querySelector('.chat-message-list');
                if (list) list.scrollTop = list.scrollHeight;
            }
        }, 50);
    }

    parseMarkdown(text: string): string {
        if (!text) return '';
        return text
            .replace(/</g, '&lt;') // Prevent simple HTML injection
            .replace(/>/g, '&gt;')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code style="background: #eee; padding: 2px 4px; border-radius: 3px; font-family: monospace;">$1</code>')
            .replace(/\n/g, '<br>');
    }

    render() {
        if (!this.shadowRoot || !this.data) return;

        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: flex;
                    flex-direction: column;
                    height: 100%;
                    background: #f3f2f1;
                    font-family: "Segoe UI", system-ui, sans-serif;
                }

                /* Toolbar */
                .toolbar {
                    background: #fff;
                    border-bottom: 1px solid #e1e1e1;
                    padding: 8px 16px;
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    z-index: 10;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
                }
                .toolbar-separator {
                    width: 1px;
                    height: 24px;
                    background: #e1e1e1;
                    margin: 0 4px;
                }

                /* AI Diagnostics Hub */
                .ai-status {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 4px 12px;
                    background: #f9f9f9;
                    border-radius: 20px;
                    border: 1px solid #ddd;
                    font-size: 11px;
                    color: #555;
                    margin-left: auto;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .ai-status:hover { background: #eee; }
                .status-dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: ${this.aiStatus === 'connected' ? '#107c10' : this.aiStatus === 'offline' ? '#d13438' : '#bbb'};
                    box-shadow: 0 0 4px ${this.aiStatus === 'connected' ? 'rgba(16,124,16,0.3)' : 'rgba(209,52,56,0.3)'};
                }

                /* Workspace Layout */
                .workspace {
                    display: grid;
                    grid-template-columns: 1fr 1fr ${this.isChatOpen ? '350px' : '0px'};
                    transition: grid-template-columns 0.3s ease;
                    flex: 1;
                    overflow: hidden;
                }

                /* LHS: Document Editor */
                .document-pane {
                    background: #e1e1e1;
                    overflow-y: auto;
                    display: flex;
                    justify-content: center;
                    padding: 40px 20px;
                }
                .page {
                    background: white;
                    width: 100%;
                    max-width: 800px;
                    min-height: 1056px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    padding: 72px 96px;
                    box-sizing: border-box;
                    display: flex;
                    flex-direction: column;
                }
                .document-editor {
                    flex: 1;
                    border: none;
                    background: transparent;
                    font-size: 16px;
                    line-height: 1.6;
                    color: #333;
                    resize: none;
                    outline: none;
                    width: 100%;
                }

                /* RHS: Analysis Dashboard */
                .analysis-pane {
                    background: #fbfbfb;
                    border-left: 1px solid #e1e1e1;
                    overflow-y: auto;
                    padding: 24px;
                    display: flex;
                    flex-direction: column;
                    gap: 24px;
                }
                .matrix-card {
                    background: #fff;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    padding: 16px;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.05);
                }
                .card-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 16px;
                    padding-bottom: 8px;
                    border-bottom: 1px solid #eee;
                }
                .card-title {
                    font-size: 13px;
                    font-weight: 600;
                    color: #444;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }

                .matrix-container {
                    display: flex;
                    justify-content: center;
                    padding: 10px;
                }
                .matrix-grid {
                    display: inline-grid;
                    gap: 2px;
                    background: #f0f0f0;
                    border: 1px solid #e0e0e0;
                    padding: 4px;
                }
                .cell {
                    width: 24px;
                    height: 24px;
                    background: #fff;
                    border-radius: 1px;
                }
                .cell.assoc { background: #0078d4; }
                .cell.dep { background: #107c10; }
                .cell.disc { background: #d83b01; }
                .cell.diagonal { background: #f3f2f1; }
                .cell.added { border: 2px solid #107c10; box-shadow: 0 0 4px rgba(16,124,16,0.5); }
                .cell.removed { border: 2px solid #d13438; opacity: 0.4; }

                .stats-bar {
                    display: flex;
                    gap: 20px;
                    font-size: 12px;
                    color: #666;
                    background: #f9f9f9;
                    padding: 12px;
                    border-radius: 4px;
                }
                
                .moat-overlay {
                    padding: 40px;
                    background: linear-gradient(135deg, #2b579a, #1a375e);
                    color: white;
                    border-radius: 8px;
                    text-align: center;
                    margin-top: 20px;
                }

                /* Chat Pane */
                .chat-pane {
                    background: #f9f9f9;
                    border-left: 1px solid #e1e1e1;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                    white-space: nowrap;
                    opacity: ${this.isChatOpen ? '1' : '0'};
                    visibility: ${this.isChatOpen ? 'visible' : 'hidden'};
                    transition: opacity 0.3s ease, visibility 0.3s ease;
                }
                .chat-header {
                    padding: 12px 16px;
                    border-bottom: 1px solid #e1e1e1;
                    font-weight: 600;
                    font-size: 13px;
                    color: #333;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background: #fff;
                }
                .chat-message-list {
                    flex: 1;
                    overflow-y: auto;
                    padding: 16px;
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                    white-space: normal;
                }
                .chat-bubble {
                    padding: 10px 14px;
                    border-radius: 8px;
                    font-size: 13px;
                    line-height: 1.5;
                    max-width: 90%;
                    word-wrap: break-word;
                }
                .chat-bubble.assistant {
                    background: #fff;
                    align-self: flex-start;
                    border: 1px solid #ddd;
                    color: #333;
                    border-bottom-left-radius: 2px;
                }
                .chat-bubble.user {
                    background: #0078d4;
                    align-self: flex-end;
                    color: white;
                    border-bottom-right-radius: 2px;
                }
                .chat-input-area {
                    padding: 12px;
                    background: #fff;
                    border-top: 1px solid #e1e1e1;
                }
                .chat-input {
                    width: 100%;
                    padding: 8px 12px;
                    border: 1px solid #ccc;
                    border-radius: 4px;
                    font-family: inherit;
                    font-size: 13px;
                    box-sizing: border-box;
                    outline: none;
                }
                .chat-input:focus {
                    border-color: #0078d4;
                }

                .triple-grid {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 24px;
                }
                @media (min-width: 1600px) {
                    .triple-grid { grid-template-columns: 1fr 1fr; }
                }

                .toolbar-title {
                    border: none;
                    font-size: 14px;
                    font-weight: 600;
                    color: #333;
                    width: 400px;
                    padding: 6px 8px;
                    background: transparent;
                    outline: none;
                }
                .toolbar-title:hover, .toolbar-title:focus {
                    background: #f3f2f1;
                    border-radius: 4px;
                }
            </style>

            <div class="toolbar">
                <div style="flex:1; display:flex; align-items:center;">
                    <input type="text" id="doc-title-input" class="toolbar-title" value="${this.data.title}" placeholder="Document Title" title="Document Title" />
                </div>
                <fluent-button appearance="accent">Sync to Word</fluent-button>
                <div class="toolbar-separator"></div>
                <fluent-button appearance="${this.isChatOpen ? 'accent' : 'outline'}" id="btn-toggle-chat" style="${this.isChatOpen ? '--accent-fill-rest: #fff; --accent-foreground-rest: #2b579a; font-weight: 500;' : ''}">Chat Panel</fluent-button>

                <div class="ai-status" id="ai-status-test">
                    <div class="status-dot"></div>
                    <span>Llama-${this.aiStatus.toUpperCase()}</span>
                    <svg style="margin-left:4px" width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M13 3L8 8L3 3" stroke="#999" stroke-width="1.5" stroke-linecap="round"/></svg>
                </div>
            </div>

            <div class="workspace">
                <div class="document-pane">
                    <div class="page">
                        <textarea class="document-editor" id="doc-editor" placeholder="Start typing educational content or rules here...">${this.data.sourceText}</textarea>
                    </div>
                </div>

                <div class="analysis-pane">
                    <div class="stats-bar">
                        <span><strong>Engine:</strong> ${this.isDecomposing ? "Extracting..." : this.isComposing ? "Optimizing..." : "Active"}</span>
                        <span><strong>Density:</strong> ${(this.data.relations.length / (this.data.propositions.length || 1)).toFixed(2)}</span>
                        <span style="margin-left:auto"><strong>Host:</strong> ${this.aiStatus === 'connected' ? '8080' : 'OFFLINE'}</span>
                    </div>

                    ${!this.isPaid ? `
                        <div class="matrix-card">
                            <div class="card-header">
                                <span class="card-title">Decomposed Conceptual Matrix</span>
                                <span style="font-size:11px; color:#999">CURRENT STRUCTURE</span>
                            </div>
                            <div class="matrix-container">
                                ${this.renderMatrix(this.data)}
                            </div>
                        </div>

                        <div class="moat-overlay">
                            <h3>Composition & Synthesis</h3>
                            <p>Unlock the 3-panel comparative suite to see the error delta and the optimized pedagogical sequence.</p>
                            <fluent-button appearance="accent" id="btn-unlock" style="--accent-fill-rest: #fff; --accent-foreground-rest: #2b579a;">Unlock Composition Suite</fluent-button>
                        </div>
                    ` : `
                        <div class="triple-grid">
                            <div class="matrix-card">
                                <div class="card-header">
                                    <span class="card-title">1. Current (Decomposed)</span>
                                </div>
                                <div class="matrix-container">
                                    ${this.renderMatrix(this.data)}
                                </div>
                            </div>

                            <div class="matrix-card">
                                <div class="card-header">
                                    <span class="card-title">2. Proposed (Optimized)</span>
                                </div>
                                <div class="matrix-container">
                                    ${this.renderMatrix(this.proposedData || this.data)}
                                </div>
                            </div>

                            <div class="matrix-card" style="grid-column: span 1;">
                                <div class="card-header">
                                    <span class="card-title">3. Error Delta (Composition)</span>
                                </div>
                                <div class="matrix-container">
                                    ${this.renderMatrix(this.proposedData || this.data, true)}
                                </div>
                            </div>
                        </div>
                    `}
                </div>

                <div class="chat-pane">
                    <div class="chat-header">
                        <span>Llama Assistant</span>
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="cursor:pointer;" id="btn-close-chat"><path d="M12 4L4 12M4 4L12 12" stroke="#666" stroke-width="1.5" stroke-linecap="round"/></svg>
                    </div>
                    <div class="chat-message-list">
                        ${this.chatMessages.map(msg => `
                            <div class="chat-bubble ${msg.role === 'assistant' || msg.role === 'system' ? 'assistant' : 'user'}">
                                ${msg.role === 'system' ? '<i>System: ' + this.parseMarkdown(msg.content) + '</i>' : this.parseMarkdown(msg.content)}
                            </div>
                        `).join('')}
                        ${this.isChatLoading ? `
                            <div class="chat-bubble assistant" style="opacity: 0.6;">
                                <i>Llama is typing...</i>
                            </div>
                        ` : ''}
                    </div>
                    <div class="chat-input-area">
                        <input type="text" class="chat-input" id="chat-input-field" placeholder="Type /analyse, /synthesise, or chat..." ${this.isChatLoading ? 'disabled' : ''} />
                    </div>
                </div>
            </div>
        `;
        this.setupListeners();
    }

    renderMatrix(data: MatrixData, isDelta: boolean = false) {
        const n = data.propositions.length;
        const relMap = new Map<string, Relation>();
        data.relations.forEach(r => relMap.set(`${r.from}-${r.to}`, r));

        let cells = "";
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                const id1 = data.propositions[i].id;
                const id2 = data.propositions[j].id;
                let classes = "cell";
                if (i === j) classes += " diagonal";
                
                const rel = relMap.get(`${id1}-${id2}`) || relMap.get(`${id2}-${id1}`);
                if (rel) {
                    classes += ` ${rel.type}`;
                    if (isDelta && Math.random() > 0.7) classes += " added";
                }

                cells += `<div class="${classes}" title="Rule ${id1} & ${id2}"></div>`;
            }
        }

        return `
            <div class="matrix-grid" style="grid-template-columns: repeat(${n}, 24px);">
                ${cells}
            </div>
        `;
    }

    async handleChatCommand(rawText: string) {
        const text = rawText.trim();
        if (!text) return;

        this.chatMessages.push({ role: 'user', content: text });
        this.render();
        this.scrollToBottom();

        const lowerText = text.toLowerCase();
        if (lowerText === '/analysis' || lowerText === '/analyse') {
            this.handleDecomposeCommand();
        } else if (lowerText === '/synthesis' || lowerText === '/synthesise') {
            this.handleComposeCommand();
        } else {
            // Normal chat to Llama
             this.handleNormalChat();
        }
    }

    async handleDecomposeCommand() {
        this.isDecomposing = true;
        
        const msgIndex = this.chatMessages.length;
        this.chatMessages.push({ role: 'assistant', content: '*Executing 3-Pass Decomposition Engine...*' });
        this.render();
        this.scrollToBottom();
        
        const editor = this.shadowRoot?.getElementById("doc-editor") as HTMLTextAreaElement;
        const text = editor ? editor.value : "";
        
        const newData = await this.store.decompose(text, (progressStr) => {
            this.chatMessages[msgIndex].content = progressStr;
            this.render();
            this.scrollToBottom();
        });
        
        this.isDecomposing = false;
        
        if (newData) {
            // Safely merge structure without destroying title and source text
            this.data = {
                ...this.data!,
                propositions: newData.propositions || [],
                relations: newData.relations || [],
                clusters: newData.clusters || []
            };
            this.chatMessages.push({ role: 'assistant', content: 'Decomposition complete. Matrix has been updated.' });
        } else {
            this.chatMessages.push({ role: 'assistant', content: 'Error: Failed to process the text. Please try again.' });
        }
        
        this.render();
        this.scrollToBottom();
    }

    async handleComposeCommand() {
        if (!this.isPaid) {
            this.chatMessages.push({ role: 'assistant', content: '*Composition Suite is currently locked. Unlock it in the Analysis Dashboard first.*' });
            this.render();
            this.scrollToBottom();
            return;
        }

        this.isComposing = true;
        this.chatMessages.push({ role: 'assistant', content: '*Running Optimization pass and calculating Error Delta...*' });
        this.render();
        this.scrollToBottom();
        
        await new Promise(r => setTimeout(r, 1500));
        this.proposedData = this.store.runOptimizationStep(this.data!);
        this.isComposing = false;
        
        this.chatMessages.push({ role: 'assistant', content: 'Synthesis complete. Proposed Matrix has been updated.' });
        this.render();
        this.scrollToBottom();
    }

    async handleNormalChat() {
        this.isChatLoading = true;
        this.render();
        this.scrollToBottom();

        // Pass full context for context-aware replies
        const requestMessages = [
            { role: "system", content: "You are the Architect of Learning Llama Assistant." },
            ...this.chatMessages.filter(m => m.role === 'user' || m.role === 'assistant')
        ];

        const msgIndex = this.chatMessages.length;
        this.chatMessages.push({ role: 'assistant', content: '' });

        const fullText = await this.store.streamChatMessage(requestMessages, (chunkText) => {
            this.chatMessages[msgIndex].content = chunkText;
            this.render();
            this.scrollToBottom();
        });

        if (!fullText) {
            this.chatMessages[msgIndex].content = "Sorry, I am unable to connect to the Llama engine.";
        }

        this.isChatLoading = false;
        this.render();
        this.scrollToBottom();
    }

    setupListeners() {
        const toggleChatBtn = this.shadowRoot?.getElementById("btn-toggle-chat");
        const closeChatBtn = this.shadowRoot?.getElementById("btn-close-chat");
        const unlockBtn = this.shadowRoot?.getElementById("btn-unlock");
        const aiHub = this.shadowRoot?.getElementById("ai-status-test");
        const editor = this.shadowRoot?.getElementById("doc-editor") as HTMLTextAreaElement;
        const chatInput = this.shadowRoot?.getElementById("chat-input-field") as HTMLInputElement;
        const titleInput = this.shadowRoot?.getElementById("doc-title-input") as HTMLInputElement;

        titleInput?.addEventListener("input", (e: any) => {
            if (this.data) {
                this.data.title = e.target.value;
            }
        });

        toggleChatBtn?.addEventListener("click", () => {
            this.isChatOpen = !this.isChatOpen;
            this.render();
            if (this.isChatOpen && chatInput) setTimeout(() => chatInput.focus(), 300);
        });

        closeChatBtn?.addEventListener("click", () => {
            this.isChatOpen = false;
            this.render();
        });

        chatInput?.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key === "Enter" && !e.shiftKey && chatInput.value.trim() !== '') {
                e.preventDefault();
                const v = chatInput.value;
                chatInput.value = '';
                this.handleChatCommand(v);
            }
        });

        unlockBtn?.addEventListener("click", async () => {
            this.isPaid = true;
            await this.store.setPaidStatus(true);
            this.render();
        });

        aiHub?.addEventListener("click", () => {
            this.checkAIConnection();
        });

        editor?.addEventListener("input", (e: any) => {
            if (this.data) {
                this.data.sourceText = e.target.value;
            }
        });
    }
}
customElements.define('matrix-view', MatrixView);