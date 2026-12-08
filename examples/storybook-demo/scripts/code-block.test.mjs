import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import React, { act, createContext } from 'react'
import { create } from 'react-test-renderer'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)

test('published adapter subpaths bundle as pure data code without React or a highlighter', async () => {
  for (const entry of ['shiki', 'meta']) {
    const bundle = await build({
      stdin: {
        contents: `export * from '@hozo/typography/code/${entry}'`,
        resolveDir: path.join(root, 'packages/typography'),
      },
      bundle: true,
      write: false,
      metafile: true,
      minify: true,
      format: 'esm',
      platform: 'neutral',
    })
    const inputs = Object.keys(bundle.metafile.inputs).filter((file) => file !== '<stdin>')
    assert.ok(inputs.length > 0)
    assert.ok(
      inputs.every((file) => file.replaceAll('\\', '/').includes('packages/typography/dist/code/')),
      inputs.join('\n'),
    )
    assert.ok(!bundle.outputFiles[0].text.includes('react'))
  }
})
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI requires code-block browser coverage')

test('overflow has a separate keyboard stop; wrapping, themes, raw copy and retired operations', {
  skip: !executablePath,
}, async () => {
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {CodeBlock} from './packages/patterns/src/code-block.tsx';
      window.writes=[]; Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{writes.push(text); if(window.failCopy) throw Error('clipboard unavailable'); if(window.deferCopy) await new Promise(resolve=>window.finishCopy=resolve)}}});
      window.mount=(options={})=>{window.fixtureRoot??=createRoot(document.querySelector('#root')); window.fixtureRoot.render(React.createElement(CodeBlock,{title:'Changes',lines:[{tokens:'old',mark:'del'},{tokens:[{text:'new',color:{light:'#123456',dark:'#abcdef'}}],mark:'ins'},{tokens:'long '.repeat(100)}],lineNumbers:{start:10},copy:true,...options}));}; mount();`,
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
      '<!doctype html><style>#root{width:240px}</style><div id="root"></div><button id="after">After</button>',
    )
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const scroll = page.getByRole('region', { name: 'Code contents: Changes' })
    await scroll.waitFor()
    await page.waitForFunction(() => document.querySelector('[role=region]').tabIndex === 0)
    assert.equal(await scroll.locator('button').count(), 0)
    await scroll.focus()
    await scroll.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('[role=region]').scrollLeft > 0)
    await scroll.press('Tab')
    assert.equal(
      await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
      'Copy code',
    )
    const copy = page.getByRole('button', { name: 'Copy code' })
    const feedback = page.getByRole('status')
    await feedback.nth(1).waitFor({ state: 'attached' })
    assert.deepEqual(await feedback.allTextContents(), ['', ''])
    await feedback.evaluateAll((nodes) => {
      window.copyFeedbackRegions = nodes
    })
    await copy.click()
    await page.getByRole('status').filter({ hasText: 'Copied' }).waitFor()
    assert.deepEqual(await page.evaluate(() => writes), [`old\nnew\n${'long '.repeat(100)}`])
    assert.deepEqual(await feedback.allTextContents(), ['Copied', ''])
    for (const channel of [1, 0]) {
      await copy.click()
      await page.waitForFunction(
        (active) =>
          window.copyFeedbackRegions[active].textContent === 'Copied' &&
          window.copyFeedbackRegions[1 - active].textContent === '',
        channel,
      )
    }
    assert.equal(
      await feedback.evaluateAll((nodes) =>
        nodes.every((node, index) => node === window.copyFeedbackRegions[index]),
      ),
      true,
    )
    assert.equal(await feedback.count(), 2)
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme })
      assert.equal(
        await page.locator('.hozo-code-token').evaluate((node) => getComputedStyle(node).color),
        scheme === 'light' ? 'rgb(18, 52, 86)' : 'rgb(171, 205, 239)',
      )
    }
    await page.evaluate(() => mount({ copy: false }))
    await copy.waitFor({ state: 'detached' })
    await scroll.focus()
    await scroll.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('[role=region]').scrollLeft > 0)
    await page.evaluate(() => mount({ wrap: true, copy: false }))
    await scroll.waitFor({ state: 'detached' })
    assert.equal(
      await page.locator('pre').evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
      true,
    )
    await page.evaluate(() => {
      mount({ lines: 'short' })
    })
    await copy.waitFor()
    await page.waitForFunction(
      () => !document.querySelector('[role=region]').hasAttribute('tabindex'),
    )
    await page.evaluate(() => {
      window.deferCopy = true
    })
    await copy.click()
    await page.waitForFunction(() => !!window.finishCopy)
    await page.evaluate(() => mount({ lines: 'replacement', copy: { text: 'override' } }))
    await page.waitForFunction(
      () => document.querySelector('code > span').lastElementChild.textContent === 'replacement',
    )
    await page.evaluate(() => {
      window.deferCopy = false
      finishCopy()
    })
    // A later successful click proves the event loop drained before inspecting retired feedback.
    await copy.click()
    await page.getByRole('status').filter({ hasText: 'Copied' }).waitFor()
    assert.deepEqual(await page.evaluate(() => writes.slice(-2)), ['short', 'override'])
    assert.equal(await page.getByRole('status').count(), 2)
    await feedback.evaluateAll((nodes) => {
      window.copyFailureRegions = nodes
    })
    await page.evaluate(() => {
      window.failCopy = true
    })
    await copy.click()
    await feedback.filter({ hasText: 'Could not copy code' }).waitFor()
    assert.equal(
      await feedback.evaluateAll((nodes) =>
        nodes.every((node, index) => node === window.copyFailureRegions[index]),
      ),
      true,
    )
    await page.evaluate(() => {
      delete navigator.clipboard
      fixtureRoot.unmount()
      window.fixtureRoot = null
      mount({ copy: true })
    })
    await page.waitForFunction(() => !!document.querySelector('figure'))
    assert.equal(await copy.count(), 0)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('scrollToLine brings a line into the middle of the block, windowed or not, on the Web', {
  skip: !executablePath,
}, async () => {
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {CodeBlock} from './packages/patterns/src/code-block.tsx';
      window.handle=React.createRef(); const lines=Array.from({length:1000},(_,at)=>({tokens:'line '+at}));
      window.mount=(options)=>{window.fixtureRoot??=createRoot(document.querySelector('#root')); window.fixtureRoot.render(React.createElement(CodeBlock,{ref:handle,title:'Log',lines,maxHeight:120,lineNumbers:{start:10},...options}));};`,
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
    await page.setContent('<!doctype html><div id="root" style="width:320px"></div>')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    /** Whether row `index` is mounted and wholly inside the scroller. */
    const inView = (index) =>
      page.waitForFunction((at) => {
        const region = document.querySelector('[role=region]')
        const row = region?.querySelector(`[data-code-line="${at}"]`)
        if (!row) return false
        const outer = region.getBoundingClientRect()
        const inner = row.getBoundingClientRect()
        return inner.top >= outer.top && inner.bottom <= outer.bottom
      }, index)

    for (const windowing of ['on', 'off']) {
      await page.evaluate((mode) => window.mount({ windowing: mode }), windowing)
      await page.locator('[role=region]').waitFor()
      // Numbered from 10: line 809 is index 799, far past the first window.
      await page.evaluate(() => window.handle.current.scrollToLine(809))
      await inView(799)
      assert.ok(
        (await page.locator('[role=region] [data-code-line]').count()) <
          (windowing === 'on' ? 200 : 1001),
        `${windowing}: still windowed after the jump`,
      )
      // Past either end goes to that end.
      await page.evaluate(() => window.handle.current.scrollToLine(5000))
      await inView(999)
      await page.evaluate(() => window.handle.current.scrollToLine(-1))
      await inView(0)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

const flatten = (style) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean))

