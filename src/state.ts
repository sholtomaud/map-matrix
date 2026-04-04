export interface Proposition {
    id: number;
    text: string;
    position: number;
    llmGenerated?: boolean;
    justification?: string;
}

export interface Relation {
    from: number;
    to: number;
    type: 'assoc' | 'disc' | 'dep' | 'gap';
    justification?: string;
    llmGenerated?: boolean;
}

export interface Cluster {
    label: string;
    ids: number[];
}

export interface MatrixData {
    title: string;
    source: string;
    genre: 'expository' | 'scientific' | 'argumentative' | 'narrative' | 'legal' | 'lyric';
    sourceText: string;
    propositions: Proposition[];
    relations: Relation[];
    clusters: Cluster[];
}

export class MatrixStore {
    private dbName: string = "MatrixStudioDB";
    private db: IDBDatabase | null = null;

    async init(): Promise<void> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, 3); // Bump version for sourceText
            request.onupgradeneeded = (e: IDBVersionChangeEvent) => {
                const db = (e.target as IDBOpenDBRequest).result;
                if (!db.objectStoreNames.contains("matrix_data")) {
                    db.createObjectStore("matrix_data", { keyPath: "id" });
                }
                if (!db.objectStoreNames.contains("app_state")) {
                    db.createObjectStore("app_state", { keyPath: "key" });
                }
            };
            request.onsuccess = (e: Event) => {
                this.db = (e.target as IDBOpenDBRequest).result;
                resolve();
            };
            request.onerror = () => reject("IndexedDB failed to load");
        });
    }

    async saveMatrix(data: MatrixData) {
        if (!this.db) return;
        const tx = this.db.transaction("matrix_data", "readwrite");
        tx.objectStore("matrix_data").put({ id: "current", ...data });
    }

    async loadMatrix(): Promise<MatrixData | null> {
        if (!this.db) return null;
        const tx = this.db.transaction("matrix_data", "readonly");
        return new Promise(r => {
            const req = tx.objectStore("matrix_data").get("current");
            req.onsuccess = () => r(req.result || this.getExampleData());
        });
    }

    async setPaidStatus(status: boolean) {
        if (!this.db) return;
        const tx = this.db.transaction("app_state", "readwrite");
        tx.objectStore("app_state").put({ key: "isPaid", value: status });
    }

    async getPaidStatus(): Promise<boolean> {
        if (!this.db) return false;
        const tx = this.db.transaction("app_state", "readonly");
        return new Promise(r => {
            const req = tx.objectStore("app_state").get("isPaid");
            req.onsuccess = () => r(req.result?.value || false);
        });
    }

    async decompose(text: string, onProgress?: (progressText: string) => void): Promise<MatrixData | null> {
        const prompt = `
You are an expert system designed to perform a 3-pass decomposition of the following educational text into discrete propositions and their conceptual relations.

Text: "${text}"

Please output valid JSON matching this schema:
{
  "propositions": [
    { "id": 1, "text": "...", "position": 0.1 } 
  ],
  "relations": [
    { "from": 1, "to": 2, "type": "assoc", "justification": "..." }
  ],
  "clusters": []
}

Rules for relations type: 'assoc', 'disc', 'dep', or 'gap'. Position should be a rough relative float from 0 to 1 based on appearance.
Ensure you only return valid parseable JSON. Do not write markdown around the JSON result.`;

        const messages = [
            { role: "system", content: "You are a JSON-only API. Only output valid JSON without any markdown formatting, backticks, or conversational text. The JSON should match the schema." },
            { role: "user", content: prompt }
        ];

        try {
            const rawJson = await this.streamChatMessage(messages, (chunkText) => {
                if (onProgress) onProgress(`*Generating Matrix structure... (${chunkText.length} characters received)*`);
            });
            
            if (rawJson) {
                let jsonStr = rawJson.trim();
                // Strip markdown code blocks if the LLM ignores the instruction
                if (jsonStr.startsWith('```json')) {
                    jsonStr = jsonStr.replace(/^```json/, '').replace(/```$/, '').trim();
                } else if (jsonStr.startsWith('```')) {
                    jsonStr = jsonStr.replace(/^```/, '').replace(/```$/, '').trim();
                }
                
                const data = JSON.parse(jsonStr);
                data.sourceText = text;
                return data as MatrixData;
            }
        } catch (err) {
            console.error("Failed to parse LLM decomposition", err);
        }

        // Return null if LLM fails, so we don't overwrite user data with Ohm's law
        return null;
    }

    async streamChatMessage(messages: any[], onChunk: (text: string) => void): Promise<string> {
        try {
            const resp = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages,
                    temperature: 0.7,
                    max_tokens: 4096,
                    stream: true
                })
            });
            
            if (!resp.ok) throw new Error(`Status: ${resp.status}`);
            
            const reader = resp.body?.getReader();
            const decoder = new TextDecoder("utf-8");
            let fullText = "";
            let buffer = "";
            
            if (reader) {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    
                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';
                    
                    for (const line of lines) {
                        const trimmedLine = line.trim();
                        if (trimmedLine.startsWith('data: ')) {
                            const dataStr = trimmedLine.slice(6);
                            if (dataStr === '[DONE]') break;
                            try {
                                const payload = JSON.parse(dataStr);
                                const token = payload.choices[0]?.delta?.content || "";
                                fullText += token;
                                onChunk(fullText);
                            } catch (e) {
                                // incomplete json or parsing error, ignore
                            }
                        }
                    }
                }
            }
            return fullText;
        } catch (err) {
            console.error("Stream API error:", err);
            return "";
        }
    }

    // --- Composition (Optimization Logic) ---
    calculateBandwidth(props: Proposition[], relations: Relation[]): number {
        const idToIndex = new Map(props.map((p, i) => [p.id, i]));
        let totalBandwidth = 0;
        for (const rel of relations) {
            const i1 = idToIndex.get(rel.from);
            const i2 = idToIndex.get(rel.to);
            if (i1 !== undefined && i2 !== undefined) {
                totalBandwidth += Math.abs(i1 - i2);
            }
        }
        return totalBandwidth;
    }

    runOptimizationStep(data: MatrixData): MatrixData {
        const props = [...data.propositions];
        const n = props.length;
        let bestBandwidth = this.calculateBandwidth(props, data.relations);

        for (let k = 0; k < n * 2; k++) {
            const i = Math.floor(Math.random() * n);
            const j = Math.floor(Math.random() * n);
            if (i === j) continue;
            [props[i], props[j]] = [props[j], props[i]];
            const bw = this.calculateBandwidth(props, data.relations);
            if (bw < bestBandwidth) bestBandwidth = bw;
            else [props[i], props[j]] = [props[j], props[i]];
        }
        return { ...data, propositions: props };
    }

    getExampleData(): MatrixData {
        return {
            title: "Ohm's Law — Rules 1–12",
            source: "Leith, G. (1967). What Is Programmed Learning?",
            genre: "expository",
            sourceText: "An electric charge is produced by friction. The electron is the basic unit of charge. The electron is an impractical unit of charge. The coulomb is the practical unit of charge. Current is a flow of charge. Current is measured in coulombs per second. One coulomb per second is called an ampere. When current flows, work is done. Energy is used when work is done. Energy must be supplied for current to flow. EMF measures the rate at which energy is supplied. Energy is measured in joules.",
            propositions: [
                { id: 1, text: "An electric charge is produced by friction.", position: 0.02 },
                { id: 2, text: "The electron is the basic unit of charge.", position: 0.05 },
                { id: 3, text: "The electron is an impractical unit of charge.", position: 0.08 },
                { id: 4, text: "The coulomb is the practical unit of charge.", position: 0.11 },
                { id: 5, text: "Current is a flow of charge.", position: 0.20 },
                { id: 6, text: "Current is measured in coulombs per second.", position: 0.24 },
                { id: 7, text: "One coulomb per second is called an ampere.", position: 0.27 },
                { id: 8, text: "When current flows, work is done.", position: 0.35 },
                { id: 9, text: "Energy is used when work is done.", position: 0.38 },
                { id: 10, text: "Energy must be supplied for current to flow.", position: 0.42 },
                { id: 11, text: "EMF measures the rate at which energy is supplied.", position: 0.46 },
                { id: 12, text: "Energy is measured in joules.", position: 0.50 }
            ],
            relations: [
                { from: 1, to: 2, type: "assoc", justification: "Both establish charge." },
                { from: 2, to: 3, type: "assoc", justification: "Both unit concepts." },
                { from: 3, to: 4, type: "disc", justification: "Contrast impractical/practical." },
                { from: 4, to: 5, type: "dep", justification: "Current flow depends on charge." },
                { from: 5, to: 6, type: "dep", justification: "Measuring flow." },
                { from: 6, to: 7, type: "dep", justification: "Establishing the Ampere." },
                { from: 7, to: 8, type: "assoc", justification: "Current and work." },
                { from: 8, to: 9, type: "dep", justification: "Work and energy dependency." },
                { from: 9, to: 10, type: "dep", justification: "Energy supply flow." },
                { from: 10, to: 11, type: "dep", justification: "EMF as a rate." },
                { from: 9, to: 12, type: "assoc", justification: "Energy and Joules." },
                { from: 11, to: 12, type: "assoc", justification: "Rate and unit." }
            ],
            clusters: [
                { label: "Charge", ids: [1, 2, 3, 4] },
                { label: "Current", ids: [5, 6, 7] },
                { label: "Energy & EMF", ids: [8, 9, 10, 11, 12] }
            ]
        };
    }

    async sendChatMessage(messages: any[]): Promise<any> {
        try {
            const resp = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages,
                    temperature: 0.7,
                    max_tokens: 4096
                })
            });
            if (!resp.ok) throw new Error(`Status: ${resp.status}`);
            const data = await resp.json();
            console.log("Llama JSON Response:", data); // Debug logging
            return data;
        } catch (err) {
            console.error("Chat API error:", err);
            return null;
        }
    }
}