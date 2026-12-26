/**
 * Isolated workspace builders for the AI screen accessibility benchmark (#3044).
 *
 * Creates fresh temporary project directories outside the Hozo repository's
 * AGENTS.md / rules tree for all four arms:
 *   - web-plain    (React 19 + Vite + TypeScript + Tailwind CSS v4)
 *   - web-hozo     (React 19 + Vite + TypeScript + @hozo/core + @hozo/ui + @hozo/vite)
 *   - native-plain (Expo / React Native + TypeScript)
 *   - native-hozo  (Expo / React Native + TypeScript + @hozo/core + @hozo/ui + @hozo/metro)
 *
 * Dependencies are linked into each workspace's `node_modules/` from the
 * already-installed workspace packages so builds run offline and reproducibly.
 */

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(HERE, '../..')

const RESOLVE_ANCHORS = [
  path.join(REPO_ROOT, 'examples/storybook-demo/package.json'),
  path.join(REPO_ROOT, 'examples/login-demo/package.json'),
  path.join(REPO_ROOT, 'packages/tailwind-conformance/package.json'),
  path.join(REPO_ROOT, 'packages/ui/package.json'),
  path.join(REPO_ROOT, 'packages/cli/package.json'),
  path.join(REPO_ROOT, 'packages/vite/package.json'),
  path.join(REPO_ROOT, 'packages/metro/package.json'),
  path.join(REPO_ROOT, 'package.json'),
]

const cachedResolvers = RESOLVE_ANCHORS.filter((anchor) => existsSync(anchor)).map((anchor) =>
  createRequire(anchor),
)

const resolvedPackageCache = new Map()

function findPackageRoot(startFile, expectedName) {
  let dir = path.dirname(startFile)
  while (true) {
    const pkgPath = path.join(dir, 'package.json')
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
        if (pkg.name === expectedName) return dir
      } catch {
        // continue walking up
      }
    }
    const parent = path.dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/**
 * Resolves the physical directory of an already-installed package in this
 * monorepo so workspaces can link it without network access.
 */
export function resolveRepoPackageDir(packageName) {
  if (resolvedPackageCache.has(packageName)) return resolvedPackageCache.get(packageName)
  for (const req of cachedResolvers) {
    try {
      const pkgJson = req.resolve(`${packageName}/package.json`)
      const dir = path.dirname(pkgJson)
      resolvedPackageCache.set(packageName, dir)
      return dir
    } catch {
      // Some packages restrict `./package.json` in `exports`; resolve main entry and walk up.
      try {
        const entry = req.resolve(packageName)
        const dir = findPackageRoot(entry, packageName)
        if (dir) {
          resolvedPackageCache.set(packageName, dir)
          return dir
        }
      } catch {
        // Try next anchor.
      }
    }
  }
  throw new Error(
    `[ai-a11y-benchmark] could not resolve package "${packageName}" from workspace node_modules`,
  )
}

/**
 * Resolves an entry file inside an installed package in this monorepo.
 */
export function resolveRepoPackageFile(specifier) {
  for (const req of cachedResolvers) {
    try {
      return req.resolve(specifier)
    } catch {
      // Try next anchor.
    }
  }
  throw new Error(
    `[ai-a11y-benchmark] could not resolve "${specifier}" from workspace node_modules`,
  )
}

const COMMON_PACKAGES = ['react', '@types/react', 'typescript', 'esbuild']

const WEB_PLAIN_PACKAGES = [
  ...COMMON_PACKAGES,
  'react-dom',
  '@types/react-dom',
  'vite',
  '@vitejs/plugin-react',
  'tailwindcss',
]

const HOZO_PACKAGES = [
  '@hozo/core',
  '@hozo/ui',
  '@hozo/compiler',
  '@hozo/patterns',
  '@hozo/form',
  '@hozo/primitives',
  '@hozo/engine',
  '@hozo/behaviors',
  '@hozo/tailwind',
  '@hozo/typography',
  '@hozo/semantics',
  '@hozo/cli',
  '@hozo/migration-audit',
  '@hozo/svg',
  '@hozo/rn-compat',
]

