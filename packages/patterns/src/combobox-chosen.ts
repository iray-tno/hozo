/** What a `Combobox` that takes several values has chosen, and what is taken away. */

interface Option<T> {
  value: T
  label: string
  disabled?: boolean
}

/** Choosing what is already chosen takes it away. The rest keep their order. */
export function toggleChosen<T>(chosen: readonly T[], value: T): T[] {
  return chosen.includes(value) ? chosen.filter((each) => each !== value) : [...chosen, value]
}

/**
 * The options behind the chosen values, in the order they were chosen.
 *
 * A value with no option in the list has no label to draw, so it is not here.
 * It stays in the value: the list may still be loading.
 */
export function chosenOptions<O extends Option<unknown>>(
  options: readonly O[],
  chosen: readonly O['value'][],
): O[] {
  return chosen.flatMap((value) => options.find((option) => option.value === value) ?? [])
}

/** What Backspace takes away: the last one a person can see and may remove. */
export function lastRemovable<O extends Option<unknown>>(shown: readonly O[]): O | undefined {
  return shown.findLast((option) => !option.disabled)
}
