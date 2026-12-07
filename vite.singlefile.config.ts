import { defineConfig, loadEnv } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");
    const theme = (env.VITE_COASTI_THEME ?? "automatic").trim().toLowerCase();
    const hasTransparentBackground = env.VITE_COASTI_BACKGROUND === "transparent";
    const lightBackground = "#D1E1EC";
    const darkBackground = "#222b34";

    // The exported page paints its background before any script runs, so the
    // automatic theme has to express itself through a media query here.
    const backgroundRules = (() => {
        if (hasTransparentBackground) {
            return [
                "body.coasti-demo-page { background: transparent; }",
                "body.coasti-demo-page[data-theme=\"dark\"] { background: transparent; }",
            ];
        }
        if (theme === "automatic") {
            return [
                `body.coasti-demo-page { background: ${lightBackground}; }`,
                `body.coasti-demo-page[data-theme="dark"] { background: ${darkBackground}; }`,
                `@media (prefers-color-scheme: dark) { body.coasti-demo-page:not([data-theme]) { background: ${darkBackground}; } }`,
            ];
        }
        const pageBackground = theme === "dark" ? darkBackground : lightBackground;
        return [
            `body.coasti-demo-page { background: ${pageBackground}; }`,
            `body.coasti-demo-page[data-theme="dark"] { background: ${pageBackground}; }`,
        ];
    })();

    return {
        publicDir: false,
        plugins: [
            {
                name: "singlefile-export-background",
                transformIndexHtml: {
                    order: "post",
                    handler() {
                        return [
                            {
                                tag: "style",
                                attrs: { id: "singlefile-export-background" },
                                children: backgroundRules.join("\n"),
                                injectTo: "head",
                            },
                        ];
                    },
                },
            },
            viteSingleFile(),
        ],
        build: {
            outDir: "dist-singlefile",
            emptyOutDir: true,
            cssCodeSplit: false,
            assetsInlineLimit: 100_000_000,
            chunkSizeWarningLimit: 100_000_000,
        },
    };
});
