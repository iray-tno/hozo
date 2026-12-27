import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { a2uiBasicCatalogs } from '@hozo/a2ui/basic'
import { A2UI_BASIC_CATALOG_ID } from '@hozo/a2ui/basic/schemas'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { HOZO_A2UI_CATALOG_ID } from '@hozo/a2ui/schemas'
import { setAccessibilityFocusMover } from '@hozo/behaviors/native'
import { Text, View } from '@hozo/core'
import { moveAccessibilityFocus } from '@hozo/native'
import { Button } from '@hozo/ui'
import { SearchListScreen } from './screens/search-list'
import { SettingsScreen } from './screens/settings'
import { SignInScreen } from './screens/sign-in'

setAccessibilityFocusMover(moveAccessibilityFocus)

const a2uiStore = createA2uiStore({ catalogs: [hozoUiCatalog, ...a2uiBasicCatalogs] })
a2uiStore.processMessage({
  version: '1.0',
  createSurface: {
    surfaceId: 'packed-native',
    catalogId: HOZO_A2UI_CATALOG_ID,
    components: [{ id: 'root', component: 'Text', text: 'Packed Native A2UI' }],
  },
})
a2uiStore.processMessage({
  version: '1.0',
  createSurface: {
    surfaceId: 'packed-basic',
    catalogId: A2UI_BASIC_CATALOG_ID,
    components: [{ id: 'root', component: 'Icon', name: 'home' }],
  },
})

export default function App() {
  return (
    <View className="p-4">
      <Text>Packed Native consumer</Text>
      <SignInScreen onSignIn={async () => {}} />
      <SearchListScreen rows={[{ id: 'books', label: 'Library' }]} onSelect={() => {}} />
      <SettingsScreen
        initialPreferences={{ email: true, weeklySummary: false }}
        onSave={async () => {}}
      />
      <Button tone="accent">Packed button</Button>
      <A2uiSurface store={a2uiStore} surfaceId="packed-native" />
      <A2uiSurface store={a2uiStore} surfaceId="packed-basic" />
    </View>
  )
}
