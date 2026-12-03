import { mount } from "./main";

const theme = import.meta.env.VITE_COASTI_THEME ?? (import.meta.env.DEV ? "dark" : "light");
document.body.dataset.theme = theme;

const demo = document.querySelector<HTMLElement>(".coasti-stack-demo");
if (demo) mount(demo);