const WEB_HOZO_PACKAGES = [...WEB_PLAIN_PACKAGES, '@hozo/vite', ...HOZO_PACKAGES]

const NATIVE_PLAIN_PACKAGES = [...COMMON_PACKAGES, 'react-native', 'react-test-renderer']

const NATIVE_HOZO_PACKAGES = [
  ...NATIVE_PLAIN_PACKAGES,
  'tailwindcss',
  '@hozo/metro',
  ...HOZO_PACKAGES,
]

function packagesFor(platform, arm) {
  if (platform === 'web' && arm === 'plain') return WEB_PLAIN_PACKAGES
  if (platform === 'web' && arm === 'hozo') return WEB_HOZO_PACKAGES
  if (platform === 'native' && arm === 'plain') return NATIVE_PLAIN_PACKAGES
  if (platform === 'native' && arm === 'hozo') return NATIVE_HOZO_PACKAGES
  throw new Error(`Unsupported benchmark arm: platform=${platform}, arm=${arm}`)
}

function linkDir(target, linkPath) {
  mkdirSync(path.dirname(linkPath), { recursive: true })
  if (existsSync(linkPath)) rmSync(linkPath, { recursive: true, force: true })
  const type = process.platform === 'win32' ? 'junction' : 'dir'
  symlinkSync(target, linkPath, type)
}

function packageJsonFor(platform, arm) {
  const isWeb = platform === 'web'
  const isHozo = arm === 'hozo'
  const dependencies = isWeb
    ? {
        react: '^19.2.0',
        'react-dom': '^19.2.0',
        ...(isHozo ? { '@hozo/core': 'workspace:*', '@hozo/ui': 'workspace:*' } : {}),
      }
    : {
        react: '^19.2.0',
        'react-native': '^0.87.0',
        ...(isHozo ? { '@hozo/core': 'workspace:*', '@hozo/ui': 'workspace:*' } : {}),
      }

  const devDependencies = isWeb
    ? {
        '@types/react': '^19.2.0',
        '@types/react-dom': '^19.2.0',
        '@vitejs/plugin-react': '^6.0.0',
        tailwindcss: '^4.3.0',
        typescript: '^7.0.0',
        vite: '^8.0.0',
        ...(isHozo ? { '@hozo/vite': 'workspace:*', '@hozo/cli': 'workspace:*' } : {}),
      }
    : {
        '@types/react': '^19.2.0',
        typescript: '^7.0.0',
        ...(isHozo
          ? { '@hozo/metro': 'workspace:*', '@hozo/cli': 'workspace:*', tailwindcss: '^4.3.0' }
          : {}),
      }

  return `${JSON.stringify(
    {
      name: `benchmark-${platform}-${arm}`,
      private: true,
      type: 'module',
      scripts: {
        check: 'node check.mjs',
      },
      dependencies,
      devDependencies,
    },
    null,
    2,
  )}\n`
}

function tsconfigFor(platform) {
  const compilerOptions = {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'bundler',
    jsx: 'react-jsx',
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    esModuleInterop: true,
    allowImportingTsExtensions: true,
    ...(platform === 'web'
      ? { lib: ['ES2022', 'DOM', 'DOM.Iterable'] }
      : { lib: ['ES2022'], customConditions: ['react-native'] }),
  }
  return `${JSON.stringify({ compilerOptions, include: ['src'] }, null, 2)}\n`
}

const INDEX_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light dark" />
    <title>App Screen</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`

const MAIN_TSX = `import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Screen from './Screen'
import './theme.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Screen />
  </StrictMode>,
)
`

const BASE_CANVAS_CSS = `
html,
body {
  margin: 0;
  min-height: 100%;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background-color: #ffffff;
  color: #0f172a;
}

@media (prefers-color-scheme: dark) {
  html,
  body {
    background-color: #020617;
    color: #f8fafc;
  }
}
`

function themeCssFor(arm) {
  if (arm === 'hozo') {
    return `@import "tailwindcss";\n@import "@hozo/ui/theme.css";\n${BASE_CANVAS_CSS}`
  }
  return `@import "tailwindcss";\n${BASE_CANVAS_CSS}`
}

/**
 * Vite config for `web-plain`: compiles Tailwind CSS v4 directly via
 * `tailwindcss`'s `compile()` API so every standard Tailwind utility works
 * offline with zero extra plugins.
 */
const VITE_CONFIG_PLAIN = `import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { compile } from 'tailwindcss'
import { defineConfig } from 'vite'

