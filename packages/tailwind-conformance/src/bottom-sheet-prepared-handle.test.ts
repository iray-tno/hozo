// RFC010: direct styles from the existing backend reach a real owner.
// Caller wiring remains an explicit fixture, not generalized manifest lowering.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { after, mock, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCompiler, openCandidateCache } from '@hozo/compiler'
import { evidenceSource } from '../../../scripts/style-slots/evidence-source.mjs'
import { ownerFixtureShadow } from '../../../scripts/style-slots/owner-fixture.mjs'
import { handleInputCases } from '../../../scripts/style-slots/owner-input-cases.mjs'
import { previewOwnerLiteralCallers } from '../../compiler/src/owner-caller-plan.ts'
import { parseOwnerContractShadow, selectOwnerShape } from '../../compiler/src/owner-contract.ts'
import {
  captureOwnerManifests,
  InstanceOwnerCallerProject,
  OwnerManifestEpoch,
  readResolvedOwnerManifest,
} from '../../compiler/src/project.ts'
import { prepareTailwindOrder, tailwindPackageDir } from '../../tailwind/src/theme.ts'
import { loadNativeModule } from './native-render.ts'

const require = createRequire(import.meta.url)
const React = require('react')
const renderer = require('react-test-renderer')
const classes =
  'p-[8px] opacity-100 bg-[#ffffff] hover:opacity-50 focus:p-[12px] active:bg-[#ff0000]'
const restClasses = 'p-[8px] opacity-100 bg-[#ffffff]'
const partialClasses = classes.replace('hover:opacity-50', 'hover:opacity-[.5]')
const root = fileURLToPath(new URL('../../../', import.meta.url))
const project = mkdtempSync(path.join(root, 'packages/tailwind-conformance/.handle-spike-'))
const compiler = createCompiler()
const contract = parseOwnerContractShadow(
  readFileSync(new URL('../../../scripts/style-slots/owner-shadow.json', import.meta.url), 'utf8'),
).contracts[0]!
const planSource = `
import {View, Pressable} from '@hozo/core'
export function InteractivePlan({extra}) {
  return <${contract.shapes[0]!.nativeHost} className={\`${classes} \${extra}\`} />
}
export function DecorativePlan({extra}) {
  return <${contract.shapes[1]!.nativeHost} className={\`${restClasses} \${extra}\`} />
}
`
const preparedPlans = compiler.compileNativeModule(planSource, undefined, undefined, {
  ownerStyle: true,
})
const declarations = preparedPlans.components
  .map((plan, index) => {
    const carrier = plan.ownerStyle
    assert.ok(carrier, JSON.stringify(plan.diagnostics))
    assert.ok(!plan.diagnostics.some((d) => d.severity === 'error'))
    if (carrier.focusVisible) assert.ok(contract.shapes[index]!.events.includes('focusVisible'))
    const name = index === 0 ? 'DirectInteractivePlan' : 'DirectDecorativePlan'
    // Hoist each StyleSheet once. The backend's expression is emitted verbatim,
    // not interpreted or obtained by constructing an unmounted React element.
    return `export const ${name} = ((hozoStyles) => (extra) => (${carrier.expression}))(PreparedStyleSheet.create(${plan.styles}));`
  })
  .join('\n')
const source = `
import {StyleSheet as PreparedStyleSheet} from 'react-native'
import {hozoClasses} from '@hozo/engine/project'
import {BottomSheet} from '@hozo/patterns'
export {BottomSheet as Raw, HozoBottomSheet as RawAlias} from '@hozo/patterns'
${planSource}
${declarations}
export function Prepared({base,own,extra,observe}) {
  // Capture the residual once during caller rendering, not on every event.
  const captured = extra
  const interactive = DirectInteractivePlan(captured)
  const prepared = (state) => {
    observe?.(state)
    return state === undefined ? DirectDecorativePlan(captured) : interactive(state)
  }
  return <BottomSheet {...base} handleStyle={own} hozoHandleStyle={prepared} />
}
export function Opaque({base,own,names}) {
  return <BottomSheet {...base} handleStyle={own} handleClassName={names} />
}
export function ReadCaller({input,...props}) {
  return <Prepared {...props} extra={input.value}/>
}
`
const cache = openCandidateCache()
cache.scanFile(
  'HandleChoices.ts',
  JSON.stringify([
    ...classes.split(' '),
    'hover:opacity-[.5]',
    'rounded-[7px]',
    'rounded-[9px]',
    'gap-x-2',
  ]),
  1,
)
const sheet = path.join(project, 'node_modules/.hozo/candidates.native.js')
mkdirSync(path.dirname(sheet), { recursive: true })
writeFileSync(sheet, cache.renderNativeModule())
const tracedSheet = path.join(path.dirname(sheet), 'traced.js')
writeFileSync(
  tracedSheet,
  `export * from './candidates.native.js';
import {hozoClasses as resolve} from './candidates.native.js';
export const requested=[];
export function hozoClasses(value,...rest){requested.push(value);return resolve(value,...rest)}
`,
)
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react-native')
      return { url: new URL('./handle-modal-model.js', import.meta.url).href, shortCircuit: true }
    const traced = pathToFileURL(tracedSheet).href
    if (specifier === '@hozo/engine/project') return { url: traced, shortCircuit: true }
    const resolved = next(specifier, context)
    return resolved.url === pathToFileURL(sheet).href && context.parentURL !== traced
      ? { url: traced, shortCircuit: true }
      : resolved
  },
})
const rn = require('react-native')
after(() => {
  hook.deregister()
  rmSync(project, { recursive: true, force: true })
})
const warnings = mock.method(console, 'warn', () => {})
const exports = loadNativeModule(source, project, { root: project, compiler })
warnings.mock.restore()
const literalClasses = `${restClasses} gap-x-2`
const literalSource = `${planSource}
import {BottomSheet} from '@hozo/patterns';
export function LiteralCaller({open,detents,author}) {
  return <BottomSheet open={open} detents={detents} handleStyle={author.value} handleClassName="${literalClasses}">Body</BottomSheet>
}`
const literalPreview = previewOwnerLiteralCallers(literalSource, compiler, {
  source: '@hozo/patterns',
  imported: 'BottomSheet',
  shadow: ownerFixtureShadow('BottomSheet.handle'),
})
assert.equal(literalPreview.findings[0]!.disposition, 'prepared-literal')
const opaqueLiteralSource = `${planSource}
import {BottomSheet} from '@hozo/patterns';
const opaqueHandleClass: string = ${JSON.stringify(literalClasses)};
export function LiteralCaller({open,detents,author}) {
  return <BottomSheet open={open} detents={detents} handleStyle={author.value} handleClassName={opaqueHandleClass}>Body</BottomSheet>
}`
const literalWarnings = mock.method(console, 'warn', () => {})
const literalOrdinary = loadNativeModule(opaqueLiteralSource, project, { root: project, compiler })
const literalPrepared = loadNativeModule(literalPreview.code, project, { root: project, compiler })
literalWarnings.mock.restore()
const requests = (require(tracedSheet) as { requested: unknown[] }).requested

