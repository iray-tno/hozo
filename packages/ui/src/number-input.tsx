/**
 * A number field with a step down and a step up (#2657).
 *
 * WAI-ARIA's spinbutton: the field itself carries `role="spinbutton"` and the
 * value as `aria-valuenow` with its bounds, so a reader hears "Quantity, 2,
 * spin button" and can change it from where it is. React Native takes the
 * same role and `aria-value*` props, so one component serves both. On
 * React Native the field also offers `increment` and `decrement`, the two
 * actions a screen reader uses to adjust a value, named like the buttons
 * ("Increase Quantity"), so a reader that lists actions says what each does.
 * The compiler keeps them off the Web's `<input>` (#2676), where the
 * arrow keys do the same. The two buttons are there for a pointer and a
 * finger, and for a reader that does not use the actions; each is disabled
 * at its bound.
 *
 * Typing is kept as text until it is committed -- on blur or Enter -- so a
 * person can pass through "-" and "1." on the way to "-1.5" without the
 * field rewriting what they typed. A commit parses, clamps to `min` and
 * `max`, and rounds to the precision of `step`; text that is not a number
 * puts the last value back. The keys are the spinbutton's: ArrowUp and
 * ArrowDown step, PageUp and PageDown step ten, Home and End go to `min` and
 * `max` when there are bounds.
 *
 * `null` is a value: an empty field is "no number", not zero.
 */

import { cx, hozoBaseMessages, TextInput, useHozoI18n, View } from '@hozo/core'
import { useEffect, useRef, useState } from 'react'
import { HozoIconButton as IconButton } from './icon-button.tsx'
import { MINUS, PLUS } from './marks.tsx'

export interface HozoNumberInputProps {
  /** The field's name. Required: a number with no name is a number of what? */
  accessibilityLabel: string
  value?: number | null
  defaultValue?: number | null
  onValueChange?: (value: number | null) => void
  min?: number
  max?: number
  /** How far one step moves, and the precision a value is rounded to. 1. */
  step?: number
  disabled?: boolean
  /** Added to the group: its width, its margin. */
  className?: string
}

type Focusable = { focus?: () => void }

// The buttons are `h-auto` below: as tall as the field, which grows with its font.
const group = 'flex flex-row items-stretch gap-1'
const field =
  'w-20 rounded-hozo-control border border-hozo-border-strong bg-hozo-surface px-3 py-2 text-center text-sm text-hozo-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:bg-hozo-surface-raised disabled:text-hozo-text-subtle'

function decimals(step: number): number {
  const text = String(step)
  const dot = text.indexOf('.')
  return dot < 0 ? 0 : text.length - dot - 1
}

/** Clamped to the bounds and rounded to the step's precision. */
export function hozoNumberInputValue(
  value: number,
  { min, max, step = 1 }: { min?: number; max?: number; step?: number },
): number {
  let next = value
  if (min !== undefined && next < min) next = min
  if (max !== undefined && next > max) next = max
  return Number(next.toFixed(decimals(step)))
}

/** What a person typed, as a number, or `undefined` when it is not one. */
export function hozoParseNumber(text: string): number | null | undefined {
  const trimmed = text.trim().replace(/−/g, '-').replace(',', '.')
  if (trimmed === '') return null
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(trimmed)) return undefined
  return Number(trimmed)
}

/**
 * The steps a screen reader's action moves the value: one up, one down, or
 * none for an action that is not one of the two. Not re-exported from the
 * package; exported from this file so the rule can be tested without a
 * device.
 */
export function numberInputActionSteps(actionName: string): number {
  if (actionName === 'increment') return 1
  if (actionName === 'decrement') return -1
  return 0
}

/** Offered by name, so TalkBack's actions menu says what each does. */
const actions = (say: (key: 'hozo.numberInput.increase' | 'hozo.numberInput.decrease') => string) =>
  [
    { name: 'increment', label: say('hozo.numberInput.increase') },
    { name: 'decrement', label: say('hozo.numberInput.decrease') },
  ] as const

