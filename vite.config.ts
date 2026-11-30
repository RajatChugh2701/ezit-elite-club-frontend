import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const IGNORED = ['**/dist/**', '**/dist-pe/**', '**/android/**']

// `--mode pe` builds the native PE app (mobile/index.html → dist-pe, wrapped by Capacitor).
export default defineConfig(({ mode }) =>
  mode === 'pe'
    ? {
        plugins: [react(), tailwindcss()],
        root: 'mobile',
        resolve: { alias: [{ find: /^\/src\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) }] },
        publicDir: '../public',
        server: { port: 5181, watch: { ignored: IGNORED } },
        build: { outDir: '../dist-pe', emptyOutDir: true },
      }
    : {
        plugins: [react(), tailwindcss()],
        server: { port: 5180, watch: { ignored: IGNORED } },
      },
)
