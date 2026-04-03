import { AppRouter } from './router.js';
import { MatrixStore } from './state.js';
import './views/editor-view.js';
import './views/matrix-view.js';

const store = new MatrixStore();
const router = new AppRouter();

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initialize Persistence
    await store.init();
    console.log("Database Initialized");

    // 2. Handle Navigation via Fluent Tabs
    const tabs = document.getElementById('nav-tabs');
    tabs.addEventListener('change', (e) => {
        const path = e.detail.id === 'tab-matrix' ? '/matrix' : '/';
        router.navigate(path);
    });

    // 3. Initial Render
    router.render(window.location.pathname);
});