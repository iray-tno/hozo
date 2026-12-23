import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { installNativeHooks } from './native-loader.mjs'

installNativeHooks()

const require = createRequire(import.meta.url)
const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const contractsDir = path.join(exampleRoot, 'src', 'contracts')
const tscBin = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')

const React = await import('react')
const { default: TestRenderer, act } = await import('react-test-renderer')
const { HozoNativeControlsProvider } = await import('@hozo/behaviors')
const { DatePicker } = await import('@hozo/form')
const { BottomSheet, Slider, Switch } = await import('@hozo/patterns')
const { View, setTestPlatformOS } = await import('react-native')
const { createExpoUiControls } = await import('../src/expo-ui-controls.ts')
const { createExpoUiIosControls } = await import('../src/expo-ui-ios.tsx')
const { createExpoUiAndroidControls } = await import('../src/expo-ui-android.tsx')
const { createBookingStore } = await import('../src/store.ts')
const { BookingSettingsScreen } = await import('../src/booking-settings-screen.tsx')

function flatten(node) {
  if (!node || typeof node === 'string') return []
  if (Array.isArray(node)) return node.flatMap(flatten)
  return [node, ...(node.children ?? []).flatMap(flatten)]
}

function render(element) {
  let root = null
  act(() => {
    root = TestRenderer.create(element)
  })
  assert.ok(root)
  return root
}

