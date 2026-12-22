// What `ios-accessibility-probe.m` recorded, in the shape `checkSteps` reads.

const handle = /^Move (?=\S+$)/

/** Rows by list: every handle, top to bottom, under the title above it. */
function orderOf(elements, titles) {
  const order = {}
  let list
  for (const { label } of [...elements].sort((a, b) => a.y - b.y)) {
    if (titles.includes(label)) {
      list = label
      order[list] ??= []
    } else if (list && handle.test(label)) order[list].push(label.replace(handle, ''))
  }
  return order
}

export function readProbe(text, titles = ['Tasks', 'Done']) {
  const raw = text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter(({ step }) => step !== undefined)
  const steps = raw.flatMap(({ step, performed, posted, focus, elements }) => {
    const notes = {
      said: posted.filter(({ kind }) => kind === 'announcement').map(({ text }) => text),
      // In the order asked for: VoiceOver may cut one short for the next.
      posted: posted.map(({ kind, text }) => (kind === 'focus' ? `→ ${text}` : text)),
      order: orderOf(elements, titles),
    }
    // Nothing has moved, so what can be asked is what each handle offers.
    if (step === 'start')
      return elements
        .filter(({ label, reachable }) => reachable && handle.test(label))
        .map((element) => ({ step: `start: ${element.label}`, ...notes, focus: element }))
    // An action UIKit was never offered leaves the last step's focus behind.
    return [{ step, ...notes, focus: performed ? focus : null }]
  })
  return { steps, raw }
}
