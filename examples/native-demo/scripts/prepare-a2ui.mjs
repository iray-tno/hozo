// Throwaway (#2251): puts the A2UI spike inside this app, as a copy, so every
// import resolves to this app's React and React Native.
import { copyFileSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const spike = path.resolve(app, '../a2ui-spike')
const out = path.join(app, 'a2ui-generated')
mkdirSync(out, { recursive: true })
for (const file of [
  'engine.ts',
  'fixtures.ts',
  'functions.ts',
  'hozo-catalog-schemas.ts',
  'hozo-catalog.tsx',
  'index.css',
  'protocol.ts',
  'renderer.ts',
])
  copyFileSync(path.join(spike, 'src', file), path.join(out, file))
copyFileSync(path.join(app, 'scripts/a2ui-screen.txt'), path.join(out, 'App.tsx'))
writeFileSync(
  path.join(out, 'index.js'),
  "import { AppRegistry } from 'react-native'\nimport { App } from './App.tsx'\nAppRegistry.registerComponent('HozoNativeDemo', () => App)\n",
)

// The dependencies the spike has and this app does not.
const manifest = path.join(app, 'package.json')
const json = JSON.parse(readFileSync(manifest, 'utf8'))
Object.assign(json.dependencies, { '@hozo/ui': 'workspace:*', tailwindcss: '^4.3.3', zod: '4.6.6' })
writeFileSync(manifest, `${JSON.stringify(json, null, 2)}\n`)
for (const name of ['@hozo/ui', 'tailwindcss', 'zod']) {
  const link = path.join(app, 'node_modules', name)
  if (!existsSync(link)) symlinkSync(path.join(spike, 'node_modules', name), link, 'junction')
}
copyFileSync(path.join(app, 'scripts/a2ui-babel.txt'), path.join(app, 'babel.config.js'))
