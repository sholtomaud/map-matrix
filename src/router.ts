export class AppRouter {
    private outlet: HTMLElement | null;

    constructor() {
        this.outlet = document.getElementById('router-outlet');
        window.addEventListener('popstate', () => this.render(window.location.pathname));
    }

    navigate(path: string) {
        if (window.location.pathname === path) return;
        window.history.pushState({}, '', path);
        this.render(path);
    }

    render(_path: string) {
        if (!this.outlet) return;
        // Simplified: only one view in the studio
        this.outlet.innerHTML = `<matrix-view></matrix-view>`;
    }
}