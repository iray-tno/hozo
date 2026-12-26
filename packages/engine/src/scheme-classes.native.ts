import type { ClassResolver } from './class-resolver.ts'
import { colorSchemeStore, useHozoDark } from './hooks.native.ts'

type SchemeClasses = ClassResolver & {
  /** @internal The two resolvers behind this one, for `useHozoClasses`. */
  schemes?: readonly [light: ClassResolver, dark: ClassResolver]
}

/**
 * One resolver over a map with paired theme tokens: each call answers for the
 * colour scheme at that moment (#2780). The two it chooses between share
 * every composition table, so those are read from either.
 *
 * Called by the generated candidate module. A component that does not
 * subscribe still renders the right colours the first time.
 */
export function hozoSchemeClasses(light: ClassResolver, dark: ClassResolver): ClassResolver {
  const classes: SchemeClasses = (value, state, deferred, own) =>
    (colorSchemeStore.get() === 'dark' ? dark : light)(value, state, deferred, own)
  Object.assign(classes, light)
  classes.schemes = [light, dark]
  classes.warnUnknownClasses = (markers) => {
    light.warnUnknownClasses?.(markers)
    dark.warnUnknownClasses?.(markers)
  }
  return classes
}

/**
 * The project's resolver for the current colour scheme, re-rendering the
 * component when it changes. It returns a different function for each scheme,
 * so a value memoized on the resolver is recomputed. A map with no paired
 * token has nothing to switch and comes back as it is.
 */
export function useHozoClasses(classes: ClassResolver): ClassResolver {
  const dark = useHozoDark()
  return (classes as SchemeClasses).schemes?.[dark ? 1 : 0] ?? classes
}