type Host = { type: unknown; props: Record<string, unknown> }
type Rendered = {
  root: { findAll: (predicate: (node: Host) => boolean) => Host[] }
  update: (element: unknown) => void
  unmount: () => void
}
function render(type: unknown, props: Record<string, unknown>): Rendered {
  let tree!: Rendered
  renderer.act(() => {
    tree = renderer.create(React.createElement(type, props))
  })
  return tree
}
function handle(tree: Rendered, resizable: boolean) {
  const found = tree.root.findAll(
    (node: Host) =>
      typeof node.type === 'string' &&
      (resizable
        ? node.type === 'Pressable' && node.props.accessibilityRole === 'button'
        : node.type === 'View' &&
          node.props.importantForAccessibility === 'no-hide-descendants' &&
          node.props.onMoveShouldSetResponder !== undefined),
  )
  assert.equal(found.length, 1, 'require the actual handle, not an absent/scrim host')
  return found[0]
}
function style(node: Host): Record<string, unknown> {
  return rn.StyleSheet.flatten(
    typeof node.props.style === 'function'
      ? node.props.style({ pressed: false })
      : node.props.style,
  )
}
function unmount(tree: Rendered) {
  renderer.act(() => tree.unmount())
}

function publishedLifetime(component: unknown, platform: string, interactive: boolean) {
  let authorReads = 0
  const own = Object.freeze({
    get gap() {
      authorReads++
      return 16
    },
  })
  const props = { author: { value: own }, detents: interactive ? [0.5, 1] : [1] }
  const tree = render(component, { ...props, open: false })
  const modal = () => tree.root.findAll((node) => node.type === 'Modal')
  const show = (open: boolean) =>
    renderer.act(() => tree.update(React.createElement(component, { ...props, open })))
  try {
    assert.equal(authorReads, 0)
    assert.equal(modal().length, 0)
    show(true)
    const initial = handle(tree, interactive)
    const sample = (node: Host) => {
      const box = style(node)
      return {
        host: node.type,
        padding: box.paddingTop ?? box.padding,
        rowGap: box.rowGap,
        columnGap: box.columnGap,
        opacity: box.opacity,
        background: box.backgroundColor,
      }
    }
    const opened = sample(initial)
    assert.deepEqual(opened, {
      host: interactive ? 'Pressable' : 'View',
      padding: 8,
      rowGap: 16,
      columnGap: 16,
      opacity: 1,
      background: '#ffffff',
    })
    show(false)
    let exiting = null
    if (platform === 'ios') {
      assert.equal(modal().length, 1)
      assert.equal(modal()[0].props.visible, false)
      const retained = handle(tree, interactive)
      assert.equal(retained, initial)
      exiting = sample(retained)
      assert.deepEqual(exiting, opened)
      renderer.act(() => (modal()[0].props.onDismiss as () => void)())
    }
    const absentModals = modal().length
    assert.equal(absentModals, 0)
    show(true)
    const reopened = handle(tree, interactive)
    assert.notEqual(reopened, initial)
    assert.deepEqual(sample(reopened), opened)
    return {
      opened,
      exiting,
      absentModals,
      reopened: sample(reopened),
      sameReopenedHost: reopened === initial,
    }
  } finally {
    unmount(tree)
  }
}

