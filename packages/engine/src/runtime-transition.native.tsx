// A transition driven by the style changing, rather than by an
// interaction.
//
// `./pressable.native.tsx` already animates, and it is built the other way
// round: it knows the four interaction booleans, calls the author's `style`
// function for each combination, and animates between the results. That
// shape is right there and wrong here, because the conditions this has to
// serve are ambient -- `dark:`, `md:`, `motion-reduce:` -- and the
// compiler expresses those as a guarded array, `[base, __hozoDark &&
// dark]`, which is already resolved by the time it arrives.
//
// So this one asks a simpler question: what did the style just become, and
// what was it before? Everything that differs and can be interpolated is
// animated to its new value; everything else is passed straight through.
// That covers the interaction case too, in principle, which is why this is
// not named after the conditions that prompted it.
//
// Colours run on the JavaScript driver and opacity and transforms do not.
// React Native cannot interpolate a colour natively, so mixing the two in
// one `Animated.timing` would drag the fast ones onto the slow driver.
// They are separate animations for that reason and not for tidiness.

import { type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, type StyleProp, StyleSheet, type ViewStyle } from 'react-native'
import { PresenceContext } from './presence-context.ts'

export interface HozoTransitionSpec {
  duration: number
  delay?: number
  easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'
  /**
   * The CSS `transition-property` list, as `transition-[left,width]` or
   * `transition-all` writes it. Only the position and size keys read it:
   * opacity, colours and transforms animate whenever they change, as they
   * always have, and a spec without it animates no position or size.
   */
  properties?: readonly string[]
}

/** The colour properties worth animating, in the order they are read. */
const COLOR_KEYS = ['backgroundColor', 'borderColor', 'color'] as const

// Position and size, which React Native lays out with every frame of the
// animation: they run on the JavaScript driver with the colours, and only
// when the spec names them. A `transition-colors` beside an `md:w-80` has
// never moved the width, and a resize that started animating because this
// learned to would be a change nobody asked for.
//
// Each CSS name maps to the React Native keys it covers. `start` and `end`
// stay logical, so a thumb that moves by its inline-start inset slides the
// right way in a right-to-left layout with nothing mirrored here: Yoga
// resolves the side.
const LAYOUT_PROPERTIES: Record<string, readonly string[]> = {
  inset: ['top', 'right', 'bottom', 'left', 'start', 'end'],
  'inset-inline': ['start', 'end', 'left', 'right'],
  'inset-block': ['top', 'bottom'],
  'inset-inline-start': ['start'],
  'inset-inline-end': ['end'],
  top: ['top'],
  right: ['right'],
  bottom: ['bottom'],
  left: ['left'],
  width: ['width'],
  height: ['height'],
}

function layoutKeys(properties: readonly string[] | undefined): readonly string[] {
  if (!properties) return []
  if (properties.includes('all')) return [...new Set(Object.values(LAYOUT_PROPERTIES).flat())]
  return [...new Set(properties.flatMap((property) => LAYOUT_PROPERTIES[property] ?? []))]
}

/**
 * The transform entries, flattened to `{ key: value }`.
 *
 * React Native's `transform` is an array of one-key objects, which is a
 * shape nothing can be diffed against directly -- two arrays with the same
 * entries in a different order are the same transform and not equal.
 */
function transformMap(style: ViewStyle | undefined): Map<string, number> {
  const out = new Map<string, number>()
  const transform = style?.transform
  if (!Array.isArray(transform)) return out
  for (const entry of transform) {
    for (const [key, value] of Object.entries(entry as Record<string, unknown>)) {
      if (typeof value === 'number') out.set(key, value)
    }
  }
  return out
}

/**
 * The style an interrupted animation is showing: `to`, with each number it
 * animates (opacity, and the position and size keys the spec names) put
 * `at` of the way from `from`. `at` is the eased progress, so this is the
 * value on screen and not a point on a straight line.
 */
function midway(
  from: ViewStyle,
  to: ViewStyle,
  at: number,
  properties: readonly string[] | undefined,
): ViewStyle {
  if (at >= 1) return to
  const out: Record<string, unknown> = { ...to }
  for (const key of ['opacity', ...layoutKeys(properties)]) {
    const start = (from as Record<string, unknown>)[key]
    const end = (to as Record<string, unknown>)[key]
    if (typeof start === 'number' && typeof end === 'number') out[key] = start + (end - start) * at
  }
  return out as ViewStyle
}

