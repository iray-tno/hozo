// Chooses from the combobox of the docs demo by touch alone, on a device.
//
// Its list opened by typing or by an arrow key, and a phone's keyboard has no
// arrows: a field that was only touched showed nothing. Tests call the field's
// handlers themselves; that a touch reaches them is the platform's to show.

const FIELD = 'Country'

/**
 * @param {{
 *   open: () => void,
 *   tap: (label: string) => Promise<void>,
 *   type: (text: string) => void,
 *   waitFor: (label: string) => Promise<unknown>,
 *   capture?: (name: string) => void,
 * }} device
 */
export async function exerciseCombobox(device) {
  device.open()
  await device.tap(FIELD)
  await device.waitFor('Jordan')
  device.capture?.('combobox-touched')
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