/** `@hozo/patterns`' Native CodeBlock over mock hosts; `env` is read live. */
async function loadNativeCodeBlock(env) {
  const bundle = await build({
    stdin: {
      contents: `export {CodeBlock} from './packages/patterns/src/code-block.native.tsx'; export {CodeClipboardProvider} from './packages/patterns/src/code-clipboard.tsx'`,
      resolveDir: root,
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    external: [
      'react',
      'react-native',
      '@hozo/engine',
      '@hozo/engine/project',
      '@hozo/engine/generated/environment',
      '@hozo/behaviors/pressable-interaction',
    ],
    plugins: [
      {
        name: 'native-code-test',
        setup(builder) {
          builder.onResolve({ filter: /^@hozo\/behaviors$/ }, () => ({
            path: 'messages',
            namespace: 'native-code-test',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'native-code-test' }, () => ({
            contents: `export {useHozoMessage} from ${JSON.stringify(path.join(root, 'packages/behaviors/src/i18n.ts'))}; export {useAnnounce} from 'test-announcements'`,
            resolveDir: root,
          }))
          // Only the focus mover, not every Native behaviour and its hosts.
          builder.onResolve({ filter: /^@hozo\/behaviors\/native$/ }, () => ({
            path: path.join(root, 'packages/behaviors/src/accessibility-focus.native.ts'),
          }))
          builder.onResolve({ filter: /^test-announcements$/ }, () => ({
            path: 'test-announcements',
            external: true,
          }))
        },
      },
    ],
  })
  const native = {
    View: 'NativeView',
    Text: 'NativeText',
    ScrollView: 'NativeScrollView',
    Pressable: ({ children, style, ...props }) =>
      React.createElement(
        'NativePressable',
        { ...props, style: typeof style === 'function' ? style({ pressed: false }) : style },
        typeof children === 'function' ? children({ pressed: false }) : children,
      ),
    StyleSheet: { flatten },
    // Windowing is React Native's; this stand-in mounts the first
    // `initialNumToRender` rows, so a test can see which lines were left out.
    // Scrolled to an index, it mounts the rows from there instead, as the
    // real list renders around where it was scrolled.
    FlatList: function FlatList({
      ref,
      data,
      renderItem,
      keyExtractor,
      initialNumToRender = 2,
      CellRendererComponent,
      ...props
    }) {
      const [first, setFirst] = React.useState(0)
      // The layout the block gives the list, for a test to read.
      if (env.itemLayouts) env.itemLayouts.push(props.getItemLayout)
      React.useImperativeHandle(ref, () => ({
        scrollToIndex: ({ index }) => {
          env.scrolls?.push(index)
          setFirst(index)
        },
        scrollToOffset: () => {},
      }))
      return React.createElement(
        'NativeFlatList',
        props,
        data
          .slice(first, first + initialNumToRender)
          .map((item, at) =>
            React.createElement(
              React.Fragment,
              { key: keyExtractor(item, first + at) },
              CellRendererComponent
                ? React.createElement(
                    CellRendererComponent,
                    { index: first + at, item, cellKey: keyExtractor(item, first + at) },
                    renderItem({ item, index: first + at }),
                  )
                : renderItem({ item, index: first + at }),
            ),
          ),
      )
    },
    // Where accessibility focus was sent: `moveAccessibilityFocus`'s default.
    AccessibilityInfo: {
      sendAccessibilityEvent: (node, event) => env.focused?.push([node, event]),
    },
  }
  const module = { exports: {} }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    (name) => {
      if (name === 'react-native') return native
      if (name === 'test-announcements')
        return { useAnnounce: () => (message) => env.announcements.push(message) }
      if (name === '@hozo/engine/generated/environment') return { useHozoDark: () => env.dark }
      if (name === '@hozo/engine/project')
        return {
          hozoClasses: (value, state) => {
            env.facts.push([value, state])
            return value === 'frame'
              ? [{ padding: 8, color: 'navy', fontSize: 18 }]
              : value === 'line'
                ? [{ padding: 2, color: 'green' }]
                : value === 'inserted'
                  ? [{ color: 'orange' }]
                  : value === 'caption'
                    ? [{ padding: 4, color: 'purple' }]
                    : []
          },
        }
      if (name === '@hozo/engine')
        return { ...require(name), HozoTextSizeContext: createContext(14) }
      return require(name)
    },
    module,
    module.exports,
  )
  return module
}

test('Native lines group tokens and hide gutters; provider copy, scheme and interaction facts (mock hosts)', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const announcements = [],
    facts = [],
    writes = []
  const env = { facts, announcements, dark: false }
  const module = await loadNativeCodeBlock(env)
  const lines = [
    // Two runs, so the line nests a Text for each; a line of one run carries
    // the run's style itself (#1431), which the second line shows.
    {
      tokens: [
        { text: '\t+', color: 'gray' },
        { text: 'x', color: { light: 'red', dark: 'blue' } },
      ],
      mark: 'ins',
    },
    { tokens: 'old', mark: 'del' },
  ]
  const props = {
    title: 'Changes',
    lines,
    lineNumbers: true,
    copy: true,
    className: 'frame',
    lineClassName: 'line',
    insClassName: 'inserted',
    lineStyle: { color: 'purple' },
    captionClassName: 'caption',
  }
  const element = (provider) =>
    provider
      ? React.createElement(
          module.exports.CodeClipboardProvider,
          { value: provider },
          React.createElement(module.exports.CodeBlock, props),
        )
      : React.createElement(module.exports.CodeBlock, props)
  let renderer
  try {
    await act(async () => {
      renderer = create(element())
    })
    assert.equal(renderer.root.findAllByType('NativePressable').length, 0)
    const row = () =>
      renderer.root
        .findAllByType('NativeText')
        .find((node) => node.props.accessibilityLabel === 'Added:   +x')
    assert.ok(row())
    assert.equal(
      flatten(row().props.style).color,
      'purple',
      'explicit line styles follow shared and mark classes on Native, as on Web',
    )
    assert.equal(flatten(row().props.style).fontSize, 18)
    assert.ok(
      facts.some(
        ([value, state]) =>
          value === 'line' &&
          state?.['data-code-mark=ins'] === true &&
          state?.['data-code-mark=del'] === false,
      ),
    )
    assert.equal(row().findAllByType('NativeText').at(-1).props.style.color, 'red')
    const old = renderer.root
      .findAllByType('NativeText')
      .find((node) => node.props.accessibilityLabel === 'Removed: old')
    assert.equal(old.props.children, 'old')
    assert.equal(flatten(old.props.style).color, 'purple')
    assert.equal(
      renderer.root
        .findAllByType('NativeView')
        .filter(
          (node) =>
            node.props.importantForAccessibility === 'no-hide-descendants' &&
            node.props.accessibilityElementsHidden,
        ).length,
      2,
    )
    assert.equal(
      renderer.root.findAllByType('NativeText').find((node) => node.children[0] === 'Changes').props
        .style[1].padding,
      4,
    )
    const provider = { writeText: async (text) => writes.push(text) }
    env.dark = true
    await act(async () => renderer.update(element(provider)))
    assert.equal(row().findAllByType('NativeText').at(-1).props.style.color, 'blue')
    const button = () => renderer.root.findByType('NativePressable')
    await act(async () => button().props.onFocus({}))
    assert.ok(facts.some(([, state]) => state?.focused === true))
    await act(async () => button().props.onPress())
    assert.deepEqual(writes, ['\t+x\nold'])
    assert.deepEqual(announcements, ['Copied'])
  } finally {
    if (renderer) await act(async () => renderer.unmount())
  }
})

