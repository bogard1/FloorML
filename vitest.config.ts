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
    },
  }),
)
