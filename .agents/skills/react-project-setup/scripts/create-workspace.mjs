#!/usr/bin/env node
// Scaffold a pnpm + Vite+ monorepo with one React app in apps/<app>.
//
//   node create-workspace.mjs --dir ./acme --template vite-spa|tanstack-start|nextjs
//                             [--scope @acme] [--app web] [--title "Acme"]
//                             [--no-install] [--no-git]
//
// Steps: `vp create vite:monorepo` (official base) → strip the sample packages →
// pin the latest vite-plus → strict, exact-pinned catalog → workspace overlay
// (lint, fmt, hooks, CI, Renovate) → app template → `pnpm add` every dependency
// (latest version, written exactly into the catalog) → first build → `vp check --fix`.

import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const skillDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const templatesDir = join(skillDir, 'assets', 'templates')
const appTemplates = readdirSync(templatesDir).filter((d) => d !== 'workspace')

const { values: args } = parseArgs({
  options: {
    dir: { type: 'string' },
    template: { type: 'string', default: 'vite-spa' },
    scope: { type: 'string' },
    app: { type: 'string', default: 'web' },
    title: { type: 'string' },
    'no-install': { type: 'boolean', default: false },
    'no-git': { type: 'boolean', default: false },
  },
})

if (!args.dir || !appTemplates.includes(args.template)) {
  console.error(
    `Usage: create-workspace.mjs --dir <path> --template <${appTemplates.join('|')}> [--scope @acme] [--app web]`,
  )
  process.exit(1)
}

const targetDir = resolve(args.dir)
const workspaceName = basename(targetDir)
const scope = args.scope ?? `@${workspaceName}`
const appName = args.app
const template = args.template
const appTitle =
  args.title ??
  workspaceName.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const run = (cmd, cmdArgs, cwd = targetDir) => {
  console.log(`\n$ ${cmd} ${cmdArgs.join(' ')}`)
  execFileSync(cmd, cmdArgs, { cwd, stdio: 'inherit' })
}

const output = (cmd, cmdArgs) =>
  execFileSync(cmd, cmdArgs, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()

const latestVersion = (spec) => {
  const parsed = JSON.parse(output('pnpm', ['view', spec, 'version', '--json']))
  return Array.isArray(parsed) ? parsed.at(-1) : parsed
}

const tokens = {
  __SCOPE__: scope,
  __APP__: appName,
  __APP_TITLE__: appTitle,
  __WORKSPACE__: workspaceName,
}
const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|woff2?)$/

const copyTemplate = (from, to) => {
  for (const entry of readdirSync(from)) {
    if (entry === 'template.json') continue
    const src = join(from, entry)
    const dest = join(to, entry)
    if (statSync(src).isDirectory()) {
      mkdirSync(dest, { recursive: true })
      copyTemplate(src, dest)
    } else if (BINARY.test(entry)) {
      cpSync(src, dest)
    } else {
      let content = readFileSync(src, 'utf8')
      for (const [token, value] of Object.entries(tokens)) {
        content = content.replaceAll(token, value)
      }
      writeFileSync(dest, content)
    }
  }
}

const latestSetupVpTag = () => {
  try {
    const tags = output('git', [
      'ls-remote',
      '--tags',
      '--refs',
      'https://github.com/voidzero-dev/setup-vp',
    ])
      .split('\n')
      .map((line) => line.split('refs/tags/')[1])
      .filter((tag) => tag && /^v\d+\.\d+\.\d+$/.test(tag))
      .sort((a, b) => {
        const [pa, pb] = [a, b].map((t) => t.slice(1).split('.').map(Number))
        return pa[0] - pb[0] || pa[1] - pb[1] || pa[2] - pb[2]
      })
    return tags.at(-1)
  } catch {
    return undefined
  }
}

const templateConfig = JSON.parse(
  readFileSync(join(templatesDir, template, 'template.json'), 'utf8'),
)

// 1. Official monorepo base: devEngines-pinned pnpm, Vite+ overrides, hooks.
if (existsSync(targetDir) && readdirSync(targetDir).length > 0) {
  console.error(`${targetDir} is not empty. Refusing to overwrite.`)
  process.exit(1)
}
mkdirSync(dirname(targetDir), { recursive: true })
run(
  'vp',
  [
    'create',
    'vite:monorepo',
    '--directory',
    basename(targetDir),
    '--no-interactive',
    '--no-agent',
    '--no-editor',
    '--package-manager',
    'pnpm',
    args['no-git'] ? '--no-git' : '--git',
    '--hooks',
  ],
  dirname(targetDir),
)

// 2. Empty workspace: one app, an empty packages/ folder.
for (const sample of ['apps', 'packages', 'tools']) {
  rmSync(join(targetDir, sample), { recursive: true, force: true })
}
mkdirSync(join(targetDir, 'apps'), { recursive: true })

