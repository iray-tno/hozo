// What `forced-colors.test.mjs` draws: each control twice, with nothing
// between the two but the state named. The words are all the same and the page
// takes the weight out of bold text, so a difference between the two pictures
// is the state being drawn and not the text.

import {
  Avatar,
  Badge,
  Button,
  Calendar,
  Carousel,
  Checkbox,
  Chip,
  ColorPicker,
  Combobox,
  CommandPalette,
  ContextMenu,
  FileDropzone,
  HozoSkeleton,
  Listbox,
  Menu,
  Pagination,
  Progress,
  RadioGroup,
  ResizablePane,
  SegmentedControl,
  Select,
  Separator,
  Slider,
  Spinner,
  Stepper,
  Switch,
  Tabs,
  Tooltip,
  Tree,
} from '@hozo/ui'
import { Markdown } from '@hozo/ui/markdown'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

interface Case {
  draw: (on: boolean) => ReactNode
  /** Pressed in the field of a list that is open: where the arrows then are. */
  keys?: (on: boolean) => string[]
  /** Done to the page once it is drawn. */
  after?: (on: boolean) => void
  /** The element to compare, when the rest of the page differs as well. */
  only?: string
  /** The element to focus and to point at, when it is not the chosen one. */
  item?: string
}

const label = 'Same'
const name = { accessibilityLabel: 'Fixture' }
// Content of the caller's own, with colours of its own. A chosen item is
// painted in the theme's colours for one, and these have to be readable there.
// Without a contrast theme they are the caller's affair, as the attribute says.
const content = (
  <span data-callers>
    <span className="text-hozo-text-muted">Same</span>{' '}
    <span className="rounded bg-hozo-accent-subtle px-1 text-hozo-accent-text">Same</span>
  </span>
)
const values = ['a', 'b', 'c']
const plain = values.map((value) => ({ value, label }))
const rich = values.map((value) => ({ value, label, render: content }))
const without = (off: string | false) =>
  values.map((value) => ({ value, label, disabled: value === off }))
const nodes = (off: string | false) =>
  without(off).map(({ value, ...rest }) => ({ ...rest, id: value }))
const day = (n: number) => ({ year: 2026, month: 9, day: n })
const month = { defaultMonth: { year: 2026, month: 9 }, locale: 'en-US' }
const commands = values.map((id) => ({
  id,
  label,
  detail: label,
  shortcut: 'S',
  onSelect: () => {},
}))
// For a shape: with its words out of sight, what is left is the shape.
const unseen = <span className="invisible">{label}</span>
const pane = { side: 'top', label, min: 20, max: 80, defaultSize: 40 } as const
const toLast = () => ['ArrowDown', 'ArrowDown', 'ArrowDown']

