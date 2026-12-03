import { defineConfig, loadEnv } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");
    const isDarkMode = env.VITE_COASTI_THEME === "dark";
    const hasTransparentBackground = env.VITE_COASTI_BACKGROUND === "transparent";
    const pageBackground = hasTransparentBackground
        ? "transparent"
        : isDarkMode
            ? "#222b34"
            : "#D1E1EC";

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
                                children: [
                                    `body.coasti-demo-page { background: ${pageBackground}; }`,
                                    `body.coasti-demo-page[data-theme="dark"] { background: ${pageBackground}; }`,
                                ].join("\n"),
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
