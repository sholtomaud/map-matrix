export class MatrixStore {
    private dbName: string;
    private db: IDBDatabase | null;

    constructor() {
        this.dbName = "MatrixStudioDB";
        this.db = null;
    }

    async init(): Promise<void> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, 1);
            request.onupgradeneeded = (e: IDBVersionChangeEvent) => {
                const db = (e.target as IDBOpenDBRequest).result;
                if (!db.objectStoreNames.contains("matrix_data")) {
                    db.createObjectStore("matrix_data", { keyPath: "id" });
                }
            };
            request.onsuccess = (e: Event) => {
                this.db = (e.target as IDBOpenDBRequest).result;
                resolve();
            };
            request.onerror = () => reject("IndexedDB failed to load");
        });
    }

    async save(data: any) {
        if (!this.db) return;
        const tx = this.db.transaction("matrix_data", "readwrite");
        tx.objectStore("matrix_data").put({ id: "latest", ...data });
    }

    async load(): Promise<any> {
        if (!this.db) return null;
        const tx = this.db.transaction("matrix_data", "readonly");
        return new Promise(r => {
            const req = tx.objectStore("matrix_data").get("latest");
            req.onsuccess = () => r(req.result);
        });
    }
}