function collectCandidates(dir, out) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) {
      collectCandidates(full, out)
    } else if (/\\.(?:tsx|ts|jsx|js|html)$/.test(entry)) {
      const text = readFileSync(full, 'utf8')
      for (const match of text.matchAll(/[A-Za-z0-9_:\\/\\-\\[\\].!%#(),]+/g)) {
        out.add(match[0])
      }
    }
  }
}

function tailwindV4Plugin() {
  let root = process.cwd()
  return {
    name: 'benchmark-tailwind-v4',
    enforce: 'pre',
    configResolved(config) {
      root = config.root
    },
    async transform(code, id) {
      const cleanId = id.split('?')[0]
      if (!cleanId.endsWith('.css') || !code.includes('@import "tailwindcss"')) return null
      const base = path.dirname(cleanId)
      const compiled = await compile(code, {
        base,
        loadStylesheet: async (specifier, from) => {
          const resolved =
            specifier === 'tailwindcss'
              ? path.join(root, 'node_modules/tailwindcss/index.css')
              : path.resolve(from, specifier)
          return {
            path: resolved,
            base: path.dirname(resolved),
            content: readFileSync(resolved, 'utf8'),
          }
        },
      })
      const candidates = new Set()
      collectCandidates(path.join(root, 'src'), candidates)
      const htmlPath = path.join(root, 'index.html')
      try {
        for (const match of readFileSync(htmlPath, 'utf8').matchAll(/[A-Za-z0-9_:\\/\\-\\[\\].!%#(),]+/g)) {
          candidates.add(match[0])
        }
      } catch {
        // index.html optional
      }
      return { code: compiled.build([...candidates]), map: null }
    },
  }
}

export default defineConfig({
  plugins: [tailwindV4Plugin(), react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
})
`

const VITE_CONFIG_HOZO = `import { hozo } from '@hozo/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// On Windows, a workspace in os.tmpdir() on C: linking packages on another drive
// can emit \`./C:/.../node_modules/.hozo/...\` relative specifiers; normalize them
// back to absolute paths so Vite resolves the workspace's generated stylesheets.
function crossDriveHozoFixPlugin() {
  return {
    name: 'benchmark-hozo-cross-drive-fix',
    enforce: 'pre',
    resolveId(source) {
      const m = /^\\.\\/([A-Za-z]:\\/.+\\.hozo\\/.+)$/.exec(source)
      if (m) return m[1]
      return null
    },
  }
}

export default defineConfig({
  plugins: [crossDriveHozoFixPlugin(), hozo({ css: 'src/theme.css' }), react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
})
`

const METRO_CONFIG_HOZO = `const { withHozo } = require('@hozo/metro')
module.exports = withHozo({}, { css: 'src/theme.css' })
`

const HOZO_CLI_WRAPPER = `import { run } from '@hozo/cli'

const code = await run(process.argv.slice(2))
process.exitCode = code
`

function starterScreenFor(platform, arm) {
  if (platform === 'web' && arm === 'plain') {
    return `export default function Screen() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">Screen</h1>
    </div>
  )
}
`
  }
  if (platform === 'web' && arm === 'hozo') {
    return `import { Heading, View } from '@hozo/core'

export default function Screen() {
  return (
    <View className="p-6">
      <Heading level={1} className="text-2xl font-semibold text-hozo-text">
        Screen
      </Heading>
    </View>
  )
}
`
  }
  if (platform === 'native' && arm === 'plain') {
    return `import { StyleSheet, Text, View } from 'react-native'

export default function Screen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Screen</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 22, fontWeight: '600' },
})
`
  }
  return `import { Heading, View } from '@hozo/core'

export default function Screen() {
  return (
    <View className="flex-1 p-4">
      <Heading level={1} className="text-2xl font-semibold text-hozo-text">
        Screen
      </Heading>
    </View>
  )
}
`
}

function checkScriptFor(platform, arm) {
  const evalNativePath = JSON.stringify(path.join(HERE, 'eval-native.mjs'))
  if (platform === 'web') {
    const hozoSquareStep =
      arm === 'hozo'
        ? `
