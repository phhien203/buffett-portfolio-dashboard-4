import { defineConfig } from 'vite-plus'

// Workspace-root Vite+ config: formatting, linting, staged-file checks, and task
// caching for every package. Package-level vite.config.ts files only hold
// build/dev/test settings.

const ignored = [
  '.agents/**',
  '.claude/**',
  '**/dist/**',
  '**/.output/**',
  '**/.next/**',
  '**/target/**',
  '**/.vitest/**',
  '**/routeTree.gen.ts',
  '**/next-env.d.ts',
  '**/mockServiceWorker.js',
]

export default defineConfig({
  staged: {
    '*.{js,jsx,ts,tsx,mjs,cjs,json,jsonc,md,css,yml,yaml}': 'vp check --fix',
  },

  fmt: {
    printWidth: 80,
    singleQuote: true,
    jsxSingleQuote: false,
    semi: false,
    trailingComma: 'all',
    arrowParens: 'always',
    sortPackageJson: true,
    sortTailwindcss: { functions: ['cn', 'cva'] },
    ignorePatterns: [...ignored, 'pnpm-lock.yaml'],
    // Third-party block · blank line · internal block (aliases → workspace
    // packages → relative) · blank line · side-effect style imports.
    sortImports: {
      internalPattern: ['@/', '@buffett-portfolio-dashboard-4/'],
      groups: [
        ['value-builtin', 'value-external', 'type-builtin', 'type-external'],
        ['value-internal', 'type-internal'],
        { newlinesBetween: false },
        [
          'value-parent',
          'type-parent',
          'value-sibling',
          'type-sibling',
          'value-index',
          'type-index',
        ],
        ['side_effect_style', 'style'],
        'unknown',
      ],
    },
  },

  lint: {
    ignorePatterns: ignored,
    plugins: [
      'eslint',
      'typescript',
      'unicorn',
      'oxc',
      'react',
      'jsx-a11y',
      'import',
      'vitest',
      'nextjs',
    ],
    categories: { correctness: 'error', suspicious: 'warn', perf: 'warn' },
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      { name: 'react-style', specifier: './lint/react-style.js' },
      { name: '@tanstack/query', specifier: '@tanstack/eslint-plugin-query' },
      { name: '@tanstack/router', specifier: '@tanstack/eslint-plugin-router' },
      { name: 'testing-library', specifier: 'eslint-plugin-testing-library' },
    ],
    options: { typeAware: true, typeCheck: true },
    rules: {
      // Toolchain
      'vite-plus/prefer-vite-plus-imports': 'error',

      // House conventions (see react-conventions)
      'react-style/namespace-import': 'error',
      'react-style/no-exported-context': 'error',
      'react-style/no-legacy-apis': 'error',
      'react-style/max-props': ['warn', { max: 5 }],
      'react/function-component-definition': [
        'error',
        {
          namedComponents: 'arrow-function',
          unnamedComponents: 'arrow-function',
        },
      ],
      'func-style': ['error', 'expression', { allowArrowFunctions: true }],
      'prefer-arrow-callback': 'error',
      'arrow-body-style': ['error', 'as-needed'],
      'react/jsx-handler-names': [
        'error',
        { eventHandlerPrefix: 'handle', eventHandlerPropPrefix: 'on' },
      ],
      'react/hook-use-state': 'error',
      'react/jsx-pascal-case': 'error',
      'react/jsx-fragments': ['error', 'syntax'],
      'react/jsx-boolean-value': 'error',
      'react/jsx-curly-brace-presence': [
        'error',
        { props: 'never', children: 'never' },
      ],
      'react/self-closing-comp': 'error',
      'react/jsx-no-useless-fragment': 'error',
      'react/no-array-index-key': 'error',
      'react/button-has-type': 'error',
      'react/no-unstable-nested-components': 'error',
      'react/jsx-no-constructed-context-values': 'error',
      'react/no-object-type-as-default-prop': 'error',
      'react/only-export-components': ['error', { allowConstantExport: true }],
      'no-nested-ternary': 'error',
      'no-else-return': ['error', { allowElseIf: false }],
      'object-shorthand': 'error',
      'prefer-template': 'error',
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'smart'],
      'no-param-reassign': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'unicorn/filename-case': [
        'error',
        { cases: { camelCase: true, pascalCase: true } },
      ],
      'unicorn/prefer-node-protocol': 'error',
      'unicorn/prefer-at': 'error',
      'unicorn/no-array-for-each': 'error',
      // Rules that fight the conventions or are noise with the automatic JSX
      // runtime and the React Compiler.
      'react/react-in-jsx-scope': 'off',
      'import/no-unassigned-import': 'off',
      'import/no-named-as-default': 'off',
      'typescript/consistent-return': 'off',
      'typescript/no-unsafe-type-assertion': 'off',

      // Accessibility
      'jsx-a11y/alt-text': 'error',
      'jsx-a11y/anchor-is-valid': 'error',
      'jsx-a11y/click-events-have-key-events': 'error',
      'jsx-a11y/no-static-element-interactions': 'error',
      'jsx-a11y/no-noninteractive-element-interactions': 'error',
      'jsx-a11y/interactive-supports-focus': 'error',
      'jsx-a11y/label-has-associated-control': 'error',
      'jsx-a11y/no-autofocus': 'error',
      'jsx-a11y/aria-props': 'error',
      'jsx-a11y/role-has-required-aria-props': 'error',
      'jsx-a11y/no-redundant-roles': 'error',
      'jsx-a11y/heading-has-content': 'error',
      'jsx-a11y/html-has-lang': 'error',

      // Rules of React + React Compiler diagnostics
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'error',
      'react/purity': 'error',
      'react/refs': 'error',
      'react/immutability': 'error',
      'react/set-state-in-render': 'error',
      'react/set-state-in-effect': 'error',
      'react/no-deriving-state-in-effects': 'error',
      'react/static-components': 'error',
      'react/globals': 'error',
      'react/preserve-manual-memoization': 'warn',
      'react/error-boundaries': 'error',

      // Modules: named exports, no cycles, type-only imports
      'import/no-default-export': 'error',
      'import/no-anonymous-default-export': 'error',
      'import/no-cycle': 'error',
      'import/no-duplicates': 'error',
      'import/first': 'error',
      'import/no-self-import': 'error',
      'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],

      // TypeScript
      'typescript/no-explicit-any': 'error',
      'typescript/consistent-type-imports': 'error',
      'typescript/consistent-type-definitions': ['error', 'interface'],
      'typescript/array-type': ['error', { default: 'array' }],
      'typescript/no-non-null-assertion': 'error',
      'typescript/no-floating-promises': 'error',
      'typescript/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      'typescript/prefer-nullish-coalescing': 'error',
      'typescript/switch-exhaustiveness-check': 'error',
      'typescript/no-unnecessary-condition': 'warn',

      // TanStack Query / Router
      '@tanstack/query/exhaustive-deps': 'error',
      '@tanstack/query/stable-query-client': 'error',
      '@tanstack/query/no-rest-destructuring': 'error',
      '@tanstack/query/no-unstable-deps': 'error',
      '@tanstack/query/infinite-query-property-order': 'error',
      '@tanstack/query/mutation-property-order': 'error',
      '@tanstack/router/create-route-property-order': 'error',
    },
    overrides: [
      {
        // Keep components small: past ~150 lines, extract hooks or children.
        files: ['**/*.tsx'],
        rules: {
          'max-lines': [
            'warn',
            { max: 150, skipBlankLines: true, skipComments: true },
          ],
        },
      },
      {
        // Tests: Testing Library + Vitest conventions.
        files: ['**/*.test.{ts,tsx}'],
        rules: {
          'testing-library/prefer-screen-queries': 'error',
          'testing-library/prefer-find-by': 'error',
          'testing-library/prefer-user-event': 'error',
          'testing-library/no-node-access': 'error',
          'testing-library/no-container': 'error',
          'testing-library/no-wait-for-side-effects': 'error',
          'testing-library/no-wait-for-multiple-assertions': 'error',
          'testing-library/await-async-queries': 'error',
          'testing-library/no-debugging-utils': 'warn',
          'testing-library/prefer-presence-queries': 'error',
          'vitest/consistent-test-it': ['error', { fn: 'it' }],
          'vitest/no-focused-tests': 'error',
          'vitest/no-disabled-tests': 'warn',
          'vitest/expect-expect': [
            'error',
            { assertFunctionNames: ['expect', 'expect.element'] },
          ],
          'vitest/valid-title': 'error',
          'max-lines': 'off',
          'react-style/max-props': 'off',
        },
      },
      {
        // Framework and tool files that require default exports or
        // non-component exports.
        files: [
          '**/*.config.{ts,js,mjs}',
          '**/*.stories.tsx',
          '**/app/**/{page,layout,template,loading,error,global-error,not-found,default,route}.tsx',
          '**/src/proxy.ts',
          'lint/**',
          '**/*.d.ts',
        ],
        rules: {
          'import/no-default-export': 'off',
          'import/no-anonymous-default-export': 'off',
          'react/only-export-components': 'off',
          'unicorn/filename-case': 'off',
        },
      },
      {
        // File-based routes: `$param`, `_layout`, `__root`, dotted segments.
        files: ['**/src/routes/**', '**/src/app/**'],
        rules: {
          'unicorn/filename-case': 'off',
          'react/only-export-components': 'off',
        },
      },
      {
        // Module boundaries: a feature imports itself (relatively), common/, and
        // workspace packages — never another feature.
        files: ['apps/*/src/features/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  regex: '^@/(features|app|routes)/',
                  message:
                    'Features must not import other features or the app shell. Use relative imports inside a feature; move shared code to @/common or a workspace package.',
                },
              ],
            },
          ],
        },
      },
      {
        // Generic code must not depend on feature or app code.
        files: ['apps/*/src/common/**', 'packages/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  regex: '^@/(features|app|routes)/',
                  message:
                    'common/ and packages/ must not import features, routes, or the app shell.',
                },
              ],
            },
          ],
        },
      },
    ],
  },

  run: {
    // package.json scripts are never cached: a cached long-running script
    // (dev, start) replays its old log and exits without starting a server.
    // To cache something, define it in an app's `run.tasks` (cached unless
    // `cache: false`) or pass `--cache` for one run.
    cache: { scripts: false },
  },
})
