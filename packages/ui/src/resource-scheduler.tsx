/**
 * A resource availability and booking scheduler for Web and React Native (#3192).
 *
 * Displays resources over a shared time window, stacks overlapping bookings
 * into separate lanes with conflict indicators, surfaces selectable free time
 * slots, and synchronizes with an accessible detail panel.
 */

import {
  cx,
  hozoResourceSchedulerMessages,
  Pressable,
  ScrollView,
  Section,
  Text,
  useHozoMessage,
  View,
} from '@hozo/core'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { HozoButton } from './button.tsx'
import {
  type FreeTimeSlot,
  formatScheduleRange,
  formatScheduleTime,
  layoutResourceSchedule,
  type PlacedScheduleBooking,
  type ResourceScheduleRow,
  type ScheduleBooking,
  type ScheduleResource,
} from './resource-scheduler-model.ts'
import { HozoBadge } from './status.tsx'

export type {
  FreeTimeSlot,
  PlacedScheduleBooking,
  ResourceScheduleRow,
  ScheduleBooking,
  ScheduleBookingTone,
  ScheduleLayout,
  ScheduleLayoutOptions,
  ScheduleResource,
} from './resource-scheduler-model.ts'
export {
  bookingsOverlap,
  computeFreeSlots,
  formatScheduleRange,
  formatScheduleTime,
  layoutResourceSchedule,
} from './resource-scheduler-model.ts'

export interface HozoResourceSchedulerProps {
  /** Resources (people, rooms, or equipment) rendered as rows. */
  resources: readonly ScheduleResource[]
  /** Bookings placed across the resources. */
  bookings: readonly ScheduleBooking[]
  /** Optional heading shown in the scheduler header. */
  title?: string
  /** Visible window start in minutes from midnight. Defaults to `540` (09:00). */
  startMin?: number
  /** Visible window end in minutes from midnight. Defaults to `1020` (17:00). */
  endMin?: number
  /** Length of a free slot in minutes, at least `5`. Defaults to `60`. */
  stepMin?: number
  /** Controlled selected booking id. */
  selectedBookingId?: string | null
  /** Initial selected booking id when uncontrolled. */
  defaultSelectedBookingId?: string | null
  /** Called when the user selects or clears a booking. */
  onSelectBooking?: (booking: ScheduleBooking | null) => void
  /** Controlled selected free slot. */
  selectedSlot?: FreeTimeSlot | null
  /** Initial selected free slot when uncontrolled. */
  defaultSelectedSlot?: FreeTimeSlot | null
  /** Called when the user selects or clears a free slot. */
  onSelectSlot?: (slot: FreeTimeSlot | null) => void
  /** Accessible name for the scheduler region. Defaults to `title` or `"Resource scheduler"`. */
  accessibilityLabel?: string
  /** Message shown when `resources` is empty. */
  emptyMessage?: string
  /** Extra classes applied to the outer frame. */
  className?: string
}

const FRAME =
  'flex w-full flex-col overflow-hidden rounded-hozo-surface border border-hozo-border bg-hozo-surface text-sm text-hozo-text-body shadow-hozo-surface'
const HEADER =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const HEADER_LEFT = 'flex min-w-0 max-w-full flex-row flex-wrap items-center gap-2'
const HEADER_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'
const CONTROLS = 'flex max-w-full flex-row flex-wrap items-center gap-2'

const GRID_WRAP = 'flex min-w-full flex-col'
const RULER =
  'flex flex-row items-center gap-3 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const RULER_RESOURCE = 'w-40 shrink-0 text-xs font-semibold text-hozo-text-muted'
const RULER_TICKS = 'flex min-w-80 flex-1 flex-row items-center'
const RULER_TICK = 'font-mono text-xs text-hozo-text-muted'

const RESOURCE_ROW =
  'flex flex-row items-start gap-3 border-b border-hozo-border-subtle bg-hozo-surface px-3 py-3'
const RESOURCE_COL = 'flex w-40 shrink-0 flex-col gap-1'
const RESOURCE_NAME = 'text-xs font-semibold text-hozo-text'
const RESOURCE_SUBTITLE = 'text-xs text-hozo-text-muted'

const TIMELINE_COL = 'flex min-w-80 flex-1 flex-col gap-2'
const LANE_TRACK =
  'relative flex h-10 w-full flex-row items-center overflow-hidden rounded-hozo-inset bg-hozo-surface-raised'

const BOOKING_ACCENT =
  'absolute top-1 bottom-1 flex min-h-8 flex-row items-center gap-1 overflow-hidden rounded-hozo-inset border border-hozo-accent bg-hozo-accent-subtle px-2 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border'
