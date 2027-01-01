// Chooses from the combobox of the docs demo by touch alone, on a device.
//
// Its list opened by typing or by an arrow key, and a phone's keyboard has no
// arrows: a field that was only touched showed nothing. Tests call the field's
// handlers themselves; that a touch reaches them is the platform's to show.
// So is that the open list lies over what follows the field: it used to push
// that down, and a layer that is not on top would leave its options untouchable.

import assert from 'node:assert/strict'

const FIELD = 'Country'
const BELOW = 'Chosen: nothing yet'

/**
 * @param {{
 *   open: () => void,
 *   tap: (label: string) => Promise<void>,
 *   type: (text: string) => void,
 *   waitFor: (label: string) => Promise<unknown>,
 *   find: (label: string) => { rect: readonly number[] } | undefined,
 *   capture?: (name: string) => void,
 * }} device
 */
export async function exerciseCombobox(device) {
  device.open()
  await device.waitFor(BELOW)
  const before = device.find(BELOW)?.rect[1]
  await device.tap(FIELD)
  await device.waitFor('Jordan')
  device.capture?.('combobox-touched')
  // Not found is a list drawn over it, which is as it should be.
  const after = device.find(BELOW)?.rect[1] ?? before
  assert.equal(after, before, 'the open list moved what follows the field')
  await device.tap('Jordan')
  await device.waitFor('Chosen: jo')
  // The field holds "Jordan" and kept the focus. The list is whole again.
  await device.tap(FIELD)
  await device.waitFor('Kenya')
  device.capture?.('combobox-touched-again')
  device.type('zz')
  await device.waitFor('No results')
  device.capture?.('combobox-no-results')
}
