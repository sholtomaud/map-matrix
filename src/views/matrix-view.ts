export class MatrixView extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
    }

    connectedCallback() {
        if (!this.shadowRoot) return;
        this.shadowRoot.innerHTML = `
            <style>
                :host { display: flex; height: 100%; background: #1b1b1b; color: #fff; }
                .sidebar { width: 300px; border-right: 1px solid #333; padding: 20px; display: flex; flex-direction: column; gap: 20px; }
                .stage { flex: 1; padding: 40px; overflow: auto; display: flex; justify-content: center; align-items: flex-start; }
                .matrix-grid { display: grid; gap: 2px; background: #333; border: 2px solid #333; }
                .cell { width: 25px; height: 25px; background: #111; }
                .cell.assoc { background: #0078d4; }
                .cell.gap { background: #d13438; }
            </style>
            <div class="sidebar">
                <fluent-card style="padding:15px; background: #252525; color: white;">
                    <h3 style="margin-top:0">Analysis Loop</h3>
                    <fluent-divider></fluent-divider>
                    <p style="font-size: 12px; color: #aaa;">NSGA-II Optimizing for Bandwidth & Density</p>
                    <fluent-button appearance="accent" id="run-loop" style="width:100%">▶ Run Optimization</fluent-button>
                </fluent-card>
                
                <fluent-data-grid id="metrics-grid" generate-header="none"></fluent-data-grid>
            </div>
            <div class="stage">
                <div id="matrix-container">
                    <!-- Matrix SVG or Grid rendered here -->
                </div>
            </div>
        `;
        this.setupListeners();
    }

    setupListeners() {
        const runBtn = this.shadowRoot?.getElementById('run-loop');
        if (runBtn) {
            runBtn.addEventListener('click', () => {
                this.dispatchEvent(new CustomEvent('start-optimization', { bubbles: true, composed: true }));
            });
        }
    }
}
customElements.define('matrix-view', MatrixView);