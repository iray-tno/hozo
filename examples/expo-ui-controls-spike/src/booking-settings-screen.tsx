// Realistic multi-control screen mixing Hozo/Yoga layout (`@hozo/core`),
// external Redux-style state (`useSyncExternalStore`), and all six selective
// native controls (`@hozo/ui` -> `@hozo/patterns` / `@hozo/form`).
//
// Renders identically as semantic HTML/ARIA on Web, pure RN StyleSheet without
// a provider, iOS SwiftUI controls with `createExpoUiIosControls()`, and
// Android Material 3 controls with `createExpoUiAndroidControls()`.

import { Heading, Text, View } from '@hozo/core'
import { BottomSheet, DatePicker, Menu, NativeSelect, Slider, Switch } from '@hozo/ui'
import { type BookingStore, useBookingState } from './store.ts'

const SEAT_OPTIONS = [
  { value: 'economy', label: 'Economy' },
  { value: 'premium', label: 'Premium Economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First (Sold out)', disabled: true },
] as const

export function BookingSettingsScreen({ store }: { readonly store: BookingStore }) {
  const state = useBookingState(store, (s) => s)

  return (
    <View className="flex-col gap-4 p-4">
      <Heading level={2} className="text-lg font-bold text-slate-900">
        Trip Preferences
      </Heading>

      <Switch
        checked={state.notifications}
        accessibilityLabel="Flight alerts"
        onCheckedChange={(enabled) => store.dispatch({ type: 'setNotifications', enabled })}
      >
        Gate change alerts
      </Switch>

      <Slider
        value={state.cabinBudget}
        min={100}
        max={1000}
        step={50}
        accessibilityLabel="Cabin budget"
        onValueChange={(budget) => store.dispatch({ type: 'setCabinBudget', budget })}
      />

      <DatePicker
        value={state.departureDate}
        locale="en-US"
        accessibilityLabel="Departure date"
        min={{ year: 2026, month: 9, day: 1 }}
        max={{ year: 2026, month: 12, day: 31 }}
        onChange={(date) => store.dispatch({ type: 'setDepartureDate', date })}
      />

      <NativeSelect
        options={SEAT_OPTIONS}
        value={state.seatClass}
        accessibilityLabel="Cabin class"
        placeholder="Choose cabin"
        onValueChange={(seatClass) => store.dispatch({ type: 'setSeatClass', seatClass })}
      />

      <Menu
        trigger="Booking actions"
        accessibilityLabel="Booking actions"
        items={[
          {
            label: 'Share itinerary',
            onSelect: () => store.dispatch({ type: 'runAction', action: 'share' }),
          },
          { label: 'Cancel flight', disabled: true },
        ]}
      />

      <BottomSheet
        open={state.detailsOpen}
        detents={[0.5, 1]}
        accessibilityLabel="Fare details"
        onClose={() => store.dispatch({ type: 'setDetailsOpen', open: false })}
      >
        <View className="p-4 gap-2">
          <Heading level={3} className="text-base font-semibold">
            Fare Breakdown
          </Heading>
          <Text>{`Budget cap: $${state.cabinBudget}`}</Text>
        </View>
      </BottomSheet>
    </View>
  )
}
