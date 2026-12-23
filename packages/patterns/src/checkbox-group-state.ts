/**
 * What a "select all" box says and does (#2932).
 *
 * A disabled option is out of reach, so it keeps what it has and has no say:
 * "all" means every option a person could choose. Otherwise one disabled
 * empty option would leave the box mixed for good, and pressing it would
 * change something they are not allowed to.
 */
import type { HozoCheckedState } from './toggle.tsx'

export interface GroupOption<T> {
  value: T
  disabled?: boolean
}

/** What the select-all box shows. */
export function allState<T>(
  options: readonly GroupOption<T>[],
  chosen: readonly T[],
): HozoCheckedState {
  const open = options.filter((option) => !option.disabled)
  const count = open.filter((option) => chosen.includes(option.value)).length
  if (count === 0) return false
  return count === open.length ? true : 'mixed'
}

/** The choice with some options turned on or off, in the order of the options. */
function choose<T>(
  options: readonly GroupOption<T>[],
  chosen: readonly T[],
  change: (option: GroupOption<T>, was: boolean) => boolean,
): T[] {
  const known = options
    .filter((option) => change(option, chosen.includes(option.value)))
    .map((option) => option.value)
  // A value with no option, such as one filtered out of view, is not lost.
  const unknown = chosen.filter((value) => !options.some((option) => option.value === value))
  return [...known, ...unknown]
}

/** After a press on select-all: everything, unless everything was chosen. */
export function toggleAll<T>(options: readonly GroupOption<T>[], chosen: readonly T[]): T[] {
  const next = allState(options, chosen) !== true
  return choose(options, chosen, (option, was) => (option.disabled ? was : next))
}

/** After a press on one option. */
export function toggleOne<T>(
  options: readonly GroupOption<T>[],
  chosen: readonly T[],
  value: T,
): T[] {
  return choose(options, chosen, (option, was) => (option.value === value ? !was : was))
}
