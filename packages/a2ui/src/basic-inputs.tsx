// The Basic Catalog's button, dialog and inputs.

import { Button as Pressable, Text, View } from '@hozo/core'
import {
  Button,
  Checkbox,
  Chip,
  DatePicker,
  DateTimePicker,
  Dialog,
  Field,
  Input,
  RadioGroup,
  Slider,
  TextArea,
  TimePicker,
} from '@hozo/ui'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useRef,
  useState,
} from 'react'
import {
  Container,
  type InsideButton,
  InsideButtonContext,
  InsideCardContext,
  NamedByIconContext,
  type Presenter,
} from './basic-context.tsx'
import {
  formatIsoDate,
  formatIsoDateTime,
  formatIsoTime,
  parseIsoDate,
  parseIsoDateTime,
  parseIsoTime,
} from './datetime.ts'
import type { A2uiPresenterProps } from './engine.ts'
import { numberOf, stringArrayOf, textOf } from './presenter-values.ts'
import type { A2uiAction, A2uiWritableValue } from './protocol.ts'
import { regexProblem } from './regex-guard.ts'

/** The words the catalog adds of its own; everything else is the agent's. */
export interface A2uiBasicLabels {
  /** On the button that closes a `Modal`. */
  readonly close: string
  /** Names a `Modal` whose component has no `@accessibility` label. */
  readonly dialog: string
  /** Names the search field of a filterable `ChoicePicker`. */
  readonly filter: string
  /** Names a `DateTimeInput` without a label. */
  readonly date: string
  readonly time: string
  /** Names a `Slider` without a label. */
  readonly slider: string
  /** For v0.9.1's `validationRegexp`, which has no message. */
  readonly invalid: string
}

const LABELS: A2uiBasicLabels = {
  close: 'Close',
  dialog: 'Dialog',
  filter: 'Filter options',
  date: 'Date',
  time: 'Time',
  slider: 'Value',
  invalid: 'This is not in the expected format.',
}

type OpenerRef =
  NonNullable<ComponentProps<typeof Dialog>['restoreFocusTo']> extends RefObject<infer T>
    ? T
    : never

/** The `Modal` a button is the trigger of. */
const TriggerContext = createContext<
  { readonly open: () => void; readonly ref: RefObject<OpenerRef> } | undefined
>(undefined)

/**
 * What a control shows. The prop is usually bound, and then the data model is
 * where a choice is kept. A literal is only a starting value: what the user
 * changes it to stays here, so that the control is not stuck.
 */
function useValue({ props, write }: Pick<A2uiPresenterProps, 'props' | 'write'>) {
  const [own, setOwn] = useState<{ value: A2uiWritableValue }>()
  const change = (value: A2uiWritableValue) => {
    if (!write('value', value)) setOwn({ value })
  }
  return [own ? own.value : props.value, change] as const
}

function Labelled({
  label,
  detail,
  error,
  children,
}: {
  label?: string
  detail?: string
  error?: string
  children: ReactNode
}) {
  return (
    <View className="flex w-full flex-col gap-2">
      {label || detail ? (
        <View className="flex flex-row items-center justify-between gap-2">
          <Text className="shrink text-sm font-medium text-hozo-text">{label ?? ''}</Text>
          {detail ? <Text className="text-sm text-hozo-text-muted">{detail}</Text> : null}
        </View>
      ) : null}
      {children}
      {error ? (
        <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
          {error}
        </Text>
      ) : null}
    </View>
  )
}

function BasicButton({
  componentName,
  props,
  accessibility,
  validationErrors,
  dispatch,
  renderChildren,
}: A2uiPresenterProps) {
  const trigger = useContext(TriggerContext)
  const variant = props.variant as 'default' | 'primary' | 'borderless' | undefined
  // The protocol disables a button whose checks fail.
  const disabled = validationErrors.length > 0
  const look: InsideButton = disabled ? 'disabled' : (variant ?? 'default')
  return (
    <Button
      ref={trigger?.ref}
      tone={variant === 'primary' ? 'accent' : variant === 'borderless' ? 'quiet' : 'neutral'}
      disabled={disabled}
      accessibilityLabel={accessibility.label}
      accessibilityHint={accessibility.description ?? validationErrors[0]}
      onPress={() => {
        trigger?.open()
        dispatch(props.action as A2uiAction)
      }}
    >
      <InsideButtonContext.Provider value={look}>
        <NamedByIconContext.Provider
          value={!accessibility.label && componentName(props.child as string) === 'Icon'}
        >
          <Container place={undefined}>{renderChildren([props.child as string])}</Container>
        </NamedByIconContext.Provider>
      </InsideButtonContext.Provider>
    </Button>
  )
}

