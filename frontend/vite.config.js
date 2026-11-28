import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@fullcalendar/core/locales/es': fileURLToPath(new URL('./node_modules/@fullcalendar/react/locales/es.js', import.meta.url)),
    },
  },
  build: {
    chunkSizeWarningLimit: 1000,
  },
})
