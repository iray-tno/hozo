// Verifies the opt-in `HozoNativeControlsProvider` seam (#2529 Track A-2)
// against the real React Native implementations of `Switch`, `Slider`,
// `BottomSheet`, `Menu`, `DatePicker`, and `NativeSelect`.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

import './native-render.ts'

const require = createRequire(import.meta.url)

const react = require('react') as {
  createElement: (type: unknown, props?: unknown, ...children: unknown[]) => unknown
}
const renderer = require('react-test-renderer') as {
  create: (element: unknown) => {
    toJSON: () => JsonNode | JsonNode[] | null
    update: (element: unknown) => void
  }
  act: (callback: () => void) => void
}

const { HozoNativeControlsProvider } = require('@hozo/behaviors') as {
  HozoNativeControlsProvider: unknown
}
const { HozoSwitch } = require('../../patterns/src/toggle.native.tsx') as {
  HozoSwitch: unknown
}
const { HozoSlider } = require('../../patterns/src/slider.native.tsx') as {
  HozoSlider: unknown
}
const { HozoBottomSheet } = require('../../patterns/src/bottom-sheet.native.tsx') as {
  HozoBottomSheet: unknown
}
const { HozoMenu } = require('../../patterns/src/menu.native.tsx') as {
  HozoMenu: unknown
}
const { HozoDatePicker } = require('../../form/src/date-picker.native.tsx') as {
  HozoDatePicker: unknown
}
const { HozoNativeSelect, NativeSelectProvider } =
  require('../../form/src/native-select.native.tsx') as {
    HozoNativeSelect: unknown
    NativeSelectProvider: unknown
  }

type JsonNode = {
  type: string
  props: Record<string, unknown>
  children: (JsonNode | string)[] | null
}

function flatten(node: JsonNode | JsonNode[] | null | string): JsonNode[] {
  if (node === null || typeof node === 'string') return []
  if (Array.isArray(node)) return node.flatMap(flatten)
  return [node, ...(node.children ?? []).flatMap(flatten)]
}

function render(element: unknown) {
  let root: {
    toJSON: () => JsonNode | JsonNode[] | null
    update: (el: unknown) => void
  } | null = null
  renderer.act(() => {
    root = renderer.create(element)
  })
  if (!root) throw new Error('renderer did not commit')
  return root as {
    toJSON: () => JsonNode | JsonNode[] | null
    update: (el: unknown) => void
  }
}

test('Switch: default unchanged, provider owns render + uncontrolled state, null falls back, disabled guards changes', () => {
  const baseline = render(react.createElement(HozoSwitch, { defaultChecked: false }, 'Wi-Fi'))
  assert.ok(flatten(baseline.toJSON()).some((n) => n.props.accessibilityRole === 'switch'))

  const seenChanges: boolean[] = []
  let lastProps: Record<string, unknown> | null = null
  const tree = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          switch: (p: Record<string, unknown>) => {
            lastProps = p
            return react.createElement('NativeSwitchHost', {
              checked: p.checked,
              label: p.label,
              disabled: p.disabled,
            })
          },
        },
      },
      react.createElement(
        HozoSwitch,
        { defaultChecked: false, onCheckedChange: (v: boolean) => seenChanges.push(v) },
        'Wi-Fi',
      ),
    ),
  )

  const nodes = flatten(tree.toJSON())
  assert.equal(nodes[0]?.type, 'NativeSwitchHost')
  assert.equal(nodes[0]?.props.checked, false)
  assert.equal(nodes[0]?.props.label, 'Wi-Fi')

  assert.ok(lastProps)
  const capturedSwitch = lastProps as Record<string, unknown>
  renderer.act(() => {
    ;(capturedSwitch.onCheckedChange as (v: boolean) => void)(true)
  })
  assert.deepEqual(seenChanges, [true])
  assert.equal(flatten(tree.toJSON())[0]?.props.checked, true)

  // Returning null falls back to Hozo's built-in accessible Pressable switch.
  const fallback = render(
    react.createElement(
      HozoNativeControlsProvider,
      { controls: { switch: () => null } },
      react.createElement(HozoSwitch, { defaultChecked: true }, 'Fallback'),
    ),
  )
  assert.ok(flatten(fallback.toJSON()).some((n) => n.props.accessibilityRole === 'switch'))

  // Disabled switch ignores native onCheckedChange callbacks.
  const disabledChanges: boolean[] = []
  let disabledProps: Record<string, unknown> | null = null
  render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          switch: (p: Record<string, unknown>) => {
            disabledProps = p
            return react.createElement('NativeSwitchHost', p)
          },
        },
      },
      react.createElement(
        HozoSwitch,
        { disabled: true, onCheckedChange: (v: boolean) => disabledChanges.push(v) },
        'Locked',
      ),
    ),
  )
  assert.ok(disabledProps)
  const capturedDisabled = disabledProps as Record<string, unknown>
  renderer.act(() => {
    ;(capturedDisabled.onCheckedChange as (v: boolean) => void)(true)
  })
  assert.deepEqual(disabledChanges, [])
})