function BasicModal({
  props,
  accessibility,
  renderChildren,
  componentName,
  labels,
}: A2uiPresenterProps & { labels: A2uiBasicLabels }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<OpenerRef>(null)
  const show = () => setOpen(true)
  const trigger = renderChildren([props.trigger as string])
  return (
    <View className="flex flex-col items-start">
      <Container place={undefined}>
        {componentName(props.trigger as string) === 'Button' ? (
          <TriggerContext.Provider value={{ open: show, ref }}>{trigger}</TriggerContext.Provider>
        ) : (
          // Anything can be the trigger, and only a button can be pressed on its own.
          <Pressable
            ref={ref}
            onPress={show}
            className="cursor-pointer rounded-hozo-control text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus"
          >
            {trigger}
          </Pressable>
        )}
      </Container>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        accessibilityLabel={accessibility.label ?? labels.dialog}
        restoreFocusTo={ref}
      >
        <View className="flex flex-col gap-4">
          <InsideCardContext.Provider value={false}>
            <Container place={undefined}>{renderChildren([props.content as string])}</Container>
          </InsideCardContext.Provider>
          <View className="flex flex-row justify-end">
            <Button size="sm" onPress={() => setOpen(false)}>
              {labels.close}
            </Button>
          </View>
        </View>
      </Dialog>
    </View>
  )
}

/** v0.9.1's own check. A pattern that could run without end is not run. */
function mismatches(pattern: unknown, value: string): boolean {
  if (typeof pattern !== 'string' || value === '' || regexProblem(pattern)) return false
  return !new RegExp(pattern, 'u').test(value)
}

function BasicTextField({ labels, ...args }: A2uiPresenterProps & { labels: A2uiBasicLabels }) {
  const { props, accessibility, validationErrors } = args
  const [value, change] = useValue(args)
  const text = textOf(value) ?? ''
  const variant = props.variant as 'shortText' | 'longText' | 'number' | 'obscured' | undefined
  const shared = {
    ...(accessibility.label ? { accessibilityLabel: accessibility.label } : {}),
    value: text,
    onChangeText: change,
    placeholder: textOf(props.placeholder),
  }
  return (
    <Field
      className="w-full"
      label={textOf(props.label) ?? ''}
      description={accessibility.description}
      error={
        validationErrors[0] ??
        (mismatches(props.validationRegexp, text) ? labels.invalid : undefined)
      }
    >
      {(control) =>
        variant === 'longText' ? (
          <TextArea {...control} {...shared} minRows={3} />
        ) : (
          <Input
            {...control}
            {...shared}
            inputMode={variant === 'number' ? 'decimal' : undefined}
            secureTextEntry={variant === 'obscured'}
          />
        )
      }
    </Field>
  )
}

function BasicCheckBox(args: A2uiPresenterProps) {
  const { props, accessibility, validationErrors } = args
  const [value, change] = useValue(args)
  return (
    <Labelled error={validationErrors[0]}>
      <Checkbox
        checked={value === true}
        onCheckedChange={change}
        accessibilityLabel={accessibility.label}
      >
        {textOf(props.label) ?? ''}
      </Checkbox>
    </Labelled>
  )
}

function BasicChoicePicker({ labels, ...args }: A2uiPresenterProps & { labels: A2uiBasicLabels }) {
  const { props, accessibility, validationErrors } = args
  const [value, change] = useValue(args)
  const [query, setQuery] = useState('')
  const label = textOf(props.label)
  const name = accessibility.label ?? label
  const several = props.variant === 'multipleSelection'
  const chosen = stringArrayOf(value)
  const options = (props.options as readonly { label: unknown; value: string }[])
    .map((option) => ({ label: textOf(option.label) ?? option.value, value: option.value }))
    .filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()))
  const toggle = (option: string, on: boolean) => {
    const others = several ? chosen.filter((item) => item !== option) : []
    // One of a set that excludes each other stays chosen until another is.
    change(on || !several ? [...others, option] : others)
  }
  return (
    <Labelled label={label} error={validationErrors[0]}>
      {props.filterable === true ? (
        <Input
          accessibilityLabel={name ? `${labels.filter}: ${name}` : labels.filter}
          value={query}
          onChangeText={setQuery}
        />
      ) : null}
      {props.displayStyle === 'chips' ? (
        <View role="group" accessibilityLabel={name} className="flex flex-row flex-wrap gap-2">
          {options.map((option) => (
            <Chip
              key={option.value}
              selected={chosen.includes(option.value)}
              onSelectedChange={(on) => toggle(option.value, on)}
            >
              {option.label}
            </Chip>
          ))}
        </View>
      ) : several ? (
        <View role="group" accessibilityLabel={name} className="flex flex-col gap-1">
          {options.map((option) => (
            <Checkbox
              key={option.value}
              checked={chosen.includes(option.value)}
              onCheckedChange={(on) => toggle(option.value, on)}
            >
              {option.label}
            </Checkbox>
          ))}
        </View>
      ) : (
        <RadioGroup<string>
          accessibilityLabel={name}
          options={options}
          // Never undefined, which would leave the group keeping its own choice.
          value={chosen[0] ?? ''}
          onValueChange={(option) => change([option])}
        />
      )}
    </Labelled>
  )
}

