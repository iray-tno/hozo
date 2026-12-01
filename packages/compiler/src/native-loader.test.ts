import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'

import {
  createCompiler,
  inspectOwnerClassSlots,
  openCandidateCache,
  prepareTailwindContext,
} from './index.ts'
import { loadNativeBinding, nativePackageName, WASI_PACKAGE_NAME } from './native-loader.ts'

test('the host addon reports owner caller spans from import symbols in UTF-16', () => {
  const source = `// 🧩\nimport {BottomSheet as Sheet} from '@hozo/patterns'; const a=<Sheet handleClassName="p-2"/>`
  const result = inspectOwnerClassSlots(source, [
    {
      source: '@hozo/patterns',
      imported: 'BottomSheet',
      classProp: 'handleClassName',
      preparedProp: 'hozoHandleStyle',
    },
  ])
  assert.deepEqual(result.diagnostics, [])
  assert.equal(result.sites.length, 1)
  assert.equal(
    source.slice(result.sites[0].spanStart, result.sites[0].spanEnd),
    'handleClassName="p-2"',
  )
})

test('the host addon returns owner-style metadata only for an explicit assessed request', () => {
  const compiler = createCompiler()
  const source = `import {Pressable} from '@hozo/core'; export const X=()=> <Pressable className="p-2 focus-visible:opacity-50"/>`
  const ordinary = compiler.compileNativeModule(source)
  const prepared = compiler.compileNativeModule(source, undefined, undefined, { ownerStyle: true })
  assert.ok(ordinary.components[0]!.ownerStyle == null)
  assert.ok(prepared.components[0]!.ownerStyle?.callback)
  assert.equal(prepared.components[0]!.ownerStyle!.focusVisible, true)
  assert.ok(prepared.components[0]!.jsx.includes(prepared.components[0]!.ownerStyle!.expression))
  assert.equal(prepared.components[0]!.styles, ordinary.components[0]!.styles)
})

test('the host addon exposes compatible candidate replay on every platform smoke path', () => {
  const cache = openCandidateCache()
  cache.scanFile('entry', `export const tone=()=> 'p-4 bg-red-500'`, 1)
  const record = cache.exportFile('entry')!
  const restored = openCandidateCache()
  restored.importFile('entry', record, 2)
  assert.equal(restored.renderCss(), cache.renderCss())
  assert.equal(restored.renderNativeModule(), cache.renderNativeModule())
  assert.equal(restored.isCurrent('entry', 2), true)
})

test('the host addon exposes shared rule order and priorities on every platform smoke path', () => {
  const snapshot = {
    schema: 1,
    policy: 'tailwind-rule-signatures-v1',
    tailwindVersion: 'host-smoke',
    fingerprint: 'a'.repeat(64),
    stylesheets: [],
    candidates: ['p-10', 'p-2'].map((candidate, id) => ({
      id,
      candidate,
      status: 'described',
      firstRuleRank: null,
      rules: [
        {
          id,
          candidateId: id,
          variantOrder: '0',
          important: false,
          propertyOrder: [270],
          declarationCount: 1,
          shape: {
            kind: 'rule',
            selector: `.${candidate}`,
            nodes: [{ kind: 'declaration', property: 'padding', important: false }],
          },
        },
      ],
    })),
  }
  const context = prepareTailwindContext(JSON.stringify(snapshot))
  assert.deepEqual(context.ruleOrder(), {
    fingerprint: snapshot.fingerprint,
    rules: [
      { candidateId: 1, ruleId: 1 },
      { candidateId: 0, ruleId: 0 },
    ],
  })
  const priorities = context.rulePriorities()
  assert.equal(priorities.fingerprint, snapshot.fingerprint)
  assert.deepEqual(
    priorities.rules.map(({ ruleId, rank }) => [ruleId, rank]),
    [
      [1, 0],
      [0, 1],
    ],
  )
  assert.ok(
    priorities.rules.every(
      ({ important, specificity }) =>
        important === false && JSON.stringify(specificity) === '[0,1,0]',
    ),
  )
  const cache = openCandidateCache()
  cache.scanFile('entry', `export const classes='p-10 p-2'`, 1)
  const generated = cache.renderNativeModulePlan(context)
  assert.equal(generated.schema, 1)
  assert.equal(generated.fingerprint, snapshot.fingerprint)
  assert.equal(generated.code, cache.renderNativeModule())
  assert.equal(generated.entries.length, 2)
  assert.equal(generated.ordering!.schema, 1)
  assert.deepEqual(generated.ordering!.ranks['p-2'], [0])
  assert.deepEqual(generated.ordering!.ranks['p-10'], [1])
  assert.ok(generated.entries.every((entry) => entry.kind === 'style'))
  assert.deepEqual(
    generated.entries.map((entry) => entry.groups[0]!.priorityRank),
    [1, 0],
  )
})

test('maps supported Node platforms to optional native packages', () => {
  assert.equal(nativePackageName('win32', 'x64'), '@hozo/compiler-win32-x64-msvc')
  assert.equal(nativePackageName('darwin', 'arm64'), '@hozo/compiler-darwin-arm64')
  assert.equal(nativePackageName('linux', 'x64', 'musl'), '@hozo/compiler-linux-x64-musl')
  assert.equal(nativePackageName('freebsd', 'x64'), undefined)
})

