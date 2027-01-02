import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { COMPONENT_GROUPS, pagesInGroup } from '../../../apps/landing/scripts/component-pages.mjs'
import { hozoMessages } from '../../../packages/behaviors/src/messages/all.ts'
import {
  exerciseUiDocs,
  PACKAGE_SCENES,
  PACKAGE_STORIES,
  STORYBOOK_FAILURE,
  UI_FAILURE_SCENES,
  UI_LANDSCAPE_OVERLAY_SCENES,
  UI_OVERLAY_SCENES,
  UI_STATE_SCENES,
  uiDocStoryId,
  uiFailureStoryId,
  uiOverlayStoryId,
  uiStateStoryId,
} from './ui-docs-evidence.mjs'
import { UI_DOC_PAGES } from './ui-docs-pages.mjs'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))

test('one story per docs page, listed in its docs group, and one page per docs demo', () => {
  const dir = join(root, 'src/ui-docs')
  const groups = new Map()
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.stories.tsx'))) {
    const stories = readFileSync(join(dir, file), 'utf8')
    const [, group] = /title: 'Components\/(.+)'/.exec(stories)
    groups.set(
      group,
      [...stories.matchAll(/^export const (\w+): Story/gm)].map((m) =>
        m[1].replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase(),
      ),
    )
  }
  assert.deepEqual([...groups.keys()].sort(), [...COMPONENT_GROUPS].sort())
  for (const [group, pages] of groups)
    assert.deepEqual(
      pages,
      pagesInGroup(group)
        .map(({ slug }) => slug)
        .sort(),
      group,
    )
  assert.deepEqual([...groups.values()].flat().sort(), UI_DOC_PAGES)
  // Metro cannot load the docs' list, which reads files, so the order is written out.
  const preview = readFileSync(join(root, '.rnstorybook/preview.tsx'), 'utf8')
  const places = COMPONENT_GROUPS.map((group) => preview.indexOf(`'${group}'`))
  assert.ok(!places.includes(-1), 'the sort order misses a group')
  assert.deepEqual(
    places,
    [...places].sort((a, b) => a - b),
  )
  assert.equal(uiDocStoryId('bottom-sheet'), 'components-overlays--bottom-sheet')
  const demos = readdirSync(join(root, '../../apps/landing/src/examples/ui'))
    .filter((file) => file.endsWith('Demo.tsx'))
    .map((file) =>
      file
        .replace('Demo.tsx', '')
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .toLowerCase(),
    )
    .sort()
  assert.deepEqual(UI_DOC_PAGES, demos)
})

test('a failed or unreachable demo is recorded and the walk goes on', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  const opened = []
  const captured = []
  let probes = 0
  const manifest = await exerciseUiDocs(
    {
      assertAvailable: () => probes++,
      open: (id) => opened.push(id),
      waitForEither: async (labels) => {
        if (labels[2] === 'gone demo') throw new Error('never appeared')
        // labels: [ours failed, Storybook failed, ready]
        if (labels[2] === 'crashed demo') return labels[1]
        return labels[2] === 'broken demo' ? labels[0] : labels[2]
      },
      settle: async () => {},
      capture: (name) => captured.push(name),
    },
    output,
    {
      pages: ['button', 'broken', 'gone', 'crashed', 'card'],
      now: () => new Date('2026-10-21T00:00:00Z'),
    },
  )
  // The page that never appeared is tried once more at the end.
  assert.deepEqual(
    opened,
    ['button', 'broken', 'gone', 'crashed', 'card', 'gone'].map(uiDocStoryId),
  )
  assert.deepEqual(
    Object.fromEntries(Object.entries(manifest.pages).map(([page, entry]) => [page, entry.status])),
    { button: 'ok', broken: 'failed', gone: 'unreached', crashed: 'failed', card: 'ok' },
  )
  assert.deepEqual(captured, ['button', 'broken', 'gone', 'crashed', 'card', 'gone'])
  assert.equal(probes, 3, 'two missing-story checks and the final device check stay healthy')
  assert.equal(manifest.deviceError, undefined)
  assert.equal(manifest.takenAt, '2026-10-21T00:00:00.000Z')
  assert.deepEqual(JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8')), manifest)
})

