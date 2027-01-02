// Runs the Native backend's output.
//
// What this establishes, and what it doesn't, is worth being exact about.
// React Native ships Flow-typed JavaScript that Node can't parse, so the
// real `react-native` is not importable here and this renders against a
// stub. So it does **not** prove that React Native's runtime accepts the
// output -- only a device or a simulator does that.
//
// What it does prove is the part nothing else touches: that the generated
// module parses and evaluates, that the tree it builds has the styles and
// props on the components they were meant for, and that Hozo's own runtime
// components behave -- `HozoSpaced` distributing a parent's `space-*` over
// children, `HozoDialog` opening. Those are ordinary React, and until now
// they had never run.
//
// It pairs with the type check, which asks React Native's own declarations
// whether each emitted style is one it would accept. Types say the styles
// are valid; this says the tree is assembled correctly.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Compiler } from '@hozo/compiler'
import { transformHozoSource } from '@hozo/metro'
import { checkTextOutside } from './text-outside.ts'

const require = createRequire(import.meta.url)

// Redirects every `react-native` import in the graph -- the generated
// module's, and `@hozo/engine`'s and `@hozo/behaviors`'s own -- to the stub.
// A `require` shim isn't enough: those packages are ESM and Node's loader
// resolves their imports before any of this runs.
// `act` warns without it, and the warning is noise rather than signal
// here: this is a renderer, not a test of concurrent behaviour.
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
checkTextOutside()

// One React for the whole graph: the one the renderer uses. The native demo
// installs its own, because React Native 0.89 needs a newer React than the
// packages develop against, and a screen loaded from there would otherwise
// call hooks on a React that nothing is rendering. Resolved here rather than
// in the hook, where asking again would enter the hook again.
const REACT = new Map(
  ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'].map((specifier) => [
    specifier,
    pathToFileURL(require.resolve(specifier)).href,
  ]),
)

const NATIVE_SVG = `data:text/javascript,${['Svg', 'Path', 'Circle', 'Ellipse', 'Line', 'Polygon', 'Polyline', 'Rect'].map((tag) => `export const ${tag}='${tag}';`).join('')}`

registerHooks({
  resolve(specifier, context, next) {
    const react = REACT.get(specifier)
    if (react !== undefined) return { url: react, shortCircuit: true }
    if (specifier === 'react-native') {
      return { url: new URL('./react-native-stub.js', import.meta.url).href, shortCircuit: true }
    }
    // A generated-code leaf, from whichever package publishes it: the
    // `.native.ts` twin when there is one, as Metro would pick, and the
    // single implementation otherwise. `@hozo/core`'s leaves are one-line
    // forwards, so they land back here one hop later under the owner's name.
    const leaf = /^(@hozo\/[a-z-]+)\/generated\/([a-z-]+)$/.exec(specifier)
    if (leaf) {
      const [, owner, name] = leaf
      const root = path.dirname(require.resolve(`${owner}/package.json`))
      const entry = [`${name}.native.ts`, `${name}.ts`]
        .map((file) => path.join(root, 'src', 'generated', file))
        .find((candidate) => existsSync(candidate))
      if (entry === undefined) throw new Error(`no generated leaf for ${specifier}`)
      return { url: pathToFileURL(entry).href, shortCircuit: true }
    }
    // Metro picks a `.native` entry ahead of the plain one; Node does not.
    //
    // `@hozo/core` and the two packages it re-exports are here so the
    // *uncompiled* fallbacks can be rendered as well as the generated
    // output. Those components are what a project gets for a file the
    // compiler could not lower, and nothing had ever run them.
    // This has to be a resolve hook rather than a `require` shim, because
    // these packages import each other -- `@hozo/engine` re-exports
    // `HozoDialog` from `@hozo/behaviors` -- and those imports are resolved by
    // Node's loader, out of reach of anything the generated module is
    // handed. Without it the Web dialog loads and renders a `<dialog>`.
    if (
      specifier === '@hozo/engine' ||
      specifier === '@hozo/behaviors' ||
      specifier === '@hozo/core' ||
      specifier === '@hozo/patterns' ||
      specifier === '@hozo/primitives' ||
      specifier === '@hozo/semantics' ||
      specifier === '@hozo/typography'
    ) {
      // Both extensions, because both are in use: `@hozo/core`'s native
      // entry is a `.ts` barrel and `@hozo/semantics`'s renders, so it is
      // a `.tsx`. The `load` hook below transpiles the second.
      const root = path.dirname(require.resolve(`${specifier}/package.json`))
      const entry = ['index.native.ts', 'index.native.tsx']
        .map((name) => path.join(root, 'src', name))
        .find((candidate) => existsSync(candidate))
      if (entry === undefined) throw new Error(`no native entry for ${specifier}`)
      return { url: pathToFileURL(entry).href, shortCircuit: true }
    }
    // What `@hozo/ui`'s Button draws its icon with. The SVG library is native
    // code, so its elements are strings, as `react-native`'s are.
    if (specifier === '@hozo/svg') {
      return {
        url: new URL('../../svg/src/icon.native.tsx', import.meta.url).href,
        shortCircuit: true,
      }
    }
    if (specifier === 'react-native-svg') return { url: NATIVE_SVG, shortCircuit: true }
    // Not a dependency of this package, so found from here: `@hozo/ui`'s Input
    // asks it whether it is in an `InputGroup`.
    if (specifier === '@hozo/form') {
      return {
        url: new URL('../../form/src/index.native.ts', import.meta.url).href,
        shortCircuit: true,
      }
    }
    if (specifier === '@hozo/engine/project') {
      const root = path.dirname(require.resolve('@hozo/engine/package.json'))
      return {
        url: pathToFileURL(path.join(root, 'src', 'project.native.ts')).href,
        shortCircuit: true,
      }
    }
    return next(specifier, context)
  },
  // Node strips types from `.ts` but has no JSX transform, and Hozo's
  // runtime components are `.tsx` -- shipped as source, because a bundler
  // is what consumes them. Transpiling them here keeps that source
  // idiomatic instead of writing `createElement` by hand to suit a test.
  load(url, context, next) {
    if (!url.endsWith('.tsx')) return next(url, context)
    return {
      format: 'module',
      shortCircuit: true,
      source: transpileTsx(fileURLToPath(url)),
    }
  },
})

