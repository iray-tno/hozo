import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { metroStatePath, withHozo } from './config.ts'
import { modularizeHozoImports } from './modular-imports.ts'
import { transform } from './transform-worker.ts'

const CARD = `import { Text, View } from '@hozo/core'
export const Card = ({ tone }) => (
  <View className="p-4"><Text className={tone}>hello</Text></View>
)
`

/** A project with stand-ins for Expo's two halves: a worker that gives a
 * `.css` file `data.css` and hands anything else to the Babel transformer,
 * and a Babel transformer that returns the source it is given. */
async function project(
  run: (context: {
    root: string
    config: Awaited<ReturnType<typeof configure>>
    compile: (
      filename: string,
      options: Record<string, unknown>,
    ) => Promise<{ code: string; css?: { code: string } }>
  }) => Promise<void>,
  expo = true,
) {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-metro-web-'))
  try {
    mkdirSync(path.join(root, 'src'))
    writeFileSync(path.join(root, 'src', 'Card.tsx'), CARD)
    writeFileSync(path.join(root, 'src', 'tones.ts'), `export const loud = 'text-red-500'\n`)
    const config = await configure(root, expo)
    await run({
      root,
      config,
      async compile(filename, options) {
        const result = await transform(
          config.transformer,
          root,
          filename,
          readFileSync(path.join(root, filename)),
          { type: 'module', projectRoot: root, ...options },
        )
        return result.output[0]?.data as { code: string; css?: { code: string } }
      },
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

async function configure(root: string, expo: boolean) {
  const worker = path.join(root, 'worker.cjs')
  writeFileSync(
    worker,
    `exports.transform = async (config, projectRoot, filename, data, options) => {
      const src = data.toString()
      if (filename.endsWith('.css'))
        return { dependencies: [], output: [{ type: 'js/module', data: { code: '', css: { code: '/* processed */' + src } } }] }
      const babel = require(config.babelTransformerPath)
      const { code } = await babel.transform({ src, filename, options: { ...options, projectRoot } })
      return { dependencies: [], output: [{ type: 'js/module', data: { code } }] }
    }\n`,
  )
  const babel = path.join(root, 'babel.cjs')
  writeFileSync(babel, `exports.transform = async ({ src }) => ({ code: src })\n`)
  return withHozo({
    projectRoot: root,
    transformerPath: worker,
    transformer: {
      babelTransformerPath: babel,
      ...(expo ? { _expoRelativeProjectRoot: '' } : {}),
    } as Record<string, unknown>,
  })
}

test('an Expo project compiles to the DOM for the Web, and the module carries its CSS', async () => {
  await project(async ({ root, compile }) => {
    const web = await compile('src/Card.tsx', { platform: 'web' })
    assert.match(web.code, /<div className="hozo-view /)
    assert.doesNotMatch(web.code, /from 'react-native'/)
    assert.match(web.css?.code ?? '', /^\/\* processed \*\/[\s\S]*padding-top: 16px/)
    // Nothing Metro would have to find on disk after the fact.
    assert.equal(existsSync(path.join(root, 'src', 'Card.tsx.hozo.css')), false)

    // The shared sheets are there before Metro starts, and imported.
    assert.match(web.code, /^import "\.\.\/node_modules\/\.hozo\/preflight\.css"/)
    assert.match(web.code, /import "\.\.\/node_modules\/\.hozo\/candidates\.css"/)
    const sheet = (name: string) =>
      readFileSync(path.join(root, 'node_modules', '.hozo', name), 'utf8')
    assert.match(sheet('candidates.css'), /\.text-red-500/)
    assert.match(sheet('preflight.css'), /box-sizing/)

    // An export collects the CSS itself.
    assert.doesNotMatch(web.code, /data-expo-css-hmr/)
  })
})

test('the same project still compiles to React Native for a phone', async () => {
  await project(async ({ compile }) => {
    const native = await compile('src/Card.tsx', { platform: 'android' })
    assert.match(native.code, /StyleSheet\.create/)
    assert.equal(native.css, undefined)
  })
})

test('each of several transforms in flight gets its own CSS', async () => {
  await project(async ({ root, compile }) => {
    writeFileSync(path.join(root, 'src', 'Other.tsx'), CARD.replace('p-4', 'm-2'))
    const [browser, server, other] = await Promise.all([
      compile('src/Card.tsx', { platform: 'web' }),
      // Expo compiles a file once for the browser and once for the server.
      compile('src/Card.tsx', {
        platform: 'web',
        customTransformOptions: { environment: 'node' },
      }),
      compile('src/Other.tsx', { platform: 'web' }),
    ])
    assert.match(browser.css?.code ?? '', /padding-top: 16px/)
    assert.equal(server.css?.code, browser.css?.code)
    assert.match(other.css?.code ?? '', /margin-top: 8px/)
    assert.doesNotMatch(other.css?.code ?? '', /padding-top/)
  })
})

test('the dev server replaces the style its HTML already holds', async () => {
  await project(async ({ compile }) => {
    const { code } = await compile('src/Card.tsx', { platform: 'web', dev: true })
    // Expo's id for the file, so an edit does not leave the old rules behind.
    assert.match(code, /setAttribute\('data-expo-css-hmr', "src_Card_tsx"\)/)
    assert.match(code, /replaceChild/)
  })
})

test('Metro without Expo is left compiling to React Native on every platform', async () => {
  await project(async ({ root, config }) => {
    assert.equal(config.transformerPath, path.join(root, 'worker.cjs'))
    assert.equal(JSON.parse(readFileSync(metroStatePath(root), 'utf8')).web, undefined)
  }, false)
})

test('going through withHozo twice still wraps the project’s own worker', async () => {
  await project(async ({ root, config }) => {
    const again = await withHozo(config)
    assert.equal(
      (again.transformer as Record<string, unknown>).hozo_upstreamTransformerPath,
      path.join(root, 'worker.cjs'),
    )
  })
})

test('a barrel import is split to the Web half of its package', () => {
  const file = path.resolve('src/App.tsx')
  const source = `import { Dialog } from '@hozo/patterns'\n`
  assert.match(modularizeHozoImports(source, file, 'web'), /patterns\/dist\/dialog\.js"/)
  assert.match(modularizeHozoImports(source, file), /patterns\/dist\/dialog\.native\.js"/)
})
