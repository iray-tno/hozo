// `p-safe`, `pt-safe-or-4`, `bottom-safe-offset-2` and the rest for the design
// system Hozo asks about order. Hozo compiles these itself; without a rule
// here Tailwind has no rank for them, and `pt-safe p-4` would lose its inset
// to a padding that only happens to be written later.

import type { __unstable__loadDesignSystem } from 'tailwindcss'

type DesignSystem = Awaited<ReturnType<typeof __unstable__loadDesignSystem>>

/** Each family, with what it declares. Two properties sort as the third. */
const FAMILIES: readonly (readonly [string, readonly string[], string?])[] = [
  ['p', ['padding']],
  ['px', ['padding-inline']],
  ['py', ['padding-block']],
  ['pt', ['padding-top']],
  ['pr', ['padding-right']],
  ['pb', ['padding-bottom']],
  ['pl', ['padding-left']],
  ['ps', ['padding-inline-start']],
  ['pe', ['padding-inline-end']],
  ['m', ['margin']],
  ['mx', ['margin-inline']],
  ['my', ['margin-block']],
  ['mt', ['margin-top']],
  ['mr', ['margin-right']],
  ['mb', ['margin-bottom']],
  ['ml', ['margin-left']],
  ['ms', ['margin-inline-start']],
  ['me', ['margin-inline-end']],
  ['inset', ['inset']],
  ['inset-x', ['right', 'left'], 'inset-inline'],
  ['inset-y', ['top', 'bottom'], 'inset-block'],
  ['top', ['top']],
  ['right', ['right']],
  ['bottom', ['bottom']],
  ['left', ['left']],
  ['start', ['inset-inline-start']],
  ['end', ['inset-inline-end']],
  ['h-screen', ['height']],
  ['min-h-screen', ['min-height']],
  ['max-h-screen', ['max-height']],
]

export function addSafeAreaUtilities(design: DesignSystem): DesignSystem {
  for (const [family, properties, sort] of FAMILIES) {
    const name = `${family}-safe`
    // A project with a plugin of its own for these keeps it.
    if (design.utilities.has(name, 'static') || design.utilities.has(name, 'functional')) continue
    const declare = (property: string, value: string) =>
      ({ kind: 'declaration', property, value, important: false }) as const
    // Only what the rule declares is read here, never the value.
    const rule = () => [
      ...(sort ? [declare('--tw-sort', sort)] : []),
      ...properties.map((property) => declare(property, 'env(safe-area-inset-top)')),
    ]
    design.utilities.static(name, rule)
    for (const form of ['or', 'offset'])
      design.utilities.functional(`${name}-${form}`, (candidate) =>
        candidate.value ? rule() : undefined,
      )
  }
  return design
}