test('a walk that reached nothing fails', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  await assert.rejects(
    exerciseUiDocs(
      {
        open: () => {},
        waitForEither: async () => {
          throw new Error('no app')
        },
        settle: async () => {},
        capture: () => {
          throw new Error('no screen')
        },
      },
      output,
      { pages: ['button'] },
    ),
    /No UI docs story could be opened/,
  )
})

test('a device lost after ten docs pages fails with the partial manifest intact', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-lost-'))
  const opened = []
  const captured = []
  let connected = true
  let probes = 0
  await assert.rejects(
    exerciseUiDocs(
      {
        open: (id) => {
          opened.push(id)
          if (opened.length === 11) connected = false
          if (!connected) throw new Error('adb: device offline')
        },
        waitForEither: async (labels) => labels.at(-1),
        settle: async () => {},
        capture: (name) => {
          if (!connected) throw new Error('no screen')
          captured.push(name)
        },
        assertAvailable: () => {
          probes++
          assert.ok(connected, 'adb shell true: device offline')
        },
        logs: () => 'partial device log',
        rotate: async () => assert.ok(connected, 'no device to rotate'),
      },
      output,
      {
        states: UI_STATE_SCENES,
        overlays: UI_OVERLAY_SCENES,
        landscape: UI_LANDSCAPE_OVERLAY_SCENES,
      },
    ),
    /UI docs device became unavailable/,
  )
  const manifest = JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8'))
  assert.equal(Object.values(manifest.pages).filter(({ status }) => status === 'ok').length, 10)
  assert.equal(
    Object.values(manifest.pages).filter(({ status }) => status === 'unreached').length,
    UI_DOC_PAGES.length - 10,
  )
  for (const [key, expected] of [
    ['states', UI_STATE_SCENES],
    ['overlays', UI_OVERLAY_SCENES],
    ['landscape', UI_LANDSCAPE_OVERLAY_SCENES],
  ]) {
    assert.equal(Object.keys(manifest[key]).length, expected.length)
    assert.ok(Object.values(manifest[key]).every(({ status }) => status === 'unreached'))
  }
  assert.match(manifest.pages[UI_DOC_PAGES[10]].reason, /adb: device offline/)
  assert.match(manifest.deviceError, /adb shell true: device offline/)
  assert.deepEqual(captured, UI_DOC_PAGES.slice(0, 10))
  assert.equal(opened.length, 11, 'no further routes or retries on a lost device')
  assert.equal(probes, 1, 'the first connection failure remains fatal')
  assert.equal(readFileSync(join(output, 'logcat.txt'), 'utf8'), 'partial device log')
})

test('connection loss during capture, state, overlay, rotation and completion also fails', async () => {
  for (const phase of [
    'page-wait',
    'page-settle',
    'page-capture',
    'state',
    'overlay',
    'landscape-enter',
    'landscape',
    'restore',
    'finish',
  ]) {
    const output = mkdtempSync(join(tmpdir(), `ui-docs-lost-${phase}-`))
    let connected = true
    let rotated = false
    let current
    const loseDuringPage = (stage) => {
      if (phase === stage && current === uiDocStoryId('alert')) {
        connected = false
        throw new Error('device offline')
      }
    }
    await assert.rejects(
      exerciseUiDocs(
        {
          open: (id) => {
            current = id
            if (
              (phase === 'state' && id === uiStateStoryId('Tabs')) ||
              (phase === 'overlay' && id === uiOverlayStoryId('Dialog')) ||
              (phase === 'landscape' && rotated)
            ) {
              connected = false
              throw new Error('device offline')
            }
          },
          waitForEither: async (labels) => {
            loseDuringPage('page-wait')
            return labels.at(-1)
          },
          settle: async () => loseDuringPage('page-settle'),
          capture: () => loseDuringPage('page-capture'),
          rotate: async (landscape) => {
            rotated = landscape
            if ((phase === 'restore' && !landscape) || (phase === 'landscape-enter' && landscape)) {
              connected = false
              throw new Error('device offline')
            }
          },
          assertAvailable: async () => {
            assert.ok(connected && phase !== 'finish', 'device offline')
          },
        },
        output,
        {
          pages: ['button', 'alert'],
          states: ['Tabs'],
          overlays: [{ name: 'Dialog', ready: 'Dialog body' }],
          landscape: [{ name: 'Drawer', ready: 'Drawer body' }],
        },
      ),
      /UI docs device became unavailable/,
      phase,
    )
    const manifest = JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8'))
    assert.equal(manifest.pages.button.status, 'ok', phase)
    assert.match(manifest.deviceError, /device offline/, phase)
  }
})

