import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runAdd } from '../../../packages/cli/src/add.mjs'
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
// Keep the tutorial intact. Exercise the same copy as a consumer before
// mounting the dashboard, using the existing simulator build on each OS.
const copy = await runAdd(['screen/sign-in', '--write'], process, fileURLToPath(output))
if (copy.exit) throw new Error(copy.error.message)
writeFileSync(
  new URL('Preview.tsx', output),
  `import { useState } from 'react'
import { View } from '@hozo/core'
import { Button } from '@hozo/ui'
import Dashboard from './App'
import { SignInScreen } from './src/screens/sign-in'

export default function Preview() {
  const [done, setDone] = useState(false)
  if (done) return <Dashboard />
  return (
    <View className="flex-1 pt-16 bg-hozo-surface">
      <Button onPress={() => setDone(true)}>Open dashboard</Button>
      <SignInScreen onSignIn={async () => setDone(true)} />
    </View>
  )
}
`,
)
writeFileSync(
  new URL('index.js', output),
  "import { AppRegistry } from 'react-native'\nimport App from './Preview.tsx'\nAppRegistry.registerComponent('HozoNativeDemo', () => App)\n",
)