const BOOKING_DANGER =
  'absolute top-1 bottom-1 flex min-h-8 flex-row items-center gap-1 overflow-hidden rounded-hozo-inset border border-hozo-danger bg-hozo-danger-subtle px-2 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border'
const BOOKING_WARN =
  'absolute top-1 bottom-1 flex min-h-8 flex-row items-center gap-1 overflow-hidden rounded-hozo-inset border border-hozo-code-highlight bg-hozo-code-highlight-bg px-2 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border'
const BOOKING_NEUTRAL =
  'absolute top-1 bottom-1 flex min-h-8 flex-row items-center gap-1 overflow-hidden rounded-hozo-inset border border-hozo-border bg-hozo-surface px-2 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const BOOKING_SELECTED =
  'absolute top-1 bottom-1 flex min-h-8 flex-row items-center gap-1 overflow-hidden rounded-hozo-inset border-2 border-hozo-accent bg-hozo-accent-subtle px-2 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border'

const BOOKING_TITLE = 'min-w-0 flex-1 text-xs font-medium text-hozo-text'
const BOOKING_TIME = 'shrink-0 font-mono text-xs text-hozo-text-muted'

const SLOTS_STRIP = 'flex flex-row flex-wrap items-center gap-2'
const SLOTS_LABEL = 'text-xs font-medium text-hozo-text-muted'
const SLOT_BTN =
  'inline-flex min-h-8 flex-row items-center rounded-hozo-inset border border-hozo-border bg-hozo-surface px-2 py-1 font-mono text-xs text-hozo-text cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const SLOT_BTN_SELECTED =
  'inline-flex min-h-8 flex-row items-center rounded-hozo-inset border border-hozo-accent bg-hozo-accent-subtle px-2 py-1 font-mono text-xs font-semibold text-hozo-text cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border'

const DETAIL_PANEL =
  'flex flex-col gap-2 border-t border-hozo-border bg-hozo-surface-sunken px-3 py-3'
const DETAIL_HEADER = 'flex flex-row flex-wrap items-center justify-between gap-2'
const DETAIL_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'
const DETAIL_META = 'flex flex-row flex-wrap items-center gap-3'
const DETAIL_FACT = 'font-mono text-xs text-hozo-text-muted'
const DETAIL_TEXT = 'text-xs text-hozo-text-body'
const EMPTY = 'px-4 py-6 text-center text-sm text-hozo-text-muted'

type Focusable = { focus?: () => void }

function slotKey(slot: FreeTimeSlot): string {
  return `${slot.resourceId}-${slot.startMin}`
}

function slotsEqual(a: FreeTimeSlot | null, b: FreeTimeSlot | null): boolean {
  if (!a || !b) return false
  return a.resourceId === b.resourceId && a.startMin === b.startMin && a.endMin === b.endMin
}

function bookingVariant(
  item: PlacedScheduleBooking,
  isSelected: boolean,
): 'selected' | 'danger' | 'warn' | 'neutral' | 'accent' {
  if (isSelected) return 'selected'
  if (item.overlapping || item.booking.tone === 'danger') return 'danger'
  if (item.booking.tone === 'warn') return 'warn'
  if (item.booking.tone === 'neutral') return 'neutral'
  return 'accent'
}

