import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { exerciseAccordion } from './accordion-panels.mjs'
import { withMotion } from './android-motion.mjs'
import { prepareAndroid } from './android-startup.mjs'
import { waitForAndroidControl } from './android-ui-wait.mjs'
import { exerciseAnnotatorDrag } from './annotator-drag.mjs'
import { exerciseAudioOutput } from './audio-output.mjs'
import { exerciseAudioSettingsOutput } from './audio-settings-output.mjs'
import { readCanvasRounds } from './canvas-rounds.mjs'
import { exerciseCombobox } from './combobox-list.mjs'
import { centre, changedFraction, imageRegion, matchLabel, parseNodes } from './device-evidence.mjs'
import { atTop, DRAG_STORY, measureDragStart, readBacklog } from './drag-start-evidence.mjs'
import { waitForImage } from './image-ready.mjs'
import { observeStoryRoute } from './story-route-evidence.mjs'
import { exerciseSvgFilters, readAndroidScenario } from './svg-filter-evidence.mjs'
import {
  exerciseUiDocs,
  PACKAGE_SCENES,
  UI_FAILURE_SCENES,
  UI_LANDSCAPE_OVERLAY_SCENES,
  UI_OVERLAY_SCENES,
  UI_STATE_SCENES,
  uiDocStoryId,
} from './ui-docs-evidence.mjs'
import {
  exerciseVideo,
  exerciseVideoPoster,
  VIDEO_PROBE_LABEL,
  videoStatus,
} from './video-evidence.mjs'

const app = 'dev.hozo.showcase'
// React Native's `fade` Modal animates for about 300ms; wait well past it.
const DIALOG_PRESENTATION = 1_000
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = resolve(process.argv[2] ?? resolve(root, '../../artifacts/native-showcase'))
mkdirSync(output, { recursive: true })
const evidence = {
  platform: 'Android',
  device: 'emulator',
  checks: [],
  passed: false,
  binaryRun: process.env.HOZO_BINARY_RUN,
  driverCommit: process.env.GITHUB_SHA,
  systemImage: process.env.HOZO_ANDROID_TARGET,
  diagnostic: process.env.HOZO_DIAGNOSTICS === '1',
  canvasRounds: readCanvasRounds(process.env.HOZO_ANDROID_CANVAS_ROUNDS),
  scenario: readAndroidScenario(process.env.HOZO_ANDROID_SCENARIO),
}
const adb = (...args) => execFileSync('adb', args, { timeout: 30_000, maxBuffer: 16 * 1024 * 1024 })
const label = (value) => (node) => matchLabel(node, value)
let latestXml = ''

function collectSystemState(prefix, force = false) {
  if (!evidence.diagnostic && !force) return
  const reads = {
    logcat: ['logcat', '-b', 'all', '-d'],
    cpu: ['shell', 'dumpsys', 'cpuinfo'],
    pressure: ['shell', 'cat', '/proc/pressure/cpu', '/proc/pressure/memory', '/proc/pressure/io'],
    input: ['shell', 'dumpsys', 'input'],
    anr: ['shell', 'dumpsys', 'dropbox', '--print', 'system_app_anr'],
  }
  for (const [name, args] of Object.entries(reads)) {
    try {
      writeFileSync(resolve(output, `${prefix}-${name}.txt`), adb(...args))
    } catch (error) {
      writeFileSync(resolve(output, `${prefix}-${name}-error.txt`), String(error))
    }
  }
}

function nodes() {
  const dump = adb('shell', 'uiautomator', 'dump', '/sdcard/hozo-showcase.xml').toString()
  assert.ok(dump.includes('dumped to:'), `uiautomator did not refresh the tree: ${dump}`)
  latestXml = adb('exec-out', 'cat', '/sdcard/hozo-showcase.xml').toString()
  return parseNodes(latestXml)
}

async function waitFor(predicate, description, timeout = 60_000) {
  return waitForAndroidControl(predicate, description, { readNodes: nodes, timeout })
}

async function tap(predicate, description) {
  const node = await waitFor(predicate, description)
  adb('shell', 'input', 'tap', ...centre(node).map(String))
}

