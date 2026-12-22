import {
  type A2uiStore,
  A2uiSurface,
  createA2uiStore,
  type RendererToAgentActionMessage,
  type RendererToAgentErrorMessage,
} from '@hozo/a2ui'
import { createA2uiBasicCatalogs } from '@hozo/a2ui/basic'
import { a2uiBasicMedia } from '@hozo/a2ui/basic/media'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { hozoChartsCatalog } from '@hozo/a2ui/charts'
import { useEffect, useState } from 'react'
import {
  deploymentStatusV1Messages,
  deploymentStatusV091Messages,
  deploymentUnblockUpdates,
  invalidClassNameMessage,
  rollbackFormMessages,
  SURFACE_ID,
} from './fixtures.ts'

export interface A2uiSpikeHandle {
  /** Replaces what is on screen. */
  load(messages: readonly unknown[]): RendererToAgentErrorMessage[]
  send(messages: readonly unknown[]): RendererToAgentErrorMessage[]
  applyUnblock(): RendererToAgentErrorMessage[]
  loadVersion(version: '1.0' | 'v0.9.1' | 'form'): RendererToAgentErrorMessage[]
  sendInvalidClassName(): RendererToAgentErrorMessage[]
  getActions(): readonly RendererToAgentActionMessage[]
  getErrors(): readonly RendererToAgentErrorMessage[]
}

declare global {
  interface Window {
    __a2uiSpike?: A2uiSpikeHandle
  }
}

function createInitialStore(
  actions: RendererToAgentActionMessage[],
  errors: RendererToAgentErrorMessage[],
): A2uiStore {
  const store = createA2uiStore({
    catalogs: [
      hozoUiCatalog,
      hozoChartsCatalog,
      ...createA2uiBasicCatalogs({ media: a2uiBasicMedia }),
    ],
    onAction: (action) => actions.push(action),
    onError: (error) => errors.push(error),
    now: () => '2026-11-25T00:00:00.000Z',
  })
  store.processMessages(deploymentStatusV1Messages)
  return store
}

export function App() {
  const [state] = useState(() => {
    const actions: RendererToAgentActionMessage[] = []
    const errors: RendererToAgentErrorMessage[] = []
    const store = createInitialStore(actions, errors)
    return { store, actions, errors }
  })

  useEffect(() => {
    const load: A2uiSpikeHandle['load'] = (messages) => {
      state.actions.length = 0
      state.errors.length = 0
      if (state.store.getSurface(SURFACE_ID)) {
        state.store.processMessage({
          version: '1.0',
          deleteSurface: { surfaceId: SURFACE_ID },
        })
      }
      return state.store.processMessages(messages)
    }
    const handle: A2uiSpikeHandle = {
      load,
      send: (messages) => state.store.processMessages(messages),
      applyUnblock: () => state.store.processMessages(deploymentUnblockUpdates),
      loadVersion: (version) =>
        load(
          version === 'form'
            ? rollbackFormMessages
            : version === '1.0'
              ? deploymentStatusV1Messages
              : deploymentStatusV091Messages,
        ),
      sendInvalidClassName: () => state.store.processMessage(invalidClassNameMessage),
      getActions: () => [...state.actions],
      getErrors: () => [...state.errors],
    }
    window.__a2uiSpike = handle
    return () => {
      delete window.__a2uiSpike
    }
  }, [state])

  return <A2uiSurface store={state.store} surfaceId={SURFACE_ID} />
}