test('published handle delivery follows normalized detents through live host changes', async () => {
  const evidence = {
    schema: 1,
    ...evidenceSource(),
    passed: false,
    scope: 'native-handle-normalized-live-input-host-model',
    observations: [] as unknown[],
    lifetimeObservations: [] as unknown[],
  }
  const epoch = new OwnerManifestEpoch()
  try {
    const packageRoot = path.join(root, 'packages/patterns')
    const metadata = JSON.parse(readFileSync(path.join(packageRoot, 'package.json'), 'utf8'))
    const entry = realpathSync(
      path.join(packageRoot, metadata.exports['.']['react-native'].default),
    )
    const edge = {
      importer: path.join(project, 'PublishedCaller.native.tsx'),
      specifier: '@hozo/patterns',
    }
    const observation = readResolvedOwnerManifest(edge, {
      packageRoot,
      entry,
      declaredManifest: metadata.hozo.manifest,
    })
    const stateEdge = { ...edge, importer: path.join(project, 'PublishedStateCaller.native.tsx') }
    const stateObservation = readResolvedOwnerManifest(stateEdge, {
      packageRoot,
      entry,
      declaredManifest: metadata.hozo.manifest,
    })
    epoch.adopt(
      captureOwnerManifests([edge, stateEdge], [observation, stateObservation], {
        platform: 'ios',
        epoch: 'handle-published-delivery',
      }),
    )
    let preparations = 0
    const published = new InstanceOwnerCallerProject(epoch.lease(), compiler, async (names) => {
      preparations++
      const { snapshot } = await prepareTailwindOrder(
        '@import "tailwindcss/theme.css";',
        tailwindPackageDir(),
        names,
      )
      return JSON.stringify(snapshot)
    })
    const result = await published.emit(literalSource, {
      ...edge,
      entry,
      imported: 'BottomSheet',
      classProp: 'handleClassName',
    })
    assert.equal(result.preview.findings.length, 1)
    assert.equal(result.preview.findings[0]!.disposition, 'prepared-literal')
    assert.equal(result.identity.owner, 'BottomSheet.handle')
    assert.equal(preparations, 1)
    assert.ok(exports.Raw, 'the published Native component must exist')
    assert.equal(exports.Raw, exports.RawAlias, 'both public Native aliases must share an Owner')
    const actual = loadNativeModule(result.preview.code, project, { root: project, compiler })
    Object.assign(evidence, {
      prepared: { identity: result.identity, preparations },
      aliasesSameOwner: true,
    })
    // A stateful recipe is not interchangeable between Pressable and View.
    // Test the actual package-selected refusal and execute its untouched caller.
    const stateSource = literalSource.replace(
      `handleClassName="${literalClasses}"`,
      `handleClassName="${classes}"`,
    )
    assert.notEqual(stateSource, literalSource)
    const state = await published.emit(stateSource, {
      ...stateEdge,
      entry,
      imported: 'BottomSheet',
      classProp: 'handleClassName',
    })
    assert.equal(state.identity.manifestSha256, result.identity.manifestSha256)
    assert.equal(state.preview.findings.length, 1)
    assert.equal(state.preview.findings[0]!.disposition, 'retained')
    assert.equal(state.preview.findings[0]!.reason, 'shape-unassessed')
    assert.equal(state.preview.code, stateSource)
    const fallback = loadNativeModule(state.preview.code, project, { root: project, compiler })
    const stateRows = []
    for (const platform of ['android', 'ios']) {
      rn.handleModalModel.platform = platform
      requests.length = 0
      const tree = render(fallback.LiteralCaller, {
        open: true,
        detents: [0.5, 1],
        author: { value: Object.freeze({ gap: 16 }) },
      })
      try {
        const host = handle(tree, true)
        for (const [event, padding, opacity, background] of [
          ['rest', 8, 1, '#ffffff'],
          ['onHoverIn', 8, 0.5, '#ffffff'],
          ['onFocus', 12, 0.5, '#ffffff'],
          ['onPressIn', 12, 0.5, '#ff0000'],
          ['onPressOut', 12, 0.5, '#ffffff'],
          ['onBlur', 8, 0.5, '#ffffff'],
          ['onHoverOut', 8, 1, '#ffffff'],
        ] as const) {
          if (event !== 'rest')
            renderer.act(() => (host.props[event] as (event: object) => void)({}))
          assert.equal(handle(tree, true), host)
          const box = style(host)
          const selected = {
            padding: box.paddingTop ?? box.padding,
            opacity: box.opacity,
            background: box.backgroundColor,
            rowGap: box.rowGap,
            columnGap: box.columnGap,
          }
          assert.deepEqual(selected, { padding, opacity, background, rowGap: 16, columnGap: 16 })
          stateRows.push({ platform, event, selected })
        }
        assert.ok(requests.includes(classes), 'retained caller must exercise the runtime resolver')
      } finally {
        unmount(tree)
      }
    }
    Object.assign(evidence, {
      stateFallback: {
        identity: state.identity,
        disposition: state.preview.findings[0]!.disposition,
        reason: state.preview.findings[0]!.reason,
        observations: stateRows,
      },
    })
    let partialPreparations = 0
    const partialProject = new InstanceOwnerCallerProject(
      epoch.lease(),
      compiler,
      async (names) => {
        partialPreparations++
        assert.ok(partialClasses.split(' ').every((candidate) => names.includes(candidate)))
        return JSON.stringify(
          (
            await prepareTailwindOrder(
              '@import "tailwindcss/theme.css";',
              tailwindPackageDir(),
              names,
            )
          ).snapshot,
        )
      },
      { experimentalNativePartial: true },
    )
    const partialSource = stateSource.replace(
      `handleClassName="${classes}"`,
      `handleClassName="${partialClasses}"`,
    )
    const partial = await partialProject.emit(partialSource, {
      ...stateEdge,
      entry,
      imported: 'BottomSheet',
      classProp: 'handleClassName',
    })
    assert.equal(partial.identity.manifestSha256, result.identity.manifestSha256)
    assert.equal(partial.preview.findings[0]?.disposition, 'prepared-partial')
    assert.equal(partialPreparations, 1)
    assert.ok(
      partial.preview.code.includes(
        `handleClassName="${partialClasses}" hozoInteractiveHandleStyle=`,
      ),
    )
    const partialCaller = loadNativeModule(partial.preview.code, project, {
      root: project,
      compiler,
    })
    const partialRows = []
    for (const platform of ['android', 'ios']) {
      rn.handleModalModel.platform = platform
      requests.length = 0
      const props = { open: true, author: { value: Object.freeze({ gap: 16, paddingTop: 20 }) } }
      const tree = render(partialCaller.LiteralCaller, { ...props, detents: [0.5, 1] })
      const update = (detents: number[]) =>
        renderer.act(() =>
          tree.update(React.createElement(partialCaller.LiteralCaller, { ...props, detents })),
        )
      try {
        const first = handle(tree, true)
        renderer.act(() => (first.props.onHoverIn as (event: object) => void)({}))
        const hovered = style(first)
        assert.equal(hovered.opacity, 0.5)
        assert.equal(hovered.rowGap, 16)
        assert.equal(hovered.paddingTop, 20)
        const hoveredRequests = requests.filter((value) => value === partialClasses).length
        assert.equal(hoveredRequests, 0)
        update([1, 1])
        const decorative = style(handle(tree, false))
        assert.equal(decorative.opacity, 1)
        assert.equal(decorative.rowGap, 16)
        assert.equal(decorative.paddingTop, 20)
        const decorativeRequests = requests.filter((value) => value === partialClasses).length
        assert.ok(decorativeRequests > 0)
        requests.length = 0
        update([0.25, 1])
        const restored = handle(tree, true)
        assert.notEqual(restored, first)
        const rest = style(restored)
        assert.equal(rest.opacity, 1)
        assert.equal(rest.rowGap, 16)
        assert.equal(rest.paddingTop, 20)
        const restoredRequests = requests.filter((value) => value === partialClasses).length
        assert.equal(restoredRequests, 0)
        const sample = (box: Record<string, unknown>, resolverCalls: number) => ({
          opacity: box.opacity,
          paddingTop: box.paddingTop,
          rowGap: box.rowGap,
          resolverCalls,
        })
        partialRows.push({
          platform,
          hovered: sample(hovered, hoveredRequests),
          decorative: sample(decorative, decorativeRequests),
          restored: sample(rest, restoredRequests),
        })
      } finally {
        unmount(tree)
      }
    }
    Object.assign(evidence, {
      statePartial: {
        identity: partial.identity,
        disposition: partial.preview.findings[0]?.disposition,
        contextFingerprint: partial.preview.contextFingerprint,
        preparations: partialPreparations,
        stylesheetSites: partial.preview.code.split('.create(').length - 1,
        observations: partialRows,
      },
    })
    for (const platform of ['android', 'ios']) {
      rn.handleModalModel.platform = platform
      for (const [route, component] of [
        ['opaque', literalOrdinary.LiteralCaller],
        ['caller', actual.LiteralCaller],
      ] as const) {
        for (const interactive of [false, true])
          evidence.lifetimeObservations.push({
            platform,
            route,
            interactive,
            ...publishedLifetime(component, platform, interactive),
          })
        requests.length = 0
        const props = { open: true, author: { value: Object.freeze({ gap: 16 }) } }
        const tree = render(component, props)
        let previous: Host | undefined
        let previousShape = false
        try {
          for (const input of handleInputCases) {
            renderer.act(() =>
              tree.update(React.createElement(component, { ...props, detents: input.detents })),
            )
            const owner = handle(tree, input.interactive)
            if (previous) {
              if (previousShape === input.interactive)
                assert.equal(owner, previous, `${route}/${input.id}: same shape retains host`)
              else assert.notEqual(owner, previous, 'shape changes must replace the host kind')
            }
            const box = style(owner)
            const selected = {
              host: owner.type,
              padding: box.paddingTop ?? box.padding,
              opacity: box.opacity,
              rowGap: box.rowGap,
              columnGap: box.columnGap,
              background: box.backgroundColor,
            }
            assert.deepEqual(selected, {
              host: input.interactive ? 'Pressable' : 'View',
              padding: 8,
              opacity: 1,
              rowGap: 16,
              columnGap: 16,
              background: '#ffffff',
            })
            if (input.interactive) assert.equal(typeof owner.props.onPress, 'function')
            else {
              assert.equal(owner.props.accessibilityRole, undefined)
              assert.equal(owner.props.onPress, undefined)
            }
            evidence.observations.push({ platform, route, input: input.id, selected })
            previous = owner
            previousShape = input.interactive
          }
          const resolved = requests.filter((value) => value === literalClasses)
          if (route === 'caller')
            assert.deepEqual(resolved, [], 'no literal fallback on shape changes')
          else assert.ok(resolved.length > 0, 'the opaque control must really resolve its classes')
        } finally {
          unmount(tree)
        }
      }
    }
    assert.equal(evidence.observations.length, 36)
    evidence.passed = true
  } catch (error) {
    Object.assign(evidence, { error: String(error) })
    throw error
  } finally {
    epoch.invalidate()
    rn.handleModalModel.platform = 'android'
    const destination = path.join(root, 'artifacts/style-fact-model/handle-inputs-native.json')
    mkdirSync(path.dirname(destination), { recursive: true })
    writeFileSync(destination, `${JSON.stringify(evidence, null, 2)}\n`)
  }
})