function transpileTsx(file: string): string {
  const dir = mkdtempSync(path.join(packageRoot(), '.tsx-'))
  try {
    const copy = path.join(dir, 'module.tsx')
    writeFileSync(copy, readFileSync(file, 'utf8'))
    execFileSync(
      process.execPath,
      [
        tscBinary(),
        copy,
        '--jsx',
        'react-jsx',
        '--module',
        'esnext',
        '--target',
        'es2022',
        '--outDir',
        dir,
        '--types',
        '',
        '--noCheck',
      ],
      { encoding: 'utf8', stdio: 'pipe' },
    )
    return readFileSync(path.join(dir, 'module.js'), 'utf8')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function tscBinary(): string {
  return path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
}

function packageRoot(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
}

/** A rendered tree, as `react-test-renderer` reports it. */
export type Tree = {
  type: string
  props: Record<string, unknown>
  children: (Tree | string)[] | null
} | null

export interface NativeLayoutBox {
  width: number
  height: number
}

/**
 * Transforms a source file the way Metro would, runs it, and renders the
 * named export.
 *
 * Uses `transformHozoSource` rather than assembling the module here, so
 * what runs is what ships -- including the `StyleSheet.create` wrapper and
 * the `@hozo/engine` imports, which are where a mistake would otherwise
 * hide behind a hand-written approximation.
 */
export function renderNative(
  source: string,
  componentName: string,
  scope: Record<string, unknown> = {},
): Tree {
  return renderNativeFixture(source, componentName, scope, [])
}

/** Drive the actual generated owner callbacks, retaining each committed tree.
 * This tests context delivery rather than substituting hand-made state for it.
 */
export function renderNativeWithEvents(
  source: string,
  componentName: string,
  events: readonly string[],
): Tree[] {
  const snapshots: Tree[] = []
  renderNativeFixture(source, componentName, {}, [], { events, snapshots })
  return snapshots
}

/**
 * Renders a generated Native component and drives every host `onLayout`
 * callback in tree order. This is not a device substitute, but it executes
 * the same React state loop used by measurement-dependent runtime helpers.
 * Each pass must name every currently mounted layout target so tree changes
 * cannot accidentally make a fixture assert against the wrong element.
 */
export function renderNativeWithLayouts(
  source: string,
  componentName: string,
  layoutPasses: readonly (readonly NativeLayoutBox[])[],
  scope: Record<string, unknown> = {},
): Tree {
  return renderNativeFixture(source, componentName, scope, layoutPasses)
}

/**
 * Transforms a source file the way Metro would and evaluates the result.
 *
 * Separated from rendering because there is more than one question to ask
 * of a generated module: what tree it builds (below) and what it costs to
 * keep it on screen (`runtime-cost.ts`). Both need the same module, and
 * neither should be hand-assembling one.
 */
export function loadNativeModule(
  source: string,
  /**
   * Where to put the transformed module, when the source has relative
   * imports.
   *
   * The default is a temporary directory inside this package, which is
   * fine for a fixture written as a string and wrong for a real file:
   * `examples/native-demo/App.tsx` imports `./Gallery.tsx`, and a copy of
   * it compiled somewhere else cannot resolve that. Pass the directory the
   * source came from and the relative imports resolve as they do on a
   * device.
   */
  near?: string,
  /** A real candidate sheet/theme for project-aware runtime class probes. */
  project?: { root: string; compiler: Compiler },
): Record<string, unknown> {
  const transformed = transformHozoSource(
    source,
    project ? path.join(project.root, 'Component.tsx') : 'Component.tsx',
    project?.root,
    project?.compiler,
  )
  if (transformed === null) {
    throw new Error('the transformer declined this source')
  }

  const dir = mkdtempSync(path.join(near ?? packageRoot(), '.native-render-'))
  try {
    writeFileSync(path.join(dir, 'input.tsx'), transformed)
    execFileSync(
      process.execPath,
      // Same reasoning as the Web renderer: transpile only, automatic JSX
      // runtime, because the generated code carries identifiers from the
      // original module and has no `React` in scope.
      [
        tscBinary(),
        path.join(dir, 'input.tsx'),
        '--jsx',
        'react-jsx',
        '--module',
        'commonjs',
        '--target',
        'es2022',
        '--outDir',
        dir,
        '--types',
        '',
        '--noCheck',
      ],
      { encoding: 'utf8', stdio: 'pipe' },
    )

    const compiled = readFileSync(path.join(dir, 'input.js'), 'utf8')
    const exports: Record<string, unknown> = {}
    // A `require` rooted at the file that was written, not at this one.
    // The generated module carries the original’s relative imports --
    // `App.tsx` imports `./Gallery.tsx` -- and resolving those against
    // `native-render.ts` looks for them in this package, where they are
    // not. Bound to the temporary file instead, so `near` is enough to
    // make them resolve.
    new Function('require', 'exports', compiled)(
      createRequire(path.join(near ?? packageRoot(), 'input.tsx')),
      exports,
    )
    return exports
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function renderNativeFixture(
  source: string,
  componentName: string,
  scope: Record<string, unknown>,
  layoutPasses: readonly (readonly NativeLayoutBox[])[],
  interaction?: { events: readonly string[]; snapshots: Tree[] },
): Tree {
  const exports = loadNativeModule(source)
  {
    interface TestInstance {
      props: Record<string, unknown>
    }
    interface TestRoot {
      toJSON: () => Tree
      root: { findAll: (predicate: (node: TestInstance) => boolean) => TestInstance[] }
    }
    const renderer = require('react-test-renderer') as {
      create: (element: unknown) => TestRoot
      act: (callback: () => void) => void
    }
    const { createElement } = require('react') as { createElement: (c: unknown) => unknown }

    const globals = globalThis as Record<string, unknown>
    const restore = Object.keys(scope).map((key) => [key, globals[key]] as const)
    Object.assign(globals, scope)
    try {
      // React 19 doesn't flush outside `act`, so `create` alone yields an
      // empty tree -- indistinguishable from a component that rendered
      // nothing, which is how this first appeared. `toJSON` has to be read
      // *after* the callback, not inside it: within it the commit hasn't
      // happened yet and the answer is still null.
      let root: TestRoot | null = null
      renderer.act(() => {
        root = renderer.create(createElement(exports[componentName]))
      })
      if (root === null) return null
      const mounted = root as TestRoot
      for (const pass of layoutPasses) {
        const targets = mounted.root.findAll((node) => typeof node.props.onLayout === 'function')
        if (targets.length !== pass.length) {
          throw new Error(
            `layout fixture supplied ${pass.length} boxes for ${targets.length} targets`,
          )
        }
        renderer.act(() => {
          targets.forEach((target, index) => {
            const onLayout = target.props.onLayout as (event: unknown) => void
            onLayout({ nativeEvent: { layout: pass[index] } })
          })
        })
      }
      if (interaction) {
        interaction.snapshots.push(mounted.toJSON())
        for (const event of interaction.events) {
          // Select host leaves only: composite props can contain the same
          // callback and would otherwise deliver the event twice.
          const targets = mounted.root.findAll(
            (node) => (node as TestInstance & { type: unknown }).type === 'Pressable',
          )
          if (targets.length !== 1) throw new Error('event fixture requires one Pressable owner')
          const callback = targets[0].props[event]
          if (typeof callback !== 'function') throw new Error(`missing owner callback ${event}`)
          renderer.act(() => callback({ nativeEvent: {} }))
          interaction.snapshots.push(mounted.toJSON())
        }
      }
      return mounted.toJSON()
    } finally {
      for (const [key, value] of restore) globals[key] = value
    }
  }
}
