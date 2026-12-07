import { defineConfig } from 'vite'

// Dev/preview server is bound to all interfaces so the app can be opened
// from other devices on the local network (e.g. a phone).
export default defineConfig({
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
  },
})
