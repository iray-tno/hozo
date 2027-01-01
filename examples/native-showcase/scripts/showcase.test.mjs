import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCompiler } from '../../../packages/compiler/src/index.ts'
import { hozoAuthoredEdges } from '../../../packages/engine/src/authored-edges.ts'
import * as gapStyles from '../../../packages/engine/src/generated/gap-styles.ts'
import { transformHozoSource } from '../../../packages/metro/src/transform.ts'
import { looseText, textLeaves } from './text-leaves.mjs'
import { videoStatus } from './video-evidence.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)

function compiledVideoProbe(hooks = {}) {
  const react = require('react')
  const { transformSync } = require('esbuild')
  const file = path.join(root, '../showcase/src/video-probe.tsx')
  const source = transformHozoSource(readFileSync(file, 'utf8'), file)
  const { code } = transformSync(source, { loader: 'tsx', format: 'cjs', jsx: 'automatic' })
  const module = { exports: {} }
  new Function('require', 'module', code)((name) => {
    if (name === 'react') return { ...react, ...hooks }
    if (name === 'react/jsx-runtime') return require(name)
    if (name === 'react-native')
      return {
        View: 'NativeView',
        Text: 'NativeText',
        Pressable: 'NativePressable',
        StyleSheet: { create: (styles) => styles },
      }
    if (name === '@hozo/media') return { Video: 'Video' }
    if (name === '@hozo/core/generated/inherited-leaves') return textLeaves('NativeText')
    if (name === '@hozo/core/generated/text-run') return looseText
    throw new Error(`Unexpected Video probe dependency: ${name}`)
  }, module)
  return module.exports
}

const probeStatus = (changes = {}) => ({
  src: 'fixture.mp4',
  status: 'ready',
  playing: false,
  buffering: false,
  currentTime: 0,
  duration: 4.01,
  error: null,
  ...changes,
})

test('compiled probe callback retains a real playback advance without keeping the AX tree busy', () => {
  const react = require('react')
  let displayed = null
  let updates = 0
  const { VideoPlaybackProbe } = compiledVideoProbe({
    useRef: () => ({ current: null }),
    useState: (initial) =>
      initial === true
        ? [true, () => {}]
        : [
            displayed,
            (update) => {
              const next = typeof update === 'function' ? update(displayed) : update
              if (displayed !== next) updates++
              displayed = next
            },
          ],
  })
  const tree = VideoPlaybackProbe({ src: 'fixture.mp4' })
  const viewport = react.Children.toArray(tree.props.children).find(
    (node) => node.props.children?.type === 'Video',
  )
  const notify = viewport.props.children.props.onStatusChange
  notify(probeStatus())
  updates = 0
  notify(probeStatus({ playing: true }))
  notify(probeStatus({ playing: true, currentTime: 0.25 }))
  notify(probeStatus({ playing: true, currentTime: 0.250001 }))
  notify(probeStatus({ playing: true, currentTime: 0.254999 }))
  assert.equal(displayed.currentTime, 0, 'playing alone or time=0.25 cannot prove advance')
  const firstAdvance = probeStatus({ playing: true, currentTime: 0.5 })
  notify(firstAdvance)
  // Realistic quarter-second callbacks, including looping back to zero.
  for (let tick = 3; tick <= 32; tick++) {
    notify(probeStatus({ playing: true, currentTime: (tick % 16) / 4 }))
  }
  assert.equal(displayed, firstAdvance)
  assert.equal(updates, 2, 'only playing and the first measured advance change the display')
  notify(probeStatus({ currentTime: 3.25 }))
  assert.equal(displayed.currentTime, 3.25, 'pause must use the fresh decoder time')
  notify(probeStatus({ currentTime: 3.5 }))
  assert.equal(displayed.currentTime, 3.5, 'unexpected paused drift must remain detectable')
  notify(probeStatus({ currentTime: 2 }))
  assert.equal(displayed.currentTime, 2, 'paused seek must remain observable')
})

test('fractional iOS ticks remain observable until the rendered status proves playback advance', () => {
  const react = require('react')
  let displayed = null
  const { nextVideoProbeStatus, VideoPlaybackProbe } = compiledVideoProbe({
    useRef: () => ({ current: null }),
    useState: (initial) => [initial === true ? true : displayed, () => {}],
  })
  function readStatus() {
    const tree = VideoPlaybackProbe({ src: 'fixture.mp4' })
    const label = react.Children.toArray(tree.props.children).find(
      (node) =>
        typeof node.props.children === 'string' && node.props.children.startsWith('Video probe:'),
    )
    return videoStatus(label.props.children)
  }
  // Run 38095325674's iOS AX tree was stuck at ready/playing/time=0.25.
  // Replay both a separate playing event and one that already includes a tick.
  for (const playingTime of [0, 0.250001]) {
    displayed = probeStatus()
    displayed = nextVideoProbeStatus(
      displayed,
      probeStatus({ playing: true, currentTime: playingTime }),
    )
    displayed = nextVideoProbeStatus(
      displayed,
      probeStatus({ playing: true, currentTime: 0.254999 }),
    )
    assert.ok(readStatus().time <= 0.25, 'rounded 0.25 must not be claimed as advancement')
    displayed = nextVideoProbeStatus(
      displayed,
      probeStatus({ playing: true, currentTime: 0.500001 }),
    )
    assert.equal(readStatus().playing, true)
    assert.equal(readStatus().time, 0.5, 'a later real tick must replace the unreadable advance')
    const latched = displayed
    displayed = nextVideoProbeStatus(
      displayed,
      probeStatus({ playing: true, currentTime: 0.750001 }),
    )
    assert.equal(displayed, latched, 'once visibly advanced, the tree can remain idle')
    displayed = nextVideoProbeStatus(displayed, probeStatus({ currentTime: 1.250001 }))
    assert.equal(readStatus().playing, false)
    assert.equal(readStatus().time, 1.25, 'pause still displays the fresh time')
  }
})

