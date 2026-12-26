// What `state-classes.test.mjs` reads: each place where `@hozo/patterns` adds
// a class list to an item for the state it is in, as `@hozo/ui` uses it.

import {
  Accordion,
  AlertDialog,
  Button,
  Carousel,
  Chip,
  ColorPicker,
  Combobox,
  CommandPalette,
  DatePicker,
  FileDropzone,
  NumberInput,
  OtpInput,
  Pagination,
  PasswordInput,
  Popover,
  Select,
  Stepper,
  Tabs,
  Toaster,
  ToastProvider,
  useToast,
} from '@hozo/ui'
import { type ReactNode, useEffect } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

interface Case {
  draw: () => ReactNode
  /** The item in the state, and one that is not. */
  item: string
  plain: string
  /** Pressed in the field, which has the focus. */
  keys?: string[]
  /** Dragged over the item, which holds it there. */
  file?: boolean
  /** It cannot be pressed, so it does not answer the pointer. */
  inert?: boolean
}

const name = { accessibilityLabel: 'Fixture' }
const options = ['a', 'b', 'c'].map((value) => ({ value, label: value }))
const commands = ['a', 'b', 'c'].map((id) => ({ id, label: id, onSelect() {} }))
const page = 'button:not([aria-current]):not(:disabled), a:not([aria-current])'
const cell = '[aria-hidden]:has(> [data-hozo-otp-caret])'

const steps = ['a', 'b', 'c', 'd'].map((label) => ({ label }))
const marks = () => (
  <Stepper
    activeStep={1}
    steps={steps.map((step, at) => (at === 2 ? { ...step, status: 'error' } : step))}
  />
)
const mark = (status: string) => `[data-hozo-state=${status}] > :first-child`

function Toasts() {
  const { show } = useToast()
  useEffect(() => {
    show('a')
    show('b', { tone: 'danger' })
  }, [show])
  return <Toaster />
}

const CASES: Record<string, Case> = {
  'Carousel: the slide that is shown': {
    draw: () => (
      <Carousel {...name} picker defaultIndex={1}>
        {options.map(({ value }) => (
          <span key={value}>{value}</span>
        ))}
      </Carousel>
    ),
    item: '[aria-current]',
    plain: '[aria-current] ~ button',
  },
  'Pagination: the current page': {
    draw: () => <Pagination page={2} pageCount={3} />,
    item: '[aria-current]',
    plain: page,
  },
  'Pagination: an end': {
    draw: () => <Pagination page={1} pageCount={3} />,
    item: ':disabled',
    plain: page,
    inert: true,
  },
  'Pagination of links: an end': {
    draw: () => <Pagination page={1} pageCount={3} getPageHref={(at) => `#${at}`} />,
    item: '[aria-disabled]',
    plain: page,
    inert: true,
  },
  'OtpInput: where the next character goes': {
    draw: () => <OtpInput {...name} length={3} defaultValue="1" />,
    item: cell,
    plain: `${cell} + [aria-hidden]`,
    keys: ['End'],
  },
  'OtpInput: the last cell, once each has a character': {
    draw: () => <OtpInput {...name} length={3} defaultValue="123" />,
    item: cell,
    plain: '[data-hozo-filled]',
    keys: ['End'],
  },
  'Stepper: the current step': {
    draw: marks,
    item: '[data-hozo-state=current]',
    plain: '[data-hozo-state=upcoming]',
  },
  'Stepper: the mark of a completed step': {
    draw: marks,
    item: mark('completed'),
    plain: mark('upcoming'),
  },
  'Stepper: the mark of the current step': {
    draw: marks,
    item: mark('current'),
    plain: mark('upcoming'),
  },
  'Stepper: the mark of a step with an error': {
    draw: marks,
    item: mark('error'),
    plain: mark('upcoming'),
  },
  'Toast: danger': {
    draw: () => (
      <ToastProvider>
        <Toasts />
      </ToastProvider>
    ),
    item: 'li:nth-child(2)',
    plain: 'li',
  },
  'FileDropzone: a file over it': {
    draw: () => (
      <>
        <FileDropzone {...name}>a</FileDropzone>
        <FileDropzone {...name}>b</FileDropzone>
      </>
    ),
    item: 'button',
    plain: 'button ~ button',
    file: true,
  },
  'ColorPicker: the chosen colour': {
    draw: () => <ColorPicker {...name} presets={['#ff0000', '#0000ff']} value="#ff0000" />,
    item: '[role=radio][aria-checked=true]',
    plain: '[role=radio][aria-checked=false]',
  },
  'Select: where the arrows are': {
    draw: () => <Select {...name} defaultOpen options={options} value="a" />,
    item: '[role=option]:nth-child(3)',
    plain: '[role=option]:nth-child(2)',
    keys: ['End'],
  },
  'Combobox of several: where the arrows are': {
    draw: () => <Combobox {...name} multiple defaultOpen options={options} value={['a']} />,
    item: '[role=option]:nth-child(2)',
    plain: '[role=option]:nth-child(3)',
    keys: ['ArrowDown', 'ArrowDown'],
  },
  'CommandPalette: where the arrows are': {
    draw: () => <CommandPalette open commands={commands} />,
    item: '[data-hozo-active]',
    plain: '[role=option]:not([data-hozo-active])',
  },
}