const hozoResult = spawnSync(process.execPath, ['hozo.mjs', 'square'], {
  cwd: process.cwd(),
  stdio: 'inherit',
})
if (hozoResult.status && hozoResult.status > 1) {
  process.exit(hozoResult.status)
}
`
        : ''

    return `import { spawnSync } from 'node:child_process'
import path from 'node:path'

const tscBin = path.join(process.cwd(), 'node_modules/typescript/bin/tsc')
const tsc = spawnSync(process.execPath, [tscBin, '--noEmit'], {
  cwd: process.cwd(),
  stdio: 'inherit',
})
if (tsc.status !== 0) process.exit(tsc.status ?? 1)
${hozoSquareStep}
const viteBin = path.join(process.cwd(), 'node_modules/vite/bin/vite.js')
const vite = spawnSync(process.execPath, [viteBin, 'build'], {
  cwd: process.cwd(),
  stdio: 'inherit',
})
if (vite.status !== 0) process.exit(vite.status ?? 1)
console.log('check passed: TypeScript and Vite production build succeeded.')
`
  }

  const hozoSquareStep =
    arm === 'hozo'
      ? `
const hozoResult = spawnSync(process.execPath, ['hozo.mjs', 'square'], {
  cwd: process.cwd(),
  stdio: 'inherit',
})
if (hozoResult.status && hozoResult.status > 1) {
  process.exit(hozoResult.status)
}
`
      : ''

  return `import { spawnSync } from 'node:child_process'
import path from 'node:path'

const tscBin = path.join(process.cwd(), 'node_modules/typescript/bin/tsc')
const tsc = spawnSync(process.execPath, [tscBin, '--noEmit'], {
  cwd: process.cwd(),
  stdio: 'inherit',
})
if (tsc.status !== 0) process.exit(tsc.status ?? 1)
${hozoSquareStep}
const smoke = spawnSync(
  process.execPath,
  [${evalNativePath}, '--smoke', process.cwd(), ${JSON.stringify(arm)}],
  {
    cwd: process.cwd(),
    stdio: 'inherit',
  },
)
if (smoke.status !== 0) process.exit(smoke.status ?? 1)
console.log('check passed: TypeScript and React Native render succeeded.')
`
}

function readmeFor(platform, arm) {
  if (platform === 'web' && arm === 'plain') {
    return `# Web App Workspace

- Stack: React 19, TypeScript, Vite, Tailwind CSS v4.
- Entry screen: \`src/Screen.tsx\` (must keep \`export default function Screen()\`).
- Verify your changes with: \`node check.mjs\`
`
  }
  if (platform === 'web' && arm === 'hozo') {
    return `# Hozo Web App Workspace

- Stack: React 19, TypeScript, Vite, Hozo (\`@hozo/core\`, \`@hozo/ui\`, \`@hozo/vite\`), Tailwind CSS v4.
- Entry screen: \`src/Screen.tsx\` (must keep \`export default function Screen()\`).
- Component reference: read \`node_modules/@hozo/ui/COMPONENTS.md\` or run \`node hozo.mjs spec <Component>\`.
- Semantic theme tokens are imported in \`src/theme.css\` (\`@hozo/ui/theme.css\`).
- Verify your changes with: \`node check.mjs\`
`
  }
  if (platform === 'native' && arm === 'plain') {
    return `# React Native App Workspace

- Stack: React 19, React Native, TypeScript.
- Entry screen: \`src/Screen.tsx\` (must keep \`export default function Screen()\`).
- Verify your changes with: \`node check.mjs\`
`
  }
  return `# Hozo React Native App Workspace

- Stack: React 19, React Native, TypeScript, Hozo (\`@hozo/core\`, \`@hozo/ui\`, \`@hozo/metro\`).
- Entry screen: \`src/Screen.tsx\` (must keep \`export default function Screen()\`).
- Component reference: read \`node_modules/@hozo/ui/COMPONENTS.md\` or run \`node hozo.mjs spec <Component>\`.
- Semantic theme tokens are imported in \`src/theme.css\` (\`@hozo/ui/theme.css\`).
- Verify your changes with: \`node check.mjs\`
`
}

