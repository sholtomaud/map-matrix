export class AppRouter {
    private outlet: HTMLElement | null;
    private routes: Record<string, string>;

    constructor() {
        this.outlet = document.getElementById('router-outlet');
        this.routes = {
            '/': 'editor-view',
            '/matrix': 'matrix-view'
        };

        window.addEventListener('popstate', () => this.render(window.location.pathname));
    }

    navigate(path: string) {
        if (window.location.pathname === path) return;
        window.history.pushState({}, '', path);
        this.render(path);
    }

    render(path: string) {
        if (!this.outlet) return;
        const view = this.routes[path] || 'editor-view';
        this.outlet.innerHTML = `<${view}></${view}>`;
    }
}