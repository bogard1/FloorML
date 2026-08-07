import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: process.env.NODE_ENV === 'production' ? '/FloorML/' : '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@dsl': fileURLToPath(new URL('./src/dsl', import.meta.url)),
      '@domain': fileURLToPath(new URL('./src/domain', import.meta.url)),
      '@geometry': fileURLToPath(new URL('./src/geometry', import.meta.url)),
      '@commands': fileURLToPath(new URL('./src/commands', import.meta.url)),
      '@store': fileURLToPath(new URL('./src/store', import.meta.url)),
      '@editor': fileURLToPath(new URL('./src/editor', import.meta.url)),
      '@canvas': fileURLToPath(new URL('./src/canvas', import.meta.url)),
      '@components': fileURLToPath(new URL('./src/components', import.meta.url)),
      '@persistence': fileURLToPath(new URL('./src/persistence', import.meta.url)),
      '@files': fileURLToPath(new URL('./src/files', import.meta.url)),
    },
  },
})
