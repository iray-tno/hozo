/**
 * What the keys of a `Select` do (#2933): the WAI-ARIA select-only combobox.
 *
 * Kept apart from the component so that the rules can be read and tested as
 * rules. Typing is not here; it is `@hozo/behaviors`' typeahead.
 */

export interface SelectOptionLike {
  value: string
  disabled?: boolean
}

export interface SelectGroupLike<O> {
  label: string
  options: readonly O[]
}

export function isGroup<O extends SelectOptionLike>(
  entry: O | SelectGroupLike<O>,
): entry is SelectGroupLike<O> {
  return 'options' in entry
}

/** Every option in order, whichever group it is in. */
export function flatOptions<O extends SelectOptionLike>(
  entries: readonly (O | SelectGroupLike<O>)[],
): O[] {
  return entries.flatMap((entry) => (isGroup(entry) ? [...entry.options] : [entry]))
}

/** The nearest option that can be chosen, looking one way and then the other. */
function settle(options: readonly SelectOptionLike[], at: number, step: 1 | -1): number | null {
  const from = Math.max(0, Math.min(options.length - 1, at))
  for (const way of [step, -step]) {
    for (let index = from; index >= 0 && index < options.length; index += way) {
      if (!options[index]?.disabled) return index
    }
  }
  return null
}

/** Where the list opens: on the chosen option, or the first that can be. */
export function openAt(options: readonly SelectOptionLike[], value: string): number | null {
  const chosen = options.findIndex((option) => option.value === value && !option.disabled)
  return chosen === -1 ? settle(options, 0, 1) : chosen
}

export type SelectAction =
  | { type: 'open'; at: number | null }
  | { type: 'move'; at: number | null }
  /** `stay` is false for Tab, which chooses and still moves on. */
  | { type: 'choose'; stay: boolean }
  | { type: 'close' }

/** A page, for a list whose height nothing here knows. */
const PAGE = 10

export function selectAction(
  key: { key: string; altKey?: boolean },
  options: readonly SelectOptionLike[],
  state: { open: boolean; active: number | null; value: string },
): SelectAction | null {
  const last = options.length - 1
  if (!state.open) {
    switch (key.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Enter':
      case ' ':
        return { type: 'open', at: openAt(options, state.value) }
      case 'Home':
        return { type: 'open', at: settle(options, 0, 1) }
      case 'End':
        return { type: 'open', at: settle(options, last, -1) }
    }
    return null
  }
  const active = state.active ?? 0
  switch (key.key) {
    case 'ArrowDown':
      return { type: 'move', at: settle(options, active + 1, 1) }
    case 'ArrowUp':
      if (key.altKey) return { type: 'choose', stay: true }
      return { type: 'move', at: settle(options, active - 1, -1) }
    case 'PageDown':
      return { type: 'move', at: settle(options, active + PAGE, 1) }
    case 'PageUp':
      return { type: 'move', at: settle(options, active - PAGE, -1) }
    case 'Home':
      return { type: 'move', at: settle(options, 0, 1) }
    case 'End':
      return { type: 'move', at: settle(options, last, -1) }
    case 'Enter':
    case ' ':
      return { type: 'choose', stay: true }
    case 'Tab':
      return { type: 'choose', stay: false }
    case 'Escape':
      return { type: 'close' }
  }
  return null
}