test('the Android docs driver checks the device shell independently of story rendering', () => {
  const driver = readFileSync(join(root, 'scripts/android-smoke.mjs'), 'utf8')
  const docs = driver.split("evidence.scenario === 'ui-docs'")[1]
  assert.match(docs, /assertAvailable: \(\) => adb\('shell', 'true'\)/)
})

test('an iOS walk says so in its manifest and keeps its logs under their own name', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  const manifest = await exerciseUiDocs(
    {
      open: () => {},
      waitForEither: async (labels) => labels[2],
      settle: async () => {},
      capture: () => {},
      logs: () => 'syslog',
    },
    output,
    { pages: ['button'], platform: 'ios', logFile: 'syslog.txt' },
  )
  assert.equal(manifest.platform, 'ios')
  assert.equal(readFileSync(join(output, 'syslog.txt'), 'utf8'), 'syslog')
})

test('both drivers resolve a marker and a failure seen together to the failure', () => {
  // The marker sits beside the demo, so a demo that throws inside its
  // surface leaves both on screen; the walk passes the failure first.
  for (const driver of ['android-smoke.mjs', 'ios-smoke.mjs']) {
    const source = readFileSync(join(root, 'scripts', driver), 'utf8')
    assert.match(
      source,
      /return labels\.find\(\(value\) => tree\.some\(/,
      `${driver} must pick by the walk's order across the whole tree`,
    )
  }
})

test('the iOS walk follows a failed full showcase, not a failed build or boot', () => {
  const workflow = readFileSync(join(root, '../../.github/workflows/native-showcase.yml'), 'utf8')
  assert.match(workflow, /id: ios-smoke\n/)
  assert.match(
    workflow,
    /- name: Capture each docs component preview on iOS\n(?:\s+#.*\n)*\s+if: \$\{\{ \(success\(\) \|\| steps\.ios-smoke\.outcome == 'failure'\) &&/,
  )
})

test('a page that appears on its second attempt counts as reached', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  let attempts = 0
  const manifest = await exerciseUiDocs(
    {
      open: () => {},
      waitForEither: async (labels) => {
        if (labels[2] === 'accordion demo' && ++attempts === 1) throw new Error('cold start')
        return labels[2]
      },
      settle: async () => {},
      capture: () => {},
    },
    output,
    { pages: ['accordion', 'alert'] },
  )
  assert.equal(attempts, 2)
  assert.deepEqual(manifest.pages.accordion, { status: 'ok', image: 'accordion.png' })
})

test('the state screens the walk captures are the stories UiStates exports', () => {
  const stories = readFileSync(join(root, 'src/UiStates.stories.tsx'), 'utf8')
  const exported = [...stories.matchAll(/^export const (\w+): Story/gm)].map((m) => m[1])
  assert.deepEqual(exported, UI_STATE_SCENES)
  assert.match(
    stories,
    /title: 'Diagnostics\/Shared state checks'/,
    'the story ids assume this title',
  )
})

test('state screens follow the pages, under their own key, so the docs manifest is unchanged', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  const opened = []
  const captured = []
  const manifest = await exerciseUiDocs(
    {
      open: (id) => opened.push(id),
      waitForEither: async (labels) => {
        if (labels.includes('Menu')) throw new Error('never appeared')
        return labels.at(-1)
      },
      settle: async () => {},
      capture: (name) => captured.push(name),
    },
    output,
    { pages: ['button'], states: ['Tabs', 'Menu'] },
  )
  assert.deepEqual(opened, [uiDocStoryId('button'), uiStateStoryId('Tabs'), uiStateStoryId('Menu')])
  assert.deepEqual(captured, ['button', 'state-tabs'])
  assert.deepEqual(Object.keys(manifest.pages), ['button'])
  assert.deepEqual(manifest.states.Tabs, { status: 'ok', image: 'state-tabs.png' })
  assert.equal(manifest.states.Menu.status, 'unreached')
})

test('the open overlays the walk captures are the stories UiOverlays exports, waiting for their bodies', () => {
  const stories = readFileSync(join(root, 'src/UiOverlays.stories.tsx'), 'utf8')
  const exported = [...stories.matchAll(/^export const (\w+): Story/gm)].map((m) => m[1])
  assert.deepEqual(
    exported,
    UI_OVERLAY_SCENES.map((scene) => scene.name),
  )
  assert.match(stories, /title: 'Diagnostics\/Open overlays'/, 'the story ids assume this title')
  // A modal one that ignores its close covers Storybook's menu for good.
  assert.doesNotMatch(stories, /onClose=\{\(\) => \{\}\}/)
  // iOS has no back button, and a dialog ignores its backdrop unless told.
  assert.match(stories, /<UiDialog[^>]*closeOnBackdropPress/)
  for (const { ready } of UI_OVERLAY_SCENES) assert.ok(stories.includes(`'${ready}'`), ready)
  assert.equal(uiOverlayStoryId('BottomSheet'), 'diagnostics-open-overlays--bottom-sheet')
})

test('the caught errors the walk captures are the stories UiFailures exports, waiting for their own fallback', () => {
  const stories = readFileSync(join(root, 'src/UiFailures.stories.tsx'), 'utf8')
  const exported = [...stories.matchAll(/^export const (\w+): Story/gm)].map((m) => m[1])
  assert.deepEqual(
    exported,
    UI_FAILURE_SCENES.map((scene) => scene.name),
  )
  assert.match(stories, /title: 'Diagnostics\/Failures'/, 'the story ids assume this title')
  const [themed, bare] = UI_FAILURE_SCENES
  // The themed fallback's text is @hozo/ui's default, not the story's; the
  // bare one's is the story's own, and neither is Storybook's failure.
  assert.equal(themed.ready, hozoMessages['hozo.errorBoundary.message'])
  assert.ok(stories.includes(`'${bare.ready}'`), bare.ready)
  assert.ok(
    !stories.includes(`'${themed.ready}'`),
    'the themed story must not draw its own wait text',
  )
  for (const { ready } of UI_FAILURE_SCENES) assert.ok(!STORYBOOK_FAILURE.includes(ready), ready)
  assert.equal(uiFailureStoryId('Themed'), 'diagnostics-failures--themed')
})

test('caught errors are walked under their own key, after the overlays', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  const opened = []
  const manifest = await exerciseUiDocs(
    {
      open: (id) => opened.push(id),
      waitForEither: async (labels) =>
        labels.includes(UI_FAILURE_SCENES[1].ready) ? STORYBOOK_FAILURE : labels.at(-1),
      settle: async () => {},
      capture: () => {},
    },
    output,
    { pages: ['button'], overlays: [UI_OVERLAY_SCENES[0]], failures: UI_FAILURE_SCENES },
  )
  assert.deepEqual(opened.slice(-2), ['diagnostics-failures--themed', 'diagnostics-failures--bare'])
  assert.deepEqual(manifest.failures, {
    Themed: { status: 'ok', image: 'failure-themed.png' },
    Bare: { status: 'failed', image: 'failure-bare.png' },
  })
})