function screenshot(name) {
  const png = adb('exec-out', 'screencap', '-p')
  writeFileSync(resolve(output, `${name}.png`), png)
  writeFileSync(resolve(output, `${name}.xml`), latestXml)
  return png
}

async function story(id, expected) {
  const url = `hozo-showcase://storybook?STORYBOOK_STORY_ID=${id}`
  return observeStoryRoute(
    {
      id,
      expected,
      url,
      dispatch: () =>
        adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', url, app),
      waitForExpected: () => waitFor(label(expected), `story ${id}`),
    },
    evidence,
  )
}

function record(name, details = {}) {
  evidence.checks.push({ name, passed: true, ...details })
  console.log(`PASS ${name}`)
}

async function assembly(state) {
  await waitFor(label(`Assembly: ${state}`), `animation completed: ${state}`)
  // The accessible Canvas bounds exclude the changing status/buttons. A blank
  // GL surface or a status-only update cannot satisfy this pixel comparison.
  return waitFor(label('組物: timber bracket assembly'), 'native GL image')
}

// A sheet with two stops, by its handle: dragged to the lower one, put back
// by a tap, and dragged away. The handle is a button, and React Native's
// Pressable once kept the drag for itself.
async function exerciseSheet(drag) {
  await story(uiDocStoryId('bottom-sheet'), 'Filters')
  await tap(label('Filters'), 'sheet opener')
  await waitFor(label('Apply'), 'sheet opens')
  await pause(DIALOG_PRESENTATION)
  const grip = () => waitFor(label('Resize'), 'sheet handle')
  const top = async () => centre(await grip())[1]
  const open = await grip()
  const screenBottom = Math.max(...parseNodes(latestXml).map((node) => node.rect?.[3] ?? 0))
  // A third of the sheet, which lands on the half-way stop, and from there
  // is past the point where letting go closes it.
  const step = Math.round((screenBottom - centre(open)[1]) * 0.35)
  try {
    await drag(open, [0, step])
    await pause(DIALOG_PRESENTATION)
    const half = await top()
    assert.ok(half - centre(open)[1] > step, `the handle went from ${centre(open)[1]} to ${half}`)
    screenshot('16-sheet-half')
    await tap(label('Resize'), 'sheet handle')
    await pause(DIALOG_PRESENTATION)
    assert.ok(Math.abs((await top()) - centre(open)[1]) <= 2, 'a tap opens the sheet fully again')
    await drag(await grip(), [0, step])
    await pause(DIALOG_PRESENTATION)
    await drag(await grip(), [0, step])
    await pause(DIALOG_PRESENTATION)
    await waitFor(label('UI docs bottom-sheet'), 'the page behind is back')
    assert.ok(!parseNodes(latestXml).some(label('Resize')), 'a drag past the last stop closes it')
  } catch (error) {
    screenshot('16-sheet-failed')
    throw error
  }
  record('a sheet follows its handle between its stops, and closes past the last')
}