test('Native windowing mounts only some lines and holds the scrolling width open with the widest one (mock hosts)', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const module = await loadNativeCodeBlock({ facts: [], announcements: [], dark: false })
  const lines = Array.from({ length: 50 }, (_, at) => ({
    tokens: at === 37 ? 'the widest line of all' : `line ${at}`,
  }))
  const mount = async (props) => {
    let renderer
    await act(async () => {
      renderer = create(React.createElement(module.exports.CodeBlock, { lines, ...props }))
    })
    return renderer
  }
  const spoken = (renderer) =>
    renderer.root
      .findAllByType('NativeText')
      .filter((node) => node.props.accessible)
      .map((node) => node.props.accessibilityLabel)
  const hidden = (renderer) =>
    renderer.root
      .findAllByType('NativeView')
      .filter((node) => node.props.importantForAccessibility === 'no-hide-descendants')

  const whole = await mount({})
  assert.equal(whole.root.findAllByType('NativeFlatList').length, 0, 'without it, no list')
  assert.equal(spoken(whole).length, 50, 'and every line is mounted')
  await act(async () => whole.unmount())

  const windowed = await mount({ maxHeight: 200, windowing: 'on' })
  const list = windowed.root.findByType('NativeFlatList')
  assert.equal(flatten(list.props.style).maxHeight, 200)
  assert.equal(windowed.root.findAllByType('NativeScrollView').length, 1, 'still scrolls sideways')
  const [sizer] = hidden(windowed)
  assert.deepEqual(flatten(sizer.props.style), { height: 0, overflow: 'hidden' })
  assert.deepEqual(
    sizer
      .findAllByType('NativeText')
      .filter((node) => node.props.accessible)
      .map((node) => node.props.accessibilityLabel),
    ['the widest line of all'],
    'the width is held by the widest line, out of the reading order',
  )
  assert.deepEqual(
    list
      .findAllByType('NativeText')
      .filter((node) => node.props.accessible)
      .map((node) => node.props.accessibilityLabel),
    ['line 0', 'line 1'],
    'the list mounts what its window asks for, not all fifty',
  )
  await act(async () => windowed.unmount())

  const wrapped = await mount({ maxHeight: 200, windowing: 'on', wrap: true })
  assert.equal(
    wrapped.root.findAllByType('NativeScrollView').length,
    0,
    'a wrapped block has no width to hold',
  )
  assert.equal(hidden(wrapped).length, 0)
  await act(async () => wrapped.unmount())
})

