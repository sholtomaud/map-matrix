import { AppRouter } from './router';
import { MatrixStore } from './state';
import './views/editor-view';
import './views/matrix-view';

const store = new MatrixStore();
const router = new AppRouter();

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initialize Persistence
    await store.init();
    console.log("Database Initialized");

    // 2. Handle Navigation via Fluent Tabs
    const tabs = document.getElementById('nav-tabs');
    if (tabs) {
        tabs.addEventListener('change', (e: any) => {
            const path = e.detail.id === 'tab-matrix' ? '/matrix' : '/';
            router.navigate(path);
        });
    }

    // 3. Initial Render
    router.render(window.location.pathname);
});