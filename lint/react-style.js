// Oxlint JS plugin (ESLint-compatible rule API) for house React conventions
// that no built-in rule covers. Registered in the workspace-root vite.config.ts:
//
//   lint: {
//     jsPlugins: [{ name: 'react-style', specifier: './lint/react-style.js' }],
//     rules: {
//       'react-style/namespace-import': 'error',
//       'react-style/no-exported-context': 'error',
//       'react-style/no-legacy-apis': 'error',
//       'react-style/max-props': ['warn', { max: 5 }],
//     },
//   }

const isPascalCase = (name) => /^[A-Z][A-Za-z0-9]*$/.test(name)

const isCreateContextCall = (node) =>
  node?.type === 'CallExpression' &&
  ((node.callee.type === 'MemberExpression' &&
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'React' &&
    node.callee.property.name === 'createContext') ||
    (node.callee.type === 'Identifier' && node.callee.name === 'createContext'))

/** `import * as React from 'react'` — no default import, no named imports. */
const namespaceImport = {
  meta: {
    type: 'suggestion',
    docs: { description: "Require `import * as React from 'react'`." },
    messages: {
      named:
        "Import React as a namespace (`import * as React from 'react'`) and use `React.{{name}}`.",
      default:
        "Use `import * as React from 'react'` instead of the default import.",
      alias: 'Name the React namespace `React`, not `{{name}}`.',
    },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value !== 'react') return
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportNamespaceSpecifier') {
            if (specifier.local.name !== 'React') {
              context.report({
                node: specifier,
                messageId: 'alias',
                data: { name: specifier.local.name },
              })
            }
          } else if (specifier.type === 'ImportDefaultSpecifier') {
            context.report({ node: specifier, messageId: 'default' })
          } else {
            const name = specifier.imported.name ?? specifier.imported.value
            context.report({
              node: specifier,
              messageId: 'named',
              data: { name },
            })
          }
        }
      },
    }
  },
}

/** Context is an implementation detail: export a provider and a hook instead. */
const noExportedContext = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow exporting a React Context object.' },
    messages: {
      exported:
        'Do not export the Context `{{name}}`. Export a `<{{base}}Provider>` and a `use{{base}}()` hook that reads it.',
    },
    schema: [],
  },
  create(context) {
    const contexts = new Set()
    const report = (node, name) =>
      context.report({
        node,
        messageId: 'exported',
        data: { name, base: name.replace(/Context$/, '') },
      })
    return {
      VariableDeclarator(node) {
        if (node.id.type === 'Identifier' && isCreateContextCall(node.init)) {
          contexts.add(node.id.name)
          if (node.parent?.parent?.type === 'ExportNamedDeclaration') {
            report(node, node.id.name)
          }
        }
      },
      'Program:exit'(program) {
        for (const statement of program.body) {
          if (
            statement.type !== 'ExportNamedDeclaration' ||
            statement.declaration
          ) {
            continue
          }
          for (const specifier of statement.specifiers) {
            if (contexts.has(specifier.local.name)) {
              report(specifier, specifier.local.name)
            }
          }
        }
      },
    }
  },
}

/** APIs React 19 replaced: forwardRef (ref is a prop), Context.Provider, React.FC. */
const noLegacyApis = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow React APIs superseded in React 19.' },
    messages: {
      forwardRef:
        '`forwardRef` is unnecessary in React 19: accept `ref` as a regular prop.',
      useContext: 'Use `React.use(Context)` instead of `React.useContext`.',
      provider:
        'Render `<{{name}} value={…}>` directly instead of `<{{name}}.Provider>`.',
      fc: 'Type props with an interface on the parameter instead of `React.FC`.',
    },
    schema: [],
  },
  create(context) {
    return {
      MemberExpression(node) {
        if (node.object.type !== 'Identifier' || node.object.name !== 'React')
          return
        const name = node.property.name
        if (name === 'forwardRef') {
          context.report({ node, messageId: 'forwardRef' })
        } else if (name === 'useContext') {
          context.report({ node, messageId: 'useContext' })
        }
      },
      TSQualifiedName(node) {
        if (
          node.left.type === 'Identifier' &&
          node.left.name === 'React' &&
          (node.right.name === 'FC' || node.right.name === 'FunctionComponent')
        ) {
          context.report({ node, messageId: 'fc' })
        }
      },
      JSXMemberExpression(node) {
        if (
          node.property.name === 'Provider' &&
          node.object.type === 'JSXIdentifier'
        ) {
          context.report({
            node,
            messageId: 'provider',
            data: { name: node.object.name },
          })
        }
      },
    }
  },
}

/** Components with many props usually do too much: split or group props. */
const maxProps = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Limit the number of destructured props of a component.',
    },
    messages: {
      tooMany:
        '`{{name}}` takes {{count}} props (max {{max}}). Split the component, group related props into an object, or use composition (children/slots).',
    },
    schema: [
      {
        type: 'object',
        properties: { max: { type: 'integer', minimum: 1 } },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const max = context.options[0]?.max ?? 5
    const check = (fn, name) => {
      if (!name || !isPascalCase(name)) return
      const [props] = fn.params
      if (props?.type !== 'ObjectPattern') return
      const count = props.properties.filter(
        (p) => p.type !== 'RestElement',
      ).length
      if (count > max) {
        context.report({
          node: props,
          messageId: 'tooMany',
          data: { name, count: String(count), max: String(max) },
        })
      }
    }
    return {
      VariableDeclarator(node) {
        const init = node.init
        if (
          node.id.type === 'Identifier' &&
          (init?.type === 'ArrowFunctionExpression' ||
            init?.type === 'FunctionExpression')
        ) {
          check(init, node.id.name)
        }
      },
      FunctionDeclaration(node) {
        check(node, node.id?.name)
      },
    }
  },
}

export default {
  meta: { name: 'react-style' },
  rules: {
    'namespace-import': namespaceImport,
    'no-exported-context': noExportedContext,
    'no-legacy-apis': noLegacyApis,
    'max-props': maxProps,
  },
}
