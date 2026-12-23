'use client'

import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { a2uiBasicCatalogs } from '@hozo/a2ui/basic'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'

// The catalog ships as source, so this import puts it through the
// application's own TypeScript, which is version 5 here.
const store = createA2uiStore({ catalogs: [hozoUiCatalog, ...a2uiBasicCatalogs] })
store.processMessage({
  version: '1.0',
  createSurface: {
    surfaceId: 'agent',
    catalogId: hozoUiCatalog.id,
    components: [{ id: 'root', component: 'Text', text: 'Installed A2UI' }],
  },
})

export default function Page() {
  return <A2uiSurface store={store} surfaceId="agent" />
}