test('the ordinary compiler still carries BottomSheet; the producer really compiles its plans', () => {
  const ordinary = compiler.compileNativeModule(
    `import {BottomSheet} from '@hozo/patterns'; export function X(){return <BottomSheet handleClassName="p-2"/>}`,
  )
  assert.equal(ordinary.components.length, 0)
  const plans = compiler.compileNativeModule(source)
  assert.equal(plans.components.length, 2)
  assert.ok(plans.components[0].jsx.includes('style={({'))
  assert.deepEqual(
    plans.components.flatMap((plan) => plan.diagnostics.map((d) => [d.code, d.severity])),
    [
      ['DYNAMIC_CLASS_NAME_NOT_RESOLVED', 'warning'],
      ['DYNAMIC_CLASS_NAME_NOT_RESOLVED', 'warning'],
    ],
  )
  const refused = compiler.compileNativeModule(
    `import {View} from '@hozo/core'; export function Decoration(){return <View className="${classes}"/>}`,
  )
  assert.equal(
    refused.components[0].diagnostics.filter((d) => d.code === 'NOT_WIRED_ON_NATIVE').length,
    3,
  )
  assert.throws(
    () =>
      loadNativeModule(
        `import {View} from '@hozo/core'; export function Decoration(){return <View className="${classes}"/>}`,
        project,
        { root: project, compiler },
      ),
    /NOT_WIRED_ON_NATIVE/,
  )
  assert.ok(!plans.components[1].jsx.includes('hovered &&'))
})

