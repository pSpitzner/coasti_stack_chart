import { mountScrollytelling } from "./scrolly/mount";

const theme = import.meta.env.VITE_COASTI_THEME ?? (import.meta.env.DEV ? "dark" : "light");
document.body.dataset.theme = theme;

const demo = document.querySelector<HTMLElement>(".coasti-scrollytelling-root");
if (demo) mountScrollytelling(demo);
