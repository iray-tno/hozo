// Node ESM/CJS resolve+load hook mirroring Metro's `.native` resolution and
// `@expo/ui@58.2.1` contract stubs so real `@hozo/patterns`, `@hozo/form`,
// `@hozo/ui`, and `@hozo/behaviors` `.native.tsx` modules execute live in Node.

import { existsSync, readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import esbuild from 'esbuild'

const require = createRequire(import.meta.url)
const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const packagesDir = path.resolve(exampleRoot, '..', '..', 'packages')
const contractsDir = path.join(exampleRoot, 'src', 'contracts')

function workspacePackageDir(specifier) {
  return path.join(packagesDir, specifier.slice('@hozo/'.length))
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const REACT_ENTRIES = new Map(
  ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'].map((specifier) => [
    specifier,
    pathToFileURL(require.resolve(specifier)).href,
  ]),
)

const CONTRACT_MAP = new Map([
  ['react-native', pathToFileURL(path.join(contractsDir, 'react-native.ts')).href],
  ['@expo/ui/swift-ui', pathToFileURL(path.join(contractsDir, 'swift-ui.ts')).href],
  [
    '@expo/ui/swift-ui/modifiers',
    pathToFileURL(path.join(contractsDir, 'swift-ui-modifiers.ts')).href,
  ],
  ['@expo/ui/jetpack-compose', pathToFileURL(path.join(contractsDir, 'jetpack-compose.ts')).href],
  [
    '@expo/ui/jetpack-compose/modifiers',
    pathToFileURL(path.join(contractsDir, 'jetpack-compose-modifiers.ts')).href,
  ],
])

const NATIVE_PACKAGES = new Set([
  '@hozo/behaviors',
  '@hozo/core',
  '@hozo/engine',
  '@hozo/form',
  '@hozo/patterns',
  '@hozo/primitives',
  '@hozo/semantics',
  '@hozo/typography',
])

function transpileTsx(filePath) {
  const source = readFileSync(filePath, 'utf8')
  const { code } = esbuild.transformSync(source, {
    loader: filePath.endsWith('.tsx') ? 'tsx' : 'ts',
    format: 'esm',
    jsx: 'automatic',
    target: 'es2022',
    sourcefile: filePath,
  })
  return code
}

let installed = false

export function installNativeHooks() {
  if (installed) return
  installed = true

  registerHooks({
    resolve(specifier, context, next) {
      const reactUrl = REACT_ENTRIES.get(specifier)
      if (reactUrl) return { url: reactUrl, shortCircuit: true }

      const contractUrl = CONTRACT_MAP.get(specifier)
      if (contractUrl) return { url: contractUrl, shortCircuit: true }

      if (specifier === '@hozo/behaviors/native') {
        const root = workspacePackageDir('@hozo/behaviors')
        return { url: pathToFileURL(path.join(root, 'src', 'native.ts')).href, shortCircuit: true }
      }
      if (specifier === '@hozo/behaviors/pressable-interaction') {
        const root = workspacePackageDir('@hozo/behaviors')
        return {
          url: pathToFileURL(path.join(root, 'src', 'pressable-interaction.ts')).href,
          shortCircuit: true,
        }
      }
      if (specifier === '@hozo/engine/project') {
        const root = workspacePackageDir('@hozo/engine')
        return {
          url: pathToFileURL(path.join(root, 'src', 'project.native.ts')).href,
          shortCircuit: true,
        }
      }

      const leaf = /^(@hozo\/[a-z-]+)\/generated\/([a-z-]+)$/.exec(specifier)
      if (leaf) {
        const [, owner, name] = leaf
        const root = workspacePackageDir(owner)
        const entry = [`${name}.native.ts`, `${name}.native.tsx`, `${name}.ts`, `${name}.tsx`]
          .map((file) => path.join(root, 'src', 'generated', file))
          .find((candidate) => existsSync(candidate))
        if (entry) return { url: pathToFileURL(entry).href, shortCircuit: true }
      }

      if (NATIVE_PACKAGES.has(specifier)) {
        const root = workspacePackageDir(specifier)
        const entry = ['index.native.ts', 'index.native.tsx']
          .map((name) => path.join(root, 'src', name))
          .find((candidate) => existsSync(candidate))
        if (entry) return { url: pathToFileURL(entry).href, shortCircuit: true }
      }

      if (specifier === '@hozo/ui') {
        const root = workspacePackageDir('@hozo/ui')
        return { url: pathToFileURL(path.join(root, 'src', 'index.ts')).href, shortCircuit: true }
      }

      return next(specifier, context)
    },
    load(url, context, next) {
      if (!url.startsWith('file://')) return next(url, context)
      const filePath = fileURLToPath(url)
      if (filePath.endsWith('.tsx')) {
        return {
          format: 'module',
          shortCircuit: true,
          source: transpileTsx(filePath),
        }
      }
      return next(url, context)
    },
  })
}
