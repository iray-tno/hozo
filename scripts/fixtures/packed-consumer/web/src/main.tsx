import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { HOZO_A2UI_CATALOG_ID } from '@hozo/a2ui/schemas'
import { Text, View } from '@hozo/core'
import { Button } from '@hozo/ui'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SearchListScreen } from './screens/search-list'
import { SettingsScreen } from './screens/settings'
import { SignInScreen } from './screens/sign-in'
import './theme.css'

function App() {
  const [count, setCount] = useState(0)
  const [lastAction, setLastAction] = useState('none')
  const [a2uiStore] = useState(() => {
    const store = createA2uiStore({
      catalogs: [hozoUiCatalog],
      onAction: (message) => setLastAction(message.action.name),
    })
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'packed-web',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [
          {
            id: 'root',
            component: 'Column',
            children: ['ping_btn'],
          },
          {
            id: 'ping_label',
            component: 'Text',
            text: 'A2UI ping',
          },
          {
            id: 'ping_btn',
            component: 'Button',
            child: 'ping_label',
            variant: 'primary',
            action: { event: { name: 'ping' } },
          },
        ],
      },
    })
    return store
  })
  return (
    <View className="p-4">
      <Text>Count: {count}</Text>
      <Button tone="accent" onPress={() => setCount(count + 1)}>
        Increment
      </Button>
      <A2uiSurface store={a2uiStore} surfaceId="packed-web" />
      <Text>A2UI last action: {lastAction}</Text>
      <SignInScreen onSignIn={async () => {}} />
      <SearchListScreen rows={[{ id: 'books', label: 'Library' }]} onSelect={() => {}} />
      <SettingsScreen
        initialPreferences={{ email: true, weeklySummary: false }}
        onSave={async () => {}}
      />
    </View>
  )
}

const root = document.getElementById('root')
if (root) createRoot(root).render(<App />)