function runTscOnSnippet(files) {
  const dir = mkdtempSync(path.join(exampleRoot, '.tsc-neg-'))
  try {
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(path.join(dir, name), content, 'utf8')
    }
    writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          allowImportingTsExtensions: true,
          paths: {
            'react-native': [path.join(contractsDir, 'react-native.ts')],
            '@expo/ui/swift-ui': [path.join(contractsDir, 'swift-ui.ts')],
            '@expo/ui/swift-ui/modifiers': [path.join(contractsDir, 'swift-ui-modifiers.ts')],
            '@expo/ui/jetpack-compose': [path.join(contractsDir, 'jetpack-compose.ts')],
            '@expo/ui/jetpack-compose/modifiers': [
              path.join(contractsDir, 'jetpack-compose-modifiers.ts'),
            ],
          },
        },
        files: Object.keys(files),
      }),
      'utf8',
    )
    try {
      execFileSync(process.execPath, [tscBin, '--project', dir], { encoding: 'utf8' })
      return { ok: true, output: '' }
    } catch (error) {
      return { ok: false, output: String(error.stdout ?? error.stderr ?? error.message) }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('default React Native renders BookingSettingsScreen with zero @expo/ui hosts and full Yoga/a11y structure', () => {
  setTestPlatformOS('ios')
  const store = createBookingStore()
  const tree = render(React.createElement(BookingSettingsScreen, { store }))
  const nodes = flatten(tree.toJSON())

  assert.equal(
    nodes.filter((n) => n.type.startsWith('expo-')).length,
    0,
    'default RN must never mount @expo/ui hosts',
  )
  assert.ok(nodes.some((n) => n.props.accessibilityRole === 'header'))
  assert.ok(nodes.some((n) => n.props.accessibilityRole === 'switch'))
  assert.ok(nodes.some((n) => n.props.accessibilityRole === 'adjustable'))
  assert.ok(nodes.some((n) => n.props.accessibilityRole === 'combobox'))
})

test('iOS @expo/ui/swift-ui upgrades all 6 controls inside real @hozo/ui while preserving Yoga layout, headings, Decision 005, and Redux reactivity', () => {
  setTestPlatformOS('ios')
  const store = createBookingStore({ detailsOpen: true })
  const controls = createExpoUiControls()
  assert.ok(controls)

  const tree = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls },
      React.createElement(BookingSettingsScreen, { store }),
    ),
  )

  let nodes = flatten(tree.toJSON())
  // Outer Yoga layout and VoiceOver header role remain pure React Native (solving Track A-1 blockers).
  assert.ok(nodes.some((n) => n.type === 'RNView'))
  assert.ok(
    nodes.some((n) => n.props.accessibilityRole === 'header'),
    'Heading keeps native RN header role',
  )
  assert.equal(nodes.filter((n) => n.type === 'expo-swift-host').length, 6)

  // 1. Switch -> SwiftUI Toggle
  const toggle = nodes.find((n) => n.type === 'expo-swift-toggle')
  assert.ok(toggle)
  assert.equal(toggle.props.isOn, true)
  assert.equal(toggle.props.label, 'Gate change alerts')
  act(() => {
    toggle.props.onIsOnChange(false)
  })
  assert.equal(store.getState().notifications, false)

  // 2. Slider -> SwiftUI Slider with step + commit
  const slider = flatten(tree.toJSON()).find((n) => n.type === 'expo-swift-slider')
  assert.ok(slider)
  assert.equal(slider.props.value, 400)
  assert.equal(slider.props.step, 50)
  act(() => {
    slider.props.onValueChange(650)
    slider.props.onEditingChanged(false)
  })
  assert.equal(store.getState().cabinBudget, 650)

  // 3. DatePicker -> Decision 005 PickerButton trigger + SwiftUI BottomSheet graphical DatePicker
  nodes = flatten(tree.toJSON())
  const dateTrigger = nodes.find((n) => n.props.accessibilityLabel === 'Departure date')
  assert.ok(dateTrigger, 'Decision 005 trigger must stay intact')
  assert.match(dateTrigger.props.accessibilityValue.text, /September 24, 2026/)
  const swiftDatePicker = nodes.find((n) => n.type === 'expo-swift-date-picker')
  assert.ok(swiftDatePicker)
  act(() => {
    swiftDatePicker.props.onDateChange(new Date(Date.UTC(2026, 9, 15, 12, 0, 0)))
  })
  assert.deepEqual(store.getState().departureDate, { year: 2026, month: 10, day: 15 })

  // 4. NativeSelect -> SwiftUI Picker (menu style) with tag modifiers
  const picker = flatten(tree.toJSON()).find((n) => n.type === 'expo-swift-picker')
  assert.ok(picker)
  assert.equal(picker.props.selection, 'economy')
  act(() => {
    picker.props.onSelectionChange('business')
  })
  assert.equal(store.getState().seatClass, 'business')

  // 5. Menu -> SwiftUI Menu with Button items
  const menu = flatten(tree.toJSON()).find((n) => n.type === 'expo-swift-menu')
  assert.ok(menu)
  assert.equal(menu.props.label, 'Booking actions')
  const shareButton = flatten(menu).find(
    (n) => n.type === 'expo-swift-button' && n.props.label === 'Share itinerary',
  )
  assert.ok(shareButton)
  act(() => {
    shareButton.props.onPress()
  })
  assert.equal(store.getState().lastAction, 'share')

  // 6. BottomSheet -> SwiftUI BottomSheet wrapping RN children in RNHostView + reactive Redux text
  const sheets = flatten(tree.toJSON()).filter((n) => n.type === 'expo-swift-bottom-sheet')
  const fareSheet = sheets.find((s) => s.props.isPresented === true)
  assert.ok(fareSheet)
  const sheetNodes = flatten(fareSheet)
  assert.ok(sheetNodes.some((n) => n.type === 'expo-swift-rn-host-view'))
  assert.ok(
    sheetNodes.some((n) => n.type === 'RNText' && n.children?.includes('Budget cap: $650')),
    'RNHostView children stay reactively bound to Redux store',
  )
  act(() => {
    fareSheet.props.onIsPresentedChange(false)
  })
  assert.equal(store.getState().detailsOpen, false)
})

