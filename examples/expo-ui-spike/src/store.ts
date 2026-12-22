// Minimal Redux-style external store wired through React 19 `useSyncExternalStore`.
// Demonstrates that Track A (`@expo/ui` compiled JSX) leaves arbitrary JS state
// management libraries (Redux, Zustand, TanStack Query) completely untouched at
// the JS layer while re-rendering coalesced native `<Host>` trees reactively.

import { useSyncExternalStore } from 'react'

export interface NotesState {
  draftTitle: string
  savedCount: number
  busy: boolean
  lastSyncedLabel: string
}

export type NotesAction =
  | { type: 'SET_DRAFT_TITLE'; title: string }
  | { type: 'SAVE_START' }
  | { type: 'SAVE_COMMIT' }
  | { type: 'RESET' }

export interface NotesStore {
  getState: () => NotesState
  dispatch: (action: NotesAction) => void
  subscribe: (listener: () => void) => () => void
}

const INITIAL_STATE: NotesState = {
  draftTitle: 'Tokyo Field Notes',
  savedCount: 0,
  busy: false,
  lastSyncedLabel: 'Unsynced draft',
}

function notesReducer(state: NotesState, action: NotesAction): NotesState {
  switch (action.type) {
    case 'SET_DRAFT_TITLE':
      return { ...state, draftTitle: action.title }
    case 'SAVE_START':
      return { ...state, busy: true }
    case 'SAVE_COMMIT': {
      const nextCount = state.savedCount + 1
      return {
        ...state,
        busy: false,
        savedCount: nextCount,
        lastSyncedLabel: `Synced revision #${nextCount}`,
      }
    }
    case 'RESET':
      return { ...INITIAL_STATE }
  }
}

export function createNotesStore(initial: Partial<NotesState> = {}): NotesStore {
  let state: NotesState = { ...INITIAL_STATE, ...initial }
  const listeners = new Set<() => void>()
  return {
    getState: () => state,
    dispatch: (action) => {
      const next = notesReducer(state, action)
      if (next !== state) {
        state = next
        for (const listener of listeners) listener()
      }
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export function useStoreSelector<T>(store: NotesStore, selector: (state: NotesState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState()),
  )
}