async function fullShowcase() {
  await story('primitives-shared-showcase--buttons', 'Add one')
  await waitFor(label('Pressed 0 times'), 'initial counter')
  await tap(label('Add one'), 'counter button')
  await waitFor(label('Pressed 1 times'), 'incremented counter')
  screenshot('01-counter')
  await tap(label('Reset'), 'reset button')
  await waitFor(label('Pressed 0 times'), 'reset counter')
  record('counter increments and resets')

  // Exercise Storybook's real story selector, not just deep-link routing.
  await tap((node) => node['resource-id'] === 'mobile-menu-button', 'Storybook menu')
  await waitFor(label('Typography'), 'Typography in story selector')
  screenshot('02-story-selector')
  await tap(label('Typography'), 'select Typography')
  const backdrop = await waitFor(label('Bottom sheet backdrop'), 'Storybook selector backdrop')
  const [left, top, right, bottom] = backdrop.rect
  // The 75%-height drawer stays open after selection. Its backdrop occupies
  // the whole screen, but only the top quarter is unobstructed by the drawer.
  adb(
    'shell',
    'input',
    'tap',
    String(Math.floor((left + right) / 2)),
    String(Math.floor(top + (bottom - top) / 10)),
  )
  await waitFor(label('日本語の表示'), 'Typography story rendered')
  screenshot('03-typography')
  record('Storybook selector switches stories')

  await story('primitives-shared-showcase--disabled', 'Add one')
  const disabledButton = await waitFor(
    (node) => node.class === 'android.widget.Button' && matchLabel(node, 'Add one'),
    'native disabled button',
  )
  assert.equal(disabledButton.enabled, 'false', 'button is not exposed as disabled')
  await tap(label('Add one'), 'disabled counter button')
  await waitFor(label('Pressed 0 times'), 'disabled counter remains unchanged')
  screenshot('04-disabled')
  record('disabled button does not activate')

  await story('primitives-shared-showcase--form', 'Save profile')
  await tap((node) => node.class === 'android.widget.EditText', 'name input')
  adb('shell', 'input', 'text', 'Hozo')
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
  await tap(label('Save profile'), 'save profile')
  await waitFor(label('Saved: Hozo'), 'saved form value')
  screenshot('05-form')
  record('native keyboard input and save')

  await story('patterns-shared-showcase--preferences', 'Email notifications')
  await tap(label('Email notifications'), 'email checkbox')
  await tap(label('Automatic updates'), 'updates switch')
  await waitFor(label('Preferences: email on, updates off'), 'preference state changes')
  const required = await waitFor(label('Required security notices'), 'required checkbox')
  assert.equal(required.enabled, 'false', 'required checkbox must be disabled')
  assert.equal(required.checked, 'true', 'required checkbox must stay checked')
  await tap(label('Required security notices'), 'disabled required checkbox')
  await waitFor(label('Preferences: email on, updates off'), 'disabled preference unchanged')
  screenshot('12-preferences')
  record('shared checkbox and switch change state, disabled checkbox stays checked')

  await story('patterns-shared-showcase--sections', 'Current section: Overview')
  await tap(label('Details'), 'details tab')
  await waitFor(label('Current section: Details'), 'selected tab updates')
  await waitFor(label('Workspace details and activity.'), 'selected tab panel')
  await tap(label('Unavailable'), 'disabled tab')
  await waitFor(label('Current section: Details'), 'disabled tab does not select')
  screenshot('13-sections')
  record('shared tabs switch panels and reject disabled selection')

  await story('patterns-shared-showcase--confirmation', 'Review changes')
  await tap(label('Review changes'), 'dialog opener')
  await waitFor(label('Confirm save'), 'dialog opens')
  screenshot('14-confirmation-open')
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
  await waitFor(label('Changes: not saved'), 'Android Back cancels without saving')
  await tap(label('Review changes'), 'reopen dialog')
  // The same `fade` Modal as on iOS: wait out its presentation rather than
  // tap a control that is in the tree but not yet taking input.
  await waitFor(label('Confirm save'), 'dialog reopens')
  await pause(DIALOG_PRESENTATION)
  await tap(label('Confirm save'), 'confirm changes')
  await waitFor(label('Changes: saved'), 'dialog confirmation result')
  screenshot('15-confirmation-saved')
  record('shared dialog opens, Android Back cancels, confirmation saves')

  await story('patterns-shared-showcase--reorder', 'Move Check out the branch')
  const first = await waitFor(label('Move Check out the branch'), 'first sortable handle')
  const third = await waitFor(label('Move Build the packages'), 'third sortable handle')
  const pinned = await waitFor(label('Move Open a pull request'), 'pinned sortable handle')
  assert.equal(pinned.enabled, 'false', 'a row isDisabled refuses must expose a disabled handle')
  // Press, hold, then move, as a person grabs a handle. The JS responder
  // claims the touch asynchronously; a finger already moving before that
  // claim lands is the story ScrollView's to take, and on a loaded emulator
  // a plain `input swipe` lost that race once in two runs.
  const drag = async (handle, [dx, dy], hold = 0, held = undefined) => {
    const [x, y] = centre(handle)
    const touch = (action, part) =>
      adb(
        'shell',
        'input',
        'motionevent',
        action,
        ...[x + dx * part, y + dy * part].map((value) => String(Math.round(value))),
      )
    touch('DOWN', 0)
    await pause(400)
    for (let step = 1; step <= 8; step++) touch('MOVE', step / 8)
    await pause(hold)
    held?.([x + dx, y + dy].map(Math.round))
    touch('UP', 1)
  }
  /** How far `to` is from `from`, centre to centre. */
  const between = (from, to) => centre(to).map((value, axis) => value - centre(from)[axis])
  // Just past the third row's centre is where the first row lands third.
  await drag(first, [0, between(first, third)[1] + 8])
  try {
    await waitFor(
      label(
        'Order: Install dependencies → Build the packages → Check out the branch → Run the tests → Open a pull request',
      ),
      'a drag reorders the list',
    )
  } catch (error) {
    screenshot('16-reorder-failed')
    throw error
  }
  screenshot('16-reordered')
  record('shared sortable list reorders by drag and exposes its pinned row as disabled')

  await withMotion(adb, () => exerciseSheet(drag))

  // The PATH editor lists /usr/local/bin twice. Rows are keyed by id, so
  // the last one moves alone, and removing the first leaves the moved one.
  await story('patterns-shared-showcase--reorder-path', 'Move /usr/bin, entry 3')
  const last = await waitFor(label('Move /usr/local/bin, entry 5'), 'last PATH handle')
  const fourth = await waitFor(label('Move /bin, entry 4'), 'fourth PATH handle')
  await drag(last, [0, between(last, fourth)[1] - 8])
  try {
    await waitFor(
      label('PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/usr/local/bin:/bin'),
      'a drag moves one of two rows with the same text',
    )
    await tap(label('Remove /usr/local/bin, entry 1'), 'remove the first PATH entry')
    await waitFor(
      label('PATH=/opt/homebrew/bin:/usr/bin:/usr/local/bin:/bin'),
      'removing a row keeps the moved duplicate',
    )
  } catch (error) {
    screenshot('17-path-failed')
    throw error
  }
  screenshot('17-path-edited')
  record('PATH editor moves and removes rows by id when two show the same text')

  // Twenty rows in a box that shows about five: the first can only become the
  // last if the box scrolls while the finger waits at its bottom edge.
  await story('patterns-shared-showcase--reorder-long', 'Move Task 1')
  const task = await waitFor(label('Move Task 1'), 'first backlog handle')
  const summary = await waitFor(label('First: Task 1, last: Task 20'), 'backlog summary')
  // The summary starts just under the box, so its top is past the edge.
  await drag(task, [0, summary.rect[1] - centre(task)[1]], 5000)
  try {
    await waitFor(label('First: Task 2, last: Task 1'), 'a drag at the edge scrolls to the end')
  } catch (error) {
    screenshot('18-scroll-failed')
    throw error
  }
  screenshot('18-scrolled')
  record('a row dragged to the edge of a ScrollView scrolls it and lands last')

  // Three to a line: the first tile to the middle of the second line.
  await story('patterns-shared-showcase--reorder-grid', 'Move Mail')
  const tile = await waitFor(label('Move Mail'), 'first tile')
  const fifth = await waitFor(label('Move Photos'), 'fifth tile')
  await drag(tile, between(tile, fifth))
  try {
    await waitFor(
      label('Order: Calendar, Notes, Files, Photos, Mail, Music, Maps, Weather'),
      'a tile dragged across and down lands in that slot',
    )
  } catch (error) {
    screenshot('19-grid-failed')
    throw error
  }
  screenshot('19-grid')
  record('a tile in a sortable grid is dragged in two directions')

  await story('patterns-shared-showcase--reorder-row', 'Move Tokyo')
  const city = await waitFor(label('Move Tokyo'), 'first city')
  const heading = await waitFor(label('Saved cities'), 'cities heading')
  const screen = parseNodes(latestXml)[0].rect
  // As far from the right as the heading is from the left: the box's edge.
  await drag(city, [screen[2] - heading.rect[0] - centre(city)[0], 0], 5000)
  try {
    await waitFor(
      label('First: Copenhagen, last: Tokyo'),
      'a horizontal list scrolls sideways to its end',
    )
  } catch (error) {
    screenshot('20-row-failed')
    throw error
  }
  screenshot('20-row')
  record('a horizontal list scrolls sideways during a drag')

  // Each column is a ScrollView of its own, and the last one is empty.
  await story('patterns-shared-showcase--reorder-board', 'Move Plan')
  const card = await waitFor(label('Move Plan'), 'first card')
  const write = await waitFor(label('Move Write'), 'first card of the second column')
  const test = await waitFor(label('Move Test'), 'second card of the second column')
  const row = between(write, test)[1]
  try {
    // A little above the second card: past the first one's middle.
    await drag(card, [between(card, write)[0], row - 8])
    await waitFor(label('Doing: Write, Plan, Test'), 'a card lands between two of another column')
    // As far again, and low in a column with nothing in it.
    const held = await waitFor(label('Move Write'), 'the card to take to the empty column')
    await drag(held, [between(card, write)[0], 2 * row])
    await waitFor(label('Done: Write'), 'an empty column takes a card')
    await waitFor(label('Doing: Plan, Test'), 'and the column it left closes up')
    await waitFor(label('To do: Draft, Review, Ship'), 'and so does the first')
  } catch (error) {
    screenshot('21-board-failed')
    throw error
  }
  screenshot('21-board')
  record('a card is dragged to another scrolling column and to an empty one')

  // The preview is hidden from the tree, so look for its colour under the
  // finger, where the row alone would be white and grey.
  await story('patterns-shared-showcase--reorder-preview', 'Move Prelude')
  const prelude = await waitFor(label('Move Prelude'), 'first track')
  const waltz = await waitFor(label('Move Waltz'), 'third track')
  let share = 0
  await drag(prelude, [80, between(prelude, waltz)[1] + 8], 400, ([x, y]) => {
    const { pixels } = imageRegion(screenshot('22-preview-held'), [x - 12, y - 12, x + 12, y + 12])
    const near = ([red, green, blue]) =>
      Math.abs(red - 0x4f) + Math.abs(green - 0x39) + Math.abs(blue - 0xf6) < 30
    share = pixels.filter(near).length / pixels.length
  })
  assert.ok(share > 0.3, `the preview is under the finger: ${share} of the pixels there`)
  await waitFor(label('Tracks: Nocturne, Waltz, Prelude, Finale'), 'the row lands where it waited')
  record('a preview follows the finger in place of the row')

  await story('patterns-shared-showcase--reorder-target', 'Move Invoice')
  const onto = async (item, target) => {
    const row = await waitFor(label(`Move ${item}`), `${item} row`)
    await drag(row, between(row, await waitFor(label(target), `${target} target`)), 400)
  }
  await onto('Invoice', 'Archive')
  await waitFor(label('Archived: Invoice'), 'a folder takes the row dropped on it')
  await onto('Minutes', 'Trash')
  await waitFor(label('Inbox: Newsletter, Receipt'), 'and a trash can the next')
  await waitFor(label('Archived: Invoice'), 'which the folder does not')
  screenshot('23-targets')
  record('rows are dropped on targets rather than between rows')

  const videoDriver = {
    story,
    waitFor: (text) => waitFor(label(text), `video control: ${text}`),
    waitStatus: async (accept, description) => {
      const node = await waitFor((node) => {
        const status = videoStatus(node.text || node['content-desc'])
        return status && accept(status)
      }, description)
      return videoStatus(node.text || node['content-desc'])
    },
    tap: (text) => tap(label(text), `video action: ${text}`),
    hasVideo: () => nodes().some(label(VIDEO_PROBE_LABEL)),
    capture: (name, node) => imageRegion(screenshot(name), node.rect),
    waitForImage,
    record,
  }
  await exerciseVideo(videoDriver, evidence)
  await exerciseVideoPoster(videoDriver, evidence)

  await exerciseAnnotatorDrag({
    story,
    waitFor,
    isText: label,
    swipe: async (from, to) => {
      const points = [...from, ...to].map((value) => String(Math.round(value)))
      adb('shell', 'input', 'swipe', ...points, '600')
      await pause(1_000)
    },
    screenshot,
    record,
  })

  await story('three-kumimono--assembly', '組物: timber bracket assembly')
  const canvas = await assembly('assembled')
  const assembled = await waitForImage(
    () => imageRegion(screenshot('06-assembled'), canvas.rect),
    (image) => image.colours >= 40,
    'assembled first frame',
  )
  assert.ok(assembled.colours >= 40, `GL surface appears blank: ${assembled.colours} colours`)
  await tap(label('分解'), 'disassemble')
  await assembly('disassembled')
  const disassembled = await waitForImage(
    () => imageRegion(screenshot('07-disassembled'), canvas.rect),
    (image) => image.colours >= 40 && changedFraction(assembled, image) >= 0.01,
    'disassembled frame',
  )
  const difference = changedFraction(assembled, disassembled)
  assert.ok(difference >= 0.01, `GL image did not change: ${difference}`)
  await tap(label('組み立て'), 'assemble')
  await assembly('assembled')
  const reassembled = await waitForImage(
    () => imageRegion(screenshot('08-reassembled'), canvas.rect),
    (image) => image.colours >= 40 && changedFraction(disassembled, image) >= 0.01,
    'reassembled frame',
  )
  const reverseDifference = changedFraction(disassembled, reassembled)
  assert.ok(
    reverseDifference >= 0.01,
    `reverse GL animation did not change image: ${reverseDifference}`,
  )
  record('Expo GL renders and animates the actual scene', {
    colours: assembled.colours,
    changedFraction: difference,
    reverseChangedFraction: reverseDifference,
  })

  const originalPid = adb('shell', 'pidof', app).toString().trim()
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME')
  await pause(1_000)
  // Resume the activity without selecting the story again: a deep link could
  // recreate it and hide a broken existing GL context behind a fresh mount.
  adb('shell', 'am', 'start', '-W', '-n', `${app}/.MainActivity`)
  const resumedCanvas = await assembly('assembled')
  assert.equal(
    adb('shell', 'pidof', app).toString().trim(),
    originalPid,
    'resume replaced the app process',
  )
  const resumed = await waitForImage(
    () => imageRegion(screenshot('09-resumed'), resumedCanvas.rect),
    (image) => image.colours >= 40,
    'resumed frame',
  )
  assert.ok(resumed.colours >= 40, 'GL surface blank after resume')
  await tap(label('分解'), 'disassemble after resume')
  await assembly('disassembled')
  const resumedChanged = await waitForImage(
    () => imageRegion(screenshot('10-resumed-disassembled'), resumedCanvas.rect),
    (image) => image.colours >= 40 && changedFraction(resumed, image) >= 0.01,
    'disassembled frame after resume',
  )
  assert.ok(changedFraction(resumed, resumedChanged) >= 0.01, 'GL animation stopped after resume')
  record('background/resume preserves interactive rendering')

  await story('primitives-shared-showcase--buttons', 'Add one')
  await tap(label('Add one'), 'counter after GL unmount')
  await waitFor(label('Pressed 1 times'), 'counter after GL unmount works')
  screenshot('11-after-gpu')
  assert.ok(adb('shell', 'pidof', app).toString().trim(), 'showcase process exited')
  record('switching away from GPU story keeps the app usable')
  // Explicit stress coverage after the unchanged full interaction sequence.
  // A failed mount/assertion aborts immediately: later rounds cannot rescue it.
  for (let round = 2; round <= evidence.canvasRounds; round++) {
    evidence.currentCanvasRound = round
    const prefix = `round-${round}`
    await story('three-kumimono--assembly', '組物: timber bracket assembly')
    const bounds = await assembly('assembled')
    const before = await waitForImage(
      () => imageRegion(screenshot(`${prefix}-assembled`), bounds.rect),
      (image) => image.colours >= 40,
      `${prefix} initial frame`,
    )
    await tap(label('分解'), `${prefix} disassemble`)
    await assembly('disassembled')
    const after = await waitForImage(
      () => imageRegion(screenshot(`${prefix}-disassembled`), bounds.rect),
      (image) => image.colours >= 40 && changedFraction(before, image) >= 0.01,
      `${prefix} disassembled frame`,
    )
    await tap(label('組み立て'), `${prefix} reassemble`)
    await assembly('assembled')
    const restored = await waitForImage(
      () => imageRegion(screenshot(`${prefix}-reassembled`), bounds.rect),
      (image) => image.colours >= 40 && changedFraction(after, image) >= 0.01,
      `${prefix} reassembled frame`,
    )
    await story('primitives-shared-showcase--buttons', 'Add one')
    await waitFor(label('Pressed 0 times'), `${prefix} new counter after GPU unmount`)
    await tap(label('Add one'), `${prefix} counter after GPU unmount`)
    await waitFor(label('Pressed 1 times'), `${prefix} counter responds after GPU unmount`)
    record('repeated Canvas mount, both animation directions and usable unmount', {
      round,
      colours: before.colours,
      changedFraction: changedFraction(before, after),
      reverseChangedFraction: changedFraction(after, restored),
    })
  }
}