test('Android @expo/ui/jetpack-compose upgrades all 6 controls while preserving RN heading semantics, merged TalkBack switch row, and Material 3 steps', () => {
  setTestPlatformOS('android')
  const store = createBookingStore({ detailsOpen: true })
  const controls = createExpoUiControls()
  assert.ok(controls)

  const tree = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls },
      React.createElement(BookingSettingsScreen, { store }),
    ),
  )

  const nodes = flatten(tree.toJSON())
  // Outer Yoga layout and TalkBack header role remain pure React Native (solving Track A-1 Compose heading blocker!).
  assert.ok(nodes.some((n) => n.props.accessibilityRole === 'header'))
  assert.equal(nodes.filter((n) => n.type === 'expo-compose-host').length, 5) // DatePickerDialog mounts only while open

  // 1. Switch -> Compose Row with toggleable(role: 'switch') + inner Switch without onCheckedChange
  const switchRow = nodes.find(
    (n) =>
      n.type === 'expo-compose-row' &&
      n.props.modifiers?.some((m) => m.$type === 'toggleable' && m.role === 'switch'),
  )
  assert.ok(switchRow, 'labeled Android switch must merge into one TalkBack toggleable Row')
  const innerSwitch = flatten(switchRow).find((n) => n.type === 'expo-compose-switch')
  assert.ok(innerSwitch)
  assert.equal(innerSwitch.props.onCheckedChange, undefined)
  const toggleMod = switchRow.props.modifiers.find((m) => m.$type === 'toggleable')
  act(() => {
    toggleMod.handler()
  })
  assert.equal(store.getState().notifications, false)

  // 2. Slider -> Compose Material 3 Slider with step=50 over 100..1000 converted to steps=17
  const slider = flatten(tree.toJSON()).find((n) => n.type === 'expo-compose-slider')
  assert.ok(slider)
  assert.equal(slider.props.steps, 17)
  act(() => {
    slider.props.onValueChange(750)
    slider.props.onValueChangeFinished()
  })
  assert.equal(store.getState().cabinBudget, 750)

  // 3. DatePicker -> Decision 005 PickerButton opens Material 3 DatePickerDialog
  const dateTrigger = flatten(tree.toJSON()).find(
    (n) => n.props.accessibilityLabel === 'Departure date',
  )
  assert.ok(dateTrigger)
  assert.match(dateTrigger.props.accessibilityValue.text, /September 24, 2026/)
  act(() => {
    dateTrigger.props.onPress()
  })
  const dialog = flatten(tree.toJSON()).find((n) => n.type === 'expo-compose-date-picker-dialog')
  assert.ok(dialog)
  assert.equal(dialog.props.initialDate, '2026-09-24T00:00:00.000Z')
  act(() => {
    dialog.props.onDateSelected(new Date(Date.UTC(2026, 10, 2, 12, 0, 0)))
  })
  assert.deepEqual(store.getState().departureDate, { year: 2026, month: 11, day: 2 })
  assert.equal(
    flatten(tree.toJSON()).find((n) => n.type === 'expo-compose-date-picker-dialog'),
    undefined,
    'DatePickerDialog unmounts after selection',
  )

  // 4. NativeSelect -> Compose ExposedDropdownMenuBox with menuAnchor + RNHostView combobox trigger
  const selectBox = flatten(tree.toJSON()).find(
    (n) => n.type === 'expo-compose-exposed-dropdown-menu-box',
  )
  assert.ok(selectBox)
  const businessItem = flatten(selectBox).find(
    (n) =>
      n.type === 'expo-compose-dropdown-menu-item' &&
      flatten(n).some((c) => c.children?.includes('Business')),
  )
  assert.ok(businessItem)
  act(() => {
    businessItem.props.onClick()
  })
  assert.equal(store.getState().seatClass, 'business')

  // 5. Menu -> Compose DropdownMenu
  const menu = flatten(tree.toJSON()).find((n) => n.type === 'expo-compose-dropdown-menu')
  assert.ok(menu)
  const shareItem = flatten(menu).find(
    (n) =>
      n.type === 'expo-compose-dropdown-menu-item' &&
      flatten(n).some((c) => c.children?.includes('Share itinerary')),
  )
  assert.ok(shareItem)
  act(() => {
    shareItem.props.onClick()
  })
  assert.equal(store.getState().lastAction, 'share')

  // 6. BottomSheet -> Compose ModalBottomSheet wrapping RNHostView
  const sheet = flatten(tree.toJSON()).find((n) => n.type === 'expo-compose-modal-bottom-sheet')
  assert.ok(sheet)
  assert.equal(sheet.props.skipPartiallyExpanded, false)
  assert.ok(flatten(sheet).some((n) => n.type === 'expo-compose-rn-host-view'))
  act(() => {
    sheet.props.onDismissRequest()
  })
  assert.equal(store.getState().detailsOpen, false)
  assert.equal(
    flatten(tree.toJSON()).find((n) => n.type === 'expo-compose-modal-bottom-sheet'),
    undefined,
  )
  assert.equal(
    flatten(tree.toJSON()).find((n) => n.type === 'RNModal'),
    undefined,
    'closed Android ModalBottomSheet returns Fragment so RN Modal fallback never mounts',
  )
})

