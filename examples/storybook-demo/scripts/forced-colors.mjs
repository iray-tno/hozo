// Draws `@hozo/ui` in a Windows contrast theme and reads the pictures (#3038).
//
// Such a theme drops the page's fills and replaces its other colours, after
// the cascade and out of sight of a class list. So the question is put to
// painted pixels, of the page an app's own build makes.

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { viteFinal } from '@hozo/storybook'
import { build } from 'vite'

const demo = fileURLToPath(new URL('../', import.meta.url))
const FIXTURE = 'scripts/forced-colors-fixture.tsx'

export async function buildFixture(fixture = FIXTURE) {
  const result = await build(
    viteFinal(
      {
        configFile: false,
        root: demo,
        logLevel: 'error',
        define: { 'process.env.NODE_ENV': '"production"' },
        build: {
          write: false,
          lib: { entry: path.join(demo, fixture), formats: ['iife'], name: 'fixture' },
        },
      },
      { content: { include: [fixture] } },
    ),
  )
  const { output } = [result].flat()[0]
  return {
    script: output.find((file) => file.type === 'chunk').code,
    css: output.find((file) => file.fileName.endsWith('.css')).source,
  }
}

/** The fixture in a contrast theme. Chrome draws one palette for each scheme. */
export async function openFixture(browser, { script, css }, colorScheme, forcedColors = 'active') {
  const context = await browser.newContext({
    forcedColors,
    colorScheme,
    viewport: { width: 400, height: 400 },
  })
  const page = await context.newPage()
  // The weight goes because bold text is not enough to say what is chosen,
  // and movement goes because the picture is taken at once.
  await page.setContent(`<!doctype html><style>${css}</style><style>
    * { font-weight: 400 !important; transition: none !important; animation: none !important;
      caret-color: transparent !important }
    body { margin: 24px; font-family: system-ui }
    .no-thumb [role=slider], .no-count [aria-hidden] { visibility: hidden }
  </style><div id="root"></div>`)
  await page.addScriptTag({ content: script })
  return page
}

const settled = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )

/** Draws one state of a case; `at` is where the pointer rests, out of the way without one. */
export async function drawState(page, { name, only }, on, at = { x: 0, y: 0 }) {
  await page.mouse.move(0, 0)
  const keys = await page.evaluate(([name, on]) => window.show(name, on), [name, on])
  if (name.startsWith('ContextMenu')) {
    await page.getByText('Same').click({ button: 'right' })
  }
  if (keys) {
    await page.getByRole('combobox').focus()
    for (const key of keys) await page.keyboard.press(key)
  }
  await page.mouse.move(at.x, at.y)
  await settled(page)
  return picture(page, only)
}

/** The page, or one element of it and the ring round it, with where each piece of its text is. */
export async function picture(page, only) {
  const box = only ? await page.locator(only).first().boundingBox() : null
  const clip = box && { x: box.x - 4, y: box.y - 4, width: box.width + 8, height: box.height + 8 }
  const texts = await page.evaluate((clip) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const texts = []
    while (walker.nextNode()) {
      const { data, parentElement } = walker.currentNode
      if (!data.trim() || parentElement.closest('script, style')) continue
      if (!parentElement.checkVisibility({ visibilityProperty: true })) continue
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      const { x, y, width, height } = range.getBoundingClientRect()
      const at = { x: x - (clip?.x ?? 0), y: y - (clip?.y ?? 0), width, height }
      // Wide enough to be drawn: text for a screen reader alone is clipped to a pixel.
      if (parentElement.getBoundingClientRect().width > 1) texts.push({ text: data.trim(), ...at })
    }
    return texts
  }, clip)
  const png = await page.screenshot(clip ? { clip } : {})
  return { png: png.toString('base64'), texts }
}

const CHOSEN =
  '[aria-selected=true], [aria-checked=true], [aria-checked=mixed], [aria-pressed=true], [aria-current]'

/** What to focus and to point at: a case's own item, or the chosen one if there is one. */
export async function itemOf(page, { only, item: own }) {
  if (only) return null
  const item = page.locator(own ?? CHOSEN).first()
  return (await item.count()) ? item : null
}

/**
 * A page that reads pictures. It is not in a contrast theme itself.
 *
 * It says how many pixels tell two pictures apart, and which of their texts
 * do not stand out from what is behind them.
 */
export async function openReader(browser) {
  const page = await browser.newPage()
  await page.evaluate(() => {
    const read = async ({ png }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = new OffscreenCanvas(image.width, image.height)
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0)
      const { data, width, height } = context.getImageData(0, 0, image.width, image.height)
      return { colours: new Uint32Array(data.buffer), width, height }
    }
    const channels = (colour) => [colour & 255, (colour >> 8) & 255, (colour >> 16) & 255]
    const luminance = (colour) =>
      channels(colour)
        .map((channel) => channel / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, index) => sum + c * [0.2126, 0.7152, 0.0722][index], 0)
    const contrast = (one, two) => {
      const [dark, light] = [luminance(one), luminance(two)].sort((a, b) => a - b)
      return (light + 0.05) / (dark + 0.05)
    }
    // 48 of 255 in one channel is less than between a theme's text and its
    // text for something disabled, which is the closest pair of its colours.
    const differ = (one, two) => {
      const other = channels(two)
      return channels(one).some((channel, index) => Math.abs(channel - other[index]) >= 48)
    }
    // What a text is on is the colour most of its box has. Less two pixels
    // above and below: Chrome may put a box of its own behind the text, and
    // what is round that box is not what the letters are read against.
    const lost = ({ colours, width, height }, text) => {
      const count = new Map()
      const [left, top] = [text.x, text.y + 2].map((edge) => Math.max(0, Math.ceil(edge)))
      for (let y = top; y < Math.min(height, text.y + text.height - 2); y += 1) {
        for (let x = left; x < Math.min(width, text.x + text.width); x += 1) {
          const colour = colours[y * width + x]
          count.set(colour, (count.get(colour) ?? 0) + 1)
        }
      }
      const [[behind] = []] = [...count].sort((a, b) => b[1] - a[1])
      return behind !== undefined && ![...count.keys()].some((c) => contrast(c, behind) >= 4.5)
    }

    window.compare = async (one, two) => {
      const [first, second] = await Promise.all([read(one), read(two)])
      const apart = first.colours.reduce(
        (sum, colour, at) =>
          sum + (colour !== second.colours[at] && differ(colour, second.colours[at]) ? 1 : 0),
        0,
      )
      const unreadable = [
        ...one.texts.filter((text) => lost(first, text)),
        ...two.texts.filter((text) => lost(second, text)),
      ].map(({ text }) => text)
      return { apart, unreadable: [...new Set(unreadable)] }
    }
  })
  return (one, two) => page.evaluate(([one, two]) => window.compare(one, two), [one, two])
}
