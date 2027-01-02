// Row names written when they are read. A time axis names each row with
// `Intl.DateTimeFormat`, which at 100,000 rows took as long as placing them
// all (docs/measurements/charts-density.md), while the summary, the tooltip
// and the announcement read a handful.

/** What a chart reads its row names through; an array of them is one. */
export interface Names {
  readonly length: number
  at(index: number): string | undefined
  indexOf(name: string): number
}

/** `count` names, each written by `write` the first time it is asked for. */
export function lazyNames(
  count: number,
  write: (index: number) => string,
): Names & {
  /** Every name, for a reader that needs them together. */
  all(): string[]
} {
  const written: string[] = new Array(count)
  let whole = false
  const at = (index: number) => {
    // As an array's `at` does, so the two read alike.
    const i = index < 0 ? count + index : index
    if (i < 0 || i >= count) return undefined
    written[i] ??= write(i)
    return written[i]
  }
  const all = () => {
    if (!whole) for (let i = 0; i < count; i++) at(i)
    whole = true
    return written
  }
  return { length: count, at, all, indexOf: (name) => all().indexOf(name) }
}

/** A model's row names, without writing the ones nobody asks for. */
export function namesOf(model: { names?: Names; categories: string[] }): Names {
  return model.names ?? model.categories
}