test('graceful null fallbacks protect vertical sliders, TalkBack valueText, custom renderDay, custom Switch JSX, strict detents, and per-control opt-out', () => {
  const ios = createExpoUiIosControls()
  const android = createExpoUiAndroidControls()

  // iOS vertical Slider -> falls back to Hozo RN adjustable slider; Android upgrades to VerticalSlider.
  const iosVertical = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: ios },
      React.createElement(Slider, { orientation: 'vertical', accessibilityLabel: 'EQ' }),
    ),
  )
  assert.equal(flatten(iosVertical.toJSON()).filter((n) => n.type.startsWith('expo-')).length, 0)
  assert.ok(flatten(iosVertical.toJSON()).some((n) => n.props.accessibilityRole === 'adjustable'))

  const androidVertical = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: android },
      React.createElement(Slider, { orientation: 'vertical', accessibilityLabel: 'EQ' }),
    ),
  )
  assert.ok(
    flatten(androidVertical.toJSON()).some((n) => n.type === 'expo-compose-vertical-slider'),
  )

  // Android Slider with custom valueText -> falls back under strictSliderAccessibility (default true)
  // so TalkBack keeps custom spoken units; iOS carries accessibilityValue natively.
  const androidCustomUnit = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: android },
      React.createElement(Slider, {
        defaultValue: 22,
        min: 16,
        max: 30,
        accessibilityLabel: 'Temperature',
        valueText: (v) => `${v}°C`,
      }),
    ),
  )
  assert.equal(
    flatten(androidCustomUnit.toJSON()).filter((n) => n.type.startsWith('expo-')).length,
    0,
  )
  assert.ok(
    flatten(androidCustomUnit.toJSON()).some((n) => n.props.accessibilityValue?.text === '22°C'),
  )

  const iosCustomUnit = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: ios },
      React.createElement(Slider, {
        defaultValue: 22,
        min: 16,
        max: 30,
        accessibilityLabel: 'Temperature',
        valueText: (v) => `${v}°C`,
      }),
    ),
  )
  const iosUnitSlider = flatten(iosCustomUnit.toJSON()).find((n) => n.type === 'expo-swift-slider')
  assert.ok(iosUnitSlider)
  assert.ok(
    iosUnitSlider.props.modifiers.some(
      (m) => m.$type === 'accessibilityValue' && m.value === '22°C',
    ),
  )

  // Custom renderDay on DatePicker -> falls back to HozoCalendar on both iOS and Android.
  for (const controls of [ios, android]) {
    const customDate = render(
      React.createElement(
        HozoNativeControlsProvider,
        { controls },
        React.createElement(DatePicker, {
          value: { year: 2026, month: 9, day: 24 },
          renderDay: (day) => `Day ${day.date.day}`,
        }),
      ),
    )
    assert.equal(flatten(customDate.toJSON()).filter((n) => n.type.startsWith('expo-')).length, 0)
  }

  // Non-string JSX Switch children -> falls back cleanly on both platforms.
  for (const controls of [ios, android]) {
    const customSwitch = render(
      React.createElement(
        HozoNativeControlsProvider,
        { controls },
        React.createElement(Switch, null, React.createElement(View)),
      ),
    )
    assert.equal(flatten(customSwitch.toJSON()).filter((n) => n.type.startsWith('expo-')).length, 0)
    assert.ok(flatten(customSwitch.toJSON()).some((n) => n.props.accessibilityRole === 'switch'))
  }

  // Strict detents on Android fall back for non-standard fractions [0.25, 0.75]; iOS maps them natively.
  const androidStrictSheet = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: createExpoUiAndroidControls({ strictSheetDetents: true }) },
      React.createElement(BottomSheet, { open: true, detents: [0.25, 0.75] }),
    ),
  )
  assert.ok(flatten(androidStrictSheet.toJSON()).some((n) => n.type === 'RNModal'))

  const iosDetentSheet = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: ios },
      React.createElement(BottomSheet, { open: true, detents: [0.25, 0.75] }),
    ),
  )
  const group = flatten(iosDetentSheet.toJSON()).find((n) => n.type === 'expo-swift-group')
  assert.ok(group)
  const detentMod = group.props.modifiers.find((m) => m.$type === 'presentationDetents')
  assert.deepEqual(detentMod.detents, [{ fraction: 0.25 }, { fraction: 0.75 }])

  // Subtree opt-out: controls={{ slider: null }} disables ONLY Slider while Switch stays native.
  const partialOptOut = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: ios },
      React.createElement(
        HozoNativeControlsProvider,
        { controls: { slider: null } },
        React.createElement(
          View,
          null,
          React.createElement(Switch, null, 'Alerts'),
          React.createElement(Slider, { accessibilityLabel: 'Budget' }),
        ),
      ),
    ),
  )
  const partialNodes = flatten(partialOptOut.toJSON())
  assert.ok(partialNodes.some((n) => n.type === 'expo-swift-toggle'))
  assert.equal(
    partialNodes.find((n) => n.type === 'expo-swift-slider'),
    undefined,
  )
  assert.ok(partialNodes.some((n) => n.props.accessibilityRole === 'adjustable'))
})

