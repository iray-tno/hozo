// What a run of `android-sortable-talkback.mjs` recorded, read off one logcat.

// Input focus, not the accessibility focus the speech driver reports.
export function focusedRow(xml) {
  const node = xml.split('<node ').find((part) => part.includes('focused="true"'))
  if (node?.includes('content-desc="Volume"')) return 'slider'
  return /content-desc="Move Row (\d+)"/.exec(node ?? '')?.[1] ?? null
}

export function keyDelivery(logcat, alt, row) {
  const lines = logcat.split('\n')
  const android = lines.some(
    (line) => line.split(/HozoKey\s*:\s*/)[1] === `down alt=${alt} row=${row}`,
  )
  const js = lines.some((line) => line.includes(`[hozo-key] down alt=${alt}`))
  return { android, js }
}

export const windowSteps = [
  { step: 'window focus', focus: 'Move Row 0', actions: ['Move down', 'Move to bottom'] },
  {
    step: 'window Move to bottom',
    focus: 'Move Row 0',
    actions: ['Move up', 'Move to top'],
    said: ['Row 0 moved to position 1000 of 1000'],
    order: { count: 1000, zero: 999, first: '1', last: '0' },
  },
  {
    step: 'window Move to top',
    focus: 'Move Row 0',
    actions: ['Move down', 'Move to bottom'],
    said: ['Row 0 moved to position 1 of 1000'],
    order: { count: 1000, zero: 0, first: '0', last: '999' },
  },
]

// Five visible rows, one overscan. The finger stops inside row 4, so even
// rounding the displacement up cannot put row 0 beyond the original window.
export function crossedWindow(order) {
  return (
    order?.count === 1000 &&
    order.first === '1' &&
    Number.isInteger(order.zero) &&
    order.zero >= 6 &&
    order.zero < order.count
  )
}

export function dragCoordinates(xml) {
  const bounds = (row) => {
    const node = xml.split('<node ').find((part) => part.includes(`content-desc="Move Row ${row}"`))
    const rect = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node ?? '')
    if (!rect) throw new Error(`missing handle bounds for row ${row}`)
    return rect.slice(1).map(Number)
  }
  const [left, top, right, bottom] = bounds(0)
  const end = bounds(4)[3] - 2
  const x = Math.floor((left + right) / 2)
  return [x, Math.floor((top + bottom) / 2), x, end]
}

/** Every line of interest, in order: a step, speech, the driver, or the app. */
export function readSteps(logcat) {
  const steps = []
  for (const line of logcat.split('\n')) {
    const match = /^\s*\d+\.\d+\s+\d+\s+\d+\s+[A-Z]\s+(\S+?)\s*:\s?(.*)$/.exec(line)
    if (!match) continue
    const [, tag, text] = match
    if (tag === 'HozoStep') {
      steps.push({ step: text.trim(), said: [] })
      continue
    }
    const step = steps.at(-1)
    if (!step) continue
    if (tag === 'HozoSpeech') step.said.push(text.trim())
    const focused = /^focused label="(.*?)" enabled=(true|false) actions=\[(.*)\]$/.exec(text)
    if (tag === 'HozoA11yDriver' && focused) {
      step.focus = {
        label: focused[1],
        enabled: focused[2] === 'true',
        actions: focused[3] ? focused[3].split('|') : [],
      }
    }
    if (tag === 'HozoA11yDriver' && /^focused nothing/.test(text)) step.focus = null
    const order = /\[hozo-sortable\] (\{.*\})/.exec(text)
    if (tag === 'ReactNativeJS' && order) step.order = JSON.parse(order[1])
  }
  return steps
}

/** What differs from `expected`, one sentence each. */
export function checkSteps(steps, expected) {
  const problems = []
  for (const want of expected) {
    const got = steps.find(({ step }) => step === want.step)
    const say = (problem) => problems.push(`${want.step}: ${problem}`)
    if (!got) {
      say('never ran')
      continue
    }
    if (got.focus?.label !== want.focus)
      say(`the focus is on ${got.focus ? `"${got.focus.label}"` : 'nothing'}, not "${want.focus}"`)
    else {
      const enabled = want.enabled ?? true
      if (got.focus.enabled !== enabled) say(`enabled is ${got.focus.enabled}`)
      if (got.focus.actions.join() !== want.actions.join())
        say(`the actions are [${got.focus.actions}], not [${want.actions}]`)
    }
    if (want.order && JSON.stringify(got.order) !== JSON.stringify(want.order))
      say(`the order is ${JSON.stringify(got.order)}`)
    for (const phrase of want.said ?? []) {
      const times = got.said.filter((said) => said.includes(phrase)).length
      if (times !== 1) say(`"${phrase}" was said ${times} times, not once`)
    }
  }
  return problems
}