test('direct compiler carriers return styles, not temporary React elements', () => {
  const callback = (exports.DirectInteractivePlan as (extra: string) => (state: object) => unknown)(
    'rounded-[7px]',
  )
  const state = { pressed: false, hovered: true, focused: false, focusVisible: false }
  const output = callback(state)
  assert.equal(React.isValidElement(output), false)
  assert.equal(rn.StyleSheet.flatten(output).opacity, 0.5)
  assert.equal(rn.StyleSheet.flatten(output).borderRadius, 7)
  assert.equal(preparedPlans.components[0]!.ownerStyle!.callback, true)
  assert.equal(preparedPlans.components[0]!.ownerStyle!.focusVisible, true)
  assert.equal(preparedPlans.components[1]!.ownerStyle!.callback, false)
  const ordinary = compiler.compileNativeModule(planSource)
  for (let index = 0; index < ordinary.components.length; index++) {
    const { ownerStyle, ...direct } = preparedPlans.components[index]!
    assert.ok(ownerStyle)
    const { ownerStyle: absent, ...reference } = ordinary.components[index]!
    assert.ok(absent == null)
    assert.deepEqual(direct, reference, 'ordinary emitted output remains the independent reference')
  }
})

test('literal caller preview reaches both real owners without resolving the literal or caching its author', () => {
  for (const resizable of [false, true]) {
    let own: Record<string, unknown> | undefined = Object.freeze({ gap: 16, opacity: 0.25 })
    let ordinaryReads = 0
    let preparedReads = 0
    const beforeAuthor = {
      get value() {
        ordinaryReads++
        return own
      },
    }
    const afterAuthor = {
      get value() {
        preparedReads++
        return own
      },
    }
    const props = { open: true, detents: resizable ? [0.5, 1] : [1] }
    requests.length = 0
    const ordinary = render(literalOrdinary.LiteralCaller, { ...props, author: beforeAuthor })
    let prepared: Rendered | undefined
    try {
      const expected = style(handle(ordinary, resizable))
      assert.ok(
        requests.some((value) => value === literalClasses),
        'independent opaque route must witness actual literal resolution',
      )
      requests.length = 0
      prepared = render(literalPrepared.LiteralCaller, { ...props, author: afterAuthor })
      const owner = handle(prepared, resizable)
      assert.deepEqual(style(owner), expected)
      assert.equal(style(owner).paddingTop, 8)
      assert.equal(style(owner).opacity, 0.25)
      assert.equal(style(owner).columnGap, 16)
      assert.equal(style(owner).rowGap, 16)
      assert.equal(ordinaryReads, 1)
      assert.equal(preparedReads, 1)
      if (resizable) {
        renderer.act(() => (owner.props.onHoverIn as (e: object) => void)({}))
        assert.equal(handle(prepared, true), owner)
        assert.deepEqual(style(owner), expected)
        assert.equal(preparedReads, 1)
      }
      own = Object.freeze({ gap: 24, columnGap: 6, opacity: 0.75 })
      renderer.act(() => {
        prepared!.update(
          React.createElement(literalPrepared.LiteralCaller, { ...props, author: afterAuthor }),
        )
      })
      assert.equal(handle(prepared, resizable), owner)
      assert.equal(style(owner).columnGap, 6)
      assert.equal(style(owner).rowGap, 24)
      assert.equal(preparedReads, 2)
      assert.deepEqual(
        requests.filter((value) => typeof value === 'string' && value.length),
        [],
        'prepared mount, events and author updates must not resolve literal classes',
      )
      renderer.act(() =>
        ordinary.update(
          React.createElement(literalOrdinary.LiteralCaller, { ...props, author: beforeAuthor }),
        ),
      )
      assert.deepEqual(style(owner), style(handle(ordinary, resizable)))
      assert.deepEqual(
        requests.filter((value) => typeof value === 'string' && value.length),
        [literalClasses],
        'only the updated opaque control may resolve literal classes',
      )
      requests.length = 0
      own = undefined
      renderer.act(() =>
        prepared!.update(
          React.createElement(literalPrepared.LiteralCaller, { ...props, author: afterAuthor }),
        ),
      )
      assert.equal(handle(prepared, resizable), owner)
      assert.equal(style(owner).opacity, 1)
      assert.equal(style(owner).columnGap, 8)
      assert.equal(preparedReads, 3)
      assert.deepEqual(
        requests.filter((value) => typeof value === 'string' && value.length),
        [],
      )
      renderer.act(() =>
        ordinary.update(
          React.createElement(literalOrdinary.LiteralCaller, { ...props, author: beforeAuthor }),
        ),
      )
      assert.deepEqual(style(owner), style(handle(ordinary, resizable)))
    } finally {
      unmount(ordinary)
      if (prepared) unmount(prepared)
    }
  }
})