test('the package scenes the walk captures are the stories each file exports', () => {
  for (const { file, title, stories, ready } of PACKAGE_STORIES) {
    const source = readFileSync(join(root, `src/${file}.stories.tsx`), 'utf8')
    const exported = [...source.matchAll(/^export const (\w+): Story/gm)].map((m) => m[1])
    assert.deepEqual(exported, stories, file)
    if (ready) assert.ok(source.includes(`"${ready}"`), `${file} never shows ${ready}`)
    assert.ok(source.includes(`title: '${title}'`), `the ${file} story ids assume this title`)
    assert.match(source, /decorators: \[with(Still)?Scene\]/, `${file} shows no label to wait for`)
  }
  assert.deepEqual(
    PACKAGE_SCENES.find(({ name }) => name === 'CanvasPngDefault'),
    {
      name: 'CanvasPngDefault',
      id: 'media-canvas-png--default',
      ready: 'PNG verified',
    },
  )
  assert.deepEqual(
    PACKAGE_SCENES.find(({ name }) => name === 'ChartsPieAndDonut'),
    {
      name: 'ChartsPieAndDonut',
      id: 'data-charts--pie-and-donut',
      ready: 'Charts pie and donut demo',
    },
  )
  assert.equal(PACKAGE_SCENES.find(({ name }) => name === 'MapsDefault').ready, 'Map demo')
  // The walk goes from one to the next: a shared label would pass on the last screen.
  const labels = PACKAGE_SCENES.map(({ ready }) => ready)
  assert.equal(new Set(labels).size, labels.length, 'two package screens have the same label')
})

