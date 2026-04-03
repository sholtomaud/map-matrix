export class AppRouter {
    constructor() {
        this.outlet = document.getElementById('router-outlet');
        this.routes = {
            '/': 'editor-view',
            '/matrix': 'matrix-view'
        };

        window.addEventListener('popstate', () => this.render(window.location.pathname));
    }

    navigate(path) {
        if (window.location.pathname === path) return;
        window.history.pushState({}, '', path);
        this.render(path);
    }

    render(path) {
        const view = this.routes[path] || 'editor-view';
        this.outlet.innerHTML = `<${view}></${view}>`;
    }
}