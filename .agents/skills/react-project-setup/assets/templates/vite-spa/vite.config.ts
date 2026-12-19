import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vite-plus'
import { playwright } from 'vite-plus/test/browser-playwright'

export default defineConfig({
  plugins: [
    // Must run before the React plugin so generated route files are transformed.
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  resolve: {
    // `@/*` → `src/*` from tsconfig.json paths: aliases are defined once.
    tsconfigPaths: true,
  },
  test: {
    restoreMocks: true,
    env: {
      VITE_API_URL: 'http://localhost:3000/api',
      VITE_USE_MOCKS: 'false',
    },
    // Inline projects inherit this config (plugins, resolve, env).
    projects: [
      {
        test: {
          // Fast default: components, hooks, pages with mocked network.
          name: 'unit',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/**/*.browser.test.{ts,tsx}'],
          setupFiles: ['./src/test/setup.ts'],
        },
      },
      {
        test: {
          // Real Chromium for what jsdom can't do: layout, CSS, observers,
          // pointer and focus behavior, canvas.
          name: 'browser',
          include: ['src/**/*.browser.test.{ts,tsx}'],
          setupFiles: ['./src/test/setup.browser.ts'],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
})