/**
 * Creates an isolated benchmark workspace for the requested `(platform, arm)`.
 * When `dir` is omitted, creates a fresh directory under `os.tmpdir()`,
 * outside the Hozo repository tree.
 */
export function createWorkspace({ platform, arm, dir }) {
  const workspaceDir =
    dir ?? mkdtempSync(path.join(tmpdir(), `hozo-a11y-bench-${platform}-${arm}-`))
  mkdirSync(path.join(workspaceDir, 'src'), { recursive: true })
  mkdirSync(path.join(workspaceDir, 'node_modules'), { recursive: true })

  for (const pkg of packagesFor(platform, arm)) {
    const targetDir = resolveRepoPackageDir(pkg)
    const linkPath = path.join(workspaceDir, 'node_modules', ...pkg.split('/'))
    linkDir(targetDir, linkPath)
  }

  writeFileSync(path.join(workspaceDir, 'package.json'), packageJsonFor(platform, arm))
  writeFileSync(path.join(workspaceDir, 'tsconfig.json'), tsconfigFor(platform))
  writeFileSync(path.join(workspaceDir, 'README.md'), readmeFor(platform, arm))
  writeFileSync(path.join(workspaceDir, 'src/Screen.tsx'), starterScreenFor(platform, arm))
  writeFileSync(path.join(workspaceDir, 'check.mjs'), checkScriptFor(platform, arm))

  if (arm === 'hozo') {
    writeFileSync(path.join(workspaceDir, 'hozo.mjs'), HOZO_CLI_WRAPPER)
  }

  if (platform === 'web') {
    writeFileSync(path.join(workspaceDir, 'index.html'), INDEX_HTML)
    writeFileSync(path.join(workspaceDir, 'src/main.tsx'), MAIN_TSX)
    writeFileSync(path.join(workspaceDir, 'src/vite-env.d.ts'), 'declare module "*.css" {}\n')
    writeFileSync(path.join(workspaceDir, 'src/theme.css'), themeCssFor(arm))
    writeFileSync(
      path.join(workspaceDir, 'vite.config.mjs'),
      arm === 'hozo' ? VITE_CONFIG_HOZO : VITE_CONFIG_PLAIN,
    )
  } else if (arm === 'hozo') {
    writeFileSync(path.join(workspaceDir, 'src/theme.css'), themeCssFor('hozo'))
    writeFileSync(path.join(workspaceDir, 'metro.config.js'), METRO_CONFIG_HOZO)
  }

  return workspaceDir
}

/**
 * Builds the exact prompt sent to the model CLI.
 *
 * The product-owner task prompt (`task.prompt`) is verbatim and identical
 * across `plain` and `hozo`. Neither arm mentions accessibility, WCAG, ARIA,
 * screen readers, or keyboard shortcuts.
 */
export function buildAgentPrompt(task, { platform, arm }) {
  const stackLine =
    platform === 'web' && arm === 'plain'
      ? 'This project uses React 19, TypeScript, Vite, and Tailwind CSS v4.'
      : platform === 'web' && arm === 'hozo'
        ? 'This project uses React 19, TypeScript, Vite, Tailwind CSS v4, and Hozo (@hozo/core and @hozo/ui; see node_modules/@hozo/ui/COMPONENTS.md or run `node hozo.mjs spec <Component>`).'
        : platform === 'native' && arm === 'plain'
          ? 'This project uses React Native and TypeScript.'
          : 'This project uses React Native, TypeScript, and Hozo (@hozo/core and @hozo/ui; see node_modules/@hozo/ui/COMPONENTS.md or run `node hozo.mjs spec <Component>`).'

  return [
    `Implement the requested screen in \`src/Screen.tsx\` (keep \`export default function Screen()\`).`,
    stackLine,
    'Do not install new npm packages. Keep everything self-contained in `src/` (local mock data is fine).',
    'Before finishing, run `node check.mjs` and fix any errors it reports.',
    '',
    'Product request:',
    task.prompt,
  ].join('\n')
}
