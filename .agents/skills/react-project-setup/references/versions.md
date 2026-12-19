# Known-good versions

These versions were verified together in November 2026 on fresh scaffolds of all three templates: `vp check`, jsdom and browser tests, build, and Playwright e2e with axe all passed. The scaffold script always installs the latest versions. Use this table to sanity-check a project or to bisect after an upgrade.

| Tool                    | Version                                 | Notes                                                                                       |
| ----------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------- |
| Node                    | 24 LTS (`.node-version`)                | Vite+ hooks and Vitest 5 need ≥ 24.11                                                       |
| pnpm                    | 12.23                                   | pinned by `devEngines.packageManager`                                                       |
| vite-plus               | 1.8                                     | bundles Vite 8 (core `8.3.x`), Vitest 5.1.1, Oxlint 1.94, Oxfmt 0.79                        |
| TypeScript              | 7.0                                     | `vp check` type-checks through tsrs                                                         |
| React                   | 19.3                                    |                                                                                             |
| React Compiler          | `babel-plugin-react-compiler` 1.0       | Vite/Start: `@rolldown/plugin-babel` + `reactCompilerPreset()`. Next: `reactCompiler: true` |
| TanStack Router / Start | 1.170 / 1.169                           | `@tanstack/react-router-ssr-query` for SSR + Query                                          |
| Nitro                   | 3                                       | TanStack Start production server → `.output/server/index.mjs`                               |
| Next.js                 | 16.4                                    | `cacheComponents` + `partialPrefetching`, `typedRoutes`, `reactCompiler`                    |
| TanStack Query          | 5.108                                   |                                                                                             |
| Zod                     | 4.6                                     |                                                                                             |
| Tailwind CSS            | 4.3                                     | `@tailwindcss/vite`; Next uses `@tailwindcss/postcss`                                       |
| MSW                     | 3.0                                     | `msw/http`, `onUnhandledFrame`                                                              |
| Testing Library         | react 16.3, user-event 14.6, jest-dom 8 | jsdom project                                                                               |
| vitest-browser-react    | 2.3                                     | browser project, `@vitest/browser-playwright` = bundled Vitest version                      |
| Playwright              | 1.65                                    | `@axe-core/playwright` 4.14                                                                 |

## Upgrading

1. Upgrade `vite-plus` first: `pnpm add -D vite-plus --filter <every package that uses it>`. Then set the catalog's `vite` alias to the `vite` value from `pnpm view vite-plus@<new> dependencies`.
2. Match the Vitest add-ons to the bundled Vitest version: `pnpm add -D @vitest/browser-playwright@$(pnpm view vite-plus@<new> dependencies.vitest) --filter …`.
3. If the release notes ask for it, run `vp migrate`.
4. Run `vp run -r e2e:install`. A Playwright upgrade needs a matching Chromium build, and the browser-mode tests in `ready` use it too.
5. Run `vp run ready`, then `vp run -r e2e`.

Renovate groups these packages (`vite-plus`, React, TanStack) so they update together.
