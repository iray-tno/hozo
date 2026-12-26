import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'
import { unappliedOnNative } from '../apps/landing/scripts/ui-native-unapplied.mjs'
import { nonControlClassFacts } from '../packages/form/src/class-facts.native.ts'
import * as patternFacts from '../packages/patterns/src/slot-facts.native.ts'
import * as semanticFacts from '../packages/semantics/src/slot-facts.native.ts'
import {
  components,
  formComponents,
  formFactProfiles,
  ownerShadow,
  profiles,
  semanticComponents,
} from './style-slots/catalog.mjs'
import {
  checkGenerated,
  formFactSource,
  outputs,
  patternHostsSource,
  validateCatalog,
} from './style-slots/generate.mjs'
import { checkPublicProps } from './style-slots/public-props.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const nonControlSlotFacts = patternFacts.nonControlSlotConstants

test('the retired non-control module is gone and unused generated profiles shake out', async () => {
  const deleted = 'packages/patterns/src/non-control-facts.native.ts'
  assert.equal(existsSync(path.join(root, deleted)), false)
  assert.equal(Object.hasOwn(outputs(), deleted), false)
  const bundle = async (treeShaking) => {
    const result = await build({
      stdin: {
        contents:
          "export {textInputSlotConstants as facts} from './packages/patterns/src/slot-facts.native.ts'",
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      write: false,
      minify: true,
      format: 'iife',
      globalName: 'FactReceipt',
      target: 'es2022',
      treeShaking,
    })
    return result.outputFiles[0].text
  }
  const selected = await bundle(true)
  assert.deepEqual(JSON.parse(JSON.stringify(runInNewContext(`${selected};FactReceipt.facts`))), {
    'aria-disabled': false,
    'aria-selected': false,
    'aria-checked': false,
  })
  assert.doesNotMatch(selected, /aria-expanded|readOnly|__hozoSlot/)
  assert.match(
    await bundle(false),
    /aria-expanded/,
    'The positive control retains unused profiles when shaking is disabled',
  )
})

test('pattern runtime constants come from the same profiles as compiler facts without capturing live aliases', () => {
  // A profile only `@hozo/semantics` uses is generated there instead, since
  // that package cannot import `@hozo/patterns`; each profile lands once.
  const generatedProfiles = new Map([
    ...Object.entries(patternFacts),
    ...Object.entries(semanticFacts),
  ])
  assert.equal(generatedProfiles.size, Object.keys(profiles).length)
  assert.deepEqual(Object.keys(semanticFacts), ['breadcrumbLinkSlotConstants'])
  for (const [name, profile] of Object.entries(profiles)) {
    const generated = generatedProfiles.get(`${name[0].toLowerCase()}${name.slice(1)}SlotConstants`)
    assert.deepEqual(
      generated,
      Object.fromEntries(
        Object.entries(profile.facts).filter(([, value]) => typeof value === 'boolean'),
      ),
      name,
    )
    for (const [fact, value] of Object.entries(profile.facts))
      if (typeof value !== 'boolean')
        assert.equal(Object.hasOwn(generated, fact), false, `${name}.${fact} stays live`)
    for (const event of ['hovered', 'pressed', 'focused', 'focusVisible'])
      assert.equal(
        Object.hasOwn(generated, event),
        false,
        `${name}.${event} is not an inferred constant`,
      )
  }
  assert.equal(nonControlSlotFacts, patternFacts.nonControlSlotConstants)
})

test('generated form facts separate live state from constants and unavailable events', () => {
  assert.ok(formFactProfiles.TextAreaField.live.includes('readOnly'))
  assert.equal(formFactProfiles.SelectControl.constants.readOnly, true)
  assert.equal(formFactProfiles.SelectControl.constants['aria-expanded'], false)
  assert.ok(!formFactProfiles.SelectOption.live.includes('focused'))
  assert.ok(!formFactProfiles.SelectOption.live.includes('hovered'))
  assert.ok(!formFactProfiles.TextAreaField.live.includes('hovered'))
  assert.equal(formFactProfiles.CalendarDay.constants.disabled, false)
  assert.ok(formFactProfiles.CalendarDay.live.includes('aria-disabled'))
  assert.ok(!formFactProfiles.TimeValue.live.includes('pressed'))
  assert.equal(formFactProfiles.FilePicker.constants['aria-busy'], false)
  assert.ok(!Object.hasOwn(formFactProfiles.PickerButton.constants, 'aria-expanded'))
  assert.ok(formFactProfiles.PickerButton.live.includes('aria-expanded'))
  for (const bad of [
    { constants: { focused: false }, live: ['focused'] },
    { constants: { focused: 'live' }, live: [] },
    { constants: {}, live: ['pressed', 'pressed'] },
    { constants: {}, live: ['arbitraryFact'] },
    { constants: {}, live: ['data-injected";'] },
  ])
    assert.throws(() => formFactSource({ Test: bad }), /Invalid form fact profile/)
  assert.doesNotMatch(formFactSource(), /createContext|useState|function|=>/)
})

test('the form inventory matches every public Web and Native class prop without inventing compiler slots', () => {
  validateCatalog(formComponents)
  assert.equal(checkPublicProps(formComponents, 'form'), '')
  assert.equal(Object.keys(formComponents).length, 12)
  assert.equal(Object.values(formComponents).flat().length, 53)
  const auditedFormOwners = new Set([
    'form-wrapper',
    'submit-button',
    'file-picker-button',
    'file-dropzone-drag-active',
    'field-wrapper',
    'field-label',
    'field-required-mark',
    'field-description',
    'field-error',
    'input-group-box',
    'textarea-wrapper',
    'textarea-field',
    'textarea-count',
    'native-select-control',
    'native-select-indicator',
    'native-select-sheet',
    'native-select-scrim',
    'native-select-option',
    'calendar-wrapper',
    'calendar-day-cell',
    'calendar-header',
    'calendar-grid',
    'calendar-month-button',
    ...['date-picker', 'date-range-picker', 'date-time-picker'].flatMap((prefix) => [
      `${prefix}-wrapper`,
      `${prefix}-trigger`,
      `${prefix}-dialog`,
      `${prefix}-calendar-wrapper`,
      `${prefix}-calendar-day-cell`,
      `${prefix}-calendar-header`,
      `${prefix}-calendar-grid`,
      `${prefix}-calendar-month-button`,
    ]),
    'date-time-picker-done-button',
    'time-picker-wrapper',
    'time-picker-field-group',
    'time-picker-value-spinbutton',
    'time-picker-period-button',
    'time-picker-step-button',
  ])
  assert.ok(
    Object.values(formComponents)
      .flat()
      .every(
        (slot) =>
          slot.lowering === 'component-managed' &&
          (slot.owner === 'pending-audit' || auditedFormOwners.has(slot.owner)) &&
          !slot.callback &&
          !slot.profile,
      ),
  )
  assert.equal(
    Object.values(formComponents)
      .flat()
      .filter((slot) => slot.owner === 'pending-audit').length,
    0,
  )
  assert.ok(!outputs()['crates/hozo_ir/src/class_slots.rs'].includes('Self::Calendar'))
})

test('form slot type discovery rejects missing, spurious and missing-component inventory', () => {
  const changed = structuredClone(formComponents)
  changed.Calendar = changed.Calendar.filter((slot) => slot.classProp !== 'dayClassName')
  delete changed.Form
  changed.TextArea.push({ ...changed.TextArea[0], classProp: 'inventedClassName' })
  const error = checkPublicProps(changed, 'form')
  assert.match(error, /Calendar\.dayClassName/)
  assert.match(error, /Form\.\*/)
  assert.match(error, /TextArea\.inventedClassName/)
})

test('form and pattern runtime facts are generated from one NonControl profile without event claims', () => {
  const expected = {
    disabled: false,
    enabled: false,
    readOnly: true,
    'aria-disabled': false,
    'aria-selected': false,
    'aria-checked': false,
  }
  assert.deepEqual(nonControlClassFacts, expected)
  assert.deepEqual(nonControlSlotFacts, expected)
  const changed = structuredClone(profiles)
  changed.NonControl.facts['aria-selected'] = { alias: '__hozoSlotSelected' }
  assert.throws(
    () => outputs(components, changed),
    /constant booleans|Facts need a consuming callback/,
  )
  const generated = outputs()
  const formFacts = generated['packages/form/src/class-facts.native.ts']
  assert.match(formFacts, /^\/\/ Generated by scripts\/style-slots\/generate.mjs/)
  assert.doesNotMatch(formFacts, /hovered|focused|pressed|createContext|useContext/)
})

test('UI sources add no definitely unused Native class props beyond the known Web-only slots', () => {
  const directory = path.join(root, 'packages/ui/src')
  const findings = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /(?<!\.test)\.tsx$/.test(entry.name))
    .flatMap(({ name }) =>
      unappliedOnNative(root, path.join(directory, name)).map(({ element, prop }) => [
        name,
        element,
        prop,
      ]),
    )
  // Web file-drag activity has no Native equivalent; keep the residual
  // visible until there is actual Native file-drag delivery.
  // A Select's list is a sheet there, with its own classes, and a row in it
  // takes the focus itself instead of being named as active (#2933).
  assert.deepEqual(findings, [
    ['file-dropzone.tsx', 'FileDropzone', 'activeClassName'],
    ['select.tsx', 'SelectPattern', 'listClassName'],
    ['select.tsx', 'SelectPattern', 'activeOptionClassName'],
  ])
})