test('Native scrollToLine scrolls to the line, then puts accessibility focus on it once mounted (mock hosts)', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  // React Native has it; Node does not.
  globalThis.requestAnimationFrame ??= (callback) => setTimeout(callback, 0)
  const env = { facts: [], announcements: [], dark: false, scrolls: [], focused: [] }
  const module = await loadNativeCodeBlock(env)
  const lines = Array.from({ length: 50 }, (_, at) => ({ tokens: `line ${at}` }))
  const handle = React.createRef()
  const scrolledTo = []
  let renderer
  await act(async () => {
    renderer = create(
      React.createElement(module.exports.CodeBlock, { ref: handle, lines, ...windowedProps }),
      {
        // A host view's ref: what was focused is read back by its label; the
        // scroller records where it was sent.
        createNodeMock: (element) =>
          element.type === 'NativeScrollView'
            ? { scrollTo: (to) => scrolledTo.push(to.y) }
            : {
                label: element.props.accessibilityLabel,
                measureLayout: (_container, done) =>
                  done(0, Number(element.props.accessibilityLabel?.split(' ')[1]) * 20, 100, 20),
              },
      },
    )
  })
  const focusedLabels = () => env.focused.map(([node, event]) => `${event}:${node.label}`)
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))

  // Numbered from 10: line 49 is the 40th, index 39, not yet mounted.
  await act(async () => handle.current.scrollToLine(49))
  await settle()
  assert.deepEqual(env.scrolls, [39], 'the list was scrolled to the line')
  assert.deepEqual(focusedLabels(), ['focus:line 39'], 'focus went to it once it mounted')

  // Past either end goes to that end.
  env.focused.length = 0
  await act(async () => handle.current.scrollToLine(1000))
  await settle()
  assert.deepEqual(env.scrolls, [39, 49])
  assert.deepEqual(focusedLabels(), ['focus:line 49'])

  // A jump overtaken before its line mounted does not land late: only the
  // latest one moves focus.
  env.focused.length = 0
  // One step, so the first line cannot mount before the second jump; both
  // lines are in the window the second one mounts.
  await act(async () => {
    handle.current.scrollToLine(11)
    handle.current.scrollToLine(-5)
  })
  await settle()
  assert.deepEqual(env.scrolls, [39, 49, 1, 0])
  assert.deepEqual(focusedLabels(), ['focus:line 0'], 'the overtaken jump was dropped')
  await act(async () => renderer.unmount())

  // Not windowed, every line is mounted: the scroller moves the line to its
  // middle, and focus follows at once.
  env.focused.length = 0
  await act(async () => {
    renderer = create(
      React.createElement(module.exports.CodeBlock, {
        ref: handle,
        lines,
        maxHeight: 200,
        windowing: 'off',
      }),
      {
        createNodeMock: (element) =>
          element.type === 'NativeScrollView'
            ? { scrollTo: (to) => scrolledTo.push(to.y) }
            : {
                label: element.props.accessibilityLabel,
                measureLayout: (_container, done) =>
                  done(0, Number(element.props.accessibilityLabel?.split(' ')[1]) * 20, 100, 20),
              },
      },
    )
  })
  await act(async () => handle.current.scrollToLine(31))
  await settle()
  // Line 30 starts at 600 and is 20 high; its middle at the scroller's (100).
  assert.deepEqual(scrolledTo, [510])
  assert.deepEqual(focusedLabels(), ['focus:line 30'])
  await act(async () => renderer.unmount())
})