test('iOS inline datePickerMode renders compact pill when value is set and falls back to modal when null', () => {
  const inlineIos = createExpoUiIosControls({ datePickerMode: 'inline' })

  const withDate = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: inlineIos },
      React.createElement(DatePicker, {
        value: { year: 2026, month: 9, day: 24 },
        accessibilityLabel: 'Check-in',
      }),
    ),
  )
  const inlinePicker = flatten(withDate.toJSON()).find((n) => n.type === 'expo-swift-date-picker')
  assert.ok(inlinePicker)
  assert.ok(
    inlinePicker.props.modifiers.some(
      (m) => m.$type === 'datePickerStyle' && m.style === 'compact',
    ),
  )

  const withNull = render(
    React.createElement(
      HozoNativeControlsProvider,
      { controls: inlineIos },
      React.createElement(DatePicker, {
        value: null,
        placeholder: 'Pick a date',
        accessibilityLabel: 'Check-in',
      }),
    ),
  )
  // Null value preserves Decision 005 placeholder trigger + graphical sheet.
  assert.ok(flatten(withNull.toJSON()).some((n) => n.props.accessibilityLabel === 'Check-in'))
  assert.ok(flatten(withNull.toJSON()).some((n) => n.type === 'expo-swift-bottom-sheet'))
})

test('Web SSR stays pure semantic HTML/ARIA even when wrapped in HozoNativeControlsProvider', () => {
  const html = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
      import { createElement } from 'react'
      import { renderToStaticMarkup } from 'react-dom/server'
      import { HozoNativeControlsProvider } from '@hozo/behaviors'
      import { DatePicker, NativeSelect } from '@hozo/form'
      import { Menu, Slider, Switch } from '@hozo/patterns'

      const throwingControls = {
        switch: () => { throw new Error('Web must never call native switch') },
        slider: () => { throw new Error('Web must never call native slider') },
        datePicker: () => { throw new Error('Web must never call native datePicker') },
        bottomSheet: () => { throw new Error('Web must never call native bottomSheet') },
        menu: () => { throw new Error('Web must never call native menu') },
        nativeSelect: () => { throw new Error('Web must never call native nativeSelect') },
      }

      const out = renderToStaticMarkup(
        createElement(
          HozoNativeControlsProvider,
          { controls: throwingControls },
          createElement(Switch, { defaultChecked: true }, 'Alerts'),
          createElement(Slider, { defaultValue: 50, accessibilityLabel: 'Budget' }),
          createElement(DatePicker, { value: { year: 2026, month: 9, day: 24 }, accessibilityLabel: 'Departure' }),
          createElement(NativeSelect, { options: [{ value: 'a', label: 'Economy' }], accessibilityLabel: 'Cabin' }),
          createElement(Menu, { trigger: 'Actions', items: [{ label: 'Share' }] }),
        ),
      )
      process.stdout.write(out)
      `,
    ],
    { cwd: exampleRoot, encoding: 'utf8' },
  )

  assert.match(html, /role="switch"/)
  assert.match(html, /role="slider"/)
  assert.match(html, /<select\b/)
  assert.match(html, /aria-haspopup="dialog"/)
  assert.doesNotMatch(html, /expo-swift|expo-compose/)
})

test('negative TypeScript controls reject mismatched @expo/ui@58.2.1 control props', () => {
  const badComposeSlider = runTscOnSnippet({
    'bad-compose-slider.tsx': `
      import { Slider } from '@expo/ui/jetpack-compose'
      export const x = <Slider value={50} step={10} />
    `,
  })
  assert.equal(badComposeSlider.ok, false, 'Compose Slider must reject SwiftUI-style step prop')

  const badComposeSwitch = runTscOnSnippet({
    'bad-compose-switch.tsx': `
      import { Switch } from '@expo/ui/jetpack-compose'
      export const x = <Switch isOn={true} />
    `,
  })
  assert.equal(badComposeSwitch.ok, false, 'Compose Switch must reject SwiftUI-style isOn prop')

  const badSwiftToggle = runTscOnSnippet({
    'bad-swift-toggle.tsx': `
      import { Toggle } from '@expo/ui/swift-ui'
      export const x = <Toggle value={true} />
    `,
  })
  assert.equal(badSwiftToggle.ok, false, 'SwiftUI Toggle must reject Compose-style value prop')
})
