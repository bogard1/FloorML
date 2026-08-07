import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: false,
      css: false,
      include: ['tests/**/*.spec.ts', 'tests/**/*.spec.tsx'],
      setupFiles: [
        './tests/setup/local-storage-shim.ts',
        './tests/setup/codemirror-jsdom-polyfills.ts',
      ],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/main.tsx', 'src/vite-env.d.ts'],
        reporter: ['text', 'html'],
      },
    },
  }),
)