const CASES: Record<string, Case> = {
  'Switch: on': { draw: (on) => <Switch checked={on}>{label}</Switch> },
  'Switch, disabled: on': {
    draw: (on) => (
      <Switch disabled checked={on}>
        {label}
      </Switch>
    ),
  },
  'Checkbox: checked': { draw: (on) => <Checkbox checked={on}>{label}</Checkbox> },
  'Checkbox: partly checked': {
    draw: (on) => <Checkbox checked={on && 'mixed'}>{label}</Checkbox>,
  },
  'Checkbox, disabled: partly checked': {
    draw: (on) => (
      <Checkbox disabled checked={on && 'mixed'}>
        {label}
      </Checkbox>
    ),
  },
  'RadioGroup: chosen': {
    draw: (on) => <RadioGroup {...name} options={plain} value={on ? 'a' : 'b'} />,
  },
  'RadioGroup: disabled': {
    draw: (on) => <RadioGroup {...name} options={without(on && 'b')} value="a" />,
  },
  'SegmentedControl: chosen': {
    draw: (on) => (
      <SegmentedControl
        {...name}
        options={values.map((value) => ({ value, label: content }))}
        value={on ? 'a' : 'b'}
      />
    ),
  },
  'SegmentedControl: disabled': {
    draw: (on) => <SegmentedControl {...name} options={without(on && 'b')} value="a" />,
  },
  'SegmentedControl, chosen: disabled': {
    draw: (on) => <SegmentedControl {...name} options={without(on && 'a')} value="a" />,
  },
  'Tabs: chosen': {
    draw: (on) => (
      <Tabs {...name} tabs={values.map(() => ({ label, content: label }))} index={on ? 0 : 1} />
    ),
  },
  'Tabs, vertical: chosen': {
    draw: (on) => (
      <Tabs
        {...name}
        orientation="vertical"
        tabs={values.map(() => ({ label, content: label }))}
        index={on ? 0 : 1}
      />
    ),
  },
  'Tabs, chosen: disabled': {
    draw: (on) => (
      <Tabs
        {...name}
        tabs={without(on && 'a').map((tab) => ({ ...tab, content: label }))}
        index={0}
      />
    ),
  },
  'Chip: disabled': {
    draw: (on) => (
      <Chip selected={false} disabled={on}>
        {label}
      </Chip>
    ),
  },
  'Chip: pressed': { draw: (on) => <Chip selected={on}>{content}</Chip> },
  'Chip, pressed: disabled': {
    draw: (on) => (
      <Chip selected disabled={on}>
        {label}
      </Chip>
    ),
  },
  'Chip with a remove button: disabled': {
    draw: (on) => (
      <Chip onRemove={() => {}} disabled={on}>
        {label}
      </Chip>
    ),
  },
  'Chip with a remove button: pressed': {
    draw: (on) => (
      <Chip selected={on} onRemove={() => {}}>
        {label}
      </Chip>
    ),
  },
  'Chip, on its remove button: pressed': {
    draw: (on) => (
      <Chip selected={on} onRemove={() => {}}>
        {label}
      </Chip>
    ),
    item: '[aria-label]',
  },
  'Chip with a remove button, pressed: disabled': {
    draw: (on) => (
      <Chip selected onRemove={() => {}} disabled={on}>
        {label}
      </Chip>
    ),
  },
  'Listbox: chosen': {
    draw: (on) => <Listbox {...name} options={rich} value={on ? 'a' : 'b'} />,
  },
  'Listbox: disabled': {
    draw: (on) => <Listbox {...name} options={without(on && 'b')} value="a" />,
  },
  'Listbox, chosen: disabled': {
    draw: (on) => <Listbox {...name} options={without(on && 'a')} value="a" />,
  },
  'Tree: chosen': {
    draw: (on) => (
      <Tree
        {...name}
        nodes={values.map((id) => ({ id, label, children: [{ id: `${id}1`, label }] }))}
        selectedId={on ? 'a' : 'b'}
      />
    ),
  },
  'Tree: disabled': {
    draw: (on) => <Tree {...name} nodes={nodes(on && 'b')} selectedId="a" />,
  },
  'Tree, chosen: disabled': {
    draw: (on) => <Tree {...name} nodes={nodes(on && 'a')} selectedId="a" />,
  },
  'Pagination: current': { draw: (on) => <Pagination page={on ? 2 : 3} pageCount={5} /> },
  'Calendar: chosen': {
    draw: (on) => (
      <Calendar
        {...name}
        {...month}
        value={day(on ? 9 : 10)}
        renderDay={({ date }) => (
          <span data-callers className="text-hozo-text-muted">
            {date.day}
          </span>
        )}
      />
    ),
  },
  'Calendar: between the ends of a range': {
    draw: (on) => (
      <Calendar {...name} {...month} range value={{ start: day(7), end: day(on ? 18 : 8) }} />
    ),
    item: '[data-hozo-in-range]',
  },
  'Calendar: an end of a range': {
    draw: (on) => (
      <Calendar {...name} {...month} range value={{ start: day(on ? 9 : 7), end: day(18) }} />
    ),
    only: '[aria-label*="September 9,"]',
  },
  'Calendar: of another month': {
    draw: (on) => (
      <Calendar {...name} locale="en-US" defaultMonth={{ year: 2026, month: on ? 9 : 10 }} />
    ),
    only: '[aria-label*="October 10,"]',
  },
  'Calendar, chosen: of another month': {
    draw: (on) => (
      <Calendar
        {...name}
        locale="en-US"
        defaultMonth={{ year: 2026, month: 9 }}
        value={{ year: 2026, month: 10, day: on ? 9 : 10 }}
      />
    ),
  },
  'Calendar, chosen: disabled': {
    draw: (on) => <Calendar {...name} {...month} value={day(9)} max={day(on ? 8 : 9)} />,
  },
  'Calendar, an end of a range: disabled': {
    draw: (on) => (
      <Calendar
        {...name}
        {...month}
        range
        value={{ start: day(7), end: day(18) }}
        max={day(on ? 17 : 18)}
      />
    ),
    only: '[aria-label*="September 18,"]',
  },
  'Calendar, between the ends of a range: disabled': {
    draw: (on) => (
      <Calendar
        {...name}
        {...month}
        range
        value={{ start: day(7), end: day(18) }}
        max={day(on ? 8 : 18)}
      />
    ),
    only: '[aria-label*="September 12,"]',
  },
  // Its day is underlined, and the underline has to show on the chosen day.
  'Calendar, chosen: today': {
    draw: (on) => {
      const now = new Date()
      const today = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
      return (
        <Calendar
          {...name}
          locale="en-US"
          value={today}
          renderDay={on ? undefined : ({ date }) => date.day}
        />
      )
    },
  },
  'Stepper: current': {
    draw: (on) => (
      <Stepper steps={['One', 'Two'].map((label) => ({ label }))} activeStep={on ? 0 : -1} />
    ),
  },
  'Avatar: online, or offline': {
    draw: (on) => <Avatar name={label} status={on ? 'online' : 'offline'} />,
  },
  'Avatar: busy, or offline': {
    draw: (on) => <Avatar name={label} status={on ? 'busy' : 'offline'} />,
  },
  'Avatar: online, or busy': {
    draw: (on) => <Avatar name={label} status={on ? 'online' : 'busy'} />,
  },
  'Spinner: turned': {
    draw: (on) => (
      <div className={on ? 'w-fit rotate-90' : 'w-fit'}>
        <Spinner />
      </div>
    ),
  },
  'Spinner, large: turned': {
    draw: (on) => (
      <div className={on ? 'w-fit rotate-90' : 'w-fit'}>
        <Spinner size="lg" />
      </div>
    ),
  },
  'FileDropzone: a file over it': {
    draw: () => <FileDropzone {...name}>{label}</FileDropzone>,
    after: (on) => {
      const over = new DragEvent('dragenter', { bubbles: true, dataTransfer: new DataTransfer() })
      if (on) flushSync(() => document.querySelector('button')?.dispatchEvent(over))
    },
  },
  'ColorPicker: the colour of a swatch': {
    draw: (on) => <ColorPicker {...name} presets={[on ? '#ff0000' : '#00ff00']} value="#0000ff" />,
    only: '[role=radio]',
  },
  'ColorPicker: the chosen swatch': {
    draw: (on) => (
      <ColorPicker {...name} presets={['#888888', '#0000ff']} value={on ? '#888888' : '#0000ff'} />
    ),
    only: '[role=radio]',
  },
  'ColorPicker: the colours of a track': {
    draw: (on) => <ColorPicker {...name} value={on ? '#ff0000' : '#00ff00'} />,
    only: '[role=slider][aria-label=Saturation]',
  },
  // Between the ends, and without "2 / 4", so that only the dots differ.
  'Carousel: current': {
    draw: (on) => (
      <div className="no-count">
        <Carousel {...name} picker index={on ? 1 : 2}>
          {[1, 2, 3, 4].map((slide) => (
            <span key={slide}>{label}</span>
          ))}
        </Carousel>
      </div>
    ),
  },
  'Progress: amount': { draw: (on) => <Progress {...name} value={on ? 60 : 30} /> },
  'Progress, at 0: drawn': { draw: (on) => on && <Progress {...name} value={0} /> },
  'Progress, busy: drawn': { draw: (on) => on && <Progress {...name} /> },
  // The thumb has a border and always showed, so it is hidden: this asks
  // about the track.
  'Slider: amount': {
    draw: (on) => (
      <div className="no-thumb">
        <Slider {...name} value={on ? 60 : 30} />
      </div>
    ),
  },
  'Slider, vertical: amount': {
    draw: (on) => (
      <div className="no-thumb">
        <Slider {...name} orientation="vertical" value={on ? 60 : 30} />
      </div>
    ),
  },
  'Slider, at 0: drawn': {
    draw: (on) => <div className="no-thumb">{on ? <Slider {...name} value={0} /> : null}</div>,
  },
  'Slider: disabled': { draw: (on) => <Slider {...name} disabled={on} value={30} /> },
  'Select: chosen': {
    draw: (on) => <Select {...name} defaultOpen options={plain} value={on ? 'a' : 'b'} />,
    keys: () => ['End'],
  },
  'Select: disabled': {
    draw: (on) => <Select {...name} defaultOpen options={without(on && 'b')} value="a" />,
    keys: () => ['End'],
  },
  'Select, chosen: disabled': {
    draw: (on) => <Select {...name} defaultOpen options={without(on && 'a')} value="a" />,
    keys: () => ['End'],
  },
  'Select, chosen: where the arrows are': {
    draw: () => <Select {...name} defaultOpen options={plain} value="a" />,
    keys: (on) => (on ? ['Home'] : ['End']),
    only: '[role=option]',
  },
  'Combobox: where the arrows are': {
    draw: () => <Combobox {...name} defaultOpen options={plain} />,
    keys: (on) => (on ? ['ArrowDown'] : toLast()),
    only: '[role=option]',
  },
  'Combobox: disabled': {
    draw: (on) => <Combobox {...name} defaultOpen options={without(on && 'b')} />,
  },
  'Combobox of several: chosen': {
    draw: (on) => (
      <Combobox {...name} multiple defaultOpen options={rich} value={[on ? 'a' : 'b']} />
    ),
    keys: toLast,
  },
  'Combobox of several, chosen: disabled': {
    draw: (on) => (
      <Combobox {...name} multiple defaultOpen options={without(on && 'a')} value={['a']} />
    ),
    only: '[role=option]',
  },
  'Combobox of several, chosen: where the arrows are': {
    draw: () => <Combobox {...name} multiple defaultOpen options={plain} value={['a']} />,
    keys: (on) => (on ? ['ArrowDown'] : toLast()),
    only: '[role=option]',
  },
  'CommandPalette: where the arrows are': {
    draw: () => <CommandPalette open commands={commands} />,
    keys: (on) => (on ? [] : ['ArrowDown']),
    only: '[role=option]',
  },
  'CommandPalette: disabled': {
    draw: (on) => (
      <CommandPalette
        open
        commands={commands.map((each) => ({ ...each, disabled: on && each.id === 'b' }))}
      />
    ),
  },
  'Menu: disabled': {
    draw: (on) => <Menu {...name} trigger={label} defaultOpen items={without(on && 'b')} />,
  },
  'ContextMenu: disabled': {
    draw: (on) => (
      <ContextMenu {...name} items={without(on && 'b')}>
        <span data-callers>{label}</span>
      </ContextMenu>
    ),
  },
}