test('probe clock coalescing preserves source, lifecycle, buffering, duration and error transitions', () => {
  const { nextVideoProbeStatus } = compiledVideoProbe()
  const previous = probeStatus({ playing: true, currentTime: 0.5 })
  for (const change of [
    { src: 'other.mp4' },
    { status: 'loading' },
    { status: 'ended' },
    { playing: false },
    { buffering: true },
    { duration: null },
    { status: 'error', error: { src: 'fixture.mp4', operation: 'play', message: 'failed' } },
  ]) {
    const next = { ...previous, ...change }
    assert.equal(nextVideoProbeStatus(previous, next), next)
  }
  const failed = {
    ...previous,
    error: { src: 'fixture.mp4', operation: 'seek', message: 'failed' },
  }
  assert.equal(nextVideoProbeStatus(failed, previous), previous, 'error recovery is observable')
  assert.equal(nextVideoProbeStatus(null, previous), previous)
})

test('Video decoder probe keeps its Native media host and static control styles', () => {
  const file = path.join(root, '../showcase/src/video-probe.tsx')
  const output = transformHozoSource(readFileSync(file, 'utf8'), file)
  assert.match(output, /from ['"]@hozo\/media['"]/)
  assert.match(output, /<Video\b/)
  assert.doesNotMatch(output, /<video\b|resolveClassName/)
  assert.ok(output.includes('Local video pixel probe'))
  assert.ok(output.includes('setStatus'))
  assert.doesNotMatch(output, /setInterval|setTimeout|Date\.now/)
  const host = readFileSync(path.join(root, 'src/Video.stories.tsx'), 'utf8')
  assert.match(host, /PlaybackEvidence: Story = \{ args: \{ probe: true \} \}/)
  assert.match(
    host,
    /accessible\s+accessibilityRole="image"\s+accessibilityLabel="Local video pixel probe"/,
  )
  assert.match(host, /Viewport=\{NativeVideoViewport\}/)
})

test('compiled Video removal and remount buttons render their dynamic label inside Native Text', () => {
  const react = require('react')
  const { transformSync } = require('esbuild')
  const file = path.join(root, '../showcase/src/video-probe.tsx')
  const source = transformHozoSource(readFileSync(file, 'utf8'), file)
  const { code } = transformSync(source, { loader: 'tsx', format: 'cjs', jsx: 'automatic' })
  for (const mounted of [true, false]) {
    const module = { exports: {} }
    new Function('require', 'module', code)((name) => {
      if (name === 'react')
        return {
          ...react,
          useRef: () => ({ current: null }),
          useState: (initial) => [initial === true ? mounted : initial, () => {}],
        }
      if (name === 'react/jsx-runtime') return require(name)
      if (name === 'react-native')
        return {
          View: 'NativeView',
          Text: 'NativeText',
          Pressable: 'NativePressable',
          StyleSheet: { create: (styles) => styles },
        }
      if (name === '@hozo/media') return { Video: 'Video' }
      if (name === '@hozo/core/generated/inherited-leaves') return textLeaves('NativeText')
      if (name === '@hozo/core/generated/text-run') return looseText
      throw new Error(`Unexpected Video probe dependency: ${name}`)
    }, module)
    const tree = module.exports.VideoPlaybackProbe({ src: 'fixture.mp4' })
    const controls = react.Children.toArray(tree.props.children).at(-1)
    const toggle = react.Children.toArray(controls.props.children).at(-1)
    assert.equal(toggle.type, 'NativePressable')
    assert.equal(toggle.props.children.type, 'NativeText')
    assert.equal(toggle.props.children.props.children, mounted ? 'Remove probe' : 'Mount probe')
    assert.equal(toggle.props.children.props.style.color, '#fff')
    assert.equal(toggle.props.children.props.style.fontSize, 16)
  }
})

test('shared Video retains the media host while its control variants compile statically for Native', () => {
  const file = path.join(root, '../showcase/src/video.tsx')
  const output = transformHozoSource(readFileSync(file, 'utf8'), file)
  assert.match(output, /from ['"]@hozo\/media['"]/, 'media stays a platform component')
  assert.match(output, /<Video\b/, 'the Native player must not become an HTML video')
  assert.match(output, /<VideoControls\b/, 'the companion remains a Native media component')
  assert.match(output, /controls=\{!customControls\}/)
  assert.match(output, /<VideoControls[^>]+player=\{video\}[^>]+status=\{status\}/)
  assert.doesNotMatch(
    output,
    /<video\b|resolveClassName/,
    'no DOM tag or dynamic control-style fallback',
  )
  assert.ok(output.includes('Moving square, silent video'))
  for (const story of ['src/Video.stories.tsx', '../storybook-demo/src/Video.stories.tsx']) {
    const source = readFileSync(path.join(root, story), 'utf8')
    assert.match(source, /CustomControls: Story = \{ args: \{ customControls: true \} \}/)
  }
})

test('shared captions retain the independent media companion on both showcase hosts', () => {
  const file = path.join(root, '../showcase/src/video.tsx')
  const output = transformHozoSource(readFileSync(file, 'utf8'), file)
  assert.match(output, /from ['"]@hozo\/media\/captions['"]/)
  assert.match(output, /<MediaCaptions\b/)
  assert.match(output, /status=\{visible \? status : null\}/)
  assert.match(output, /enabled=\{captionId !== null\}/)
  assert.match(output, /cues=\{captionId === 'ja' \? japaneseSquareCues : squareCues\}/)
  assert.match(output, /<MediaCaptionSelector\b/)
  assert.match(output, /options=\{squareCaptionOptions\}/)
  assert.match(output, /value=\{captionId\}/)
  assert.match(output, /onValueChange=\{setCaptionId\}/)
  assert.doesNotMatch(output, /resolveClassName|<div\b|expo-video/)
  const fixture = readFileSync(path.join(root, '../showcase/src/video-captions.ts'), 'utf8')
  assert.match(fixture, /from ['"]@hozo\/media\/webvtt['"]/)
  assert.match(fixture, /squareCues = parsePlainTextWebVTT\(squareWebVTT\)/)
  assert.match(fixture, /japaneseSquareCues = parsePlainTextWebVTT/)
  assert.match(fixture, /id: 'en', label: 'English'/)
  assert.match(fixture, /id: 'ja', label: '日本語'/)
  for (const story of ['src/Video.stories.tsx', '../storybook-demo/src/Video.stories.tsx']) {
    const source = readFileSync(path.join(root, story), 'utf8')
    assert.match(source, /export const TimedCaptions/)
    assert.match(source, /args: \{ customControls: true, captions: true \}/)
  }
})

test('both showcase hosts resolve their own poster asset and retain the shared Video prop on Native', () => {
  const file = path.join(root, '../showcase/src/video.tsx')
  const output = transformHozoSource(readFileSync(file, 'utf8'), file)
  assert.match(output, /poster=\{poster\}/)
  for (const story of ['src/Video.stories.tsx', '../storybook-demo/src/Video.stories.tsx']) {
    const source = readFileSync(path.join(root, story), 'utf8')
    assert.match(source, /hozo-video-poster\.png/)
    assert.match(source, /export const Poster:/)
  }
  const native = readFileSync(path.join(root, 'src/Video.stories.tsx'), 'utf8')
  assert.match(native, /PosterEvidence: Story = \{ args: \{ probe: true, poster: true \} \}/)
  assert.match(native, /poster=\{posterSrc\}/)
})

test('shared Audio retains its independent media entry; both hosts use the same owned fixture and disable recording', () => {
  const file = path.join(root, '../showcase/src/audio.tsx')
  const output = transformHozoSource(readFileSync(file, 'utf8'), file)
  assert.match(output, /from ['"]@hozo\/media\/audio['"]/)
  assert.match(output, /<Audio\b/)
  assert.match(output, /volume=\{volume\}/)
  assert.match(output, /setVolume/)
  assert.match(output, /Requested player volume:/)
  assert.doesNotMatch(output, /<audio\b|resolveClassName|expo-audio/)
  for (const story of ['src/Audio.stories.tsx', '../storybook-demo/src/Audio.stories.tsx']) {
    const source = readFileSync(path.join(root, story), 'utf8')
    assert.match(source, /AudioDemo/)
    assert.match(source, /hozo-audio\.wav/)
    assert.match(source, /Media\/Audio/)
  }
  const config = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).expo
  const audio = config.plugins.find(([name]) => name === 'expo-audio')[1]
  assert.deepEqual(audio, {
    microphonePermission: false,
    recordAudioAndroid: false,
    enableBackgroundPlayback: false,
    enableBackgroundRecording: false,
  })
})

test('shared seek presentation preserves portable Slider styles and source-bound bindings on Native', () => {
  const file = path.join(root, '../showcase/src/media-seek.tsx')
  const output = transformHozoSource(readFileSync(file, 'utf8'), file)
  assert.match(output, /from ['"]@hozo\/media\/seek['"]/)
  assert.match(output, /<Slider\b/)
  assert.match(output, /key=\{seek.key\}/)
  assert.match(output, /\.\.\.seek.slider/)
  assert.doesNotMatch(output, /<div\b|resolveClassName|fillClassName=/)
  assert.match(output, /backgroundColor: '#4f46e5'/)
  assert.match(output, /thumbStyle=/)
  assert.match(output, /fillStyle=/)
  for (const filename of ['video.tsx', 'audio.tsx']) {
    const source = readFileSync(path.join(root, '../showcase/src', filename), 'utf8')
    assert.match(source, /MediaSeekControl/)
  }
})

test('cold Native Storybook starts with a lightweight primitive, not implicit GPU work', () => {
  const { transformSync } = require('esbuild')
  const source = readFileSync(path.join(root, '.rnstorybook/index.tsx'), 'utf8')
  const { code } = transformSync(source, { loader: 'tsx', format: 'cjs' })
  const storage = { getItem() {}, setItem() {} }
  let options
  const view = {
    getStorybookUI(value) {
      options = value
      return 'Storybook'
    },
  }
  const module = { exports: {} }
  new Function('require', 'module', code)((name) => {
    if (name === '@react-native-async-storage/async-storage') return storage
    if (name === './storybook.requires') return { view }
    throw new Error(`Unexpected Storybook dependency: ${name}`)
  }, module)
  assert.equal(options.initialSelection, 'primitives-shared-showcase--buttons')
  assert.equal(options.storage.getItem, storage.getItem)
  assert.equal(module.exports.default, 'Storybook')
})

test('Native ThreeCanvas preserves GL host ancestry across responder/style updates', () => {
  const react = require('react')
  const { transformSync } = require('esbuild')
  const source = readFileSync(path.join(root, '../../packages/three/src/r3f-native.tsx'), 'utf8')
  const { code } = transformSync(source, { loader: 'tsx', format: 'cjs', jsx: 'automatic' })
  const native = {
    View: 'NativeView',
    Text: 'NativeText',
    Pressable: 'NativePressable',
    StyleSheet: { create: (styles) => styles, absoluteFill: { position: 'absolute' } },
  }
  const module = { exports: {} }
  const load = (name) => {
    if (name === 'react/jsx-runtime') return require(name)
    if (name === 'react-native') return native
    if (name === '@react-three/fiber/native') return { Canvas: 'FiberCanvas' }
    if (name === '@hozo/engine/navigation') return { useHozoNavigation: () => undefined }
    if (name === './r3f-accessibility.ts') return {}
    throw new Error(`Unexpected Native ThreeCanvas dependency: ${name}`)
  }
  new Function('require', 'module', code)(load, module)
  const child = react.createElement('Animation')
  const onCreated = () => {}
  // Even an untyped caller cannot opt back into context-destroying flattening.
  const tree = module.exports.ThreeCanvas({
    accessibilityLabel: 'Assembly',
    frameloop: 'demand',
    onCreated,
    collapsable: true,
    children: child,
  })
  assert.equal(tree.type, native.View)
  assert.equal(tree.props.collapsable, false)
  const host = tree.props.children[0]
  assert.equal(host.props.collapsable, false)
  const canvas = react.Children.toArray(host.props.children).find(
    (node) => node.type === 'FiberCanvas',
  )
  assert.ok(canvas)
  assert.equal(canvas.props.collapsable, false)
  assert.equal(canvas.props.frameloop, 'demand')
  assert.equal(canvas.props.onCreated, onCreated)
  assert.equal(canvas.props.children, child)
})

test('the actual Kumimono story uses the live lifecycle for both Canvas and Animation', () => {
  const react = require('react')
  const { transformSync } = require('esbuild')
  const file = path.join(root, 'src/Kumimono.stories.tsx')
  const source = transformHozoSource(readFileSync(file, 'utf8'), file)
  const { code } = transformSync(source, { loader: 'tsx', format: 'cjs', jsx: 'automatic' })
  for (const active of [false, true]) {
    const module = { exports: {} }
    const model = { scene: {}, camera: {} }
    let lifecycleReads = 0
    const rendererWrappers = []
    const events = []
    const load = (name) => {
      if (name === 'react')
        return {
          ...react,
          useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
          useRef: (current) => ({ current }),
          useCallback: (fn) => fn,
          useEffect: () => {},
        }
      if (name === 'react/jsx-runtime') return require(name)
      if (name === 'react-native')
        return {
          View: 'View',
          Text: 'Text',
          Pressable: 'Pressable',
          ScrollView: 'ScrollView',
          // Deliberately stale: the story must not bypass the live hook.
          AppState: { currentState: active ? 'background' : 'active' },
          StyleSheet: { create: (styles) => styles },
        }
      if (name === '@hozo/behaviors') return { useReducedMotion: () => false }
      if (name === '@hozo/core/generated/pressable') return { HozoPressable: 'Pressable' }
      if (name === '@hozo/example-three-kumimono')
        return { createKumimonoScene: () => model, configureKumimonoRenderer: () => {} }
      if (name === '@hozo/three/r3f-native') return { ThreeCanvas: 'ThreeCanvas' }
      if (name === '@react-three/fiber/native') return {}
      if (name === './kumimono-render-probe.ts')
        return { observeKumimonoRender: () => rendererWrappers.push('observe') }
      if (name === './kumimono-submission-probe.ts')
        return { paceKumimonoRender: () => rendererWrappers.push('pace') }
      if (name === './kumimono-context-probe.ts')
        return { inspectKumimonoContext: () => rendererWrappers.push('inspect') }
      if (name === './use-native-app-active.ts')
        return {
          useNativeAppActive: () => {
            lifecycleReads++
            return active
          },
        }
      if (name === '@hozo/core/generated/inherited-leaves') return textLeaves('Text')
      throw new Error(`Unexpected Kumimono dependency: ${name}`)
    }
    new Function('require', 'module', 'console', code)(load, module, {
      info: (_prefix, event) => events.push(JSON.parse(event)),
    })
    const children = react.Children.toArray(module.exports.default.component({}).props.children)
    const canvas = children.find((child) => child.type === 'ThreeCanvas')
    assert.ok(canvas)
    assert.equal(lifecycleReads, 1)
    assert.equal(canvas.props.frameloop, active ? 'demand' : 'never')
    assert.equal(canvas.props.children.props.active, active)
    assert.equal(canvas.props.scene, model.scene)
    canvas.props.onCreated({ gl: {} })
    assert.equal(events[0].phase, 'renderer-created')
    assert.equal(events[0].active, active)
    assert.equal(events[0].frameloop, canvas.props.frameloop)
    assert.deepEqual(rendererWrappers, ['observe'])
    rendererWrappers.length = 0
    const pacedElement = module.exports.AssemblyPaced.render()
    assert.equal(pacedElement.props.paceSubmissions, true)
    const pacedChildren = react.Children.toArray(
      pacedElement.type(pacedElement.props).props.children,
    )
    const pacedCanvas = pacedChildren.find((child) => child.type === 'ThreeCanvas')
    assert.equal(pacedCanvas.props.frameloop, canvas.props.frameloop)
    pacedCanvas.props.onCreated({ gl: {} })
    assert.deepEqual(rendererWrappers, ['observe', 'pace'])
    rendererWrappers.length = 0
    const profileElement = module.exports.AssemblyProfile.render()
    assert.equal(profileElement.props.inspectContext, true)
    assert.equal(profileElement.props.paceSubmissions, undefined)
    const profileCanvas = react.Children.toArray(
      profileElement.type(profileElement.props).props.children,
    ).find((child) => child.type === 'ThreeCanvas')
    assert.equal(profileCanvas.props.frameloop, canvas.props.frameloop)
    profileCanvas.props.onCreated({ gl: { getContext: () => ({}) } })
    assert.deepEqual(rendererWrappers, ['inspect', 'observe'])
  }
})

test('Native Dialog isolates its modal without combining descendant controls', () => {
  // Inspect actual rendered props with inert hooks/native hosts. This guards
  // wiring, not VoiceOver behavior; the simulator run verifies the AX tree.
  const react = require('react')
  const { transformSync } = require('esbuild')
  const source = readFileSync(
    path.join(root, '../../packages/patterns/src/dialog.native.tsx'),
    'utf8',
  )
  const { code } = transformSync(source, { loader: 'tsx', format: 'cjs', jsx: 'automatic' })
  const native = {
    Modal: 'NativeModal',
    View: 'NativeView',
    ScrollView: 'NativeScrollView',
    StyleSheet: {
      flatten: (style) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean)),
    },
  }
  const module = { exports: {} }
  const load = (name) => {
    if (name === 'react')
      return { ...react, useEffect: () => {}, useRef: (current) => ({ current }) }
    if (name === 'react/jsx-runtime') return require(name)
    if (name === 'react-native') return native
    if (name === './scroll-container.native.tsx') {
      const helper = { exports: {} }
      const { code } = transformSync(
        readFileSync(
          path.join(root, '../../packages/patterns/src/scroll-container.native.tsx'),
          'utf8',
        ),
        { loader: 'tsx', format: 'cjs', jsx: 'automatic' },
      )
      new Function('require', 'module', code)(load, helper)
      return helper.exports
    }
    if (name === './slot-facts.native.ts') {
      const helper = { exports: {} }
      const { code } = transformSync(
        readFileSync(path.join(root, '../../packages/patterns/src/slot-facts.native.ts'), 'utf8'),
        { loader: 'ts', format: 'cjs' },
      )
      new Function('require', 'module', code)(load, helper)
      return helper.exports
    }
    // A caller's string goes through the text wrapper with the dialog's text
    // classes (#1205); identity is enough for what this probe inspects.
    if (name === './text-style.native.ts') return { splitTextStyle: () => [{}, {}] }
    if (name === '@hozo/behaviors')
      return { shouldRestoreFocus: () => false, hozoTextChildren: (children) => children }
    if (name === '@hozo/behaviors/native')
      return { moveAccessibilityFocus: () => {}, PortalProvider: 'PortalProvider' }
    // Its `className`, resolved through the project's candidate map (#886).
    if (name === '@hozo/engine/project') return { hozoClasses: () => [] }
    // This source probe needs the real projection, not a no-op substitute.
    if (name === '@hozo/engine/generated/gap-styles') return gapStyles
    // No keyboard is up in this probe (#2957).
    if (name === './keyboard-room.native.ts')
      return { useKeyboardRoom: () => ({ onLayout: () => {}, room: 0, left: 0 }) }
    if (name === '@hozo/engine/generated/safe-area')
      return { useHozoProvidedSafeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }
    // The scrim blur's adapter (#1310); none is configured in this probe.
    if (name === '@hozo/engine') return { hozoBackdropFilterAdapter: () => undefined }
    throw new Error(`Unexpected Native Dialog dependency: ${name}`)
  }
  new Function('require', 'module', code)(load, module)
  const controls = ['Confirm save', 'Cancel changes'].map((label) =>
    react.createElement('NativeButton', { key: label, accessibilityLabel: label }),
  )
  const onClose = () => {}
  const author = Object.freeze([
    Object.freeze({ gap: 16 }),
    Object.freeze([false, Object.freeze({ rowGap: 6 })]),
  ])
  const modal = module.exports.Dialog({
    open: true,
    onClose,
    accessibilityLabel: 'Save workspace changes',
    testID: 'confirmation',
    children: controls,
    style: author,
  })
  assert.equal(modal.type, native.Modal)
  assert.equal(modal.props.visible, true)
  assert.equal(modal.props.onRequestClose, onClose)
  // What floats over the dialog is drawn in its own window, so the provider is
  // the Modal's only child.
  const inWindow = (element) => {
    assert.equal(element.props.children.type, 'PortalProvider')
    return element.props.children.props.children
  }
  const panelElement = inWindow(modal).props.children
  const panel = panelElement.type(panelElement.props)
  assert.equal(panel.type, native.View)
  assert.equal(panel.props.accessible, false)
  assert.equal(panel.props.accessibilityViewIsModal, true)
  assert.equal(panel.props.accessibilityLabel, 'Save workspace changes')
  assert.equal(panel.props.testID, 'confirmation')
  assert.equal(panel.props.children, controls)
  assert.deepEqual(native.StyleSheet.flatten(panel.props.style), { rowGap: 6, columnGap: 16 })
  const styled = module.exports.Dialog({
    open: true,
    onClose,
    accessibilityLabel: 'Save workspace changes',
    hozoScrollY: true,
    hozoBackdropStyle: { backgroundColor: 'black' },
    children: controls,
    style: author,
  })
  const frame = inWindow(styled)
  assert.equal(frame.type, native.View)
  assert.equal(frame.props.accessible, false)
  const owner = frame.props.children.type(frame.props.children.props)
  const scroll = owner.type(owner.props)
  assert.equal(scroll.type, native.ScrollView)
  assert.equal(scroll.props.accessible, false)
  assert.equal(scroll.props.accessibilityViewIsModal, true)
  assert.equal(scroll.props.children, controls)
  assert.deepEqual(scroll.props.contentContainerStyle, { rowGap: 6, columnGap: 16 })
  assert.equal(scroll.props.style.rowGap, undefined, 'gap belongs to content, not the viewport')
  assert.equal(scroll.props.style.columnGap, undefined)
  assert.equal(author[0].gap, 16, 'the original frozen author is untouched')
})

test('Storybook composes with the Hozo transformer and host singleton resolver', async () => {
  const config = await require('../metro.config.js')
  assert.equal(config.transformer.babelTransformerPath, require.resolve('@hozo/metro'))
  assert.equal(config.transformer.unstable_allowRequireContext, true)
  const context = {
    originModulePath: path.join(root, 'App.tsx'),
    resolveRequest: (_context, request) => ({ type: 'sourceFile', filePath: request }),
  }
  for (const platform of ['android', 'ios']) {
    const project = config.resolver.resolveRequest(context, '@hozo/engine/project', platform)
    assert.match(project.filePath, /\.hozo[/\\]candidates\.native\.js$/)
    for (const request of [
      'react',
      'react-native',
      'react-native-svg',
      '@react-three/fiber/native',
      'three',
    ]) {
      const resolved = config.resolver.resolveRequest(context, request, platform)
      assert.equal(resolved.filePath, require.resolve(request))
    }
  }
  // Keep candidate generation in this one test process. A second config
  // loader in another .test.mjs could race this writer under node --test.
  const generated = config.resolver.resolveRequest(context, '@hozo/engine/project', 'ios')
  const { code } = require('esbuild').transformSync(readFileSync(generated.filePath, 'utf8'), {
    format: 'cjs',
  })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', code)(
    (name) => {
      if (name === 'react-native') return { I18nManager: { isRTL: false } }
      // The theme pairs tokens, so the map asks which scheme is on. That leaf
      // reads it from React Native, which Node cannot load; this is light mode.
      if (name === '@hozo/core/generated/scheme-classes')
        return { hozoSchemeClasses: (light) => light }
      return require(name)
    },
    module,
    module.exports,
  )
  const metroRequire = createRequire(require.resolve('@hozo/metro'))
  const theme = await metroRequire('@hozo/tailwind').loadProjectTheme(root, {
    css: './src/index.css',
    warn: assert.fail,
  })
  const look = Object.assign({}, ...module.exports.hozoClasses('bg-hozo-accent'))
  assert.equal(
    look.backgroundColor,
    theme.colors.find((entry) => entry.token === 'hozo-accent').hex,
    'Metro must scan the UI package and resolve its actual themed candidates',
  )
  // The docs demos live in apps/landing; a class one hands a component as a
  // string resolves only if the scan read the demo (#1205). The classes are
  // read from the demo, not written here: this file is scanned too, and a
  // literal here would put them in the map whether or not the demo was read.
  const demo = readFileSync(
    path.join(root, '../../apps/landing/src/examples/ui/SkeletonDemo.tsx'),
    'utf8',
  )
  const bar = [...demo.matchAll(/<Skeleton className="([^"]+)"/g)].at(-1)?.[1]
  assert.ok(bar, 'the Skeleton demo must still pass its bar a string className')
  const drawn = Object.assign({}, ...module.exports.hozoClasses(bar))
  assert.ok(drawn.width > 0 && drawn.height > 0, `${bar} resolved to ${JSON.stringify(drawn)}`)
})

test('shared patterns keep platform-neutral bodies and lower their primitive children', () => {
  const file = path.join(root, '../showcase/src/patterns.tsx')
  const source = readFileSync(file, 'utf8')
  assert.doesNotMatch(
    source,
    /from ['"](?:react-native|@storybook\/[^'"]+)['"]|\b(?:window|document)\./,
  )
  const transformed = transformHozoSource(source, file)
  assert.ok(transformed)
  // A component's classes are resolved on the device, so only those stay.
  const classed = [...transformed.matchAll(/className=/gi)].map(
    ({ index }) => transformed.slice(0, index).match(/<([A-Z][\w.]*)(?![\s\S]*<[A-Z])/)?.[1],
  )
  assert.ok(classed.length > 0)
  for (const owner of classed) assert.match(owner, /^Sortable(?:List|Handle|Target)$/)
  assert.match(transformed, /restoreFocusTo=\{opener\}/)
  assert.match(transformed, /onCheckedChange=\{setNotifications\}/)
  assert.match(transformed, /onIndexChange=\{setSelected\}/)
  assert.match(transformed, /StyleSheet\.create/)
  for (const [, module] of transformed.matchAll(/from ['"](@hozo\/[^'"]+)['"]/g)) {
    assert.ok(
      createRequire(file).resolve(module),
      `shared source must declare generated dependency ${module}`,
    )
  }
})

test('shared bodies lower into Native styles, accessible controls and nested Text', () => {
  const file = path.join(root, '../showcase/src/index.tsx')
  const source = readFileSync(file, 'utf8')
  assert.doesNotMatch(
    source,
    /from ['"](?:react-native|@storybook\/[^'"]+)['"]|\b(?:window|document)\./,
  )
  const transformed = transformHozoSource(source, file)
  assert.ok(transformed)
  assert.doesNotMatch(
    transformed,
    /className=|from ['"]@hozo\/(?:primitives|typography)['"]|<(?:Button|Heading|Paragraph|Strong|Emphasis)\b/,
  )
  assert.match(transformed, /StyleSheet\.create/)
  assert.match(transformed, /accessibilityRole="header"/)
  assert.match(transformed, /accessibilityRole="button"/)
  assert.match(transformed, /accessibilityState=\{\{ disabled: Boolean\(disabled\) \}\}/)
  assert.match(transformed, /onChangeText=\{setName\}/)
  assert.match(transformed, /autoCorrect=\{false\}/)
  assert.match(transformed, /spellCheck=\{false\}/)
  assert.match(transformed, /fontStyle: 'italic'/)
  assert.match(transformed, /<Text[^>]+>strong text<\/Text>/)
  for (const [, module] of transformed.matchAll(/from ['"](@hozo\/[^'"]+)['"]/g)) {
    assert.ok(
      createRequire(file).resolve(module),
      `generated dependency ${module} must be installed beside its source package`,
    )
  }
})

test('the actual shared name field disables dictionary corrections without bypassing controlled input', () => {
  const react = require('react')
  const { transformSync } = require('esbuild')
  const file = path.join(root, '../showcase/src/index.tsx')
  const source = transformHozoSource(readFileSync(file, 'utf8'), file)
  const { code } = transformSync(source, { loader: 'tsx', format: 'cjs', jsx: 'automatic' })
  const module = { exports: {} }
  const states = ['', '']
  let stateIndex = 0
  const load = (name) => {
    if (name === 'react')
      return {
        ...react,
        useState: () => {
          const index = stateIndex++
          return [
            states[index],
            (value) => {
              states[index] = value
            },
          ]
        },
      }
    if (name === 'react/jsx-runtime') return require(name)
    if (name === 'react-native')
      return {
        View: 'View',
        Text: 'Text',
        TextInput: 'TextInput',
        Pressable: 'Pressable',
        StyleSheet: { create: (styles) => styles },
        I18nManager: { isRTL: false, doLeftAndRightSwapInRTL: true },
      }
    if (name === '@hozo/core/generated/pressable') return { HozoPressable: 'Pressable' }
    if (name === '@hozo/core/generated/text-input') return { HozoTextInput: 'TextInput' }
    if (name === '@hozo/core/generated/authored-edges') return { hozoAuthoredEdges }
    if (name === './patterns.tsx') return {}
    if (name === './icons.tsx') return {}
    if (name === './presence.tsx') return {}
    if (name === './ui-states.tsx') return {}
    if (name === './svg-filters.tsx') return {}
    if (name === './video.tsx') return {}
    if (name === './audio.tsx') return {}
    if (name === './audio-probe.tsx') return {}
    if (name === './audio-settings-probe.tsx') return {}
    if (name === './video-probe.tsx') return {}
    if (name === '@hozo/core/generated/inherited-leaves') return textLeaves('Text')
    throw new Error(`Unexpected form dependency: ${name}`)
  }
  new Function('require', 'module', code)(load, module)
  const render = () => {
    stateIndex = 0
    return react.Children.toArray(module.exports.FormDemo().props.children)
  }
  const input = render().find((child) => child.type === 'TextInput')
  assert.ok(input)
  assert.equal(input.props.autoCorrect, false)
  assert.equal(input.props.spellCheck, false)
  assert.equal(input.props.value, '')
  input.props.onChangeText('Hozo')
  const updated = render()
  assert.equal(updated.find((child) => child.type === 'TextInput').props.value, 'Hozo')
  const save = updated.find((child) => child.props.accessibilityRole === 'button')
  assert.ok(save)
  save.props.onPress()
  assert.equal(states[1], 'Hozo')
})

test('the shared filter graph lowers all ten backed exports into the optional SVG owner', () => {
  const file = path.join(root, '../showcase/src/svg-filter-scene.tsx')
  const source = readFileSync(file, 'utf8')
  assert.doesNotMatch(
    source,
    /from ['"](?:react-native|@storybook\/[^'"]+)['"]|\b(?:window|document)\./,
  )
  const output = transformHozoSource(source, file)
  assert.ok(output)
  const imports = /import \{([^}]+)\} from '@hozo\/svg'/.exec(output)?.[1]
  assert.ok(imports)
  for (const name of [
    'Filter',
    'FeColorMatrix',
    'FeGaussianBlur',
    'FeDropShadow',
    'FeOffset',
    'FeFlood',
    'FeComposite',
    'FeMerge',
    'FeMergeNode',
    'FeBlend',
  ]) {
    assert.ok(
      imports.split(',').some((value) => value.trim() === name),
      `missing Native ${name}`,
    )
  }
  assert.match(output, /filter=\{enabled \? `url\(#\$\{id\}\)` : undefined\}/)
  assert.match(output, /<FeMergeNode in="shadow"/)
  assert.match(output, /<FeMergeNode in="SourceGraphic"/)
  assert.match(output, /<Svg role="img" accessibilityLabel=/)
  assert.match(output, /accessibilityLabel=\{SVG_FILTER_LABELS\[kind\]\}/)
  assert.doesNotMatch(output, /<Svg\./)
  assert.ok(createRequire(file).resolve('@hozo/svg'))
  const demoFile = path.join(root, '../showcase/src/svg-filters.tsx')
  const demo = transformHozoSource(readFileSync(demoFile, 'utf8'), demoFile)
  assert.ok(demo)
  assert.doesNotMatch(demo, /className=|<(?:Button|Heading)\b/)
  assert.match(demo, /idPrefix=\{idPrefix\}/)
  assert.match(demo, /useId\(\)/)
})

test('filter pixel stories use the real shared graph and keep measurable bounds through lowering', () => {
  const file = path.join(root, 'src/SvgFilterPixels.stories.tsx')
  const source = readFileSync(file, 'utf8')
  const output = transformHozoSource(source, file)
  assert.ok(output)
  assert.match(output, /from ['"]@hozo\/example-showcase\/svg-filter-scene['"]/)
  assert.match(output, /<SvgFilterScene kind=\{kind\} enabled=\{enabled\}/)
  assert.doesNotMatch(output, /from ['"]@hozo\/primitives['"]|<Button\b|<Svg\./)
  for (const kind of ['color', 'blur', 'shadow', 'composition', 'blend']) {
    assert.ok(source.includes(`kind: '${kind}'`))
  }
  assert.ok(createRequire(file).resolve('@hozo/example-showcase/svg-filter-scene'))
  const react = require('react')
  const { code } = require('esbuild').transformSync(output, {
    loader: 'tsx',
    format: 'cjs',
    jsx: 'automatic',
  })
  let enabled = false
  const module = { exports: {} }
  new Function('require', 'module', code)((name) => {
    if (name === 'react')
      return {
        ...react,
        useState: () => [
          enabled,
          (value) => {
            enabled = value
          },
        ],
      }
    if (name === 'react/jsx-runtime') return require(name)
    if (name === 'react-native')
      return { View: 'NativeView', Text: 'NativeText', Pressable: 'NativePressable' }
    if (name === '@hozo/example-showcase/svg-filter-scene') return { SvgFilterScene: 'SharedGraph' }
    if (name === '@hozo/core/generated/inherited-leaves') return textLeaves('NativeText')
    throw new Error(`Unexpected SVG fixture dependency: ${name}`)
  }, module)
  const component = module.exports.default.component
  for (const state of [false, true]) {
    const children = react.Children.toArray(component({ kind: 'composition' }).props.children)
    const region = children.find((child) => child.props.accessibilityLabel === 'SVG pixel scene')
    assert.ok(region)
    assert.deepEqual(region.props.style, { width: 96, height: 96 })
    assert.equal(region.props.accessible, true)
    assert.equal(region.props.role, 'img')
    assert.equal(region.props.collapsable, false)
    assert.equal(region.props.children.type, 'SharedGraph')
    assert.equal(region.props.children.props.kind, 'composition')
    assert.equal(region.props.children.props.enabled, state)
    const button = children.find((child) => child.props.accessibilityRole === 'button')
    assert.equal(button.props.children.props.children, state ? 'Turn filter off' : 'Turn filter on')
    button.props.onPress()
    assert.equal(enabled, !state)
  }
})

test('compiled Web autocorrection evaluates dynamic values once and keeps the platform default', () => {
  const { transformSync } = require('esbuild')
  const { renderToStaticMarkup } = require('react-dom/server')
  const compiler = createCompiler()
  for (const multiline of [false, true]) {
    const source = `import { TextInput } from '@hozo/primitives'
const field = <TextInput accessibilityLabel="Name" ${multiline ? 'multiline' : ''}
  autoCorrect={getCorrection()} />`
    const [web] = compiler.compile(source)
    const [native] = compiler.compileNative(source)
    assert.match(native.jsx, /autoCorrect=\{getCorrection\(\)\}/)
    assert.equal(native.jsx.match(/getCorrection\(\)/g).length, 1)
    const { code } = transformSync(`module.exports = (getCorrection) => (${web.jsx})`, {
      loader: 'jsx',
      format: 'cjs',
      jsx: 'automatic',
    })
    const module = { exports: {} }
    new Function('require', 'module', code)((name) => {
      if (name === 'react/jsx-runtime') return require(name)
      throw new Error(`Unexpected compiled field dependency: ${name}`)
    }, module)
    for (const value of [false, true, undefined]) {
      let calls = 0
      const html = renderToStaticMarkup(
        module.exports(() => {
          calls++
          return value
        }),
      )
      assert.equal(calls, 1)
      if (value === undefined) assert.doesNotMatch(html, /autoCorrect=/)
      else assert.match(html, new RegExp(`autoCorrect="${value ? 'on' : 'off'}"`))
    }
  }
})
