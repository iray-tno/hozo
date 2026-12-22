#!/usr/bin/env node
// The acceptance screen keeps out from under the iOS status bar and the home
// indicator (#2895).
//
//   node check-safe-area.mjs ios-acceptance-tree.json
//
// `App.tsx` pads its root by `env(safe-area-inset-top)` and `-bottom`, and
// the list inside fills what is left. For a week both read zero and nothing
// failed: the screen had its colours and the tree its elements, 59 points
// too high.

import { readFileSync } from 'node:fs'

const LIST = 'smoke-list'
/** Less than any iPhone with a notch or an island insets: 44 to 62, and 34. */
const TOP = 44
const BOTTOM = 20

/** How far the list is from each end of the screen, `height` points tall. */
export function insetsOf(tree, height) {
  const list = tree.find(({ identifier }) => identifier === LIST)
  if (!list) throw new Error(`no "${LIST}" in the tree`)
  const [, top, , tall] = list.frame
  return { top, bottom: height - top - tall }
}

if (import.meta.main) {
  // The iPhone 16 that `ios-smoke.sh` boots.
  const { top, bottom } = insetsOf(JSON.parse(readFileSync(process.argv[2], 'utf8')), 852)
  const found = `the screen is inset by ${top} at the top and ${bottom} at the bottom`
  if (top < TOP || bottom < BOTTOM) {
    console.log(`::error::${found}: the safe-area insets did not reach it`)
    process.exit(1)
  }
  console.log(found)
}
