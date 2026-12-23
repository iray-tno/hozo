// Minimal Redux-style external store proving selective `@expo/ui` controls
// coexist cleanly with arbitrary React/JS state (`useSyncExternalStore`).

import type { CalendarDate } from '@hozo/form'
import { useSyncExternalStore } from 'react'

export interface BookingState {
  readonly notifications: boolean
  readonly cabinBudget: number
  readonly departureDate: CalendarDate | null
  readonly seatClass: string
  readonly detailsOpen: boolean
  readonly lastAction: string | null
}

export type BookingAction =
  | { type: 'setNotifications'; enabled: boolean }
  | { type: 'setCabinBudget'; budget: number }
  | { type: 'setDepartureDate'; date: CalendarDate }
  | { type: 'setSeatClass'; seatClass: string }
  | { type: 'setDetailsOpen'; open: boolean }
  | { type: 'runAction'; action: string }

export function createBookingStore(initial?: Partial<BookingState>) {
  let state: BookingState = {
    notifications: true,
    cabinBudget: 400,
    departureDate: { year: 2026, month: 9, day: 24 },
    seatClass: 'economy',
    detailsOpen: false,
    lastAction: null,
    ...initial,
  }
  const listeners = new Set<() => void>()

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    dispatch(action: BookingAction) {
      switch (action.type) {
        case 'setNotifications':
          state = { ...state, notifications: action.enabled }
          break
        case 'setCabinBudget':
          state = { ...state, cabinBudget: action.budget }
          break
        case 'setDepartureDate':
          state = { ...state, departureDate: action.date }
          break
        case 'setSeatClass':
          state = { ...state, seatClass: action.seatClass }
          break
        case 'setDetailsOpen':
          state = { ...state, detailsOpen: action.open }
          break
        case 'runAction':
          state = { ...state, lastAction: action.action }
          break
      }
      for (const listener of listeners) listener()
    },
  }
}

export type BookingStore = ReturnType<typeof createBookingStore>

export function useBookingState<T>(store: BookingStore, selector: (s: BookingState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState()),
  )
}
