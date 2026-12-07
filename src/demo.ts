import { mountScrollytelling } from "./scrolly/story";

const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");

// `VITE_COASTI_THEME` pins the theme at build time; anything else (including
// the default `automatic`) follows the operating system's colour scheme.
const pinnedTheme = (() => {
    const value = import.meta.env.VITE_COASTI_THEME?.trim().toLowerCase();
    return value === "light" || value === "dark" ? value : undefined;
})();

const applyTheme = () => {
    document.body.dataset.theme = pinnedTheme ?? (darkScheme.matches ? "dark" : "light");
};

applyTheme();
darkScheme.addEventListener("change", () => {
    if (!pinnedTheme) applyTheme();
});

const demo = document.querySelector<HTMLElement>(".coasti-scrollytelling-root");
if (demo) mountScrollytelling(demo);
