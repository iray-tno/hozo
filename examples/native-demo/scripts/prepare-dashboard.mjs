import { mkdirSync, writeFileSync } from 'node:fs'
import { readNativeTutorial } from '../../../scripts/guide-snippets.mjs'

// Use the exact final step a reader copies, with this native shell's app name.
// A separate directory avoids replacing the real demo app or its Metro config.
const output = new URL('../dashboard-generated/', import.meta.url)
mkdirSync(new URL('src/', output), { recursive: true })
for (const { files } of readNativeTutorial()) {
  for (const { path, content } of files) {
    if (path === 'metro.config.cjs') continue // The workspace needs its own resolver.
    if (!/^(?:src\/)?[A-Za-z][A-Za-z.]*\.(?:tsx?|css)$/.test(path)) {
      throw new Error(`Unexpected Native tutorial file: ${path}`)
    }
    writeFileSync(new URL(path, output), content)
  }
}
writeFileSync(
  new URL('index.js', output),
  "import { AppRegistry } from 'react-native'\nimport App from './App.tsx'\nAppRegistry.registerComponent('HozoNativeDemo', () => App)\n",
)
