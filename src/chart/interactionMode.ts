export function isScrollerMode(target: Element | null | undefined): boolean {
    return Boolean(
        target?.closest(".coasti-canvas")?.classList.contains("is-scroller-mode"),
    );
}
