// What the safe-area screen `expo-template.yml` adds to the Expo template
// (scripts/fixtures/expo-template/safe-area.tsx) must have measured.

// The insets the screen gives the classes that follow the text's direction.
const SIDES = { right: 30, left: 50 }

/** The screen's `measured name=1,2 …` line, by name. */
export function readMeasurements(label) {
  const [first, ...pairs] = label.split(/\s+/)
  if (first !== 'measured') return undefined
  return Object.fromEntries(
    pairs.map((pair) => {
      const [name, value] = pair.split('=')
      return [name, /^[a-z]/.test(value) ? value : value.split(',').map(Number)]
    }),
  )
}

/** Each expected box as top, right, bottom, left; `null` where it does not matter. */
export function expectedMeasurements({ platform, rtl, root, insets }) {
  const [top, right, bottom, left] = insets
  const screen = root[1] - top - bottom
  const start = rtl ? SIDES.right : SIDES.left
  const end = rtl ? SIDES.left : SIDES.right
  // `line(a, b)`: `a` where a line starts and `b` where it ends.
  const line = (a, b) => (rtl ? [null, a, null, b] : [null, b, null, a])
  const ios = platform === 'ios'
  return {
    'inset-safe': [top, right, bottom, left],
    'h-screen-safe': [screen],
    'min-h-screen-safe': [screen],
    'max-h-screen-safe': [screen],
    'pt-safe': [top, 0, 0, 0],
    'pb-safe': [0, 0, bottom, 0],
    'p-safe': [top, right, bottom, left],
    'p-safe-or-4': [top, right, bottom, left].map((inset) => Math.max(inset, 16)),
    'pt-safe-offset-4': [top + 16, 0, 0, 0],
    'mt-safe': [top, 0, 0, 0],
    'ps-safe': line(start, 0),
    'pe-safe-offset-2': line(0, end + 8),
    'ms-safe': line(start, 0),
    'start-safe': line(start, null),
    'end-safe': line(null, end),
    variants: [ios ? 24 : 20, 8, 8, 16],
    'not-variants': [ios ? 0 : 20, 0, ios ? 24 : 0, 0],
  }
}

/** What differs, as one line each; none when every class measured as it should. */
export function safeAreaProblems(platform, rtl, measured) {
  if (measured.rtl !== String(rtl)) return [`rtl is ${measured.rtl}, not ${rtl}`]
  const { root, insets } = measured
  // Without these every inset would be 0 and prove nothing.
  if (!(insets[0] > 0 && insets[2] > 0)) return [`the device has no insets: ${insets}`]
  return Object.entries(expectedMeasurements({ platform, rtl, root, insets })).flatMap(
    ([name, expected]) => {
      const actual = measured[name]
      const same =
        actual?.length === expected.length &&
        // Android rounds each edge to a whole pixel.
        expected.every((value, at) => value === null || Math.abs(value - actual[at]) <= 1)
      return same ? [] : [`${name} is ${actual}, not ${expected.map((value) => value ?? '*')}`]
    },
  )
}