// These have no state to tell apart. The question is whether they are there.
const SHAPES: Record<string, ReactNode> = {
  'Button, accent': <Button tone="accent">{unseen}</Button>,
  'Button, danger': <Button tone="danger">{unseen}</Button>,
  'Button, accent and disabled': (
    <Button tone="accent" disabled>
      {unseen}
    </Button>
  ),
  Badge: <Badge>{unseen}</Badge>,
  Avatar: <Avatar name={label} fallback={<span />} />,
  Skeleton: <HozoSkeleton className="h-10 w-40" />,
  Separator: <Separator />,
  'Separator, vertical': (
    <div className="flex h-10">
      <Separator orientation="vertical" />
    </div>
  ),
  'Markdown, a rule': <Markdown>---</Markdown>,
  'ResizablePane, the line': <ResizablePane {...pane}>{unseen}</ResizablePane>,
  'ResizablePane, collapsed, the line': (
    <ResizablePane {...pane} collapsible collapsed>
      {unseen}
    </ResizablePane>
  ),
  Tooltip: (
    <Tooltip open content={unseen}>
      <span />
    </Tooltip>
  ),
}
for (const [name, shape] of Object.entries(SHAPES)) {
  CASES[`${name}: drawn`] = {
    draw: (on) => on && shape,
    item: 'button, [role=separator]',
  }
}

const root = createRoot(document.getElementById('root') as HTMLElement)
let drawn = 0
Object.assign(window, {
  cases: Object.entries(CASES).map(([name, { keys, only, item }]) => ({
    name,
    only,
    item,
    open: !!keys,
  })),
  /** Draws a case afresh and returns the keys to press. */
  show(which: string, on: boolean) {
    const { draw, keys, after } = CASES[which] as Case
    flushSync(() => root.render(<div key={drawn++}>{draw(on)}</div>))
    after?.(on)
    return keys?.(on) ?? null
  },
})