test('slot usage keeps findings for distinct imported JSX names and narrows by preview element', (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'hozo-slot-usage-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'Example.tsx')
  writeFileSync(
    file,
    `
    import {FileDropzone, HozoFileDropzone as Alias} from '@hozo/form'
    export const Example = () => <>
      <FileDropzone activeClassName="bg-red-500" />
      <Alias activeClassName="bg-red-500" />
      <Alias activeClassName="bg-blue-500" />
    </>
  `,
  )
  assert.deepEqual(unappliedOnNative(root, file), [
    { element: 'FileDropzone', prop: 'activeClassName' },
    { element: 'Alias', prop: 'activeClassName' },
  ])
  assert.deepEqual(unappliedOnNative(root, file, 'Alias'), [
    { element: 'Alias', prop: 'activeClassName' },
  ])
})

test('the owner shadow replaces spike JSON without promoting pending catalog slots', () => {
  const rendered = outputs()
  assert.deepEqual(JSON.parse(rendered['scripts/style-slots/owner-shadow.json']), ownerShadow)
  const allComponents = { ...components, ...formComponents }
  const pendingSpikes = new Set()
  const auditedOwners = new Set([
    'BottomSheet.handle',
    'BottomSheet.scrim',
    'BottomSheet.sheet',
    'BottomSheet.handleBar',
    'Toolbar.root',
    'CodeBlock.root',
    'CodeBlock.line',
    'CodeBlock.gutter',
    'CodeBlock.ins',
    'CodeBlock.del',
    'CodeBlock.mark',
    'CodeBlock.copy',
    'CodeBlock.caption',
    'Checkbox.root',
    'Switch.root',
    'Alert.root',
    'Tooltip.root',
    'Accordion.root',
    'BottomSheet.root',
    'Drawer.root',
    'Popover.root',
    'RadioGroup.root',
    'Slider.root',
    'Tabs.root',
    'Tree.root',
    'Tabs.Tab',
    'Tabs.tabList',
    'Tabs.panel',
    'Drawer.scrim',
    'Drawer.panel',
    'Popover.trigger',
    'Popover.panel',
    'RadioGroup.option',
    'Tree.row',
    'Splitter.root',
    'ResizablePane.root',
    'ResizablePane.pane',
    'ResizablePane.handle',
    'Slider.thumb',
    'Slider.fill',
    'Slider.rail',
    'Accordion.section',
    'Accordion.heading',
    'Accordion.trigger',
    'Accordion.panel',
    'Accordion.panelContent',
    'Form.root',
    'SubmitButton.root',
    'FileDropzone.root',
    'FileDropzone.active',
    'Field.root',
    'Field.label',
    'Field.required',
    'Field.description',
    'Field.error',
    'TextArea.root',
    'TextArea.field',
    'TextArea.count',
    'NativeSelect.root',
    'NativeSelect.indicator',
    'NativeSelect.sheet',
    'NativeSelect.scrim',
    'NativeSelect.option',
    'Calendar.root',
    'Calendar.header',
    'Calendar.grid',
    'Calendar.monthButton',
    'Calendar.day',
    ...['DatePicker', 'DateRangePicker', 'DateTimePicker'].flatMap((component) =>
      ['root', 'trigger', 'dialog', 'calendar', 'header', 'grid', 'monthButton', 'day'].map(
        (part) => `${component}.${part}`,
      ),
    ),
    'DateTimePicker.done',
    'TimePicker.root',
    'TimePicker.field',
    'TimePicker.value',
    'TimePicker.period',
    'TimePicker.step',
    'Carousel.root',
    'Carousel.controls',
    'Carousel.control',
    'Carousel.position',
    'Carousel.slide',
    'Carousel.picker',
    'Carousel.pickerItem',
    'Carousel.currentPickerItem',
    'AlertDialog.panel',
    'CheckboxGroup.root',
    'ToastViewport.root',
    'InputGroup.root',
  ])
  for (const contract of ownerShadow.contracts) {
    const [component] = contract.owner.split('.')
    const slot = allComponents[component].find((slot) => slot.classProp === contract.classProp)
    assert.ok(slot, 'a shadow contribution must refer to an inventoried class prop')
    if (pendingSpikes.has(contract.owner)) assert.equal(slot.owner, 'pending-audit')
    else assert.notEqual(slot.owner, 'pending-audit')
    assert.equal(contract.audit, auditedOwners.has(contract.owner) ? 'audited' : 'unknown')
    assert.equal(slot.callback, undefined, 'shadow data must not add a Primitive callback route')
  }
})

