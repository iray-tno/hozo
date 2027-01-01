/**
 * Says so, once and in development only, when no Hozo build compiled this
 * package.
 *
 * It ships as source, so without a build integration everything still
 * bundles, runs and answers a press; only the look is missing, and nothing
 * pointed at the cause. `@hozo/core` has no such check, because its
 * primitives may be used uncompiled with someone else's Tailwind.
 */

import { View } from '@hozo/core'

// Local, because an app type checks this source with its own settings, which
// may have neither `@types/node` nor the DOM's types.
declare const process: { env: { NODE_ENV?: string } }
declare const console: { warn(message: string): void }

/**
 * Whether this very file went through Hozo. A compiled Web `View` is a DOM
 * tag; a compiled Native one has a `style` and no `className` left.
 */
export function isCompiled(): boolean {
  const probe = <View className="p-6" />
  return typeof probe.type === 'string' || !('className' in (probe.props as object))
}

export function warnIfUncompiled(): void {
  // A bundler replaces the expression. Where nothing does and there is no
  // `process`, there is no telling, and silence is the safer answer.
  try {
    // Unit tests often run without a build, and do not look at styles.
    if (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test') return
  } catch {
    return
  }
  if (isCompiled()) return
  console.warn(
    '@hozo/ui: no Hozo build compiled this package, so its components have no styles. ' +
      'Add the integration for your bundler (Vite, Next.js, Metro or Storybook): ' +
      'https://iray-tno.github.io/hozo/docs/troubleshooting/#hozoui-has-no-styles',
  )
}