const off = [{ id: 'a', header: 'a', label: 'a', content: 'a', disabled: true }]
const STOPPED: Record<string, () => ReactNode> = {
  Accordion: () => <Accordion items={off} />,
  // Until the answer to `onConfirm` comes, which is never here.
  AlertDialog: () => (
    <AlertDialog
      open
      title="Delete?"
      description="All of it."
      confirmLabel="Delete"
      cancelLabel="Keep"
      onConfirm={() => new Promise(() => {})}
      onCancel={() => {}}
    />
  ),
  Button: () => <Button disabled>Save</Button>,
  Carousel: () => (
    <Carousel {...name}>
      <p>a</p>
      <p>b</p>
    </Carousel>
  ),
  Chip: () => (
    <Chip disabled onRemove={() => {}}>
      a
    </Chip>
  ),
  DatePicker: () => <DatePicker {...name} disabled />,
  FileDropzone: () => (
    <FileDropzone {...name} disabled>
      a
    </FileDropzone>
  ),
  NumberInput: () => <NumberInput {...name} disabled />,
  Pagination: () => <Pagination page={1} pageCount={9} />,
  PasswordInput: () => <PasswordInput {...name} disabled />,
  Popover: () => (
    <Popover {...name} trigger="More" disabled>
      a
    </Popover>
  ),
  Select: () => <Select {...name} options={options} disabled />,
  Tabs: () => <Tabs {...name} tabs={off} />,
}

const root = createRoot(document.getElementById('root') as HTMLElement)
let drawn = 0
Object.assign(window, {
  cases: Object.entries(CASES).map(([name, { draw, ...rest }]) => ({ name, ...rest })),
  show(which: string) {
    const { draw } = CASES[which] as Case
    flushSync(() => root.render(<div key={drawn++}>{draw()}</div>))
  },
  // Tailwind writes amber before the thumb's own colours, and zinc after them.
  thumbs: ['', 'border-amber-500 outline-amber-500', 'border-zinc-500 outline-zinc-500'],
  thumb(classes: string) {
    const picker = <ColorPicker {...name} value="#ff0000" thumbClassName={classes} />
    flushSync(() => root.render(<div key={drawn++}>{picker}</div>))
  },
  /** Each draws one button or more that cannot be pressed. */
  stopped: Object.keys(STOPPED),
  stop(which: string) {
    const button = (STOPPED[which] as () => ReactNode)()
    flushSync(() => root.render(<div key={drawn++}>{button}</div>))
  },
  // The same two again, for a state the button has a background for itself.
  buttons: [
    'bg-amber-500 hover:bg-amber-600 disabled:bg-amber-700',
    'bg-zinc-500 hover:bg-zinc-600 disabled:bg-zinc-700',
  ],
  button(className: string, disabled: boolean) {
    const button = (
      <Button tone="accent" className={className} disabled={disabled}>
        Save
      </Button>
    )
    flushSync(() => root.render(<div key={drawn++}>{button}</div>))
  },
  // Second (state) class lists over a base item class list (#3125): amber comes
  // before the component's tokens in Tailwind's sheet, zinc after.
  itemColours: ['text-amber-700', 'text-zinc-500'],
  itemState(
    which: 'Pagination' | 'CommandPalette' | 'Stepper' | 'Carousel',
    base: string,
    state?: string,
  ) {
    const element =
      which === 'Pagination' ? (
        <Pagination
          page={1}
          pageCount={3}
          itemClassName={base}
          disabledItemClassName={state}
          currentItemClassName={state}
        />
      ) : which === 'CommandPalette' ? (
        <CommandPalette
          open
          portal={false}
          commands={commands}
          itemClassName={base}
          activeItemClassName={state}
        />
      ) : which === 'Stepper' ? (
        <Stepper
          activeStep={1}
          steps={steps.map((step, at) => (at === 2 ? { ...step, status: 'error' } : step))}
          indicatorClassName={base}
          completedIndicatorClassName={state}
        />
      ) : (
        <Carousel
          {...name}
          picker
          defaultIndex={1}
          pickerItemClassName={base}
          currentPickerItemClassName={state}
        >
          {options.map(({ value }) => (
            <span key={value}>{value}</span>
          ))}
        </Carousel>
      )
    flushSync(() => root.render(<div key={drawn++}>{element}</div>))
  },
  carouselColours: ['bg-amber-700', 'bg-zinc-500'],
})