// 3. Latest vite-plus, strict catalog, exact versions only.
const vitePlus = latestVersion('vite-plus')
// The exact Vite core alias and Vitest version this vite-plus release ships with.
const vitePlusDeps = JSON.parse(
  output('pnpm', ['view', `vite-plus@${vitePlus}`, 'dependencies', '--json']),
)
const toolchain = { vite: vitePlusDeps.vite, vitest: vitePlusDeps.vitest }
const wsPath = join(targetDir, 'pnpm-workspace.yaml')
let ws = readFileSync(wsPath, 'utf8')
  .replace(/^\s*- tools\/\*\n/m, '')
  .replace(/^catalogMode: .*$/m, "catalogMode: strict\nsavePrefix: ''")
  .replace(/^(\s+["']?vite-plus["']?:\s*).*$/m, `$1${vitePlus}`)
  .replace(/^(\s+["']?vite["']?:\s*).*$/m, `$1${toolchain.vite}`)
  .replace(/^(\s+["']?[@\w/.-]+["']?:\s*)["']?[\^~](\d[^"'\n]*)["']?$/gm, '$1$2')
  .replace(/^\s+["']?(@types\/node|typescript)["']?:.*\n/gm, '')
if (!ws.includes('catalogMode')) ws += "\ncatalogMode: strict\nsavePrefix: ''\n"
writeFileSync(wsPath, ws)

// 4. Workspace overlay.
copyTemplate(join(templatesDir, 'workspace'), targetDir)
const rootConfigPath = join(targetDir, 'vite.config.ts')
writeFileSync(
  rootConfigPath,
  readFileSync(rootConfigPath, 'utf8').replace(
    "'vitest',",
    ["'vitest',", ...(templateConfig.lintPlugins ?? []).map((p) => `'${p}',`)].join(' '),
  ),
)
cpSync(join(skillDir, 'assets', 'lint'), join(targetDir, 'lint'), {
  recursive: true,
})

const ciPath = join(targetDir, '.github', 'workflows', 'ci.yml')
const setupVpTag = latestSetupVpTag()
if (setupVpTag) {
  writeFileSync(
    ciPath,
    readFileSync(ciPath, 'utf8').replace('__SETUP_VP_VERSION__', setupVpTag),
  )
} else {
  console.warn(
    '\n! Could not resolve the latest voidzero-dev/setup-vp tag; set it in .github/workflows/ci.yml',
  )
}

const rootPkgPath = join(targetDir, 'package.json')
const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8'))
rootPkg.name = workspaceName
rootPkg.scripts = {
  ...rootPkg.scripts,
  dev: `vp run ${scope}/${appName}#dev`,
  build: 'vp run -r build',
  test: 'vp run -r test',
  e2e: 'vp run -r e2e',
  ready: 'vp check && vp run -r test && vp run -r build',
  prepare: 'vp config',
}
rootPkg.engines = { node: '>=24.11.0' }
writeFileSync(rootPkgPath, `${JSON.stringify(rootPkg, null, 2)}\n`)

// Rebase by default (see AGENTS.md): `git pull` rebases instead of merging.
if (existsSync(join(targetDir, '.git'))) {
  run('git', ['config', 'pull.rebase', 'true'])
  run('git', ['config', 'rebase.autoStash', 'true'])
}

// 5. App template.
const appDir = join(targetDir, 'apps', appName)
mkdirSync(appDir, { recursive: true })
copyTemplate(join(templatesDir, template), appDir)

// 6. Dependencies: latest versions, written exactly into the catalog.
if (!args['no-install']) {
  const filter = `${scope}/${appName}`
  const nodeMajor = readFileSync(join(targetDir, '.node-version'), 'utf8')
    .trim()
    .split('.')[0]
  run('pnpm', [
    'add',
    '-w',
    '-D',
    '@commitlint/cli',
    '@commitlint/config-conventional',
    '@tanstack/eslint-plugin-query',
    '@tanstack/eslint-plugin-router',
    'eslint-plugin-testing-library',
    `@types/node@${latestVersion(`@types/node@${nodeMajor}`)}`,
    'typescript',
  ])
  // `{vitest}` in template.json pins Vitest add-ons (browser provider) to the
  // Vitest version bundled with vite-plus, so there is one Vitest in the tree.
  const withToolchain = (list) =>
    list.map((dep) => dep.replace('{vitest}', toolchain.vitest))
  const dependencies = withToolchain(templateConfig.dependencies ?? [])
  const devDependencies = withToolchain(templateConfig.devDependencies ?? [])
  const postInstall = templateConfig.postInstall ?? []
  if (dependencies.length) run('pnpm', ['add', '--filter', filter, ...dependencies])
  if (devDependencies.length) {
    run('pnpm', ['add', '--filter', filter, '-D', ...devDependencies])
  }
  for (const [cmd, ...cmdArgs] of postInstall) run(cmd, cmdArgs, appDir)
  // Browser for Vitest browser mode and Playwright e2e.
  run('pnpm', ['exec', 'playwright', 'install', 'chromium'], appDir)
  // The first build generates framework artifacts that type-checking needs
  // (TanStack Router's routeTree.gen.ts, Next's next-env.d.ts).
  run('vp', ['run', '-r', 'build'])
  run('vp', ['check', '--fix'])
}

console.log(`
✔ Workspace ready at ${targetDir}

  apps/${appName}   ${template} app (${scope}/${appName})
  packages/         shared code goes here once it has a second consumer

Next:
  cd ${args.dir}
  vp run dev        start ${scope}/${appName}
  vp check          format + lint + type-check
  vp run -r test    unit (jsdom) + browser (Playwright) component tests
  vp run -r e2e     end-to-end tests
  vp run ready      everything CI runs
`)