test('Slider: provider snaps through slider-rules and supports vertical null fallback', () => {
  const changes: number[] = []
  const commits: number[] = []
  let captured: Record<string, unknown> | null = null

  const tree = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          slider: (p: Record<string, unknown>) => {
            if (p.orientation === 'vertical') return null
            captured = p
            return react.createElement('NativeSliderHost', { value: p.value })
          },
        },
      },
      react.createElement(HozoSlider, {
        defaultValue: 20,
        min: 0,
        max: 100,
        step: 10,
        accessibilityLabel: 'Volume',
        onValueChange: (v: number) => changes.push(v),
        onValueCommit: (v: number) => commits.push(v),
      }),
    ),
  )

  assert.equal(flatten(tree.toJSON())[0]?.type, 'NativeSliderHost')
  assert.equal(flatten(tree.toJSON())[0]?.props.value, 20)

  assert.ok(captured)
  const capturedSlider = captured as Record<string, unknown>
  renderer.act(() => {
    ;(capturedSlider.onValueChange as (v: number) => void)(47.2)
    ;(capturedSlider.onValueCommit as (v: number) => void)(47.2)
  })
  assert.deepEqual(changes, [50])
  assert.deepEqual(commits, [50])
  assert.equal(flatten(tree.toJSON())[0]?.props.value, 50)

  // Vertical orientation returns null -> falls back to Hozo's adjustable slider.
  const vertical = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          slider: (p: Record<string, unknown>) =>
            p.orientation === 'vertical' ? null : react.createElement('NativeSliderHost'),
        },
      },
      react.createElement(HozoSlider, { orientation: 'vertical', accessibilityLabel: 'Gain' }),
    ),
  )
  assert.ok(flatten(vertical.toJSON()).some((n) => n.props.accessibilityRole === 'adjustable'))
})

test('DatePicker: preserves Decision 005 trigger via renderTrigger and detects custom vs default renderDay', () => {
  const picked: unknown[] = []
  let captured: Record<string, unknown> | null = null
  const defaultDayRenderer = Object.assign(() => null, { hozoDefaultDayRenderer: true })

  const tree = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          datePicker: (p: Record<string, unknown>) => {
            if (p.hasCustomDayRenderer) return null
            captured = p
            return react.createElement(
              'NativeDatePickerHost',
              { open: p.open },
              (p.renderTrigger as () => unknown)(),
            )
          },
        },
      },
      react.createElement(HozoDatePicker, {
        value: { year: 2026, month: 9, day: 24 },
        locale: 'en-US',
        accessibilityLabel: 'Departure',
        renderDay: defaultDayRenderer,
        onChange: (d: unknown) => picked.push(d),
      }),
    ),
  )

  const nodes = flatten(tree.toJSON())
  assert.equal(nodes[0]?.type, 'NativeDatePickerHost')
  assert.equal(captured?.hasCustomDayRenderer, false)
  // Decision 005: trigger carries both accessibilityLabel and accessibilityValue.text
  const trigger = nodes.find((n) => n.props.accessibilityLabel === 'Departure')
  assert.ok(trigger)
  assert.match((trigger.props.accessibilityValue as { text: string }).text, /September 24, 2026/)

  assert.ok(captured)
  const capturedPicker = captured as Record<string, unknown>
  renderer.act(() => {
    ;(capturedPicker.onChange as (d: unknown) => void)({ year: 2026, month: 10, day: 1 })
  })
  assert.deepEqual(picked, [{ year: 2026, month: 10, day: 1 }])

  // A caller-supplied custom renderDay sets hasCustomDayRenderer=true and falls back.
  const customTree = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          datePicker: (p: Record<string, unknown>) => {
            if (p.hasCustomDayRenderer) return null
            return react.createElement('NativeDatePickerHost')
          },
        },
      },
      react.createElement(HozoDatePicker, {
        value: { year: 2026, month: 9, day: 24 },
        renderDay: () => 'custom',
      }),
    ),
  )
  assert.ok(!flatten(customTree.toJSON()).some((n) => n.type === 'NativeDatePickerHost'))
})

