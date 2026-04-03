export class EditorView extends HTMLElement {
    connectedCallback() {
        this.innerHTML = `
            <style>
                .editor-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; padding: 30px; height: 100%; box-sizing: border-box; }
                .paper { background: white; box-shadow: 0 2px 8px rgba(0,0,0,0.1); padding: 60px; overflow-y: auto; border: 1px solid #ddd; }
                h2 { font-family: "Segoe UI Semibold"; font-size: 14px; color: #666; margin-bottom: 20px; text-transform: uppercase; }
            </style>
            <div class="editor-layout">
                <div class="paper">
                    <h2>Current Text (Word)</h2>
                    <div contenteditable="true" style="outline:none">
                        Start typing or paste from Word...
                    </div>
                </div>
                <div class="paper">
                    <h2>Proposed Optimization</h2>
                    <div id="output" style="color: #888">
                        Run the Matrix Analysis to see proposed changes with track-changes styling.
                    </div>
                </div>
            </div>
        `;
    }
}
customElements.define('editor-view', EditorView);