import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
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
                            children: "body.coasti-demo-page { background: #D1E1EC; }",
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
});