function BasicSlider({ labels, ...args }: A2uiPresenterProps & { labels: A2uiBasicLabels }) {
  const { props, accessibility, validationErrors } = args
  const [value, change] = useValue(args)
  const label = textOf(props.label)
  const min = numberOf(props.min, 0)
  // A slider of no length has no position to be at.
  const max = Math.max(numberOf(props.max, min + 1), min + Number.EPSILON)
  const range = max - min
  const whole = Number.isInteger(min) && Number.isInteger(max) && range >= 10
  const step = typeof props.steps === 'number' ? range / props.steps : whole ? 1 : range / 100
  const current = numberOf(value, min)
  return (
    <Labelled
      label={label}
      detail={label ? String(Math.round(current * 100) / 100) : undefined}
      error={validationErrors[0]}
    >
      <Slider
        accessibilityLabel={accessibility.label ?? label ?? labels.slider}
        value={current}
        min={min}
        max={max}
        step={step}
        onValueChange={change}
      />
    </Labelled>
  )
}

const ZONED = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i

/** The date and time on the user's clock, whether or not the value names a zone. */
function onClock(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!ZONED.test(text)) return text.replace(/\.\d+$/, '')
  const at = new Date(text)
  if (Number.isNaN(at.getTime())) return ''
  return formatIsoDateTime({
    year: at.getFullYear(),
    month: at.getMonth() + 1,
    day: at.getDate(),
    hour: at.getHours(),
    minute: at.getMinutes(),
  })
}

function BasicDateTimeInput({ labels, ...args }: A2uiPresenterProps & { labels: A2uiBasicLabels }) {
  const { props, accessibility, validationErrors } = args
  const [value, change] = useValue(args)
  const label = textOf(props.label)
  const time = props.enableTime === true
  // Both are off by default, which leaves nothing to choose; a date is the likelier wish.
  const date = props.enableDate === true || !time
  const name =
    accessibility.label ??
    label ??
    (date && time ? `${labels.date}, ${labels.time}` : date ? labels.date : labels.time)
  const [now, min, max] = [value, props.min, props.max].map(onClock) as [string, string, string]
  const datePart = (text: string) => parseIsoDate(text.slice(0, 10))
  const timePart = (text: string) => parseIsoTime(text.slice(text.indexOf('T') + 1))
  return (
    <Labelled label={label} error={validationErrors[0]}>
      {date && time ? (
        <DateTimePicker
          accessibilityLabel={name}
          value={parseIsoDateTime(now)}
          min={parseIsoDateTime(min) ?? undefined}
          max={parseIsoDateTime(max) ?? undefined}
          onChange={(next) => {
            const local = formatIsoDateTime(next)
            // An instant stays one: without its zone it would be another time.
            change(
              typeof value === 'string' && ZONED.test(value.trim())
                ? new Date(local).toISOString().replace('.000Z', 'Z')
                : local,
            )
          }}
        />
      ) : date ? (
        <DatePicker
          accessibilityLabel={name}
          value={datePart(now)}
          min={datePart(min) ?? undefined}
          max={datePart(max) ?? undefined}
          onChange={(next) => change(formatIsoDate(next))}
        />
      ) : (
        <TimePicker
          accessibilityLabel={name}
          value={timePart(now)}
          min={timePart(min) ?? undefined}
          max={timePart(max) ?? undefined}
          onChange={(next) => change(formatIsoTime(next))}
        />
      )}
    </Labelled>
  )
}

export function inputPresenters(
  overrides: Partial<A2uiBasicLabels> = {},
): Readonly<Record<string, Presenter>> {
  const labels = { ...LABELS, ...overrides }
  return {
    Button: BasicButton,
    CheckBox: BasicCheckBox,
    Modal: (args) => <BasicModal {...args} labels={labels} />,
    TextField: (args) => <BasicTextField {...args} labels={labels} />,
    ChoicePicker: (args) => <BasicChoicePicker {...args} labels={labels} />,
    Slider: (args) => <BasicSlider {...args} labels={labels} />,
    DateTimeInput: (args) => <BasicDateTimeInput {...args} labels={labels} />,
  }
}