test('prepared and opaque plans reach the real two-shape handle, preserving author precedence', () => {
  const warn = mock.method(console, 'warn', () => {})
  const evidence = {
    schema: 1,
    ...evidenceSource(),
    scope: 'native-handle-direct-carrier-states',
    passed: false,
    observations: [] as unknown[],
  }
  try {
    for (const resizable of [false, true])
      for (const author of [
        undefined,
        Object.freeze({ opacity: 0.25, gap: 16 }),
        Object.freeze([Object.freeze({ gap: 24 }), Object.freeze({ rowGap: 6 })]),
      ]) {
        const base = { open: true, detents: resizable ? [0.5, 1] : [1], children: 'Body' }
        const prepared = render(exports.Prepared, { base, own: author, extra: 'rounded-[7px]' })
        const opaque = render(exports.Opaque, {
          base,
          own: author,
          names: `${resizable ? classes : restClasses} rounded-[7px]`,
        })
        const events = resizable
          ? ['onHoverIn', 'onFocus', 'onPressIn', 'onPressOut', 'onBlur', 'onHoverOut']
          : []
        let padding = 8
        let opacity = 1
        let background = '#ffffff'
        const preparedHost = handle(prepared, resizable)
        const compare = (event: string) => {
          const p = handle(prepared, resizable)
          const o = handle(opaque, resizable)
          assert.deepEqual(style(p), style(o))
          assert.equal(style(p).borderRadius, 7)
          assert.equal(style(p).paddingTop, padding)
          assert.equal(style(p).opacity, author && !Array.isArray(author) ? 0.25 : opacity)
          assert.equal(style(p).backgroundColor, background)
          assert.equal(p, preparedHost, 'state updates preserve the actual host identity')
          assert.equal(p.props.accessibilityRole, resizable ? 'button' : undefined)
          const signature = (tree: Rendered) =>
            tree.root
              .findAll((node) => typeof node.type === 'string')
              .map((node) => [
                node.type,
                node.props.accessibilityRole,
                node.props.accessibilityElementsHidden,
                node.props.importantForAccessibility,
              ])
          assert.deepEqual(
            signature(prepared),
            signature(opaque),
            'no extra host or changed a11y grouping',
          )
          assert.ok(
            prepared.root
              .findAll((node) => typeof node.type === 'string')
              .every((node) => node.props.hozoHandleStyle === undefined),
          )
          if (author) assert.equal(style(p).rowGap, Array.isArray(author) ? 6 : 16)
          if (author) assert.equal(style(p).columnGap, Array.isArray(author) ? 24 : 16)
          const box = style(p)
          evidence.observations.push({
            interactive: resizable,
            author: !author ? 'none' : Array.isArray(author) ? 'array' : 'object',
            event,
            selected: {
              host: p.type,
              padding: box.paddingTop,
              opacity: box.opacity,
              background: box.backgroundColor,
              radius: box.borderRadius,
              rowGap: box.rowGap ?? null,
              columnGap: box.columnGap ?? null,
            },
          })
        }
        compare('rest')
        for (const event of events) {
          if (event === 'onHoverIn') opacity = 0.5
          if (event === 'onHoverOut') opacity = 1
          if (event === 'onFocus') padding = 12
          if (event === 'onBlur') padding = 8
          if (event === 'onPressIn') background = '#ff0000'
          if (event === 'onPressOut') background = '#ffffff'
          renderer.act(() => {
            ;(handle(prepared, resizable).props[event] as (event: object) => void)({})
            ;(handle(opaque, resizable).props[event] as (event: object) => void)({})
          })
          compare(event)
        }
        unmount(prepared)
        unmount(opaque)
      }
    assert.equal(evidence.observations.length, 24)
    evidence.passed = true
  } finally {
    warn.mock.restore()
    const destination = path.join(root, 'artifacts/style-fact-model/handle-states-native.json')
    mkdirSync(path.dirname(destination), { recursive: true })
    writeFileSync(destination, `${JSON.stringify(evidence, null, 2)}\n`)
  }
})

test('one prepared callback evaluation reads one frozen author and retains real activation/dismissal', () => {
  let reads = 0
  let gap = 16
  let closes = 0
  const own = Object.freeze({
    get gap() {
      reads++
      return gap
    },
  })
  const tree = render(exports.Prepared, {
    base: { open: true, detents: [0.5, 1], children: 'Body', onClose: () => closes++ },
    own,
  })
  assert.equal(
    reads,
    0,
    'the real pressable style is evaluated by its host, not eagerly by the wrapper',
  )
  assert.equal(style(handle(tree, true)).rowGap, 16)
  assert.equal(reads, 1)
  gap = 24
  renderer.act(() => (handle(tree, true).props.onHoverIn as (e: object) => void)({}))
  assert.equal(style(handle(tree, true)).rowGap, 24)
  assert.equal(reads, 2)
  // The Modal's root is measured too, for the keyboard (#2957).
  const panels = tree.root.findAll(
    (node) => typeof node.type === 'string' && node.props.accessibilityViewIsModal === true,
  )
  assert.equal(panels.length, 1)
  renderer.act(() =>
    (panels[0].props.onLayout as (e: object) => void)({ nativeEvent: { layout: { height: 100 } } }),
  )
  // Where the sheet is sliding to: the stub's animations never advance.
  const translation = () => {
    const [{ translateY }] = rn.StyleSheet.flatten(panels[0].props.style).transform
    const slide = rn.Animated.__hozoTimings.at(-1)
    assert.equal(slide.value, translateY, 'the sheet is drawn by the value that slides')
    return slide.config.toValue
  }
  assert.equal(translation(), 0)
  renderer.act(() => (handle(tree, true).props.onPress as () => void)())
  assert.equal(translation(), 50)
  renderer.act(() => (handle(tree, true).props.onPress as () => void)())
  assert.equal(translation(), 0)
  renderer.act(() =>
    (panels[0].props.onAccessibilityAction as (e: object) => void)({
      nativeEvent: { actionName: 'escape' },
    }),
  )
  assert.equal(closes, 1)
  const modals = tree.root.findAll((node) => node.type === 'Modal')
  assert.equal(modals.length, 1)
  renderer.act(() => (modals[0].props.onRequestClose as () => void)())
  assert.equal(closes, 2)
  unmount(tree)
})

