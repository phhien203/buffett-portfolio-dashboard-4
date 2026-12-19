# Manual setup

What `scripts/create-workspace.mjs` does, step by step — for environments where the script can't run, for converting an existing repo, and for growing the workspace.

## Contents

1. Workspace base
2. Strict exact-pinned catalog
3. Root config overlay
4. App package
5. Dependencies
6. First build and checks
7. Shared packages
8. Converting an existing single-package repo

## 1. Workspace base

```bash
vp create vite:monorepo --directory acme --no-interactive --no-agent --no-editor --package-manager pnpm --git --hooks
cd acme
rm -rf apps packages tools && mkdir -p apps packages && touch packages/.gitkeep
```

`--directory` must be relative. The base gives you `devEngines.packageManager` (pnpm pinned), the `vite`→Vite+ core alias in the catalog with matching `overrides`, `.vite-hooks/pre-commit`, and `prepare: vp config`.

## 2. Strict exact-pinned catalog

Edit `pnpm-workspace.yaml`:

```yaml
packages:
  - apps/*
  - packages/*

catalogMode: strict # every dependency must come from the catalog
savePrefix: '' # `pnpm add` writes 1.2.3, not ^1.2.3

catalog:
  # latest vite-plus, and the exact `vite` alias it depends on:
  #   pnpm view vite-plus version
  #   pnpm view vite-plus@<x.y.z> dependencies   → vite: npm:@voidzero-dev/vite-plus-core@<core>
  vite: npm:@voidzero-dev/vite-plus-core@<core>
  vite-plus: <x.y.z>
overrides:
  vite@*: 'catalog:'
peerDependencyRules: # keep whatever the base generated
```

Remove `- tools/*`, and the generated `@types/node` and `typescript` ranges; they're re-added exactly below.

## 3. Root config overlay

Copy from `assets/templates/workspace/` (replace `__SCOPE__` with the npm scope, e.g. `@acme`):

- `vite.config.ts` — fmt (80 cols, single quotes, no semicolons, trailing commas, `sortImports`), lint (plugins, JS plugins, house rules, boundary overrides), staged, run (no script caching). For Next.js apps add `'nextjs'` to `lint.plugins`.
- `tsconfig.base.json`, `tsconfig.json`
- `lint/react-style.js` (from `assets/lint/`) — namespace-import, no-exported-context, no-legacy-apis, max-props
- `.vite-hooks/commit-msg`, `commitlint.config.js`
- `.github/workflows/ci.yml` — replace `__SETUP_VP_VERSION__` with the newest exact tag from https://github.com/voidzero-dev/setup-vp/releases (`git ls-remote --tags https://github.com/voidzero-dev/setup-vp`)
- `renovate.json`, `.node-version`
- `AGENTS.md`, `CLAUDE.md` — commands and git workflow (replace `__WORKSPACE__`, `__APP__`, `__SCOPE__`); then `git config pull.rebase true && git config rebase.autoStash true`

Root `package.json` scripts:

```json
{
  "scripts": {
    "dev": "vp run @acme/web#dev",
    "build": "vp run -r build",
    "test": "vp run -r test",
    "e2e": "vp run -r e2e",
    "ready": "vp check && vp run -r test && vp run -r build",
    "prepare": "vp config"
  },
  "engines": { "node": ">=24.11.0" }
}
```

## 4. App package

Copy `assets/templates/<vite-spa|tanstack-start|nextjs>/` to `apps/web/`, replacing `__SCOPE__`, `__APP__` (`web`), `__APP_TITLE__`. Don't copy `template.json` — it lists the dependencies, extra lint plugins, and post-install commands for step 5.

## 5. Dependencies

```bash
pnpm add -w -D @commitlint/cli @commitlint/config-conventional \
  @tanstack/eslint-plugin-query @tanstack/eslint-plugin-router eslint-plugin-testing-library \
  typescript @types/node@<exact 24.x>
pnpm add --filter @acme/web <template.json "dependencies">
# replace {vitest} with: pnpm view vite-plus@<x.y.z> dependencies.vitest
pnpm add --filter @acme/web -D <template.json "devDependencies">
# template.json "postInstall" (Vite SPA: msw init public --save), then:
cd apps/web && pnpm exec playwright install chromium && cd ../..
```

Check `pnpm-workspace.yaml` afterwards: every entry must be an exact version.

## 6. First build and checks

```bash
vp run -r build      # generates routeTree.gen.ts / next-env.d.ts
vp check --fix
vp run -r e2e:install   # browser-mode unit tests in `ready` need Chromium too
vp run ready
vp run -r e2e
```

## 7. Shared packages

Create a package only when code has a second consumer (a second app, or a design system you want versioned separately).

```
packages/ui/
├── package.json
├── tsconfig.json        { "extends": "../../tsconfig.base.json", "include": ["src"] }
├── vite.config.ts       only `pack` (and `test`) blocks
└── src/index.ts
```

```json
{
  "name": "@acme/ui",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": { "test": "vp test" },
  "peerDependencies": { "react": "catalog:" },
  "devDependencies": { "react": "catalog:", "vite-plus": "catalog:" }
}
```

- Internal-only packages can export TypeScript source directly (`"exports": { ".": "./src/index.ts" }`) — the consuming app's bundler compiles them, no build step. Add `vp pack` (tsdown) and `"exports"` pointing at `dist/` only when publishing.
- Next.js apps must list source-exporting workspace packages in `transpilePackages: ['@acme/ui']` (Vite and TanStack Start compile them automatically).
- React is a `peerDependency` of UI packages so the app's single React instance is used.
- Consume with `pnpm add @acme/ui --workspace --filter @acme/web`; import as `@acme/ui` (counts as internal for import sorting via `fmt.sortImports.internalPattern`).
- Packages must not import apps or `@/` app aliases — the root lint override enforces it.

## 8. Converting an existing repo

1. Commit everything. Create the workspace skeleton (steps 1–3) in the repo root, then `git mv` the existing app (src, public, index.html, configs) into `apps/web/`.
2. `vp migrate` inside `apps/web` to move Vitest/Oxlint/Prettier/ESLint/Husky configuration onto Vite+. Review its summary.
3. Move remaining lint/format settings into the root `vite.config.ts`; delete `.eslintrc*`, `.prettierrc*`, `.oxlintrc.json`, `.husky/`, `lint-staged` config.
4. Re-add dependencies through `pnpm add --filter @acme/web …` so they land in the strict catalog with exact versions.
5. Fix what `vp check` reports in a separate commit from the move, so history stays readable.