try {
  evidence.android = adb('shell', 'getprop', 'ro.build.version.release').toString().trim()
  // Preserve cold-boot failures before the normal driver clears logcat.
  collectSystemState('before-app')
  await prepareAndroid(
    {
      read: (args) => adb(...args),
      install: (timeout) =>
        execFileSync(
          'adb',
          ['install', '-r', resolve(root, 'android/app/build/outputs/apk/release/app-release.apk')],
          { timeout, maxBuffer: 16 * 1024 * 1024 },
        ),
    },
    evidence,
  )
  adb('logcat', '-c')
  adb('shell', 'am', 'force-stop', app)
  if (evidence.scenario === 'audio-output' || evidence.scenario === 'audio-settings') {
    assert.equal(process.env.QEMU_AUDIO_DRV, 'wav', 'audio output needs the QEMU WAV backend')
    assert.ok(process.env.QEMU_WAV_PATH, 'missing QEMU output path')
    adb('shell', 'settings', 'put', 'system', 'sound_effects_enabled', '0')
    evidence.audioVolume = {
      requestedMusicIndex: 15,
      // A requested volume is not an observed gain. Retain Android's response
      // (including --get or command errors) alongside the independently captured PCM.
      response: adb(
        'shell',
        'cmd',
        'media_session',
        'volume',
        '--stream',
        '3',
        '--set',
        '15',
        '--get',
      ).toString(),
    }
    const exerciseOutput =
      evidence.scenario === 'audio-settings' ? exerciseAudioSettingsOutput : exerciseAudioOutput
    await exerciseOutput(
      {
        story,
        waitFor: (value) => waitFor(label(value), value),
        tap: (value) => tap(label(value), value),
        record,
      },
      evidence,
      process.env.QEMU_WAV_PATH,
      output,
    )
  } else if (evidence.scenario === 'svg-filters') {
    evidence.sceneSourceSha256 = createHash('sha256')
      .update(readFileSync(resolve(root, '../showcase/src/svg-filter-scene.tsx')))
      .digest('hex')
    evidence.svgPeerVersion = JSON.parse(
      readFileSync(resolve(root, 'package.json'), 'utf8'),
    ).dependencies['react-native-svg']
    await exerciseSvgFilters(
      {
        story,
        waitFor: (value) => waitFor(label(value), value),
        tap: (value) => tap(label(value), value),
        screenshot,
        waitForImage,
        record,
      },
      evidence,
    )
  } else if (evidence.scenario === 'drag-start') {
    await story(DRAG_STORY, 'Move Task 1')
    const swipe = (x, from, to, duration) =>
      adb('shell', 'input', 'swipe', ...[x, from, x, to, duration].map(String))
    const density = Number(/(\d+)\s*$/.exec(adb('shell', 'wm', 'density').toString())[1]) / 160
    evidence.dragStart = await measureDragStart({
      density,
      swipe: async (...args) => {
        swipe(...args)
        // A fling or the dropped row settling.
        await pause(700)
      },
      read: () => readBacklog(nodes()),
      // Back to the top, by the row's text so that no handle is touched.
      reset: async () => {
        let list = readBacklog(nodes())
        for (let n = 0; n < 8 && !atTop(list); n++) {
          const x = list.handles[0].rect[2] + Math.round(60 * density)
          const top = list.handles[0].rect[3]
          swipe(x, top, top + Math.round(150 * density), 80)
          await pause(1200)
          list = readBacklog(nodes())
        }
        return list
      },
      log: (line) => console.log(line),
    })
    screenshot('drag-start')
    record('counted how often a moving finger starts a drag', { results: evidence.dragStart })
  } else if (evidence.scenario === 'ui-docs') {
    evidence.uiDocs = await exerciseUiDocs(
      {
        // Check the transport independently of a story's markers or renderer.
        // A partial docs walk on a disconnected emulator must not pass CI.
        assertAvailable: () => adb('shell', 'true'),
        open: (id) =>
          adb(
            'shell',
            'am',
            'start',
            '-W',
            '-a',
            'android.intent.action.VIEW',
            '-d',
            `hozo-showcase://storybook?STORYBOOK_STORY_ID=${id}`,
            app,
          ),
        waitForEither: async (labels, timeout) => {
          await waitFor(
            (candidate) => labels.some((value) => matchLabel(candidate, value)),
            labels.join(' or '),
            timeout,
          )
          // The tree the wait just matched, searched in the walk's order.
          const tree = parseNodes(latestXml)
          return labels.find((value) => tree.some((node) => matchLabel(node, value)))
        },
        // Fonts, images and the first layout pass, which the marker can
        // precede by a frame or two.
        settle: () => pause(1500),
        logs: () => adb('logcat', '-d', '-s', 'ReactNativeJS:*').toString(),
        capture: (name) =>
          writeFileSync(resolve(output, `${name}.png`), adb('exec-out', 'screencap', '-p')),
        // Locked rather than left to the accelerometer, which an emulator does
        // not have in any useful sense. Pixel 6's camera cut-out is then on
        // the left.
        rotate: async (landscape) => {
          adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0')
          adb('shell', 'settings', 'put', 'system', 'user_rotation', landscape ? '1' : '0')
          await pause(2000)
        },
      },
      output,
      {
        states: UI_STATE_SCENES,
        overlays: UI_OVERLAY_SCENES,
        failures: UI_FAILURE_SCENES,
        packages: PACKAGE_SCENES,
        landscape: UI_LANDSCAPE_OVERLAY_SCENES,
      },
    )
    const openDoc = (page) =>
      adb(
        'shell',
        'am',
        'start',
        '-W',
        '-a',
        'android.intent.action.VIEW',
        '-d',
        `hozo-showcase://storybook?STORYBOOK_STORY_ID=${uiDocStoryId(page)}`,
        app,
      )
    // After the walk, so a failure here still leaves every picture.
    evidence.accordion = await withMotion(adb, () =>
      exerciseAccordion({
        open: () => openDoc('accordion'),
        waitFor: (value) => waitFor(label(value), value),
        tap: (value) => tap(label(value), value),
        // Then one tree that could be read, which `find` looks through.
        settle: async () => {
          await pause(1500)
          await waitFor(() => true, 'a readable screen')
        },
        find: (value) => parseNodes(latestXml).find(label(value)),
        capture: screenshot,
      }),
    )
    record('opened and closed accordion panels')
    await exerciseCombobox({
      open: () => openDoc('combobox'),
      waitFor: (value) => waitFor(label(value), value),
      tap: (value) => tap(label(value), value),
      type: (text) => adb('shell', 'input', 'text', text),
      find: (value) => parseNodes(latestXml).find(label(value)),
      capture: screenshot,
    })
    record('opened a combobox by touch')
  } else {
    await fullShowcase()
  }
  evidence.passed = true
} catch (error) {
  evidence.error = error.stack
  evidence.blockingSystemDialog = error.blockingDialog
  // Collect once on failure even in a functional run; startup/package checks
  // cannot prove that System UI remains responsive after cold installation.
  collectSystemState('failure-system', true)
  try {
    screenshot('failure')
  } catch {
    /* Preserve the original failure. */
  }
  throw error
} finally {
  writeFileSync(resolve(output, 'evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`)
  try {
    writeFileSync(resolve(output, 'logcat.txt'), adb('logcat', '-d'))
  } catch {
    /* Device may have stopped. */
  }
}
