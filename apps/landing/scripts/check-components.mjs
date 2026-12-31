// The /docs/components/ pages, in a real browser: each @hozo/ui preview
// hydrates and does what its page says when pressed or typed into.
//
// check-build only sees the server-rendered HTML, which looks the same
// whether the island works or not. The Input page is why this exists: its
// field rendered, and typing into it did nothing, because the compiler
// dropped the `onChangeText` inside @hozo/ui's prop spread (#1118).

import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { auditComponentPage } from './component-audit.mjs'

const dist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  process.argv[2] ?? 'dist',
)
const executablePath = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((candidate) => candidate && existsSync(candidate))
if (!executablePath) {
  if (process.env.CI) throw new Error('Components: browser required in CI')
  console.log('Components: no browser found; skipped')
  process.exit(0)
}
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
}
const server = createServer((req, res) => {
  const relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(
    /^\/hozo\/?/,
    '',
  )
  let file = path.resolve(dist, relative || 'index.html')
  if (existsSync(file) && !path.extname(file)) file = path.join(file, 'index.html')
  if (!file.startsWith(`${dist}${path.sep}`) || !existsSync(file)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
  res.end(readFileSync(file))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}/hozo/docs/components`

const pages = {
  async 'code-block'(page) {
    const figure = page.getByRole('figure', { name: 'paths.ts', exact: true })
    await figure.waitFor()
    assert.equal(
      await page.getByRole('separator', { name: 'Resize Files' }).count(),
      0,
      'code-block demo must not include an unrelated splitter',
    )
    assert.equal(
      await page.getByRole('region', { name: 'Files', exact: true }).count(),
      0,
      'code-block demo must not include a Files sidebar',
    )
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.codeCopiedText = text
          },
        },
      })
    })
    const copy = figure.getByRole('button', { name: 'Copy code' })
    const layout = await figure.evaluate((el) => {
      const fig = el.getBoundingClientRect()
      const caption = el.querySelector('figcaption').getBoundingClientRect()
      const button = el.querySelector('button').getBoundingClientRect()
      const gutter = getComputedStyle(el.querySelector('code > span > [aria-hidden=true]'))
      return {
        buttonInHeader: button.top >= fig.top && button.bottom <= caption.bottom,
        buttonHeight: button.height,
        gutterDivider: gutter.borderInlineEndWidth,
      }
    })
    assert.deepEqual(
      [layout.buttonInHeader, layout.buttonHeight >= 24, layout.gutterDivider],
      [true, true, '1px'],
      'code-block: Copy button must sit in the header bar at >=24px height with a 1px gutter divider',
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    assert.equal(
      await copy.evaluate((el) => getComputedStyle(el).transitionDuration),
      '0.15s',
      'code-block: Copy button did not transition colours',
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(
      await copy.evaluate((el) => getComputedStyle(el).transitionProperty),
      'none',
      'code-block: reduced motion did not disable Copy transition',
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await copy.click()
    await page.getByRole('status').filter({ hasText: 'Copied' }).waitFor()
    assert.equal(
      await page.evaluate(() => window.codeCopiedText),
      'const paths = [\n  "old/bin",\n  "tools/bin",\n  "shared/bin",\n]',
    )
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      const contrasts = await figure.evaluate((element) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        const context = canvas.getContext('2d', { willReadFrequently: true })
        const luminance = (color) => {
          context.clearRect(0, 0, 1, 1)
          context.fillStyle = color
          context.fillRect(0, 0, 1, 1)
          const rgb = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((byte) => {
            const channel = byte / 255
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
          })
          return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
        }
        return [
          ...element.querySelectorAll('[data-code-mark], code > span > [aria-hidden=true]'),
        ].map((line) => {
          const style = getComputedStyle(line)
          let backgroundNode = line
          while (backgroundNode.parentElement) {
            context.clearRect(0, 0, 1, 1)
            context.fillStyle = getComputedStyle(backgroundNode).backgroundColor
            context.fillRect(0, 0, 1, 1)
            if (context.getImageData(0, 0, 1, 1).data[3] > 0) break
            backgroundNode = backgroundNode.parentElement
          }
          const foreground = luminance(style.color),
            background = luminance(getComputedStyle(backgroundNode).backgroundColor)
          return (
            (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
          )
        })
      })
      assert.equal(contrasts.length, 8)
      for (const contrast of contrasts)
        assert.ok(contrast >= 4.5, `code-block ${colorScheme}: ${contrast.toFixed(2)}:1`)
    }
    await page.emulateMedia({ colorScheme: 'light' })
  },
  async 'resizable-pane'(page) {
    const handle = page.getByRole('separator', { name: 'Resize Files' })
    await handle.focus()
    await handle.press('ArrowRight')
    assert.equal(await handle.getAttribute('aria-valuenow'), '152')
    const pane = page.locator('section[aria-label="Files"]')
    assert.equal(await pane.evaluate((element) => element.getBoundingClientRect().width), 152)
    await handle.press('Enter')
    assert.equal(await pane.evaluate((element) => element.inert), true)
    assert.equal(await pane.evaluate((element) => element.getBoundingClientRect().width), 0)
    await handle.press('Enter')
    assert.equal(await handle.getAttribute('aria-valuenow'), '152')
  },
  async button(page) {
    await page.getByRole('button', { name: 'Danger' }).click()
    await page.getByText('Last pressed: Danger').waitFor()
    assert.equal(
      await page.getByRole('button', { name: 'Disabled' }).isDisabled(),
      true,
      'button: the disabled one is not disabled',
    )
  },
  async input(page) {
    const field = page.getByRole('textbox', { name: 'Email' })
    await field.fill('not-an-email')
    assert.equal(await field.inputValue(), 'not-an-email', 'input: typing did not stick')
    assert.equal(await field.getAttribute('aria-invalid'), 'true', 'input: not marked invalid')
    await page.getByRole('alert').filter({ hasText: 'does not look like an email' }).waitFor()
    await field.fill('a@b.co')
    assert.notEqual(await field.getAttribute('aria-invalid'), 'true', 'input: still invalid')
  },
  async 'password-input'(page) {
    const field = page.getByLabel('New password', { exact: true })
    await field.fill('short')
    await page.getByRole('alert').filter({ hasText: 'at least 12' }).waitFor()
    await page.getByRole('button', { name: 'Show password' }).click()
    const type = () => field.evaluate((node) => node.type)
    assert.equal(await type(), 'text', 'password-input: not shown')
    assert.ok(
      await field.evaluate((node) => node === document.activeElement),
      'password-input: the button took the focus',
    )
    await page.getByRole('button', { name: 'Hide password' }).click()
    assert.equal(await type(), 'password', 'password-input: not hidden')
  },
  async 'search-input'(page) {
    const field = page.getByRole('searchbox', { name: 'Search projects' })
    const height = () => field.evaluate((node) => node.parentElement.offsetHeight)
    const empty = await height()
    await field.fill('hozo')
    await page.getByRole('button', { name: 'Clear Search projects' }).waitFor()
    assert.equal(await height(), empty, 'search-input: the box grew when Clear appeared')
    await field.press('Enter')
    await page.getByText('Searched for "hozo".').waitFor()
    await page.getByRole('button', { name: 'Clear Search projects' }).click()
    assert.equal(await field.inputValue(), '', 'search-input: not cleared')
  },
  async 'input-group'(page) {
    const field = page.getByRole('textbox', { name: 'Site address' })
    await page.getByText('https://', { exact: true }).click()
    assert.ok(
      await field.evaluate((node) => node === document.activeElement),
      'input-group: a press on the text did not focus the field',
    )
    // The group's ring, and none on the field inside it.
    const rings = await field.evaluate((node) =>
      [node.parentElement, node].map((box) => getComputedStyle(box).outlineStyle),
    )
    assert.deepEqual(rings, ['solid', 'none'], 'input-group: not one ring, around the group')
    await field.fill('a b')
    await page.getByRole('alert').filter({ hasText: 'no spaces' }).waitFor()
    await page.getByRole('button', { name: 'Clear', exact: true }).click()
    assert.equal(await field.inputValue(), '', 'input-group: the button did not run')
  },
  async card(page) {
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByRole('button', { name: 'Saved', exact: true }).waitFor()
  },
  async 'alert-dialog'(page) {
    const opener = page.getByRole('button', { name: 'Delete project', exact: true })
    await opener.click()
    const dialog = page.getByRole('alertdialog', { name: 'Delete this project?' })
    await dialog.waitFor()
    await page.waitForFunction(() => document.activeElement?.textContent === 'Keep project')
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(
      await opener.evaluate((element) => element === document.activeElement),
      true,
      'alert-dialog: focus did not return to the button that opened it',
    )
    await opener.click()
    await page.mouse.click(5, 5)
    const confirm = dialog.getByRole('button', { name: 'Delete' })
    await confirm.click()
    assert.equal(await confirm.isDisabled(), true, 'alert-dialog: can be confirmed twice')
    await page.getByText('The project was deleted.').waitFor()
    await dialog.waitFor({ state: 'hidden' })
  },
  async dialog(page) {
    const opener = page.getByRole('button', { name: 'Rename project', exact: true })
    await opener.click()
    const dialog = page.getByRole('dialog', { name: 'Rename the project' })
    await dialog.waitFor()
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(
      await opener.evaluate((element) => element === document.activeElement),
      true,
      'dialog: focus did not return to the button that opened it',
    )
  },
  async checkbox(page) {
    const all = page.getByRole('checkbox', { name: 'All meals' })
    assert.equal(await all.getAttribute('aria-checked'), 'mixed', 'checkbox: parent not mixed')
    // The whole control, not its label: the box is drawn inside the control's
    // own padding, so a padding on it moves the label and leaves the box (#3090).
    const start = (checkbox) => checkbox.evaluate((node) => node.getBoundingClientRect().left)
    assert.equal(
      (await start(page.getByRole('checkbox', { name: 'Lunch' }))) - (await start(all)),
      24,
      'checkbox: a meal is not indented under its parent',
    )
    await all.click()
    await page.getByText('Chosen: Breakfast, Lunch, Dinner').waitFor()
    await page.getByRole('checkbox', { name: 'Lunch' }).click()
    assert.equal(
      await all.getAttribute('aria-checked'),
      'mixed',
      'checkbox: parent not mixed again',
    )
  },
  async 'checkbox-group'(page) {
    const group = page.getByRole('group', { name: 'Delivery days' })
    const all = group.getByRole('checkbox', { name: 'Every day' })
    const closed = group.getByRole('checkbox', { name: 'Sunday (closed)' })
    assert.equal(await all.getAttribute('aria-checked'), 'mixed', 'checkbox-group: not mixed')
    await all.click()
    assert.equal(await all.getAttribute('aria-checked'), 'true', 'checkbox-group: not all')
    assert.equal(await closed.getAttribute('aria-checked'), 'false', 'checkbox-group: disabled')
    await all.click()
    await group.getByRole('alert').filter({ hasText: 'at least one day' }).waitFor()
    await group.getByRole('checkbox', { name: 'Tuesday' }).click()
    assert.equal(await all.getAttribute('aria-checked'), 'mixed', 'checkbox-group: not mixed again')
  },
  async switch(page) {
    const emails = page.getByRole('switch', { name: 'Email notifications' })
    await emails.click()
    await page.getByText('Emails are off.').waitFor()
    assert.equal(await emails.getAttribute('aria-checked'), 'false', 'switch: still on')
  },
  async 'radio-group'(page) {
    const standard = page.getByRole('radio', { name: 'Standard, two days' })
    await standard.focus()
    await page.keyboard.press('ArrowDown')
    await page.getByText('Shipping: express').waitFor()
    // The disabled option is skipped: one more arrow wraps to the first.
    await page.keyboard.press('ArrowDown')
    await page.getByText('Shipping: standard').waitFor()
  },
  async select(page) {
    const field = page.getByRole('combobox', { name: 'Language', exact: true })
    await field.click()
    await page.getByRole('option', { name: 'Korean' }).click()
    assert.equal(await field.textContent(), '한국어', 'select: the choice is not shown')
    await field.press('ArrowDown')
    const active = page.locator(`[id="${await field.getAttribute('aria-activedescendant')}"]`)
    assert.equal(
      await active.evaluate((node) => getComputedStyle(node).outlineStyle),
      'solid',
      'select: the option the keys are on has no ring',
    )
    await field.press('Escape')
    await page.getByRole('listbox').waitFor({ state: 'hidden' })
  },
  async 'segmented-control'(page) {
    await page.getByRole('radio', { name: 'Month' }).click()
    await page.getByText('Showing one month.').waitFor()
  },
  async slider(page) {
    const slider = page.getByRole('slider', { name: 'Volume' })
    await slider.focus()
    await page.keyboard.press('ArrowRight')
    await page.getByText('Volume: 41').waitFor()
    await page.keyboard.press('End')
    await page.getByText('Volume: 100').waitFor()
    assert.equal(await slider.getAttribute('aria-valuetext'), '100 percent', 'slider: value text')
  },
  async 'text-area'(page) {
    const field = page.getByRole('textbox', { name: 'Notes' })
    await field.fill('Ring twice')
    assert.equal(await field.inputValue(), 'Ring twice', 'text-area: typing did not stick')
    await page.getByText('150 of 160 characters left').waitFor()
  },
  async 'native-select'(page) {
    const select = page.getByRole('combobox', { name: 'Courier' })
    await select.selectOption('bike')
    assert.equal(await select.inputValue(), 'bike', 'native-select: choice did not stick')
  },
  async badge(page) {
    // Static, but hydrated all the same: the count is read by its label.
    await page
      .locator('.hozo-ui-example')
      .getByText('3 unread messages')
      .waitFor({ state: 'attached' })
  },
  async alert(page) {
    // The source listing also owns empty Copy announcement regions.
    const preview = page.locator('.hozo-ui-example')
    assert.equal(
      await preview.getByRole('status').count(),
      0,
      'alert: announced before anything happened',
    )
    await preview.getByRole('button', { name: 'Save draft' }).click()
    await preview.getByRole('status').filter({ hasText: 'Draft saved.' }).waitFor()
    await preview.getByRole('button', { name: 'Dismiss: Draft saved.' }).click()
    await preview.getByRole('status').waitFor({ state: 'detached' })
    await preview.getByRole('button', { name: 'Dismiss: Payment failed' }).click()
    await preview.getByText('Payment failed').waitFor({ state: 'detached' })
  },
  async chip(page) {
    const preview = page.locator('.hozo-ui-example')
    const filter = preview.getByRole('button', { name: 'Free delivery' })
    assert.equal(await filter.getAttribute('aria-pressed'), 'false', 'chip: starts on')
    await filter.click()
    assert.equal(await filter.getAttribute('aria-pressed'), 'true', 'chip: did not toggle')
    await preview.getByRole('button', { name: 'Remove Rust' }).click()
    await preview.getByText('Rust', { exact: true }).waitFor({ state: 'detached' })
  },
  async separator(page) {
    const preview = page.locator('.hozo-ui-example')
    // One read separator; the upright ones between links are decorative.
    assert.equal(await preview.getByRole('separator').count(), 1, 'separator: count')
  },
  async progress(page) {
    const preview = page.locator('.hozo-ui-example')
    const upload = preview.getByRole('progressbar', { name: 'Uploading photo.jpg' })
    assert.equal(await upload.getAttribute('aria-valuenow'), '40', 'progress: starts at 40')
    await preview.getByRole('button', { name: 'Forward' }).click()
    assert.equal(await upload.getAttribute('aria-valuenow'), '60', 'progress: did not move')
    const syncing = preview.getByRole('progressbar', { name: 'Syncing' })
    assert.equal(await syncing.getAttribute('aria-valuenow'), null, 'progress: busy has a value')
  },
  async spinner(page) {
    const preview = page.locator('.hozo-ui-example')
    // Three named spinners; the one beside "Saving..." is not read.
    assert.equal(await preview.getByRole('progressbar').count(), 3, 'spinner: count')
    await preview.getByRole('progressbar', { name: 'Loading results' }).waitFor()
  },
  async table(page) {
    const preview = page.locator('.hozo-ui-example')
    const table = preview.getByRole('table', { name: 'Unpaid invoices' })
    await table.waitFor()
    assert.equal(await table.getByRole('columnheader').count(), 3, 'table: column headers')
    assert.equal(await table.getByRole('row').count(), 4, 'table: header and three invoices')
    const box = (name) => table.getByRole('checkbox', { name, exact: true })
    await box('Field Notes').click()
    await preview.getByText('1 selected').waitFor()
    assert.equal(
      await box('Select all invoices').getAttribute('aria-checked'),
      'mixed',
      'table: one of three rows is chosen',
    )
    await table.getByRole('button', { name: 'Amount' }).click()
    await table.locator('th[aria-sort="ascending"]', { hasText: 'Amount' }).waitFor()
    assert.match(
      await table.getByRole('row').nth(1).textContent(),
      /Field Notes/,
      'table: the smallest amount comes first',
    )
    assert.equal(await box('Field Notes').getAttribute('aria-checked'), 'true')
  },
  async 'windowed-table'(page) {
    const preview = page.locator('.hozo-ui-example')
    const table = preview.getByRole('table', { name: 'Invoices' })
    await table.waitFor()
    assert.equal(await table.getByRole('row').count(), 201, 'windowed-table: every row is there')
    const box = (name) => table.getByRole('checkbox', { name, exact: true })
    await box('INV-1001').click()
    await preview.getByText('1 selected').waitFor()
    await table.getByRole('button', { name: 'Amount' }).click()
    await table.locator('th[aria-sort="ascending"]', { hasText: 'Amount' }).waitFor()
    assert.equal(
      await table.getByRole('row').nth(1).getByRole('cell').last().textContent(),
      '$20',
      'windowed-table: the smallest amount comes first',
    )
    assert.equal(await box('INV-1001').getAttribute('aria-checked'), 'true')
    // The look reaches the cells: the header's words and an amount share an edge.
    const edges = await table.evaluate((el) => {
      const right = (cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell)
        return range.getBoundingClientRect().right - cell.getBoundingClientRect().right
      }
      return [...el.rows].slice(1, 4).map((row) => Math.round(right(row.cells[3])))
    })
    assert.equal(new Set(edges).size, 1, `windowed-table: amounts line up, ${edges}`)
  },
  async toast(page) {
    const preview = page.locator('.hozo-ui-example')
    await preview.getByRole('button', { name: 'Delete draft' }).click()
    // Said from the live region that was already there, and listed once.
    await page.getByRole('status').filter({ hasText: 'Draft deleted' }).waitFor()
    const list = page.getByRole('region', { name: 'Notifications' })
    await list.getByRole('listitem').filter({ hasText: 'Draft deleted' }).waitFor()
    assert.ok(
      !(await list
        .getByRole('button', { name: 'Undo' })
        .evaluate((el) => el === document.activeElement)),
      'toast: focus moved to the toast',
    )
    await list.getByRole('button', { name: 'Undo' }).click()
    await list.getByRole('listitem').filter({ hasText: 'Draft restored' }).waitFor()
    assert.equal(
      await list.getByRole('listitem').filter({ hasText: 'Draft deleted' }).count(),
      0,
      'toast: Undo left its toast',
    )
  },
  async carousel(page) {
    const preview = page.locator('.hozo-ui-example')
    const carousel = preview.getByRole('region', { name: 'Carousel tips' })
    const previous = carousel.getByRole('button', { name: 'Previous slide' })
    const next = carousel.getByRole('button', { name: 'Next slide' })
    await carousel.getByRole('group', { name: '1 of 3' }).waitFor()
    assert.ok(await previous.isDisabled(), 'carousel: previous is enabled on the first slide')
    // Only the slide shown is drawn, and so only it is in the tree.
    assert.equal(
      await carousel.getByRole('group', { name: /^\d of 3$/ }).count(),
      1,
      'carousel: hidden slides are exposed',
    )
    await next.click()
    await next.click()
    await carousel.getByRole('group', { name: '3 of 3' }).waitFor()
    await carousel.getByText('Let people set the pace').waitFor()
    assert.ok(await next.isDisabled(), 'carousel: next is enabled on the last slide')
    await preview.getByText('Showing tip 3').waitFor()
    // From the keyboard: focus stays on the button that was pressed.
    await previous.focus()
    await page.keyboard.press('Enter')
    await carousel.getByRole('group', { name: '2 of 3' }).waitFor()
    assert.ok(
      await previous.evaluate((node) => node === document.activeElement),
      'carousel: focus left previous',
    )
    // The picker goes straight to a slide and marks it.
    const pick = carousel.getByRole('group', { name: 'Choose a slide' })
    await pick.getByRole('button', { name: 'Slide 1 of 3' }).click()
    await carousel.getByRole('group', { name: '1 of 3' }).waitFor()
    assert.equal(
      await pick.getByRole('button', { name: 'Slide 1 of 3' }).getAttribute('aria-current'),
      'true',
      'carousel: the picker does not mark the current slide',
    )
  },
  async 'context-menu'(page) {
    const preview = page.locator('.hozo-ui-example')
    const region = preview.getByText('Invoice 1042')
    await region.click({ button: 'right' })
    const menu = page.getByRole('menu', { name: 'Actions for invoice 1042' })
    await menu.waitFor()
    // Focus is on the first item, as a menu opened from its button puts it.
    await page.waitForFunction(() => document.activeElement?.textContent === 'Copy number')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await preview.getByText('Last action: Downloading 1042.pdf').waitFor()
    assert.equal(await menu.count(), 0, 'context-menu: choosing an item left the menu open')
    // From the keyboard, with focus inside the region; Escape puts it back.
    const open = preview.getByRole('button', { name: 'Open invoice' })
    await open.focus()
    await page.keyboard.press('Shift+F10')
    await menu.waitFor()
    // As from the pointer: Escape is the menu's only once focus is in it,
    // and focus moves there after the popup is positioned, not with it.
    await page.waitForFunction(() => document.activeElement?.textContent === 'Copy number')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Open invoice')
    assert.equal(await menu.count(), 0, 'context-menu: Escape left the menu open')
  },
  async 'number-input'(page) {
    const preview = page.locator('.hozo-ui-example')
    const guests = preview.getByRole('spinbutton', { name: 'Guests' })
    await guests.waitFor()
    assert.equal(await guests.getAttribute('aria-valuenow'), '2', 'number-input: initial value')
    // React Native's actions stay off the DOM (#2676), compiled as well as at runtime.
    assert.equal(
      await guests.evaluate((node) =>
        node
          .getAttributeNames()
          .filter((name) => /accessib/i.test(name))
          .join(),
      ),
      '',
      'number-input: a React Native accessibility prop reached the input',
    )
    await preview.getByRole('button', { name: 'Increase Guests' }).click()
    await preview.getByText('A table for 3').waitFor()
    await guests.focus()
    await page.keyboard.press('End')
    await preview.getByText('A table for 8').waitFor()
    assert.ok(
      await preview.getByRole('button', { name: 'Increase Guests' }).isDisabled(),
      'number-input: Increase stays enabled at the maximum',
    )
    // Typed text waits for a commit, then is kept in bounds.
    await guests.fill('12')
    await page.keyboard.press('Enter')
    await preview.getByText('A table for 8').waitFor()
    assert.equal(await guests.inputValue(), '8', 'number-input: 12 was not clamped to 8')
    await guests.fill('abc')
    await guests.blur()
    assert.equal(await guests.inputValue(), '8', 'number-input: text that is not a number stayed')
  },
  async avatar(page) {
    await page.getByRole('img', { name: 'Grace Hopper, busy' }).waitFor()
  },
  async skeleton(page) {
    await page.getByRole('button', { name: 'Finish loading' }).click()
    await page
      .locator('.hozo-ui-example')
      .getByText('Ada Lovelace replied to your comment.')
      .waitFor()
  },
  async tabs(page) {
    const details = page.getByRole('tab', { name: 'Details' })
    await details.focus()
    // Manual activation: the arrow moves focus, and Enter shows the panel.
    await page.keyboard.press('ArrowRight')
    const shipping = page.getByRole('tab', { name: 'Shipping' })
    assert.equal(await shipping.evaluate((el) => el === document.activeElement), true)
    await page.keyboard.press('Enter')
    assert.equal(await shipping.getAttribute('aria-selected'), 'true', 'tabs: Enter did not select')
    await page.getByRole('tabpanel').filter({ hasText: 'Two days' }).waitFor()
  },
  async accordion(page) {
    const returns = page.getByRole('button', { name: 'Can I send it back?' })
    await returns.click()
    await page.locator('.hozo-ui-example').getByText('Within thirty days, unopened.').waitFor()
    assert.equal(
      await page
        .getByRole('button', { name: 'When does it arrive?' })
        .getAttribute('aria-expanded'),
      'false',
      'accordion: opening one did not close the other',
    )
  },
  async popover(page) {
    const trigger = page.getByRole('button', { name: 'Shipping', exact: true })
    await trigger.click()
    const panel = page.getByRole('dialog', { name: 'Shipping' })
    await panel.getByText('Two days, or four to an island.', { exact: false }).waitFor()
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'hidden' })
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false', 'popover: still expanded')
  },
  async menu(page) {
    const trigger = page.getByRole('button', { name: 'Actions' })
    await trigger.focus()
    await page.keyboard.press('ArrowDown')
    const rename = page.getByRole('menuitem', { name: 'Rename' })
    await rename.waitFor()
    assert.equal(await rename.evaluate((el) => el === document.activeElement), true)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.getByText('Chosen: Duplicate').waitFor()
    assert.equal(
      await trigger.evaluate((el) => el === document.activeElement),
      true,
      'menu: focus did not return to the button',
    )
  },
  async drawer(page) {
    const opener = page.getByRole('button', { name: 'Open navigation' })
    await opener.click()
    const drawer = page.getByRole('dialog', { name: 'Navigation' })
    await drawer.waitFor()
    await page.keyboard.press('Escape')
    await drawer.waitFor({ state: 'hidden' })
    assert.equal(
      await opener.evaluate((el) => el === document.activeElement),
      true,
      'drawer: focus did not return to the button that opened it',
    )
  },
  async 'bottom-sheet'(page) {
    await page.getByRole('button', { name: 'Filters' }).click()
    const sheet = page.getByRole('dialog', { name: 'Filters' })
    await sheet.waitFor()
    // The grabber is a box inside the handle on a class list passed at
    // runtime, so only the candidate stylesheet draws it; it went missing once
    // as a `before:` box without its `content` (#1136), and is its own box
    // now so that Native draws it too (#1356).
    const bar = await sheet
      .getByRole('button', { name: 'Resize' })
      .locator('span')
      .evaluate((el) => {
        const box = el.getBoundingClientRect()
        return { width: box.width, height: box.height, fill: getComputedStyle(el).backgroundColor }
      })
    assert.deepEqual(
      [bar.width, bar.height, bar.fill === 'rgba(0, 0, 0, 0)'],
      [32, 4, false],
      'bottom-sheet: the grabber bar is not drawn',
    )
    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'hidden' })
  },
  async tooltip(page) {
    // The trigger is an @hozo/ui Button, which dropped the ref, handlers and
    // aria-describedby the tooltip clones onto it, so it never opened (#1137).
    const save = page.getByRole('button', { name: 'Save' })
    await save.focus()
    const tip = page.getByRole('tooltip').filter({ hasText: 'Saves without leaving the page' })
    await tip.waitFor()
    assert.equal(
      await save.getAttribute('aria-describedby'),
      await tip.getAttribute('id'),
      'tooltip: the button is not described by the bubble',
    )
    await page.keyboard.press('Escape')
    await tip.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'Share' }).hover()
    await page.getByRole('tooltip').filter({ hasText: 'Copies a link' }).waitFor()
  },
  async listbox(page) {
    await page.getByRole('option', { name: 'Go' }).click()
    await page.getByText('Chosen: rust, go').waitFor()
    assert.equal(
      await page.getByRole('option', { name: 'COBOL' }).getAttribute('aria-disabled'),
      'true',
      'listbox: the disabled option is not marked',
    )
  },
  async combobox(page) {
    const field = page.getByRole('combobox', { name: 'Country' })
    await field.fill('j')
    // Japan, Jamaica, Jordan: the list narrows to what starts with the text.
    await page.waitForFunction(() => document.querySelectorAll('[role=option]').length === 3)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.getByText('Chosen: jm').waitFor()
    assert.equal(
      await field.evaluate((el) => el === document.activeElement),
      true,
      'combobox: focus left the field',
    )
    const reviewers = page.getByRole('combobox', { name: 'Reviewers' })
    await reviewers.fill('ada')
    await reviewers.press('ArrowDown')
    await reviewers.press('Enter')
    await page.getByRole('button', { name: 'Remove Ada Lovelace' }).waitFor()
    await reviewers.press('Backspace')
    await page.getByRole('button', { name: 'Remove Ada Lovelace' }).waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Remove Grace Hopper' }).waitFor()
  },
  async tree(page) {
    const crates = page.getByRole('treeitem', { name: 'crates' })
    const marker = crates.locator('[aria-hidden="true"]')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    assert.deepEqual(
      await marker.evaluate((el) => {
        const style = getComputedStyle(el)
        return [style.transitionProperty, style.transitionDuration]
      }),
      ['transform, translate, scale, rotate', '0.15s'],
      'tree: branch chevron does not transition transform',
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(
      await marker.evaluate((el) => getComputedStyle(el).transitionProperty),
      'none',
      'tree: reduced motion did not disable chevron transition',
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.getByRole('treeitem', { name: 'README.md' }).focus()
    await crates.focus()
    await page.keyboard.press('ArrowLeft')
    assert.equal(await crates.getAttribute('aria-expanded'), 'false', 'tree: Left did not close')
    await page.keyboard.press('ArrowRight')
    assert.equal(await crates.getAttribute('aria-expanded'), 'true', 'tree: Right did not open')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.getByText('Selected: ir').waitFor()
    // A pointer opens a branch too, and selects it (#1143).
    const packages = page.getByRole('treeitem', { name: 'packages' })
    await packages.click()
    assert.equal(await packages.getAttribute('aria-expanded'), 'true', 'tree: a click did not open')
    await page.getByText('Selected: packages').waitFor()
    await packages.click()
    assert.equal(
      await packages.getAttribute('aria-expanded'),
      'false',
      'tree: a click did not close',
    )
  },
  async calendar(page) {
    const grid = page.getByRole('grid')
    await grid.getByRole('gridcell', { name: /September 28/ }).click()
    await page.getByText('Delivery: 2026-09-28').waitFor()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.getByText('Delivery: 2026-09-29').waitFor()
  },
  async 'date-picker'(page) {
    const trigger = page.getByRole('button', { name: /Delivery day/ })
    await trigger.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('gridcell', { name: /September 28/ }).click()
    await dialog.waitFor({ state: 'hidden' })
    assert.match(
      await trigger.innerText(),
      /9\/28\/2026|Sep(tember)? 28/,
      'date-picker: no day shown',
    )
  },
  async 'date-range-picker'(page) {
    const trigger = page.getByRole('button', { name: /Stay/ })
    await trigger.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('gridcell', { name: /September 28/ }).click()
    await dialog.getByRole('gridcell', { name: /September 25/ }).click()
    await dialog.waitFor({ state: 'hidden' })
    // Chosen in reverse, shown in order.
    assert.match(
      await trigger.innerText(),
      /25.*28/s,
      'date-range-picker: range not shown in order',
    )
  },
  async 'date-time-picker'(page) {
    const trigger = page.getByRole('button', { name: /Meeting/ })
    await trigger.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('gridcell', { name: /September 28/ }).click()
    // A day alone does not close it: the time is still to come.
    await dialog.getByRole('button', { name: 'Done' }).click()
    await dialog.waitFor({ state: 'hidden' })
    assert.match(await trigger.innerText(), /28/, 'date-time-picker: no day shown')
  },
  async 'time-picker'(page) {
    const hour = page.getByRole('spinbutton', { name: 'Hour' })
    await hour.focus()
    await page.keyboard.press('ArrowUp')
    await page.getByText('Stored as 10:30').waitFor()
    await page.getByRole('spinbutton', { name: 'Minute' }).focus()
    await page.keyboard.press('ArrowUp')
    // A step of fifteen minutes.
    await page.getByText('Stored as 10:45').waitFor()
  },
  async toolbar(page) {
    const bold = page.getByRole('button', { name: 'Bold' })
    const italic = page.getByRole('button', { name: 'Italic' })
    await bold.focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await italic.evaluate((el) => el === document.activeElement), true)
    // One tab stop: the one moved to is the only one Tab reaches.
    assert.equal(await italic.getAttribute('tabindex'), '0', 'toolbar: not the tab stop')
    assert.equal(await bold.getAttribute('tabindex'), '-1', 'toolbar: two tab stops')
    await page.keyboard.press('Enter')
    await page.getByText('Pressed: Italic').waitFor()
  },
  async pagination(page) {
    const seven = page.getByRole('button', { name: 'Page 7' })
    await seven.click()
    await page.getByText('Showing page 7 of 20').waitFor()
    assert.equal(await seven.getAttribute('aria-current'), 'page', 'pagination: not current')
    await page.getByRole('button', { name: 'Previous page' }).click()
    await page.getByText('Showing page 6 of 20').waitFor()
  },
  async stepper(page) {
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByText('Step 3 of 4: Payment, current').waitFor({ state: 'attached' })
    await page.getByRole('button', { name: /Step 1 of 4: Cart/ }).click()
    await page.getByText('Step 1 of 4: Cart, current').waitFor({ state: 'attached' })
  },
  async 'color-picker'(page) {
    await page.getByRole('radio', { name: 'red, #ef4444' }).click()
    await page.getByText('Chosen: #ef4444').waitFor()
    const hex = page.locator('.hozo-ui-example input')
    // The field's text follows the colour one render later (an effect copies
    // it), so "Chosen" can show before the field does. Filling in that gap
    // let the effect rewrite the value between fill's select-all and its
    // insert, which put the caret at the end: CI recorded "#ef4444#10b981"
    // (#1603). Wait for the field itself.
    await page.waitForFunction(
      () => document.querySelector('.hozo-ui-example input')?.value === '#ef4444',
    )
    // The field commits on every change, so typing is the whole action; the
    // Enter this used to press did nothing. When the text does not follow,
    // the page is recorded as it was, because one CI run timed out here with
    // nothing to say what the field held or what the demo showed (#1603).
    await hex.fill('#10b981')
    try {
      await page.getByText('Chosen: #10b981').waitFor()
    } catch (error) {
      error.diagnostics = {
        state: await page.evaluate(() => ({
          input: document.querySelector('.hozo-ui-example input')?.value,
          chosen: [...document.querySelectorAll('.hozo-ui-example p')]
            .map((node) => node.textContent)
            .filter((text) => text?.startsWith('Chosen:')),
          active: document.activeElement?.outerHTML.slice(0, 120),
          islands: document.querySelectorAll('astro-island').length,
          unhydrated: document.querySelectorAll('astro-island[ssr]').length,
        })),
      }
      throw error
    }
  },
  async 'command-palette'(page) {
    const opener = page.getByRole('button', { name: 'Open the command palette' })
    await opener.click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    // A keyword finds a command its label does not name.
    await page.keyboard.type('colour')
    await dialog.getByRole('option', { name: /Toggle dark mode/ }).waitFor()
    await page.keyboard.press('Enter')
    await dialog.waitFor({ state: 'hidden' })
    await page.getByText('Ran: Toggle dark mode').waitFor()
    assert.equal(
      await opener.evaluate((el) => el === document.activeElement),
      true,
      'command-palette: focus did not return to the button',
    )
  },
  async 'file-dropzone'(page) {
    const input = page.locator('.hozo-ui-example input[type=file]')
    await input.setInputFiles({ name: 'cat.png', mimeType: 'image/png', buffer: Buffer.from('x') })
    await page.getByText('Chosen: cat.png').waitFor()
    await input.setInputFiles({ name: 'cat.gif', mimeType: 'image/gif', buffer: Buffer.from('x') })
    await page.getByText('Refused: type').waitFor()
  },
  async 'otp-input'(page) {
    await page.getByRole('textbox', { name: 'Verification code' }).click()
    await page.keyboard.type('123456')
    await page.getByText('Checking 123456').waitFor()
  },
  async form(page) {
    const email = page.getByRole('textbox', { name: 'Email' })
    const send = page.getByRole('button', { name: 'Send' })
    await send.click()
    await page
      .locator('.hozo-ui-example')
      .getByText('That does not look like an email address.')
      .waitFor()
    assert.equal(await email.getAttribute('aria-invalid'), 'true', 'form: not marked invalid')
    // It does not submit past the invalid field; it focuses it instead.
    await send.click()
    assert.equal(await email.evaluate((el) => el === document.activeElement), true)
    await email.fill('ada@example.com')
    await send.click()
    await page.getByText('Subscribed ada@example.com').waitFor()
  },
  async stack(page) {
    await page.locator('.hozo-ui-example').getByText('centred').waitFor()
  },
}

let browser
const results = []
const save = () =>
  writeFileSync(
    path.join(dist, '_components-result.json'),
    JSON.stringify({ version: 1, expected: Object.keys(pages).length, results }, null, 2),
  )
try {
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
  for (const [name, exercise] of Object.entries(pages)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    try {
      results.push(await auditComponentPage(page, { name, url: `${base}/${name}/`, exercise }))
    } catch (error) {
      results.push({
        name,
        status: 'failed',
        error: error.stack ?? String(error),
        ...error.diagnostics,
      })
      console.error(`[components] ${name}: ${JSON.stringify(error.diagnostics)}`)
      throw error
    } finally {
      save()
      await page.close()
    }
  }
  console.log(`Components: ${Object.keys(pages).join(', ')} hydrate and respond in a browser`)
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
}