test('packages are walked by their own ids, under their own key', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  const opened = []
  const manifest = await exerciseUiDocs(
    {
      open: (id) => opened.push(id),
      waitForEither: async (labels) => labels.at(-1),
      settle: async () => {},
      capture: () => {},
    },
    output,
    { pages: ['button'], packages: PACKAGE_SCENES.filter(({ name }) => name === 'ChartsDefault') },
  )
  assert.equal(opened.at(-1), 'data-charts--default')
  assert.deepEqual(manifest.packages, {
    ChartsDefault: { status: 'ok', image: 'package-charts-default.png' },
  })
})

test('landscape overlays are shot turned, then the device is turned back, or are skipped without a way to turn it', async () => {
  const output = mkdtempSync(join(tmpdir(), 'ui-docs-'))
  const events = []
  const device = {
    open: (id) => events.push(`open ${id}`),
    waitForEither: async (labels) => labels.at(-1),
    settle: async () => {},
    capture: (name) => events.push(`capture ${name}`),
  }
  const [drawer] = UI_LANDSCAPE_OVERLAY_SCENES.filter(({ name }) => name === 'Drawer')
  const turned = await exerciseUiDocs(
    { ...device, rotate: async (landscape) => events.push(`rotate ${landscape}`) },
    output,
    { pages: ['button'], landscape: [drawer] },
  )
  assert.deepEqual(events.slice(-4), [
    'rotate true',
    `open ${uiOverlayStoryId('Drawer')}`,
    'capture landscape-drawer',
    'rotate false',
  ])
  assert.deepEqual(turned.landscape.Drawer, { status: 'ok', image: 'landscape-drawer.png' })

  const upright = await exerciseUiDocs(device, output, { pages: ['button'], landscape: [drawer] })
  assert.equal(upright.landscape.Drawer.status, 'skipped')

  // A turn unsupported by this driver is still recorded without losing pages.
  const lost = await exerciseUiDocs(
    {
      ...device,
      rotate: async () => {
        throw new Error('rotation unavailable')
      },
    },
    output,
    { pages: ['button'], landscape: [drawer] },
  )
  assert.deepEqual(lost.landscape.Drawer, { status: 'unreached', reason: 'rotation unavailable' })
})
