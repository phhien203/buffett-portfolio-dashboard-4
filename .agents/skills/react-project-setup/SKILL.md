---
name: react-project-setup
description: >-
  Scaffold and configure React projects as a pnpm 12 monorepo built on the Vite+ toolchain (`vp`: Vite 8, Vitest 5, Oxlint, Oxfmt, tsdown, Vite Task). The app lives in `apps/<name>` even when it is the only project. Includes tested templates for a Vite SPA (TanStack Router + Query), TanStack Start (SSR, server functions, Nitro), and Next.js App Router, plus exact-pinned dependencies in a strict pnpm catalog, strict TypeScript, house formatting (80 columns, single quotes, no semicolons, trailing commas), Oxlint rules that enforce the React conventions and module boundaries, jsdom and Vitest browser-mode (Playwright) test projects, `vp staged` git hooks, commitlint, CI with setup-vp, and Renovate. Use this skill whenever the user wants to start a new React, TanStack Start, or Next.js app, set up or change tooling (lint, format, tests, hooks, CI, package manager, monorepo), add a workspace package, or asks about vp / Vite+ / pnpm workspace configuration, even if they only say "create a react app" or "set up eslint/prettier".
---

# React Project Setup (pnpm 12 + Vite+ monorepo)

Every project is a pnpm workspace from day one, even with a single app. That costs one extra folder level. In exchange, adding a design system, a shared config package, or a second app later means making a folder instead of migrating the repo.

```
<workspace>/
├── apps/
│   └── web/                  the app (@scope/web): vite-spa | tanstack-start | nextjs
├── packages/                 empty until code has a second consumer
├── lint/react-style.js       Oxlint JS plugin for house rules
├── .vite-hooks/              pre-commit (`vp staged`), commit-msg (commitlint)
├── .github/workflows/ci.yml  setup-vp → vp check → test → build → e2e
├── vite.config.ts            workspace-wide fmt, lint, staged, run (no script caching)
├── pnpm-workspace.yaml       packages + strict catalog of exact versions
├── tsconfig.base.json        strict TS shared by every package
├── AGENTS.md · CLAUDE.md     commands + git workflow (rebase, --force-with-lease)
├── commitlint.config.js · renovate.json · .node-version
```

## Scaffold a new project

Use the bundled script. It always installs the **latest** versions, pins them exactly, and has been tested end to end for all three templates: `vp check`, jsdom and browser tests, build, and Playwright with axe all pass on a fresh scaffold.

```bash
node <skill-dir>/scripts/create-workspace.mjs --dir ./acme --template vite-spa
#   --template vite-spa | tanstack-start | nextjs
#   optional: --scope @acme  --app web  --title "Acme"  --no-git  --no-install
```

Requirements: Node ≥ 24.11 and the Vite+ CLI (`curl -fsSL https://vite.plus | bash`). The script pins the latest `vite-plus` itself, so the version of your global CLI doesn't matter.

What it does:

1. Runs `vp create vite:monorepo`, the official base. It sets the pnpm version in `devEngines.packageManager`, the Vite→Vite+ core alias and overrides, and the hooks.
2. Removes the sample packages.
3. Pins the latest `vite-plus` and its matching Vite core and Vitest versions.
4. Turns on the strict catalog.
5. Overlays the workspace config from `assets/templates/workspace/` and the lint plugin from `assets/lint/`.
6. Copies the app template.
7. Runs `pnpm add` for everything listed in the template's `template.json`.
8. Installs Chromium.
9. Runs a first build, which generates `routeTree.gen.ts` / `next-env.d.ts`.
10. Runs `vp check --fix`.

Then verify with `cd acme && vp run ready` (check, tests, build) and `vp run -r e2e`. Report back to the user: what was created, these commands, and any warning the script printed.

| Need                                                                                                               | Template                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Authenticated app, dashboard, or internal tool where SEO doesn't matter and static hosting is enough               | `vite-spa`: Vite 8, TanStack Router (file-based, typed), TanStack Query, Tailwind v4, React Compiler, MSW for dev mocking |
| Full-stack app wanting type-safe routing everywhere, SSR/streaming, server functions, Vite-native, deploy anywhere | `tanstack-start`: TanStack Start, SSR Query integration, server functions and server routes, Nitro output (`.output/`)    |
| RSC-first app: content/SEO-heavy, partial prerendering, large Next ecosystem, Vercel                               | `nextjs`: App Router, Server Components and Actions, Cache Components                                                     |

Framework-level guidance (server/client boundary, data loading, mutations, caching) is in `react-fullstack`.

If the script can't run, follow `references/manual-setup.md`, which covers the same steps by hand.

## How the pieces fit, and why

