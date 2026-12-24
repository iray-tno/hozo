// `ios:`, `android:`, `native:` and `web:` for the design system Hozo asks
// about order. Hozo compiles these itself; Tailwind has no such names, and a
// class it does not know has no rank, so `web:p-2 p-4` would keep the order
// it was written in and `p-4` would win.

import type { __unstable__loadDesignSystem } from 'tailwindcss'

type DesignSystem = Awaited<ReturnType<typeof __unstable__loadDesignSystem>>

/** The same queries `Environment::web_at_rule` writes. */
const PLATFORM_VARIANTS = [
  ['ios', 'not all'],
  ['android', 'not all'],
  ['native', 'not all'],
  ['web', 'all'],
] as const

/** After every variant Tailwind has, where a project's `@custom-variant` goes. */
export function addPlatformVariants(design: DesignSystem): DesignSystem {
  for (const [name, params] of PLATFORM_VARIANTS) {
    // A project that declares its own keeps it.
    if (design.variants.has(name)) continue
    design.variants.static(
      name,
      (rule) => {
        rule.nodes = [{ kind: 'at-rule', name: '@media', params, nodes: rule.nodes }]
      },
      // Tailwind's `Compounds.AtRules`: `not-ios:` is a class, `group-ios:` is not.
      { compounds: 1 },
    )
  }
  return design
}