test('ColorPicker thumb focus belongs to each slider, separate from swatch pointer and input facts', () => {
  const thumb = components.ColorPicker.find((slot) => slot.classProp === 'thumbClassName')
  assert.equal(thumb.callback, 'hozoThumbStyle')
  assert.equal(thumb.focus, true)
  assert.equal(thumb.pointer, false)
  assert.equal(thumb.profile, 'SliderThumb')
  assert.equal(profiles.SliderThumb.facts.disabled, false)
  assert.equal(profiles.SliderThumb.facts.enabled, false)
  assert.deepEqual(profiles.SliderThumb.facts['aria-disabled'], { alias: '__hozoSlotAriaDisabled' })
})

test('the one catalog generates current IR mappings, Native callback contracts and constant/live facts', () => {
  assert.deepEqual(checkGenerated(), [])
  const rendered = outputs()
  const facts = rendered['packages/patterns/src/slot-facts.native.ts']
  assert.ok(
    !/^import |^export (function|class) |=>/m.test(facts),
    'no runtime registry or evaluator',
  )
  const semanticFactSource = rendered['packages/semantics/src/slot-facts.native.ts']
  assert.equal(
    (facts.match(/^export const [a-zA-Z]+SlotConstants = \{$/gm) ?? []).length +
      (semanticFactSource.match(/^export const [a-zA-Z]+SlotConstants = \{$/gm) ?? []).length,
    Object.keys(profiles).length,
  )
  assert.ok(facts.includes('readOnly: true'), 'constant truth is distinct from an unavailable fact')
  assert.ok(
    facts.includes("'aria-checked': false"),
    'Native announcements do not invent Web attributes',
  )
  // The compiler's tables cover both catalogs.
  const lowered = [...Object.values(components), ...Object.values(semanticComponents)]
  const besidesRoots = lowered
    .flat()
    .filter((slot) => ['secondary', 'web-only'].includes(slot.lowering))
  assert.equal(
    (rendered['crates/hozo_ir/src/class_slots.rs'].match(/ClassSlot \{/g) ?? []).length,
    besidesRoots.length,
  )
  const callbacks = lowered.flat().filter((slot) => slot.callback)
  assert.equal(
    (rendered['crates/hozo_native/src/pattern_contracts.rs'].match(/Some\(InteractionSlot/g) ?? [])
      .length,
    callbacks.length,
  )
})

test('real Web and Native exported props include every catalog slot, style prop and declared callback ABI', () => {
  assert.equal(checkPublicProps(), '')
})

test("@hozo/semantics' catalogued components declare their slots, style props and callback ABI", () => {
  assert.equal(checkPublicProps(semanticComponents, 'semantics'), '')
  // Negative control: a slot the component does not declare is reported.
  const spurious = structuredClone(semanticComponents)
  spurious.Breadcrumb.push({ ...spurious.Breadcrumb[1], classProp: 'separatorClassName' })
  assert.match(checkPublicProps(spurious, 'semantics'), /Breadcrumb\.separatorClassName/)
})

test('removing a public slot or whole component from the catalog fails independent type discovery', () => {
  const missing = structuredClone(components)
  missing.Chip = missing.Chip.filter((slot) => slot.classProp !== 'className')
  delete missing.OtpInput
  const output = checkPublicProps(missing)
  assert.match(output, /Chip\.className/)
  assert.match(output, /OtpInput\.\*/)
})

test('spurious slots and missing private callback declarations are not silently accepted', () => {
  const spurious = structuredClone(components)
  spurious.Chip.push({ ...spurious.Chip[0], classProp: 'inventedClassName', callback: undefined })
  spurious.Chip[0].callback = 'hozoMissingStyle'
  spurious.Combobox.find((slot) => slot.classProp === 'inputClassName').placeholderColorProp =
    'hozoMissingPlaceholderTextColor'
  const output = checkPublicProps(spurious)
  assert.match(output, /Chip\.inventedClassName/)
  assert.match(output, /Chip\.hozoMissingStyle/)
  assert.match(output, /Combobox\.hozoMissingPlaceholderTextColor/)
})

test('catalog validation refuses duplicate, unknown and ambiguous owner declarations', () => {
  const duplicate = structuredClone(components)
  duplicate.Chip.push(duplicate.Chip[0])
  assert.throws(() => validateCatalog(duplicate), /Duplicate Chip.className/)
  const missing = structuredClone(components)
  missing.Chip[0].profile = 'Unknown'
  assert.throws(() => validateCatalog(missing), /Unknown profile/)
  missing.Chip[0].profile = 'Chip'
  delete missing.Chip[0].focus
  assert.throws(() => validateCatalog(missing), /Incomplete owner/)
  const unknown = structuredClone(profiles)
  unknown.Chip.facts.checked = false
  assert.throws(() => validateCatalog(components, unknown), /Unknown fact/)
  const inside = structuredClone(profiles)
  inside.Chip.facts['has-checked'] = false
  assert.throws(() => validateCatalog(components, inside), /Unknown fact: Chip.has-checked/)
  const noConsumer = structuredClone(components)
  noConsumer.Pagination.find((slot) => slot.classProp === 'ellipsisClassName').profile =
    'Pagination'
  assert.throws(() => validateCatalog(noConsumer), /Facts need a consuming callback/)
  const conflicting = structuredClone(components)
  conflicting.Chip[0].events = 'unavailable'
  assert.throws(() => validateCatalog(conflicting), /Conflicting event owner/)
  const noPlaceholderOwner = structuredClone(components)
  const input = noPlaceholderOwner.Combobox.find((slot) => slot.classProp === 'inputClassName')
  delete input.callback
  input.profile = 'NonControl'
  assert.throws(() => validateCatalog(noPlaceholderOwner), /Invalid placeholder prop owner/)
})

test('semantic callback parameters belong to each slot, not the union of its widget siblings', () => {
  const future = structuredClone(components)
  Object.assign(
    future.ColorPicker.find((slot) => slot.classProp === 'inputClassName'),
    {
      owner: 'real-input',
      profile: 'TextInput',
      callback: 'hozoInputStyle',
      focus: true,
      pointer: false,
    },
  )
  const native = outputs(future)['crates/hozo_native/src/pattern_contracts.rs']
  const parameters = native.slice(
    native.indexOf('fn semantic_parameters'),
    native.indexOf('fn interaction_slot'),
  )
  const swatches = parameters
    .split('\n')
    .find((line) => line.includes('Primitive::ColorPicker') && line.includes('swatchClassName'))
  const input = parameters
    .split('\n')
    .find((line) => line.includes('Primitive::ColorPicker') && line.includes('inputClassName'))
  assert.match(input, /readOnly: __hozoSlotReadOnly/)
  assert.doesNotMatch(input, /__hozoSlotAriaChecked/)
  assert.match(swatches, /__hozoSlotAriaChecked/)
  assert.doesNotMatch(swatches, /readOnly/)
})

test('Listbox and Combobox share option facts, not focus ownership or selection meaning', () => {
  const listbox = components.Listbox.find((slot) => slot.classProp === 'optionClassName')
  const combobox = components.Combobox.find((slot) => slot.classProp === 'optionClassName')
  assert.equal(listbox.profile, 'ListOption')
  assert.equal(listbox.profile, combobox.profile)
  assert.equal(listbox.focus, true)
  assert.equal(combobox.focus, false)
  assert.equal(listbox.gate, 'each-option')
  assert.equal(combobox.gate, 'each-filtered-option')
})

test('Menu separates a real enabled button from non-form action divs', () => {
  const trigger = components.Menu.find((slot) => slot.classProp === 'triggerClassName')
  const item = components.Menu.find((slot) => slot.classProp === 'itemClassName')
  assert.equal(trigger.profile, 'MenuTrigger')
  assert.equal(item.profile, 'MenuItem')
  assert.equal(profiles.MenuTrigger.facts.enabled, true)
  assert.equal(profiles.MenuItem.facts.enabled, false)
  assert.equal(profiles.MenuItem.facts['aria-selected'], false)
  assert.deepEqual(
    Object.keys(profiles.MenuTrigger.facts).filter(
      (key) => typeof profiles.MenuTrigger.facts[key] === 'object',
    ),
    ['aria-expanded'],
  )
  assert.deepEqual(
    Object.keys(profiles.MenuItem.facts).filter(
      (key) => typeof profiles.MenuItem.facts[key] === 'object',
    ),
    ['aria-disabled'],
  )
})

test('audited decorative slots supply the same constant facts without inventing an interaction ABI', () => {
  assert.deepEqual(nonControlSlotFacts, profiles.NonControl.facts)
  const decorative = Object.values(components)
    .flat()
    .filter((slot) => slot.profile === 'NonControl')
  assert.equal(decorative.length, 29)
  assert.deepEqual(
    components.Avatar.filter((slot) => slot.profile === 'NonControl').map((slot) => slot.classProp),
    ['className', 'imageClassName', 'fallbackClassName', 'statusClassName'],
  )
  assert.deepEqual(
    components.CommandPalette.filter((slot) => slot.profile === 'NonControl').map(
      (slot) => slot.classProp,
    ),
    [
      'className',
      'scrimClassName',
      'panelClassName',
      'listClassName',
      'groupHeadingClassName',
      'detailClassName',
      'shortcutClassName',
      'emptyClassName',
    ],
  )
  assert.ok(
    decorative.every(
      (slot) =>
        ['root', 'secondary'].includes(slot.lowering) &&
        !slot.callback &&
        slot.events === 'unavailable',
    ),
  )
  assert.ok(
    decorative.every(
      (slot) => ![slot.owner, slot.gate, slot.composition].includes('pending-audit'),
    ),
  )
  for (const key of ['hovered', 'pressed', 'focused', 'focusVisible'])
    assert.equal(Object.hasOwn(nonControlSlotFacts, key), false, `${key} is unavailable, not false`)
})

test('the contract checks run outside Turbo cached tests and keep pending owners explicit', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.ok(pkg.scripts['test:publishing'].includes('scripts/style-slots.test.mjs'))
  const pending = Object.values(components)
    .flat()
    .filter((slot) => slot.owner === 'pending-audit')
  assert.equal(pending.length, 0, 'all catalog slots are now audited')
  assert.ok(pending.every((slot) => !slot.callback && !slot.profile))
  const unused = components.ColorPicker.find((slot) => slot.classProp === 'eyeDropperClassName')
  assert.equal(unused.lowering, 'web-only')
  assert.ok(unused.reason)
})

test('text hosts are authored once in the catalog; the Rust table is its generated copy', () => {
  const rust = outputs()['crates/hozo_parser/src/pattern_hosts.rs']
  assert.ok(rust.includes('("@hozo/patterns", "Checkbox", true),'))
  const host = { package: '@hozo/patterns', export: 'Alert', sharesState: false }
  assert.throws(() => patternHostsSource([host, host]), /duplicate text host/)
  assert.throws(() => patternHostsSource([{ ...host, sharesState: 'no' }]), /Invalid/)
  assert.throws(() => patternHostsSource([{ ...host, package: 'patterns' }]), /Invalid/)
})