function StyledNumberInput({
  accessibilityLabel,
  value,
  defaultValue = null,
  onValueChange,
  min,
  max,
  step = 1,
  disabled,
  className,
}: HozoNumberInputProps) {
  const { translate } = useHozoI18n()
  const say = (key: 'hozo.numberInput.increase' | 'hozo.numberInput.decrease') => {
    const fallback = hozoBaseMessages[key].replace('{label}', accessibilityLabel)
    return translate ? translate(key, { label: accessibilityLabel }, fallback) : fallback
  }
  const [own, setOwn] = useState<number | null>(defaultValue)
  const current = value === undefined ? own : value
  const [draft, setDraft] = useState<string | null>(null)
  const fieldRef = useRef<Focusable | null>(null)
  const focusBound = useRef<'min' | 'max' | null>(null)
  const bounds = { min, max, step }

  const atMin = current !== null && min !== undefined && current <= min
  const atMax = current !== null && max !== undefined && current >= max

  useEffect(() => {
    const bound = focusBound.current
    if (!bound) return
    focusBound.current = null
    if ((bound === 'min' && atMin) || (bound === 'max' && atMax)) {
      fieldRef.current?.focus?.()
    }
  })

  const commit = (next: number | null) => {
    const settled = next === null ? null : hozoNumberInputValue(next, bounds)
    setDraft(null)
    if (value === undefined) setOwn(settled)
    if (settled !== current) onValueChange?.(settled)
  }
  const stepBy = (times: number, fromButton = false) => {
    const from = draft === null ? current : (hozoParseNumber(draft) ?? current)
    const rawNext = (from ?? (times > 0 ? (min ?? 0) - step : (max ?? 0) + step)) + times * step
    const settled = hozoNumberInputValue(rawNext, bounds)
    if (fromButton && times < 0 && min !== undefined && settled <= min) {
      focusBound.current = 'min'
    } else if (fromButton && times > 0 && max !== undefined && settled >= max) {
      focusBound.current = 'max'
    }
    commit(settled)
  }
  const settleDraft = () => {
    if (draft === null) return
    const parsed = hozoParseNumber(draft)
    if (parsed === undefined) setDraft(null)
    else commit(parsed)
  }
  const onKey = (event: {
    key?: string
    nativeEvent?: { key?: string }
    preventDefault?: () => void
  }) => {
    if (disabled) return
    const key = event.key ?? event.nativeEvent?.key
    const moves: Record<string, () => void> = {
      ArrowUp: () => stepBy(1),
      ArrowDown: () => stepBy(-1),
      PageUp: () => stepBy(10),
      PageDown: () => stepBy(-10),
    }
    if (min !== undefined) moves.Home = () => commit(min)
    if (max !== undefined) moves.End = () => commit(max)
    const move = key ? moves[key] : undefined
    if (!move) return
    event.preventDefault?.()
    move()
  }

  const text = draft ?? (current === null ? '' : current.toFixed(decimals(step)))
  return (
    <View className={cx(group, className)}>
      <IconButton
        size="sm"
        accessibilityLabel={say('hozo.numberInput.decrease')}
        disabled={disabled || atMin}
        className="h-auto"
        icon={MINUS}
        onPress={() => stepBy(-1, true)}
      />
      <TextInput
        ref={(node) => {
          fieldRef.current = node
        }}
        role="spinbutton"
        accessibilityLabel={accessibilityLabel}
        aria-valuenow={current ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        inputMode={step % 1 === 0 && (min ?? -1) >= 0 ? 'numeric' : 'decimal'}
        keyboardType={step % 1 === 0 && (min ?? -1) >= 0 ? 'number-pad' : 'decimal-pad'}
        value={text}
        disabled={disabled}
        onChangeText={setDraft}
        onBlur={settleDraft}
        onSubmitEditing={settleDraft}
        onKeyPress={onKey}
        accessibilityActions={actions(say)}
        onAccessibilityAction={(event: { nativeEvent: { actionName: string } }) => {
          const steps = numberInputActionSteps(event.nativeEvent.actionName)
          // At a bound the action is still offered but moves nothing, as the
          // arrow keys do: a commit clamps, so a step past max settles at max.
          if (!disabled && steps) stepBy(steps)
        }}
        className={field}
      />
      <IconButton
        size="sm"
        accessibilityLabel={say('hozo.numberInput.increase')}
        disabled={disabled || atMax}
        className="h-auto"
        icon={PLUS}
        onPress={() => stepBy(1, true)}
      />
    </View>
  )
}

export {
  type HozoNumberInputProps as NumberInputProps,
  StyledNumberInput as HozoNumberInput,
  StyledNumberInput as NumberInput,
}