**pnpm 12 with a strict catalog.** Every version lives in the `catalog:` section of `pnpm-workspace.yaml`, and manifests reference it (`"react": "catalog:"`). With `catalogMode: strict` and `savePrefix: ''`, running `pnpm add <pkg> --filter @scope/web` resolves the latest version, writes it exactly (`19.3.1`, never `^19.3.1`), and references the catalog from the manifest. That gives you one file to review per upgrade and the same dependency tree on every machine. pnpm's strict `node_modules` layout also catches phantom dependencies. Commit `pnpm-lock.yaml`.

```bash
pnpm add zustand --filter @acme/web          # app dependency
pnpm add -D some-tool --filter @acme/web     # app dev dependency
pnpm add -w -D some-workspace-tool           # root tooling
```

Vitest add-ons (`@vitest/browser-playwright`, coverage providers) must match the Vitest version bundled with `vite-plus`, so the tree contains one Vitest. Check it with `vp toolchain vitest`, then run `pnpm add -D @vitest/browser-playwright@<that version>`.

**Vite+ (`vp`).** One CLI, and one config file per package:

- The root `vite.config.ts` owns `fmt`, `lint`, `staged`, and `run` for the whole workspace. Packages never get their own lint or format config. Use `lint.overrides` with globs in the root config instead.
- An app's `vite.config.ts` owns `plugins`, `resolve`, `build`, and the `test` block. Don't add `vitest.config.ts`, `.oxlintrc.json`, `.prettierrc`, or ESLint configs.
- Import `defineConfig` from `vite-plus` and test APIs from `vite-plus/test` (browser APIs from `vite-plus/test/browser*`). The `vite-plus/prefer-vite-plus-imports` lint rule enforces this.
- `vp dev | build | test | check | lint | fmt` are built-in commands. `vp run <script>` runs a package script or task. Scripts are not cached (`run.cache: { scripts: false }`), because a cached long-running script like `next dev` replays its old log and exits without starting a server. Define a `run.tasks` entry to cache something. Use `vp run -r <script>` to run it in every package, `vp run --filter @acme/web <script>` for one package, and `vp -C apps/web <builtin>` to run a built-in inside a package. Next.js keeps `next dev` / `next build` as scripts.

| Task                       | Command                                                              |
| -------------------------- | -------------------------------------------------------------------- |
| Dev server                 | `vp run dev`                                                         |
| Format + lint + type-check | `vp check` (auto-fix: `vp check --fix`)                              |
| Tests (jsdom + browser)    | `vp run -r test`; one app in watch mode: `vp -C apps/web test watch` |
| Only browser tests         | `vp -C apps/web test --project browser`                              |
| Build                      | `vp run -r build`                                                    |
| E2E                        | `vp run -r e2e`                                                      |
| Everything CI runs         | `vp run ready`                                                       |
| Run a TypeScript script    | `vpx ./scripts/seed.ts`                                              |

**Formatting.** The root `fmt` block sets: 80 columns, single quotes, no semicolons, trailing commas everywhere, sorted `package.json`, sorted Tailwind classes, and `sortImports`, which produces the house import layout (third-party block, then internal block). If the npm scope changes, update `fmt.sortImports.internalPattern`.

**Linting is how the conventions are enforced.** The root `lint` block uses the built-in plugins (eslint, typescript, unicorn, oxc, react, jsx-a11y, import, vitest, and nextjs for Next apps) plus JS plugins: the local `lint/react-style.js`, `@tanstack/eslint-plugin-query`, `@tanstack/eslint-plugin-router`, and `eslint-plugin-testing-library`. Type-aware rules and full type-checking run inside `vp check` (`typeAware` + `typeCheck`), so you never run `tsc` separately. What's enforced:

