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
for (const name of ['screen/sign-in', 'screen/settings', 'screen/search-list']) {
  const copy = await runAdd([name, '--write'], process, fileURLToPath(output))
  if (copy.exit) throw new Error(copy.error.message)
}
writeFileSync(
  new URL('Preview.tsx', output),
  `import { useRef, useState } from 'react'
import { View } from '@hozo/core'
import { Button } from '@hozo/ui'
import Dashboard from './App'
import { SearchListScreen } from './src/screens/search-list'
import { SettingsScreen } from './src/screens/settings'
import { SignInScreen } from './src/screens/sign-in'

export default function Preview() {
  const [screen, setScreen] = useState('sign-in')
  const failed = useRef(false)
  if (screen === 'dashboard') return <Dashboard />
  if (screen === 'search') return (
    <View className="flex-1 pt-16 bg-hozo-surface">
      <SearchListScreen
        rows={[{ id: 'park', label: 'Garden' }, { id: 'books', label: 'Library' }]}
        onSelect={(id) => {
          if (id === 'books') setScreen('dashboard')
        }}
      />
    </View>
  )
  if (screen === 'settings') return (
    <View className="flex-1 pt-16 bg-hozo-surface">
      <SettingsScreen
        initialPreferences={{ email: true, weeklySummary: false }}
        onSave={async ({ email, weeklySummary }) => {
          if (email || !weeklySummary) throw new Error('Expected the edited preferences')
          if (!failed.current) {
            failed.current = true
            throw new Error('Simulated failure')
          }
          setScreen('search')
        }}
      />
    </View>
  )
  return (
    <View className="flex-1 pt-16 bg-hozo-surface">
      <Button onPress={() => setScreen('settings')}>Open settings</Button>
      <SignInScreen onSignIn={async () => setScreen('settings')} />
    </View>
  )
}
`,
)
writeFileSync(
  new URL('index.js', output),
  "import { AppRegistry } from 'react-native'\nimport App from './Preview.tsx'\nAppRegistry.registerComponent('HozoNativeDemo', () => App)\n",
)