const windowedProps = { maxHeight: 200, windowing: 'on', lineNumbers: { start: 10 } }

test('Native windowed rows give the list every offset once each kind is measured, so a far line is one jump away (mock hosts)', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.requestAnimationFrame ??= (callback) => setTimeout(callback, 0)
  const env = {
    facts: [],
    announcements: [],
    dark: false,
    scrolls: [],
    focused: [],
    itemLayouts: [],
  }
  const module = await loadNativeCodeBlock(env)
  // Line 3 is marked: a kind of its own, drawn taller here.
  const lines = Array.from({ length: 4000 }, (_, at) =>
    at === 3 ? { tokens: `entry ${at}`, mark: 'ins' } : { tokens: `entry ${at}` },
  )
  const handle = React.createRef()
  let renderer
  await act(async () => {
    renderer = create(
      React.createElement(module.exports.CodeBlock, {
        ref: handle,
        lines,
        maxHeight: 120,
        windowing: 'on',
      }),
    )
  })
  const layout = () => env.itemLayouts.at(-1)
  const cells = () =>
    renderer.root.findAll(
      (node) => node.type === 'NativeView' && typeof node.props.onLayout === 'function',
    )
  const lay = (index, y, height) =>
    act(async () => {
      const cell = cells().find((node) => node.parent?.props.index === index)
      cell.props.onLayout({ nativeEvent: { layout: { x: 0, y, width: 100, height } } })
    })
  assert.equal(layout(), undefined, 'nothing measured yet: the list measures for itself')

  // Plain rows measured, but not the marked kind: still nothing to give.
  await lay(0, 8, 21)
  await lay(1, 29, 21)
  assert.equal(layout(), undefined, 'a kind not measured yet keeps the list measuring')

  // The marked row is reached and measured: every offset is known, from the
  // first row's own place (the box's padding) on.
  await act(async () => handle.current.scrollToLine(4))
  await lay(3, 50, 30)
  const at = (index) => layout()?.(lines, index)
  assert.deepEqual(at(0), { length: 21, offset: 8, index: 0 })
  assert.deepEqual(at(3), { length: 30, offset: 8 + 3 * 21, index: 3 })
  assert.deepEqual(at(2499), { length: 21, offset: 8 + 30 + 2498 * 21, index: 2499 })

  // A plain row that comes out a different height: rows are not what the
  // layout says, so it is withdrawn.
  await act(async () => handle.current.scrollToLine(1))
  await lay(1, 29, 40)
  assert.equal(layout(), undefined, 'a row that disagrees withdraws the layout')
  await act(async () => renderer.unmount())
})

