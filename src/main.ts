import { 
    provideFluentDesignSystem, 
    fluentButton, 
    fluentCard, 
    fluentTabs, 
    fluentTab, 
    fluentDivider, 
    fluentTextArea, 
    fluentDataGrid,
    fluentDataGridCell,
    fluentDataGridRow 
} from '@fluentui/web-components';

import { AppRouter } from './router';
import { MatrixStore } from './state';
import './views/matrix-view';

// Register Fluent Components
provideFluentDesignSystem().register(
    fluentButton(),
    fluentCard(),
    fluentTabs(),
    fluentTab(),
    fluentDivider(),
    fluentTextArea(),
    fluentDataGrid(),
    fluentDataGridCell(),
    fluentDataGridRow()
);

const store = new MatrixStore();
const router = new AppRouter();

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initialize Persistence
    await store.init();
    console.log("Database Initialized");

    // 2. Initial Render
    // Point everything to the integrated matrix view
    router.render('/matrix');
});