test('compiled literal portions never return to the candidate resolver; only residuals do', () => {
  for (const resizable of [false, true]) {
    let reads = 0
    const input = Object.freeze({
      get value() {
        reads++
        return 'rounded-[7px]'
      },
    })
    requests.length = 0
    const base = { open: true, detents: resizable ? [0.5, 1] : [1], children: 'Body' }
    const tree = render(exports.ReadCaller, {
      base,
      input,
    })
    style(handle(tree, resizable))
    if (resizable) {
      renderer.act(() => (handle(tree, true).props.onHoverIn as (e: object) => void)({}))
      style(handle(tree, true))
    }
    assert.equal(reads, 1)
    const values = requests.filter(
      (value): value is string => typeof value === 'string' && value.length > 0,
    )
    assert.ok(values.length > 0)
    assert.ok(
      values.every((value) => value === 'rounded-[7px]'),
      JSON.stringify(values),
    )
    const originalHost = handle(tree, resizable)
    renderer.act(() =>
      tree.update(
        React.createElement(exports.ReadCaller, { base, input: { value: 'rounded-[9px]' } }),
      ),
    )
    assert.equal(style(handle(tree, resizable)).borderRadius, 9)
    assert.equal(handle(tree, resizable), originalHost)
    renderer.act(() =>
      tree.update(React.createElement(exports.ReadCaller, { base, input: { value: '' } })),
    )
    assert.equal(style(handle(tree, resizable)).borderRadius, undefined)
    assert.equal(handle(tree, resizable), originalHost)
    unmount(tree)
  }
})

test('the real opaque decoration keeps its missing-state warning instead of borrowing handle events', () => {
  const warn = mock.method(console, 'warn', () => {})
  let tree: Rendered | undefined
  try {
    tree = render(exports.Opaque, {
      base: { open: true, detents: [1], children: 'Body' },
      names: classes,
    })
    assert.equal(style(handle(tree, false)).opacity, 1)
    assert.ok(
      warn.mock.calls.some((call) =>
        call.arguments.some((arg) => String(arg).includes('hands its classes no state')),
      ),
    )
  } finally {
    if (tree) unmount(tree)
    warn.mock.restore()
  }
})

test('prepared evaluation is gated and receives no invented decoration events', () => {
  assert.equal(contract.audit, 'audited')
  assert.equal(contract.abi.nativePreparedProp, 'hozoHandleStyle')
  assert.equal(contract.shapes[1].nativeHost, 'View')
  assert.deepEqual(contract.shapes[1].events, [])
  const seen: unknown[] = []
  const base = { open: false, detents: [1], children: 'Body' }
  assert.equal(selectOwnerShape(contract, { present: false }).status, 'absent')
  const tree = render(exports.Prepared, { base, observe: (state: unknown) => seen.push(state) })
  assert.deepEqual(seen, [])
  renderer.act(() =>
    tree.update(
      React.createElement(exports.Prepared, {
        base: { ...base, open: true },
        observe: (state: unknown) => seen.push(state),
      }),
    ),
  )
  assert.ok(seen.length > 0)
  assert.ok(seen.every((state) => state === undefined))
  const decorative = selectOwnerShape(contract, { present: true, resizable: false })
  assert.equal(decorative.status, 'selected')
  if (decorative.status === 'selected') {
    assert.equal(decorative.shape.nativeHost, handle(tree, false).type)
    assert.deepEqual(decorative.shape.events, [])
  }
  seen.length = 0
  renderer.act(() =>
    tree.update(
      React.createElement(exports.Prepared, {
        base: { ...base, open: true, detents: [0.5, 1] },
        observe: (state: unknown) => seen.push(state),
      }),
    ),
  )
  style(handle(tree, true))
  assert.equal(contract.shapes[0].nativeHost, 'Pressable')
  const interactive = selectOwnerShape(contract, { present: true, resizable: true })
  assert.equal(interactive.status, 'selected')
  if (interactive.status === 'selected')
    assert.equal(interactive.shape.nativeHost, handle(tree, true).type)
  for (const event of contract.shapes[0].events)
    assert.ok(seen.some((state) => state && typeof state === 'object' && event in state))
  assert.ok(seen.some((state) => state && typeof state === 'object' && 'hovered' in state))
  seen.length = 0
  renderer.act(() =>
    tree.update(
      React.createElement(exports.Prepared, {
        base,
        observe: (state: unknown) => seen.push(state),
      }),
    ),
  )
  assert.deepEqual(seen, [])
  unmount(tree)
})

test('the private prepared route refuses double application instead of losing the public class', () => {
  const error = mock.method(console, 'error', () => {})
  try {
    assert.throws(
      () =>
        render(exports.Raw, { open: true, handleClassName: 'p-2', hozoHandleStyle: () => ({}) }),
      /must consume handleClassName/,
    )
  } finally {
    error.mock.restore()
  }
})

