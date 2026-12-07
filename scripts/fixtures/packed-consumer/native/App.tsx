import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { HOZO_A2UI_CATALOG_ID } from '@hozo/a2ui/schemas'
import { setAccessibilityFocusMover } from '@hozo/behaviors/native'
import { Text, View } from '@hozo/core'
import { moveAccessibilityFocus } from '@hozo/native'
import { Button } from '@hozo/ui'

setAccessibilityFocusMover(moveAccessibilityFocus)

const a2uiStore = createA2uiStore({ catalogs: [hozoUiCatalog] })
a2uiStore.processMessage({
  version: '1.0',
  createSurface: {
    surfaceId: 'packed-native',
    catalogId: HOZO_A2UI_CATALOG_ID,
    components: [{ id: 'root', component: 'Text', text: 'Packed Native A2UI' }],
  },
})

export default function App() {
  return (
    <View className="p-4">
      <Text>Packed Native consumer</Text>
      <Button tone="accent">Packed button</Button>
      <A2uiSurface store={a2uiStore} surfaceId="packed-native" />
    </View>
  )
}