test('Native scrollToLine never focuses the hidden copy of the widest line (mock hosts)', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.requestAnimationFrame ??= (callback) => setTimeout(callback, 0)
  const env = { facts: [], announcements: [], dark: false, scrolls: [], focused: [] }
  const module = await loadNativeCodeBlock(env)
  // Line 30 is the widest, so it is drawn hidden as well, before the list.
  const lines = Array.from({ length: 50 }, (_, at) => ({
    tokens: at === 30 ? `line ${at} is the widest` : `line ${at}`,
  }))
  const handle = React.createRef()
  let renderer
  await act(async () => {
    renderer = create(
      React.createElement(module.exports.CodeBlock, {
        ref: handle,
        lines,
        maxHeight: 200,
        windowing: 'on',
      }),
      { createNodeMock: (element) => ({ label: element.props.accessibilityLabel }) },
    )
  })
  // Numbered from 1, so line 31 is index 30. When the jump is made, the
  // list has not mounted its own copy yet: only the hidden one exists.
  let focusedAtOnce
  await act(async () => {
    handle.current.scrollToLine(31)
    focusedAtOnce = env.focused.length
  })
  assert.equal(focusedAtOnce, 0, 'the hidden copy alone was not focused')
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
  const focused = env.focused.map(([node]) => node.label)
  assert.deepEqual(focused, ['line 30 is the widest'], 'the list copy was, once mounted')
  await act(async () => renderer.unmount())
})

test('Native windowing is auto past 100 lines, and on or off when asked (mock hosts)', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const module = await loadNativeCodeBlock({ facts: [], announcements: [], dark: false })
  const block = (count, props) =>
    React.createElement(module.exports.CodeBlock, {
      lines: Array.from({ length: count }, (_, at) => ({ tokens: `line ${at}` })),
      wrap: true,
      ...props,
    })
  const shape = async (count, props) => {
    let renderer
    await act(async () => {
      renderer = create(block(count, props))
    })
    const lists = renderer.root.findAllByType('NativeFlatList').length
    const scrollers = renderer.root
      .findAllByType('NativeScrollView')
      .map((node) => flatten(node.props.style)?.maxHeight)
    await act(async () => renderer.unmount())
    return { lists, scrollers }
  }
  assert.deepEqual(await shape(100, { maxHeight: 200 }), { lists: 0, scrollers: [200] })
  assert.deepEqual(await shape(101, { maxHeight: 200 }), { lists: 1, scrollers: [] })
  assert.deepEqual(await shape(101, { maxHeight: 200, windowing: 'off' }), {
    lists: 0,
    scrollers: [200],
  })
  assert.deepEqual(await shape(3, { maxHeight: 200, windowing: 'on' }), { lists: 1, scrollers: [] })
  assert.deepEqual(
    await shape(500, { windowing: 'on' }),
    { lists: 0, scrollers: [] },
    'nothing to window without a height to scroll in',
  )
})