test('a split carrier follows the mounted Native handle shape without leaking interaction state', () => {
  const interactive = (
    exports.DirectInteractivePlan as (extra: string) => (state: object) => unknown
  )('')
  const decorative = (exports.DirectDecorativePlan as (extra: string) => unknown)('')
  const calls: string[] = []
  const carrier = (state: object | undefined) => {
    calls.push(state === undefined ? 'decorative' : 'interactive')
    return state === undefined ? decorative : interactive(state)
  }
  for (const platform of ['android', 'ios']) {
    rn.handleModalModel.platform = platform
    requests.length = 0
    const props = { open: true, hozoHandleStyle: carrier, handleStyle: Object.freeze({ gap: 16 }) }
    const tree = render(exports.Raw, { ...props, detents: [0.5, 1] })
    const update = (detents: number[]) =>
      renderer.act(() => tree.update(React.createElement(exports.Raw, { ...props, detents })))
    const sample = (resizable: boolean, opacity: number) => {
      const host = handle(tree, resizable)
      const box = style(host)
      assert.equal(box.opacity, opacity)
      assert.equal(box.paddingTop ?? box.padding, 8)
      assert.equal(box.rowGap, 16)
      assert.equal(box.columnGap, 16)
      assert.ok(calls.length > 0)
      assert.ok(calls.every((call) => call === (resizable ? 'interactive' : 'decorative')))
      return host
    }
    try {
      const first = sample(true, 1)
      calls.length = 0
      renderer.act(() => (first.props.onHoverIn as (event: object) => void)({}))
      assert.equal(sample(true, 0.5), first)
      calls.length = 0
      update([1, 1])
      const decoration = sample(false, 1)
      assert.notEqual(decoration, first)
      assert.equal(decoration.props.onHoverIn, undefined)
      calls.length = 0
      update([0.25, 1])
      const restored = sample(true, 1)
      assert.notEqual(restored, first)
      assert.notEqual(restored, decoration)
      calls.length = 0
      renderer.act(() => (restored.props.onHoverIn as (event: object) => void)({}))
      assert.equal(sample(true, 0.5), restored)
      assert.ok(!requests.includes(classes) && !requests.includes(restClasses))
    } finally {
      unmount(tree)
      calls.length = 0
      rn.handleModalModel.platform = 'android'
    }
  }
})

test('initially hidden handles never evaluate author styles under either Modal lifetime model', () => {
  for (const platform of ['android', 'ios'])
    for (const resizable of [false, true])
      for (const type of [exports.Prepared, exports.Opaque]) {
        rn.handleModalModel.platform = platform
        let reads = 0
        const own = Object.freeze({
          get gap() {
            reads++
            return 16
          },
        })
        const tree = render(type, {
          base: { open: false, detents: resizable ? [0.5, 1] : [1] },
          own,
          names: restClasses,
          extra: '',
        })
        try {
          assert.equal(
            reads,
            0,
            `${platform}/${resizable}: hidden owner normalized an author before its Modal rendered it`,
          )
          assert.equal(tree.root.findAll((node) => node.type === 'Modal').length, 0)
        } finally {
          unmount(tree)
          rn.handleModalModel.platform = 'android'
        }
      }
})

test('partial carrier applies only to the mounted interactive handle', () => {
  const recipe = classes
  const prepare = exports.DirectInteractivePlan as (extra: string) => (state: object) => unknown
  const compiled = prepare('')
  let evaluations = 0
  const props = {
    handleClassName: recipe,
    handleStyle: Object.freeze({ gap: 16 }),
    hozoInteractiveHandleStyle: (state: object) => {
      evaluations++
      return compiled(state)
    },
  }
  const tree = render(exports.Raw, { ...props, open: false })
  const update = (detents: number[]) =>
    renderer.act(() =>
      tree.update(React.createElement(exports.Raw, { ...props, open: true, detents })),
    )
  try {
    assert.equal(evaluations, 0)
    requests.length = 0
    update([0.5, 1])
    const first = handle(tree, true)
    renderer.act(() => (first.props.onHoverIn as (event: object) => void)({}))
    assert.equal(style(first).opacity, 0.5)
    assert.equal(style(first).rowGap, 16)
    assert.ok(evaluations > 0)
    assert.ok(!requests.includes(recipe))

    const before = evaluations
    update([1, 1])
    const decorative = handle(tree, false)
    assert.equal(style(decorative).opacity, 1)
    assert.equal(style(decorative).columnGap, 16)
    assert.equal(evaluations, before)
    assert.ok(requests.includes(recipe), 'decoration must still resolve the full recipe')
    // The preceding opaque-decoration test checks the diagnostic itself.
    // Here we prove the unchanged recipe reaches that same resolver.

    requests.length = 0
    update([0.25, 1])
    const restored = handle(tree, true)
    assert.notEqual(restored, first)
    assert.equal(style(restored).opacity, 1)
    assert.ok(!requests.includes(recipe))
    assert.equal(restored.props.hozoInteractiveHandleStyle, undefined)
  } finally {
    unmount(tree)
  }
})

test('iOS dismissing handles keep prepared and authored styles until the actual owner unmounts', () => {
  rn.handleModalModel.platform = 'ios'
  try {
    for (const resizable of [false, true]) {
      const base = { open: true, detents: resizable ? [0.5, 1] : [1] }
      const props = { base, own: Object.freeze({ gap: 16 }), extra: '', names: restClasses }
      const prepared = render(exports.Prepared, props)
      const opaque = render(exports.Opaque, props)
      try {
        const actual = handle(prepared, resizable)
        const before = style(actual)
        assert.equal(before.paddingTop, 8)
        assert.equal(before.rowGap, 16)
        renderer.act(() => {
          prepared.update(
            React.createElement(exports.Prepared, { ...props, base: { ...base, open: false } }),
          )
          opaque.update(
            React.createElement(exports.Opaque, { ...props, base: { ...base, open: false } }),
          )
        })
        assert.equal(
          handle(prepared, resizable),
          actual,
          'closing must not replace the painted host',
        )
        assert.deepEqual(
          style(actual),
          before,
          'closing must not strip the prepared look before dismissal',
        )
        assert.deepEqual(style(actual), style(handle(opaque, resizable)))
        renderer.act(() => {
          for (const tree of [prepared, opaque]) {
            const modal = tree.root.findAll((node) => node.type === 'Modal')
            assert.equal(modal.length, 1)
            ;(modal[0].props.onDismiss as () => void)()
          }
        })
        assert.equal(prepared.root.findAll((node) => node.type === 'Modal').length, 0)
      } finally {
        unmount(prepared)
        unmount(opaque)
      }
    }
  } finally {
    rn.handleModalModel.platform = 'android'
  }
})
