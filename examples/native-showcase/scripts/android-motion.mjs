// The emulator runs with animations off, which React Native reports as a wish
// for reduced motion, and Hozo then moves nothing. That is what most checks
// want, and it hides everything that goes wrong while something moves: an
// Accordion that opened and closed by itself looked fine on it.

const SCALES = ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']

/**
 * Runs `work` with animations at their normal speed, and puts back what the
 * device had. React Native hears about the change while the app runs.
 *
 * @template T
 * @param {(...args: string[]) => { toString(): string }} adb
 * @param {() => Promise<T>} work
 * @returns {Promise<T>}
 */
export async function withMotion(adb, work) {
  const before = SCALES.map((name) => [
    name,
    adb('shell', 'settings', 'get', 'global', name).toString().trim(),
  ])
  try {
    for (const name of SCALES) adb('shell', 'settings', 'put', 'global', name, '1')
    return await work()
  } finally {
    for (const [name, value] of before)
      if (value === 'null') adb('shell', 'settings', 'delete', 'global', name)
      else adb('shell', 'settings', 'put', 'global', name, value)
  }
}