// The variable is how CI runs this whole suite against the WASI build, and
// it would otherwise replace the very candidate lists these tests assert.
function withoutOverride(t: TestContext) {
  const saved = process.env.HOZO_NATIVE_BINDING
  delete process.env.HOZO_NATIVE_BINDING
  t.after(() => {
    if (saved !== undefined) process.env.HOZO_NATIVE_BINDING = saved
  })
}

test('prefers the adjacent development addon and falls back to the platform package', (t) => {
  withoutOverride(t)
  const tried: string[] = []
  const binding = loadNativeBinding<{ compile: string }>({
    localPath: 'local.node',
    platform: 'win32',
    arch: 'x64',
    require(specifier) {
      tried.push(specifier)
      if (specifier === 'local.node') throw new Error('missing')
      return { compile: 'native' }
    },
  })

  assert.deepEqual(tried, ['local.node', '@hozo/compiler-win32-x64-msvc'])
  assert.equal(binding.compile, 'native')
})

test('falls back to the WASI build only after every native candidate', (t) => {
  withoutOverride(t)
  for (const [platform, arch, expected] of [
    ['linux', 'x64', ['local.node', '@hozo/compiler-linux-x64-gnu', WASI_PACKAGE_NAME]],
    // No platform package to try: a WebContainer reports a real platform,
    // but a host nothing is built for goes straight to WebAssembly.
    ['freebsd', 'x64', ['local.node', WASI_PACKAGE_NAME]],
  ] as const) {
    const tried: string[] = []
    const binding = loadNativeBinding<{ compile: string }>({
      localPath: 'local.node',
      platform,
      arch,
      libc: 'gnu',
      require(specifier) {
        tried.push(specifier)
        if (specifier !== WASI_PACKAGE_NAME) throw new Error('missing')
        return { compile: 'wasi' }
      },
    })
    assert.deepEqual(tried, expected)
    assert.equal(binding.compile, 'wasi')
  }
})

test('a host with nothing built for it is told the WASI package exists', (t) => {
  withoutOverride(t)
  assert.throws(
    () =>
      loadNativeBinding({
        localPath: 'local.node',
        platform: 'freebsd',
        arch: 'x64',
        require() {
          throw new Error('missing')
        },
      }),
    (error: Error) =>
      error.message.includes('freebsd/x64') && error.message.includes(WASI_PACKAGE_NAME),
  )
})

test('an explicit override is authoritative and failures are actionable', () => {
  assert.throws(
    () =>
      loadNativeBinding({
        localPath: 'local.node',
        platform: 'darwin',
        arch: 'arm64',
        override: '/custom/hozo.node',
        require() {
          throw new Error('wrong ABI')
        },
      }),
    (error: Error) =>
      error.message.includes('darwin/arm64') &&
      error.message.includes('/custom/hozo.node') &&
      error.message.includes('HOZO_NATIVE_BINDING'),
  )
})

function notFound(specifier: string): Error {
  return Object.assign(new Error(`Cannot find module '${specifier}'\nRequire stack:\n- x.js`), {
    code: 'MODULE_NOT_FOUND',
  })
}

test('says why each candidate failed, and what to install where a native addon cannot load', (t) => {
  withoutOverride(t)
  // StackBlitz: its installer picks the Linux package, which a WebContainer
  // cannot load, and skips the WASI one.
  let message = ''
  try {
    loadNativeBinding({
      localPath: 'local.node',
      platform: 'linux',
      arch: 'x64',
      libc: 'gnu',
      require(specifier) {
        if (specifier === '@hozo/compiler-linux-x64-gnu') {
          throw new Error('Error loading shared library: dlopen is not supported\nmore detail')
        }
        throw notFound(specifier)
      },
    })
  } catch (error) {
    message = (error as Error).message
  }
  assert.match(message, /- local\.node: not installed\n/)
  assert.match(
    message,
    /- @hozo\/compiler-linux-x64-gnu: Error loading shared library: dlopen is not supported\n/,
  )
  assert.ok(!message.includes('more detail'))
  assert.match(message, /- @hozo\/compiler-wasm32-wasi: not installed\n/)
  assert.match(message, /compiler-linux-x64-gnu is installed but could not be loaded/)
  assert.ok(message.includes(`install ${WASI_PACKAGE_NAME}`))
})

test('a present package missing its own dependency is not reported as not installed', (t) => {
  withoutOverride(t)
  assert.throws(
    () =>
      loadNativeBinding({
        localPath: 'local.node',
        platform: 'darwin',
        arch: 'arm64',
        require(specifier) {
          if (specifier === '@hozo/compiler-darwin-arm64') throw notFound('@emnapi/core')
          throw notFound(specifier)
        },
      }),
    (error: Error) =>
      error.message.includes("- @hozo/compiler-darwin-arm64: Cannot find module '@emnapi/core'") &&
      error.message.includes('is installed but could not be loaded'),
  )
})

test('a missing platform package still says to install @hozo/compiler normally', (t) => {
  withoutOverride(t)
  assert.throws(
    () =>
      loadNativeBinding({
        localPath: 'local.node',
        platform: 'win32',
        arch: 'x64',
        require(specifier) {
          throw notFound(specifier)
        },
      }),
    (error: Error) =>
      error.message.includes('- @hozo/compiler-win32-x64-msvc: not installed') &&
      error.message.includes('Install @hozo/compiler normally'),
  )
})
