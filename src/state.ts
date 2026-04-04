export class MatrixStore {
    constructor() {
        this.dbName = "MatrixStudioDB";
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, 1);
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains("matrix_data")) {
                    db.createObjectStore("matrix_data", { keyPath: "id" });
                }
            };
            request.onsuccess = (e) => {
                this.db = e.target.result;
                resolve();
            };
            request.onerror = () => reject("IndexedDB failed to load");
        });
    }

    async save(data) {
        const tx = this.db.transaction("matrix_data", "readwrite");
        tx.objectStore("matrix_data").put({ id: "latest", ...data });
    }

    async load() {
        const tx = this.db.transaction("matrix_data", "readonly");
        return new Promise(r => {
            const req = tx.objectStore("matrix_data").get("latest");
            req.onsuccess = () => r(req.result);
        });
    }
}