/** What a transform key means when nothing sets it. */
function identity(key: string): number {
  return key.startsWith('scale') ? 1 : 0
}

export interface HozoAnimatedProps {
  style?: StyleProp<ViewStyle>
  hozoTransition?: HozoTransitionSpec
  /**
   * The first frame of an enter animation, from a `starting:` class
   * (decision 007). The element mounts at these values and transitions to
   * `style`, which is what `@starting-style` does on Web. Read once, on
   * mount: it is where the element enters from, not a style it keeps.
   */
  hozoStarting?: StyleProp<ViewStyle>
  /**
   * The last frame of an exit animation, from a `data-[state=closed]:`
   * class (decision 007, amendment 1). Laid over `style` while the
   * enclosing `Presence` is closing, which is what the attribute selector
   * does on Web; `Presence` removes the element when the transition to it
   * ends.
   */
  hozoExit?: StyleProp<ViewStyle>
  children?: ReactNode
  [key: string]: unknown
}

export function HozoAnimated({
  style,
  hozoTransition: givenTransition,
  hozoStarting,
  hozoExit,
  children,
  ...props
}: HozoAnimatedProps) {
  // The same spec for as long as it says the same thing. A component that
  // reads its spec from classes builds a new object on every render, and an
  // effect keyed on that object would start the animation over each time.
  const transitionKey = JSON.stringify(givenTransition)
  // biome-ignore lint/correctness/useExhaustiveDependencies: its contents are what count, not its identity
  const hozoTransition = useMemo(() => givenTransition, [transitionKey])
  const presence = useContext(PresenceContext)
  // Only an element that has somewhere to leave to takes part. One without
  // `hozoExit` neither waits for `Presence` nor makes it wait.
  const exits = presence !== null && hozoExit != null
  const leaving = exits && presence.state === 'closed'
  const flat = useMemo(
    () => StyleSheet.flatten(leaving ? [style, hozoExit] : style) ?? {},
    [style, hozoExit, leaving],
  )

  // One progress value per animation rather than one per property. The
  // properties change together -- they are the same rule flipping -- so
  // animating a single 0 → 1 and interpolating each property from its old
  // value to its new one is both cheaper and impossible to get out of
  // step with itself.
  const progress = useRef(new Animated.Value(1)).current
  // Without `hozoStarting` the first render has nothing to animate from --
  // `from` and `to` are the same style, and the mount effect below runs an
  // animation that moves nothing. With it, `from` is the starting frame
  // laid over the style, so that same mount effect is the enter animation.
  const [entersFrom] = useState<ViewStyle>(() =>
    hozoStarting ? { ...flat, ...(StyleSheet.flatten(hozoStarting) ?? {}) } : flat,
  )
  const from = useRef<ViewStyle>(entersFrom)
  const to = useRef<ViewStyle>(flat)

  // What changed, computed during render so the effect below has nothing
  // to work out. `JSON.stringify` on the two style objects is enough: they
  // are flat, their values are primitives, and the compiler emits the keys
  // in a stable order.
  const signature = JSON.stringify(flat)
  const previous = useRef(signature)
  // How far the running animation has got, which is 1 once it has ended.
  const reached = useRef(1)
  if (previous.current !== signature) {
    // The *visible* style becomes the new starting point, not the
    // previous target. Interrupting a half-finished fade and restarting
    // from where it was going would make it jump to the end first. For a
    // number that is the point between the two the animation had reached;
    // a colour or a transform still starts from the previous target.
    from.current = midway(from.current, to.current, reached.current, hozoTransition?.properties)
    to.current = flat
    previous.current = signature
  }

  useEffect(() => {
    if (!hozoTransition) return
    const listener = progress.addListener(({ value }) => {
      reached.current = value
    })
    return () => progress.removeListener(listener)
  }, [progress, hozoTransition])

  // Registered for as long as it can exit, so `Presence` knows to wait for
  // it and how long to wait before giving up.
  const [id] = useState(() => Symbol('HozoAnimated'))
  const register = exits ? presence.register : undefined
  const exitMs = hozoTransition ? hozoTransition.duration + (hozoTransition.delay ?? 0) : 0
  useEffect(() => register?.(id, exitMs), [register, id, exitMs])
  // Read when the animation ends, which is after this render's values may
  // have changed.
  const leavingNow = useRef(leaving)
  leavingNow.current = leaving
  const done = presence?.done
  const doneNow = useRef(done)
  doneNow.current = done

  // `signature` is read above rather than inside, and it is what says the
  // style moved -- `hozoTransition` does not change when only the values
  // do. Without it a style change starts no transition at all, which is
  // the whole feature. `biome check --unsafe` offers to remove it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it is what says the style changed
  useEffect(() => {
    if (!hozoTransition) return
    progress.setValue(0)
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: hozoTransition.duration,
      delay: hozoTransition.delay ?? 0,
      easing: easingFor(hozoTransition.easing),
      // Colours are in here too, and React Native cannot interpolate one
      // on the native driver. One animation on the JavaScript driver is
      // the honest choice: two drivers running the same rule would drift
      // against each other on a busy frame, and a background that arrives
      // before the text that sits on it is worse than both arriving late.
      useNativeDriver: false,
    })
    animation.start(({ finished }) => {
      if (finished && leavingNow.current) doneNow.current?.(id)
    })
    return () => animation.stop()
  }, [progress, signature, hozoTransition, id])

  // biome-ignore lint/correctness/useExhaustiveDependencies: as above -- `signature` is what changed
  const animated = useMemo(() => {
    if (!hozoTransition) return flat
    const overrides: Record<string, unknown> = {}

    if (typeof from.current.opacity === 'number' || typeof flat.opacity === 'number') {
      const start = typeof from.current.opacity === 'number' ? from.current.opacity : 1
      const end = typeof flat.opacity === 'number' ? flat.opacity : 1
      if (start !== end) {
        overrides.opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] })
      }
    }

    for (const key of COLOR_KEYS) {
      // Read through a record: `color` lives on `TextStyle` and the rest
      // on `ViewStyle`, and a component that may be either has to look at
      // both. The runtime check below is what makes it safe.
      const start = (from.current as Record<string, unknown>)[key]
      const end = (flat as Record<string, unknown>)[key]
      if (typeof start !== 'string' || typeof end !== 'string' || start === end) continue
      overrides[key] = progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] })
    }

    // Numbers only: a percentage or `auto` has nothing to interpolate
    // between until it is laid out, so it changes at once, as before.
    for (const key of layoutKeys(hozoTransition.properties)) {
      const start = (from.current as Record<string, unknown>)[key]
      const end = (flat as Record<string, unknown>)[key]
      if (typeof start !== 'number' || typeof end !== 'number' || start === end) continue
      overrides[key] = progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] })
    }

    const before = transformMap(from.current)
    const after = transformMap(flat)
    const keys = [...new Set([...before.keys(), ...after.keys()])]
    const moved = keys.filter(
      (key) => (before.get(key) ?? identity(key)) !== (after.get(key) ?? identity(key)),
    )
    if (moved.length > 0) {
      // Every key, not only the moved ones: `transform` is replaced
      // wholesale, so leaving one out would reset it to identity halfway
      // through the animation of its neighbour.
      overrides.transform = keys.map((key) => ({
        [key]: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [before.get(key) ?? identity(key), after.get(key) ?? identity(key)],
        }),
      }))
    }

    return [flat, overrides]
  }, [flat, hozoTransition, progress, signature])

  return (
    <Animated.View style={animated as StyleProp<ViewStyle>} {...props}>
      {exits ? (
        // The state is this element's, as `data-state` on Web belongs to
        // the one element `Presence` puts it on. Something nested further
        // in does not leave with it.
        <PresenceContext.Provider value={null}>{children}</PresenceContext.Provider>
      ) : (
        children
      )}
    </Animated.View>
  )
}

function easingFor(name: HozoTransitionSpec['easing']) {
  // Built here rather than in a module-level table, for the reason
  // `hooks.native.ts` does the same: a table calls `Easing.bezier` on
  // import, for every project that loads the package and never
  // transitions. The import itself is free; the call is not.
  switch (name) {
    case 'linear':
      return Easing.linear
    case 'ease-in':
      return Easing.bezier(0.4, 0, 1, 1)
    case 'ease-out':
      return Easing.bezier(0, 0, 0.2, 1)
    default:
      return Easing.bezier(0.4, 0, 0.2, 1)
  }
}