test('BottomSheet and Menu delegate to native controls and preserve children / trigger / items', () => {
  let closed = false
  let sheetCaptured: Record<string, unknown> | null = null
  const sheetTree = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          bottomSheet: (p: Record<string, unknown>) => {
            sheetCaptured = p
            return react.createElement('NativeSheetHost', { open: p.open }, p.children)
          },
        },
      },
      react.createElement(
        HozoBottomSheet,
        { open: true, detents: [0.5, 1], onClose: () => (closed = true) },
        react.createElement('SheetBody', null, 'Details'),
      ),
    ),
  )
  assert.equal(flatten(sheetTree.toJSON())[0]?.type, 'NativeSheetHost')
  assert.ok(sheetCaptured)
  const capturedSheet = sheetCaptured as Record<string, unknown>
  assert.deepEqual(capturedSheet.detents, [0.5, 1])
  ;(capturedSheet.onClose as () => void)()
  assert.equal(closed, true)

  let selected = false
  let menuCaptured: Record<string, unknown> | null = null
  const menuTree = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          menu: (p: Record<string, unknown>) => {
            menuCaptured = p
            return react.createElement(
              'NativeMenuHost',
              { triggerLabel: p.triggerLabel },
              (p.renderTrigger as () => unknown)(),
            )
          },
        },
      },
      react.createElement(HozoMenu, {
        trigger: 'Actions',
        items: [{ label: 'Archive', onSelect: () => (selected = true) }],
      }),
    ),
  )
  assert.equal(flatten(menuTree.toJSON())[0]?.type, 'NativeMenuHost')
  assert.ok(menuCaptured)
  const capturedMenu = menuCaptured as Record<string, unknown>
  assert.equal(capturedMenu.triggerLabel, 'Actions')
  ;(capturedMenu.items as { onSelect: () => void }[])[0]?.onSelect()
  assert.equal(selected, true)
})

test('NativeSelect: NativeSelectProvider takes precedence over HozoNativeControlsProvider.nativeSelect', () => {
  let presenterCalls = 0
  let nativeControlsCalls = 0

  // With NativeSelectProvider present, HozoNativeControlsProvider.nativeSelect is bypassed.
  const withPresenter = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          nativeSelect: () => {
            nativeControlsCalls++
            return react.createElement('NativeSelectHost')
          },
        },
      },
      react.createElement(
        NativeSelectProvider,
        {
          presenter: {
            present: () => {
              presenterCalls++
            },
          },
        },
        react.createElement(HozoNativeSelect, {
          options: [{ value: 'a', label: 'Alpha' }],
          accessibilityLabel: 'Plan',
        }),
      ),
    ),
  )
  assert.equal(nativeControlsCalls, 0)
  const combobox = flatten(withPresenter.toJSON()).find(
    (n) => n.props.accessibilityRole === 'combobox',
  )
  assert.ok(combobox)
  renderer.act(() => {
    ;(combobox.props.onPress as () => void)()
  })
  assert.equal(presenterCalls, 1)

  // Without NativeSelectProvider, HozoNativeControlsProvider.nativeSelect runs.
  let selectCaptured: Record<string, unknown> | null = null
  const withoutPresenter = render(
    react.createElement(
      HozoNativeControlsProvider,
      {
        controls: {
          nativeSelect: (p: Record<string, unknown>) => {
            selectCaptured = p
            return react.createElement(
              'NativeSelectHost',
              { open: p.open, value: p.value },
              (p.renderTrigger as () => unknown)(),
            )
          },
        },
      },
      react.createElement(HozoNativeSelect, {
        defaultValue: 'a',
        options: [
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta' },
        ],
        accessibilityLabel: 'Plan',
      }),
    ),
  )
  const hostNodes = flatten(withoutPresenter.toJSON())
  assert.equal(hostNodes[0]?.type, 'NativeSelectHost')
  assert.equal(hostNodes[0]?.props.value, 'a')
  // Pressing renderTrigger toggles `open` cleanly without invoking ActionSheetIOS.
  const innerTrigger = hostNodes.find((n) => n.props.accessibilityRole === 'combobox')
  assert.ok(innerTrigger)
  renderer.act(() => {
    ;(innerTrigger.props.onPress as () => void)()
  })
  assert.equal(flatten(withoutPresenter.toJSON())[0]?.props.open, true)
  assert.ok(selectCaptured)
  const capturedSelect = selectCaptured as Record<string, unknown>
  renderer.act(() => {
    ;(capturedSelect.onValueChange as (v: string) => void)('b')
  })
  assert.equal(flatten(withoutPresenter.toJSON())[0]?.props.value, 'b')
})