| Area              | Rules                                                                                                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| House React style | `react-style/namespace-import`, `no-exported-context`, `no-legacy-apis` (no forwardRef/useContext/.Provider/React.FC), `max-props` (5); arrow-function components; `jsx-handler-names`; `hook-use-state`; `no-nested-ternary`; `no-array-index-key`; `button-has-type`; JSX style rules; `max-lines` 150 per `.tsx` file |
| React correctness | Rules of Hooks, `exhaustive-deps`, and the React Compiler diagnostics (`purity`, `refs`, `immutability`, `set-state-in-render`, `set-state-in-effect`, `no-deriving-state-in-effects`, `static-components`, `globals`, `error-boundaries`)                                                                               |
| Modules           | named exports only (framework files exempt), `no-cycle`, `no-duplicates`, top-level `import type`; **feature boundaries**: `src/features/**` may not import `@/features/*`, `@/app/*`, or `@/routes/*`, and `common/` and `packages/` may not import features                                                            |
| TypeScript        | `no-explicit-any`, `consistent-type-imports`, interfaces for object types, no non-null assertions, `no-floating-promises`, `prefer-nullish-coalescing`, exhaustive `switch`                                                                                                                                              |
| Accessibility     | `jsx-a11y` errors: labels, alt text, keyboard handlers, ARIA validity, `lang`                                                                                                                                                                                                                                            |
| TanStack          | Query `exhaustive-deps` (keys include every variable), `stable-query-client`, `no-rest-destructuring`, property-order rules; Router `create-route-property-order`                                                                                                                                                        |
| Tests             | Testing Library (`prefer-screen-queries`, `prefer-user-event`, `prefer-find-by`, `no-node-access`, `no-container`, `await-async-queries`, …) and Vitest (`consistent-test-it`, `no-focused-tests`, `expect-expect`)                                                                                                      |
| Files             | `unicorn/filename-case` (PascalCase components, camelCase modules; route folders exempt)                                                                                                                                                                                                                                 |

To enforce a new convention, add a rule (or a rule in `lint/react-style.js`) with a comment explaining why. Prefer fixing code over disabling rules. A disable comment needs a reason: `// oxlint-disable-next-line <rule> -- <why>`.

**TypeScript.** `tsconfig.base.json` turns on `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `noImplicitOverride`, `erasableSyntaxOnly`, and bundler resolution. Each app extends it and declares `paths: { "@/*": ["./src/*"] }`. Vite reads those paths through `resolve.tsconfigPaths: true`. App `types` include `vite-plus/client` and `vite-plus/test/matchers`, so DOM matchers are typed the same way in jsdom and browser tests.

**Tests.** Each app's `test` block defines two inline projects, both inheriting the app config:

- `unit` runs in jsdom with Testing Library. It covers `*.test.ts(x)`: components, hooks, pages with the network mocked by MSW.
- `browser` runs in real Chromium through Playwright, using `vitest-browser-react`. It covers `*.browser.test.ts(x)`: components that need layout, CSS, `ResizeObserver`/`IntersectionObserver`, real focus or pointer behavior, or canvas. Browser tests load the app's global CSS.

Playwright e2e runs against a production build. See `react-testing` for how to write each kind.

**Git hooks.** Vite+ ships them, so there's no Husky or lint-staged. `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix` on staged files), and `.vite-hooks/commit-msg` runs commitlint with Conventional Commits. `prepare: vp config` installs the hooks. To bypass in an emergency: `VP_GIT_HOOKS=0 git commit …`.

**Git workflow.** History stays linear. The generated `AGENTS.md` (imported by `CLAUDE.md`) tells agents to rebase instead of merge and to push rewritten branches only with `git push --force-with-lease`, never `--force`. The script also sets `pull.rebase` and `rebase.autoStash` in the repo's local git config.

**CI** (`.github/workflows/ci.yml`). `voidzero-dev/setup-vp` is pinned to an exact release. It installs Node from `.node-version`, the pinned pnpm, and dependencies, with caching. Then: `vp check`, `vp run -r test`, `vp run -r build`, install Playwright browsers, `vp run -r e2e`, and upload the report. Steps are ordered so the fastest failures come first. **Renovate** keeps the exact pins current: patch and dev-dependency updates auto-merge, and React, TanStack, and Vite+ updates are grouped.

## Growing the workspace

- **A second consumer appears** (another app, or a shared UI kit): create `packages/<name>` (`@scope/<name>`, `private`, `exports`) and add it with `pnpm add @scope/<name> --workspace --filter @scope/web`. Internal packages can export TypeScript source with no build step. Use `vp pack` only when publishing. See `references/manual-setup.md#shared-packages`.
- Apps are leaves. Packages never import apps. The lint rules enforce this.

## Existing projects

Run `vp migrate` (it moves Vitest/ESLint/Prettier/Husky setup onto Vite+). Then move the app into `apps/<name>`, apply the strict catalog, re-add dependencies so they land in the catalog, and copy the `fmt` and `lint` blocks from `assets/templates/workspace/vite.config.ts`. Make each step its own commit, and run `vp run ready` after each one. See `references/manual-setup.md#converting-an-existing-repo`.

## References

- `references/manual-setup.md`: every file and command the script produces, shared packages, converting an existing repo.
- `references/versions.md`: known-good versions verified together, and the order to upgrade in.
- `assets/templates/`: `workspace/`, `vite-spa/`, `tanstack-start/`, `nextjs/`. Tokens: `__SCOPE__`, `__APP__`, `__APP_TITLE__`. Each app's `template.json` lists its dependencies.
