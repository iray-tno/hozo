import { A2uiSurface, consumeA2uiStream, createA2uiStore } from '@hozo/a2ui'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { Heading, Main } from '@hozo/core'

import { askAgent, SURFACE_ID } from './agent.ts'

const store = createA2uiStore({
  catalogs: [hozoUiCatalog],
  onAction: ({ action }) => {
    // The form's own checks, run here so a mistake costs no round trip.
    const problems = store.validateSurface(SURFACE_ID)
    if (Object.keys(problems).length === 0) void converse(action)
  },
  // A message the catalog does not accept changes nothing on screen.
  onError: ({ error }) => console.error(error),
})

async function converse(action?: Parameters<typeof askAgent>[0]) {
  await consumeA2uiStream(store, askAgent(action), { format: 'jsonl' })
}

void converse()

export default function App() {
  return (
    <Main className="mx-auto max-w-md gap-4 p-8">
      <Heading level={1} className="text-2xl font-semibold text-hozo-text">
        Hozo + A2UI
      </Heading>
      <A2uiSurface store={store} surfaceId={SURFACE_ID} />
    </Main>
  )
}