export function HozoResourceScheduler({
  resources,
  bookings,
  title,
  startMin,
  endMin,
  stepMin,
  selectedBookingId,
  defaultSelectedBookingId = null,
  onSelectBooking,
  selectedSlot,
  defaultSelectedSlot = null,
  onSelectSlot,
  accessibilityLabel,
  emptyMessage,
  className,
}: HozoResourceSchedulerProps) {
  const say = useHozoMessage(hozoResourceSchedulerMessages)
  const [conflictsOnly, setConflictsOnly] = useState(false)
  const [uncontrolledBookingId, setUncontrolledBookingId] = useState<string | null>(
    defaultSelectedBookingId,
  )
  const [uncontrolledSlot, setUncontrolledSlot] = useState<FreeTimeSlot | null>(defaultSelectedSlot)
  // Pressing Clear unmounts the detail panel and Clear button; return keyboard
  // focus to the booking or slot button that opened it (or the filter toggle).
  const bookingButtons = useRef<Map<string, Focusable>>(new Map())
  const slotButtons = useRef<Map<string, Focusable>>(new Map())
  const conflictsButton = useRef<Focusable | null>(null)
  const pendingFocus = useRef<
    { kind: 'booking'; id: string } | { kind: 'slot'; key: string } | null
  >(null)

  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    if (target.kind === 'booking') {
      const button = bookingButtons.current.get(target.id)
      if (button) {
        button.focus?.()
        return
      }
      conflictsButton.current?.focus?.()
      return
    }
    const button = slotButtons.current.get(target.key)
    if (button) {
      button.focus?.()
      return
    }
    conflictsButton.current?.focus?.()
  })

  const activeBookingId =
    selectedBookingId !== undefined ? selectedBookingId : uncontrolledBookingId
  const activeSlot = selectedSlot !== undefined ? selectedSlot : uncontrolledSlot

  const layout = useMemo(
    () => layoutResourceSchedule(resources, bookings, { startMin, endMin, stepMin }),
    [resources, bookings, startMin, endMin, stepMin],
  )

  const visibleRows = useMemo(
    // The filter has no button once the last conflict is gone, so it must not go
    // on hiding every resource then.
    () =>
      conflictsOnly && layout.conflictCount > 0
        ? layout.rows.filter((row) => row.conflictCount > 0)
        : layout.rows,
    [layout.rows, layout.conflictCount, conflictsOnly],
  )

  const selectedPlacement = useMemo(() => {
    if (!activeBookingId) return null
    for (const row of layout.rows) {
      const found = row.bookings.find((item) => item.booking.id === activeBookingId)
      if (found) return { resource: row.resource, placed: found }
    }
    return null
  }, [layout.rows, activeBookingId])

  const selectedSlotResource = useMemo(() => {
    if (!activeSlot) return null
    return layout.rows.find((row) => row.resource.id === activeSlot.resourceId)?.resource ?? null
  }, [layout.rows, activeSlot])

  function chooseBooking(booking: ScheduleBooking | null) {
    if (selectedBookingId === undefined) setUncontrolledBookingId(booking?.id ?? null)
    if (selectedSlot === undefined && booking) setUncontrolledSlot(null)
    onSelectBooking?.(booking)
    if (booking) onSelectSlot?.(null)
  }

  function chooseSlot(slot: FreeTimeSlot | null) {
    if (selectedSlot === undefined) setUncontrolledSlot(slot)
    if (selectedBookingId === undefined && slot) setUncontrolledBookingId(null)
    onSelectSlot?.(slot)
    if (slot) onSelectBooking?.(null)
  }

  const label = accessibilityLabel ?? title ?? say('hozo.resourceScheduler.label')

  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={HEADER}>
        <View className={HEADER_LEFT}>
          {title ? <Text className={HEADER_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {say(
              layout.totalBookings === 1
                ? 'hozo.resourceScheduler.oneBooking'
                : 'hozo.resourceScheduler.bookings',
              { count: layout.totalBookings },
            )}
          </HozoBadge>
          <HozoBadge tone="neutral">
            {say(
              layout.freeSlotCount === 1
                ? 'hozo.resourceScheduler.oneFreeSlot'
                : 'hozo.resourceScheduler.freeSlots',
              { count: layout.freeSlotCount },
            )}
          </HozoBadge>
          {layout.conflictCount > 0 ? (
            <HozoBadge tone="danger">
              {say('hozo.resourceScheduler.overlapping', { count: layout.conflictCount })}
            </HozoBadge>
          ) : null}
        </View>
        {layout.conflictCount > 0 ? (
          <View className={CONTROLS}>
            <HozoButton
              ref={(node) => {
                conflictsButton.current = node
              }}
              size="sm"
              tone={conflictsOnly ? 'accent' : 'neutral'}
              aria-pressed={conflictsOnly}
              onPress={() => setConflictsOnly((prev) => !prev)}
            >
              {say('hozo.resourceScheduler.conflictsOnly')}
            </HozoButton>
          </View>
        ) : null}
      </View>

      {visibleRows.length === 0 ? (
        <Text className={EMPTY}>{emptyMessage ?? say('hozo.resourceScheduler.empty')}</Text>
      ) : (
        <ScrollView horizontal>
          <View className={GRID_WRAP}>
            <View className={RULER}>
              <Text className={RULER_RESOURCE}>{say('hozo.resourceScheduler.resource')}</Text>
              <View className={RULER_TICKS}>
                {layout.ticks.map((tick, index) => (
                  <Fragment key={tick}>
                    {index > 0 ? (
                      // The space between two times is as long as the time between
                      // them. The last one can be shorter than the rest.
                      <View style={{ flexGrow: tick - (layout.ticks[index - 1] ?? tick) }} />
                    ) : null}
                    <Text className={RULER_TICK}>{formatScheduleTime(tick)}</Text>
                  </Fragment>
                ))}
              </View>
            </View>

            {visibleRows.map((row: ResourceScheduleRow) => {
              const laneIndices = Array.from({ length: row.laneCount }, (_, i) => i)
              return (
                <View key={row.resource.id} className={RESOURCE_ROW}>
                  <View className={RESOURCE_COL}>
                    <Text className={RESOURCE_NAME}>{row.resource.name}</Text>
                    {row.resource.subtitle ? (
                      <Text className={RESOURCE_SUBTITLE}>{row.resource.subtitle}</Text>
                    ) : null}
                    {row.conflictCount > 0 ? (
                      <View className={CONTROLS}>
                        <HozoBadge tone="danger">
                          {say('hozo.resourceScheduler.overlapCount', { count: row.conflictCount })}
                        </HozoBadge>
                      </View>
                    ) : null}
                  </View>

                  <View className={TIMELINE_COL}>
                    {laneIndices.map((lane) => {
                      const laneItems = row.bookings.filter((item) => item.lane === lane)
                      return (
                        <View key={lane} className={LANE_TRACK}>
                          {laneItems.map((item) => {
                            const isSelected = item.booking.id === activeBookingId
                            const rangeText = formatScheduleRange(
                              item.booking.startMin,
                              item.booking.endMin,
                            )
                            const itemLabel = say(
                              item.overlapping
                                ? 'hozo.resourceScheduler.bookingOverlapping'
                                : 'hozo.resourceScheduler.booking',
                              {
                                resource: row.resource.name,
                                title: item.booking.title,
                                time: rangeText,
                              },
                            )
                            const variant = bookingVariant(item, isSelected)
                            const positionStyle = {
                              insetInlineStart: `${item.leftPct}%`,
                              width: `${item.widthPct}%`,
                            } as const
                            const onPress = () => chooseBooking(isSelected ? null : item.booking)
                            const bookingRef = (node: Focusable | null) => {
                              if (node) bookingButtons.current.set(item.booking.id, node)
                              else bookingButtons.current.delete(item.booking.id)
                            }
                            const content = (
                              <>
                                <Text numberOfLines={1} className={BOOKING_TITLE}>
                                  {item.booking.title}
                                </Text>
                                <Text className={BOOKING_TIME}>
                                  {formatScheduleTime(item.booking.startMin)}
                                </Text>
                              </>
                            )

                            if (variant === 'selected') {
                              return (
                                <Pressable
                                  key={item.booking.id}
                                  ref={bookingRef}
                                  accessibilityRole="button"
                                  accessibilityLabel={itemLabel}
                                  aria-pressed={true}
                                  onPress={onPress}
                                  className={BOOKING_SELECTED}
                                  style={positionStyle}
                                >
                                  {content}
                                </Pressable>
                              )
                            }
                            if (variant === 'danger') {
                              return (
                                <Pressable
                                  key={item.booking.id}
                                  ref={bookingRef}
                                  accessibilityRole="button"
                                  accessibilityLabel={itemLabel}
                                  aria-pressed={false}
                                  onPress={onPress}
                                  className={BOOKING_DANGER}
                                  style={positionStyle}
                                >
                                  {content}
                                </Pressable>
                              )
                            }
                            if (variant === 'warn') {
                              return (
                                <Pressable
                                  key={item.booking.id}
                                  ref={bookingRef}
                                  accessibilityRole="button"
                                  accessibilityLabel={itemLabel}
                                  aria-pressed={false}
                                  onPress={onPress}
                                  className={BOOKING_WARN}
                                  style={positionStyle}
                                >
                                  {content}
                                </Pressable>
                              )
                            }
                            if (variant === 'neutral') {
                              return (
                                <Pressable
                                  key={item.booking.id}
                                  ref={bookingRef}
                                  accessibilityRole="button"
                                  accessibilityLabel={itemLabel}
                                  aria-pressed={false}
                                  onPress={onPress}
                                  className={BOOKING_NEUTRAL}
                                  style={positionStyle}
                                >
                                  {content}
                                </Pressable>
                              )
                            }
                            return (
                              <Pressable
                                key={item.booking.id}
                                ref={bookingRef}
                                accessibilityRole="button"
                                accessibilityLabel={itemLabel}
                                aria-pressed={false}
                                onPress={onPress}
                                className={BOOKING_ACCENT}
                                style={positionStyle}
                              >
                                {content}
                              </Pressable>
                            )
                          })}
                        </View>
                      )
                    })}

                    <View className={SLOTS_STRIP}>
                      <Text className={SLOTS_LABEL}>
                        {say(
                          row.freeSlots.length > 0
                            ? 'hozo.resourceScheduler.free'
                            : 'hozo.resourceScheduler.noFreeSlots',
                        )}
                      </Text>
                      {row.freeSlots.map((slot) => {
                        const isSlotSelected = slotsEqual(slot, activeSlot)
                        const rangeText = formatScheduleRange(slot.startMin, slot.endMin)
                        const slotLabel = say('hozo.resourceScheduler.selectSlot', {
                          resource: row.resource.name,
                          time: rangeText,
                        })
                        const key = slotKey(slot)
                        const onPress = () => chooseSlot(isSlotSelected ? null : slot)
                        const slotRef = (node: Focusable | null) => {
                          if (node) slotButtons.current.set(key, node)
                          else slotButtons.current.delete(key)
                        }
                        if (isSlotSelected) {
                          return (
                            <Pressable
                              key={key}
                              ref={slotRef}
                              accessibilityRole="button"
                              accessibilityLabel={slotLabel}
                              aria-pressed={true}
                              onPress={onPress}
                              className={SLOT_BTN_SELECTED}
                            >
                              <Text>{rangeText}</Text>
                            </Pressable>
                          )
                        }
                        return (
                          <Pressable
                            key={key}
                            ref={slotRef}
                            accessibilityRole="button"
                            accessibilityLabel={slotLabel}
                            aria-pressed={false}
                            onPress={onPress}
                            className={SLOT_BTN}
                          >
                            <Text>{rangeText}</Text>
                          </Pressable>
                        )
                      })}
                    </View>
                  </View>
                </View>
              )
            })}
          </View>
        </ScrollView>
      )}

      {selectedPlacement ? (
        <View className={DETAIL_PANEL}>
          <View className={DETAIL_HEADER}>
            <View className={HEADER_LEFT}>
              <Text className={DETAIL_TITLE}>{selectedPlacement.placed.booking.title}</Text>
              <HozoBadge tone={selectedPlacement.placed.overlapping ? 'danger' : 'accent'}>
                {say(
                  selectedPlacement.placed.overlapping
                    ? 'hozo.resourceScheduler.statusOverlap'
                    : 'hozo.resourceScheduler.statusBooked',
                )}
              </HozoBadge>
            </View>
            <HozoButton
              size="sm"
              tone="neutral"
              onPress={() => {
                pendingFocus.current = { kind: 'booking', id: selectedPlacement.placed.booking.id }
                chooseBooking(null)
              }}
            >
              {say('hozo.resourceScheduler.clear')}
            </HozoButton>
          </View>
          <View className={DETAIL_META}>
            <Text className={DETAIL_FACT}>
              {say('hozo.resourceScheduler.factResource', {
                resource: selectedPlacement.resource.name,
              })}
            </Text>
            <Text className={DETAIL_FACT}>
              {say('hozo.resourceScheduler.factTime', {
                time: formatScheduleRange(
                  selectedPlacement.placed.booking.startMin,
                  selectedPlacement.placed.booking.endMin,
                ),
              })}
            </Text>
            {selectedPlacement.placed.booking.assignee ? (
              <Text className={DETAIL_FACT}>
                {say('hozo.resourceScheduler.factAssignee', {
                  assignee: selectedPlacement.placed.booking.assignee,
                })}
              </Text>
            ) : null}
          </View>
          {selectedPlacement.placed.booking.detail ? (
            <Text className={DETAIL_TEXT}>{selectedPlacement.placed.booking.detail}</Text>
          ) : null}
        </View>
      ) : activeSlot && selectedSlotResource ? (
        <View className={DETAIL_PANEL}>
          <View className={DETAIL_HEADER}>
            <View className={HEADER_LEFT}>
              <Text className={DETAIL_TITLE}>{say('hozo.resourceScheduler.slotSelected')}</Text>
              <HozoBadge tone="accent">{say('hozo.resourceScheduler.statusOpen')}</HozoBadge>
            </View>
            <HozoButton
              size="sm"
              tone="neutral"
              onPress={() => {
                pendingFocus.current = { kind: 'slot', key: slotKey(activeSlot) }
                chooseSlot(null)
              }}
            >
              {say('hozo.resourceScheduler.clear')}
            </HozoButton>
          </View>
          <View className={DETAIL_META}>
            <Text className={DETAIL_FACT}>
              {say('hozo.resourceScheduler.factResource', { resource: selectedSlotResource.name })}
            </Text>
            <Text className={DETAIL_FACT}>
              {say('hozo.resourceScheduler.factTime', {
                time: formatScheduleRange(activeSlot.startMin, activeSlot.endMin),
              })}
            </Text>
          </View>
        </View>
      ) : null}
    </Section>
  )
}

export type { HozoResourceSchedulerProps as ResourceSchedulerProps }
export { HozoResourceScheduler as ResourceScheduler }
