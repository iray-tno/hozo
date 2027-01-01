import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import React, { act } from 'react'
import { create } from 'react-test-renderer'
import { bottomSheetFixture, mountBottomSheet } from './bottom-sheet-fixture.mjs'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI requires BottomSheet browser coverage')

test('styled sheet keeps its bottom anchor, detents and modal controls at narrow and wide widths', {
  skip: !executablePath,
}, async () => {
  const fixture = await bottomSheetFixture()
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    const settled = async () =>
      page.getByRole('dialog').evaluate(async (node) => {
        await Promise.all(node.getAnimations().map((animation) => animation.finished))
      })
    for (const width of [390, 640, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      for (const dark of [false, true]) {
        for (const reducedMotion of ['reduce', 'no-preference']) {
          await mountBottomSheet(page, fixture, { dark, reducedMotion })
          const opener = page.getByRole('button', { name: 'Filters', exact: true })
          await opener.click()
          const panel = page.getByRole('dialog', { name: 'Filters' })
          await panel.waitFor()
          await settled()
          const full = await panel.boundingBox()
          assert.equal(full.width, Math.min(width, 512))
          assert.equal(full.x, (width - full.width) / 2)
          assert.equal(full.y + full.height, 800)
          const corners = await panel.evaluate((node) => {
            const style = getComputedStyle(node)
            return [style.borderTopLeftRadius, style.borderBottomLeftRadius]
          })
          assert.deepEqual(corners, ['16px', '0px'])
          const handle = page.getByRole('button', { name: 'Resize' })
          await handle.focus()
          await handle.press('ArrowDown')
          await settled()
          const half = await panel.boundingBox()
          assert.ok(Math.abs(half.y - (800 - full.height / 2)) < 0.1)
          await handle.press('Enter')
          await settled()
          assert.equal((await panel.boundingBox()).y, full.y)
          await handle.press('Shift+Tab')
          assert.equal(
            await page
              .getByRole('button', { name: 'Cancel' })
              .evaluate((node) => document.activeElement === node),
            true,
            'focus wraps inside the modal',
          )
          await page.keyboard.press('Tab')
          assert.equal(await handle.evaluate((node) => document.activeElement === node), true)
          await handle.press('Escape')
          await panel.waitFor({ state: 'detached' })
          assert.equal(await opener.evaluate((node) => document.activeElement === node), true)
          await opener.click()
          await panel.waitFor()
          await settled()
          await page.mouse.click(8, 8)
          await panel.waitFor({ state: 'detached' })
        }
      }
      await mountBottomSheet(page, fixture)
      await page.getByRole('button', { name: 'Filters', exact: true }).click()
      await page.getByRole('dialog').waitFor()
      await settled()
      const initial = await page.getByRole('dialog').boundingBox()
      const handle = page.getByRole('button', { name: 'Resize' })
      await handle.click()
      await settled()
      const grip = await handle.boundingBox()
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
      await page.mouse.down()
      await page.mouse.move(
        grip.x + grip.width / 2,
        grip.y + grip.height / 2 - initial.height / 2,
        {
          steps: 5,
        },
      )
      await page.waitForFunction(
        () => document.querySelector('[role=dialog]').dataset.hozoDragging === 'true',
      )
      await page.mouse.up()
      await settled()
      assert.equal((await page.getByRole('dialog').boundingBox()).y, initial.y)
      await handle.press('Escape')
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await page.evaluate(() => window.mountSheet({ long: true, multiple: false }))
      await page.getByRole('button', { name: 'Filters', exact: true }).click()
      const panel = page.getByRole('dialog')
      await panel.waitFor()
      await settled()
      const box = await panel.boundingBox()
      assert.equal(box.height, 680, 'long content is capped at 85vh')
      assert.equal(box.y + box.height, 800)
      assert.equal(await page.getByRole('button', { name: 'Resize' }).count(), 0)
      await page.getByRole('button', { name: 'Cancel' }).scrollIntoViewIfNeeded()
      await page.getByRole('button', { name: 'Cancel' }).click()
      await panel.waitFor({ state: 'detached' })
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('Web sheet flushes release, restores cancellation, keeps taps and retires captured drags', {
  skip: !executablePath,
}, async () => {
  const bundle = await build({
    stdin: {
      contents: `import React,{useState} from 'react'; import {createRoot} from 'react-dom/client'; import {BottomSheet} from './packages/patterns/src/bottom-sheet.tsx';
        function Fixture({multiple}) { const [open,setOpen]=useState(true); window.setOpen=setOpen; return <BottomSheet open={open} onClose={()=>window.closes++} portal={false} testID="sheet" accessibilityLabel="Filters" detents={multiple?[.5,1]:[1]} sheetClassName="sheet" handleClassName="handle"><button>Apply</button></BottomSheet>; }
        window.mount=(multiple=true)=>{window.fixtureRoot?.unmount(); window.closes=0;window.fixtureRoot=createRoot(document.querySelector('#root'));fixtureRoot.render(<Fixture multiple={multiple}/>);}; mount();`,
      resolveDir: root,
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    alias: {
      react: path.dirname(require.resolve('react/package.json')),
      'react-dom': path.dirname(require.resolve('react-dom/package.json')),
    },
  })
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setContent(
      '<style>.sheet{height:400px;width:300px}.handle{display:block;width:100px;height:24px}</style><button>Before</button><div id="root"></div>',
    )
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const panel = page.getByRole('dialog', { name: 'Filters' })
    const handle = page.locator('.handle')
    await panel.waitFor()
    await handle.click()
    assert.equal(await panel.evaluate((node) => node.style.transform), 'translateY(50%)')
    await handle.press('ArrowUp')
    assert.equal(await panel.evaluate((node) => node.style.transform), 'translateY(0%)')
    await panel.evaluate((node) => {
      node.style.height = '0px'
    })
    const unmeasured = await handle.boundingBox()
    await page.mouse.move(unmeasured.x + 10, unmeasured.y + 10)
    await page.mouse.down()
    assert.equal(await handle.evaluate((node) => node.hasPointerCapture(1)), false)
    assert.equal(await panel.getAttribute('data-hozo-dragging'), null)
    await page.mouse.up()
    await panel.evaluate((node) => {
      node.style.height = '400px'
    })
    await handle.press('ArrowUp')
    // Hold animation dragFrames so a release must use its own coordinates, not a
    // React render of the preceding move. The browser still owns real capture.
    await page.evaluate(() => {
      window.dragFrames = new Map()
      let id = 0
      window.requestAnimationFrame = (callback) => {
        dragFrames.set(++id, callback)
        return id
      }
      window.cancelAnimationFrame = (key) => dragFrames.delete(key)
      document.addEventListener(
        'pointerdown',
        (event) => {
          window.downAt = event.timeStamp
          window.downY = event.clientY
        },
        true,
      )
      window.sample = (type, delta, elapsed, pointerId = 1) =>
        document.querySelector('.handle').dispatchEvent(
          Object.defineProperty(
            new PointerEvent(type, {
              bubbles: true,
              pointerId,
              isPrimary: pointerId === 1,
              button: 0,
              clientY: downY + delta,
            }),
            'timeStamp',
            { value: downAt + elapsed },
          ),
        )
      window.flush = () => {
        const callbacks = [...dragFrames.values()]
        dragFrames.clear()
        for (const callback of callbacks) callback()
      }
    })
    const start = async () => {
      const box = await handle.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      // Capture becomes active on a real subsequent pointer event. Synthetic
      // samples alone do not process the browser's pending capture request.
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.evaluate(() => flush())
    }
    const transform = async (expected) =>
      page.waitForFunction(
        (value) => document.querySelector('[role=dialog]')?.style.transform === value,
        expected,
        { polling: 10 },
      )
    await start()
    await page.evaluate(() => {
      sample('pointermove', 390, 1000, 2)
      sample('pointerup', 390, 1100, 2)
    })
    assert.equal(
      await page.evaluate(() => dragFrames.size),
      0,
      'another pointer cannot drive the drag',
    )
    await page.evaluate(() => sample('pointermove', 160, 1000))
    assert.equal(await page.evaluate(() => dragFrames.size), 1)
    assert.equal(await panel.evaluate((node) => node.style.transform), 'translateY(0%)')
    await page.evaluate(() => sample('pointerup', 200, 10000))
    await page.mouse.up()
    await transform('translateY(50%)')
    assert.equal(await page.evaluate(() => dragFrames.size), 0)
    assert.equal(await page.evaluate(() => closes), 0)
    await handle.press('Enter')
    await transform('translateY(0%)')
    await handle.press('ArrowDown')
    await transform('translateY(50%)')
    await handle.evaluate((node) => {
      window.dragClicks = 0
      node.addEventListener('click', (event) => {
        if (event.detail > 0) window.dragClicks++
      })
    })
    await start()
    const captured = await handle.boundingBox()
    await page.mouse.move(captured.x + captured.width / 2, captured.y + captured.height / 2 - 200)
    await page.mouse.up()
    assert.equal(
      await page.evaluate(() => dragClicks),
      1,
      'a real captured release produces a click',
    )
    await transform('translateY(0%)')
    assert.equal(await page.evaluate(() => closes), 0)
    for (const cancellation of ['pointercancel', 'lostpointercapture']) {
      await start()
      await page.evaluate(() => {
        sample('pointermove', 200, 1000)
        flush()
      })
      await transform('translateY(50%)')
      if (cancellation === 'pointercancel')
        await page.evaluate(() => sample('pointercancel', 200, 1100))
      else {
        await handle.evaluate((node) => node.releasePointerCapture(1))
        // The browser processes a pending capture change at the next pointer
        // event, rather than synchronously inside releasePointerCapture.
        await page.mouse.move(700, 400)
      }
      await page.waitForFunction(
        () => !document.querySelector('[role=dialog]').hasAttribute('data-hozo-dragging'),
        null,
        { polling: 10 },
      )
      await page.mouse.up()
      await transform('translateY(0%)')
      assert.equal(await page.evaluate(() => closes), 0, cancellation)
    }
    await start()
    await page.mouse.move(700, 400)
    assert.equal(await handle.evaluate((node) => node.hasPointerCapture(1)), true)
    await page.evaluate(() => sample('pointercancel', 350, 1000))
    await page.mouse.up()
    await transform('translateY(0%)')
    assert.equal(await page.evaluate(() => closes), 0)
    await start()
    await page.evaluate(() => {
      sample('pointermove', 350, 1000)
      setOpen(false)
    })
    await panel.waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => dragFrames.size), 0)
    await page.mouse.up()
    await page.evaluate(() => setOpen(true))
    await transform('translateY(0%)')
    await start()
    await page.evaluate(() => {
      sample('pointermove', 350, 1000)
      fixtureRoot.unmount()
    })
    await page.mouse.up()
    assert.equal(await page.evaluate(() => dragFrames.size), 0)
    assert.equal(await page.evaluate(() => closes), 0)
    await page.evaluate(() => mount(false))
    await transform('translateY(0%)')
    await start()
    await page.evaluate(() => sample('pointerup', 400, 10000))
    await page.mouse.up()
    assert.equal(await page.evaluate(() => closes), 1, 'a completed dismissal happens once')
    await page.evaluate(() => mount())
    await transform('translateY(0%)')
    await start()
    await page.evaluate(() => {
      sample('pointermove', 20, 20)
      sample('pointermove', 20, 50)
      sample('pointerup', 20, 100)
    })
    await page.mouse.up()
    await transform('translateY(0%)')
    assert.equal(await page.evaluate(() => closes), 0, 'a stationary move clears flick velocity')
    await start()
    await page.evaluate(() => {
      sample('pointermove', 20, 20)
      sample('pointerup', 20, 21)
    })
    await page.mouse.up()
    assert.equal(
      await page.evaluate(() => closes),
      1,
      'coalescing preserves the last raw flick velocity',
    )
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('Native sheet preserves tap negotiation and velocity while cancelling pending frames (mock hosts)', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const frames = new Map()
  let serial = 0
  const oldFrame = globalThis.requestAnimationFrame
  const oldCancel = globalThis.cancelAnimationFrame
  globalThis.requestAnimationFrame = (callback) => {
    frames.set(++serial, callback)
    return serial
  }
  globalThis.cancelAnimationFrame = (id) => frames.delete(id)
  const bundle = await build({
    entryPoints: [path.join(root, 'packages/patterns/src/bottom-sheet.native.tsx')],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    external: [
      'react',
      'react-native',
      '@hozo/engine/project',
      '@hozo/engine/generated/environment',
    ],
    plugins: [
      {
        name: 'native-behavior-leaves',
        setup(build) {
          // The two leaves the sheet takes from the package root: its
          // messages, and the text wrapper for a caller's string (#1205).
          build.onResolve({ filter: /^@hozo\/behaviors$/ }, () => ({
            path: 'behaviors-root',
            namespace: 'behaviors-root',
          }))
          build.onLoad({ filter: /.*/, namespace: 'behaviors-root' }, () => ({
            contents: [
              `export * from ${JSON.stringify(path.join(root, 'packages/behaviors/src/i18n.ts'))}`,
              `export { useHozoNativeControls } from ${JSON.stringify(path.join(root, 'packages/behaviors/src/native-controls.ts'))}`,
              `export { hozoTextChildren } from ${JSON.stringify(path.join(root, 'packages/behaviors/src/text-child.native.tsx'))}`,
            ].join('\n'),
            loader: 'ts',
            resolveDir: root,
          }))
          build.onResolve({ filter: /^@hozo\/behaviors\/native$/ }, () => ({
            path: 'native',
            namespace: 'behaviors-native',
          }))
          build.onLoad({ filter: /.*/, namespace: 'behaviors-native' }, () => ({
            contents: ['drag-1d.native.ts', 'portal.native.tsx']
              .map((file) => path.join(root, 'packages/behaviors/src', file))
              .map((file) => `export * from ${JSON.stringify(file)}`)
              .join('\n'),
            resolveDir: root,
          }))
        },
      },
    ],
  })
  // A slide is over as soon as it starts, so a position is where it ends --
  // unless `held`, which keeps one where a test can look at it part way.
  class Value {
    listeners = new Map()
    constructor(value) {
      this.value = value
    }
    setValue(value) {
      this.value = value
      for (const listener of this.listeners.values()) listener({ value })
    }
    addListener(listener) {
      const id = String(this.listeners.size)
      this.listeners.set(id, listener)
      return id
    }
    removeListener(id) {
      this.listeners.delete(id)
    }
  }
  let held
  const timing = (value, { toValue }) => ({
    start(done) {
      const finish = () => {
        value.setValue(toValue)
        done?.({ finished: true })
      }
      if (held) held.push({ value, toValue, finish })
      else finish()
    },
    stop() {},
  })
  const native = {
    Animated: { View: 'NativeView', Value, timing },
    Easing: { bezier: () => undefined },
    useWindowDimensions: () => ({ width: 400, height: 800 }),
    View: 'NativeView',
    Modal: 'NativeModal',
    Pressable: 'NativePressable',
    I18nManager: { isRTL: false },
    Platform: { OS: 'ios' },
    // None comes up here; the sheet asks (#2957).
    Keyboard: { metrics: () => undefined, addListener: () => ({ remove() {} }) },
    PanResponder: { create: (handlers) => ({ panHandlers: handlers }) },
    // For the sheet's text half, which a caller's string is drawn with (#1205).
    Text: 'NativeText',
    StyleSheet: {
      flatten: (style) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean)),
    },
  }
  const module = { exports: {} }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    (name) =>
      name === 'react-native'
        ? native
        : name === '@hozo/engine/project'
          ? { hozoClasses: () => [] }
          : name === '@hozo/engine/generated/environment'
            ? { useHozoEnvironment: () => false }
            : require(name),
    module,
    module.exports,
  )
  let renderer
  let closes = 0
  const element = (open = true) =>
    React.createElement(module.exports.BottomSheet, {
      open,
      detents: [0.5, 1],
      testID: 'sheet',
      onClose: () => closes++,
    })
  const panel = () =>
    renderer.root.findAllByType('NativeView').find((node) => node.props.testID === 'sheet')
  const handle = () =>
    renderer.root
      .findAllByType('NativePressable')
      .find((node) => node.props.accessibilityLabel === 'Resize')
  // Around the button: a real Pressable replaces the responder handlers it is
  // given with its own, which a string for a host does not show.
  const grip = () => {
    assert.equal(handle().props.onPanResponderGrant, undefined)
    return renderer.root
      .findAllByType('NativeView')
      .find((node) => node.props.onPanResponderGrant !== undefined)
  }
  const modal = () => renderer.root.findByType('NativeModal').props
  const travel = () => panel().props.style.at(-1).transform[0].translateY.value
  const state = (dy, vy = 0) => ({ dx: 0, dy, vx: 0, vy })
  const flush = () => {
    const callbacks = [...frames.values()]
    frames.clear()
    for (const callback of callbacks) callback()
  }
  try {
    await act(async () => {
      renderer = create(element())
    })
    assert.equal(
      grip().props.onMoveShouldSetPanResponder({}, state(20)),
      false,
      'unmeasured panel cannot drag',
    )
    await act(async () => panel().props.onLayout({ nativeEvent: { layout: { height: 400 } } }))
    assert.equal(grip().props.onStartShouldSetPanResponder(), false)
    assert.equal(grip().props.onMoveShouldSetPanResponder({}, state(2)), false)
    assert.equal(grip().props.onMoveShouldSetPanResponder({}, state(3)), true)
    assert.equal(grip().props.onMoveShouldSetPanResponder({}, { dx: 80, dy: 0 }), false)
    await act(async () => handle().props.onPress())
    assert.equal(travel(), 200)
    await act(async () => handle().props.onPress())
    assert.equal(travel(), 0)
    await act(async () => grip().props.onPanResponderGrant({}, { x0: 0, y0: 0 }))
    await act(async () => grip().props.onPanResponderMove({}, state(100)))
    assert.equal(travel(), 0, 'moves wait for the frame')
    await act(async () => grip().props.onPanResponderRelease({}, state(200)))
    assert.equal(travel(), 200, 'release uses its final position before a frame or render')
    assert.equal(frames.size, 0)
    await act(async () => handle().props.onPress())
    await act(async () => grip().props.onPanResponderGrant({}, { x0: 0, y0: 0 }))
    await act(async () => {
      grip().props.onPanResponderMove({}, state(300))
      flush()
    })
    assert.equal(travel(), 300)
    await act(async () => grip().props.onPanResponderTerminate())
    assert.equal(travel(), 0)
    assert.equal(closes, 0)
    await act(async () => grip().props.onPanResponderGrant({}, { x0: 0, y0: 0 }))
    await act(async () => grip().props.onPanResponderRelease({}, state(20, 1)))
    assert.equal(closes, 1, 'the native release velocity still projects a flick to dismissal')
    await act(async () => grip().props.onPanResponderGrant({}, { x0: 0, y0: 0 }))
    await act(async () => grip().props.onPanResponderMove({}, state(300)))
    const pendingRelease = grip().props.onPanResponderRelease
    await act(async () => renderer.update(element(false)))
    await act(async () => pendingRelease({}, state(400, 1)))
    assert.equal(closes, 1, 'closing cancels rather than committing the old drag')
    assert.equal(frames.size, 0)
    assert.equal(modal().visible, false)
    await act(async () => renderer.update(element()))
    assert.equal(travel(), 0)
    // It leaves downwards, and the `Modal` stays until it is out.
    held = []
    await act(async () => renderer.update(element(false)))
    const leaving = held.at(-1)
    assert.equal(leaving.toValue, 400)
    assert.equal(modal().visible, true)
    assert.equal(modal().animationType, 'none')
    assert.equal(modal().onRequestClose, undefined, 'it is closing already')
    assert.equal(panel().parent.props.pointerEvents, 'none')
    // Opened again on its way, it comes back from where it is.
    await act(async () => leaving.value.setValue(150))
    await act(async () => renderer.update(element()))
    assert.equal(travel(), 150)
    assert.equal(held.at(-1).toValue, 0)
    assert.equal(held.at(-1).value, leaving.value)
    await act(async () => held.at(-1).finish())
    await act(async () => renderer.update(element(false)))
    await act(async () => held.at(-1).finish())
    assert.equal(modal().visible, false)
    held = undefined
    await act(async () => renderer.update(element()))
    assert.equal(travel(), 0)
    await act(async () => grip().props.onPanResponderGrant({}, { x0: 0, y0: 0 }))
    await act(async () => grip().props.onPanResponderMove({}, state(300)))
    await act(async () => renderer.unmount())
    renderer = undefined
    assert.equal(frames.size, 0)
    assert.equal(closes, 1)
  } finally {
    if (renderer) await act(async () => renderer.unmount())
    globalThis.requestAnimationFrame = oldFrame
    globalThis.cancelAnimationFrame = oldCancel
  }
})
