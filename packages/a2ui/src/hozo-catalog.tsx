import { cx, hozoA2uiMessages, Separator, Text, useHozoMessage, View } from '@hozo/core'
import {
  Accordion,
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  DatePicker,
  DateTimePicker,
  Dialog,
  Field,
  Input,
  Listbox,
  NativeSelect,
  NumberInput,
  Progress,
  RadioGroup,
  Slider,
  Spinner,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TextArea,
  TimePicker,
} from '@hozo/ui'
import { Markdown } from '@hozo/ui/markdown'
import { type ComponentProps, type ReactNode, type RefObject, useRef, useState } from 'react'
import {
  formatIsoDate,
  formatIsoDateTime,
  formatIsoTime,
  parseIsoDate,
  parseIsoDateTime,
  parseIsoTime,
} from './datetime.ts'
import { type A2uiCatalogComponent, defineA2uiCatalog, defineA2uiComponent } from './engine.ts'
import { toBoolean } from './functions.ts'
import {
  AccordionSchema,
  AlertSchema,
  BadgeSchema,
  ButtonSchema,
  CardSchema,
  CheckBoxSchema,
  DateTimeInputSchema,
  HOZO_A2UI_CATALOG_ID,
  ModalSchema,
  MultiSelectSchema,
  NumberInputSchema,
  ProgressSchema,
  RadioGroupSchema,
  SelectSchema,
  SeparatorSchema,
  SliderSchema,
  SpinnerSchema,
  StackSchema,
  SwitchSchema,
  TableSchema,
  TabsSchema,
  TEXT_DESCRIPTION,
  TextAreaSchema,
  TextFieldSchema,
  TextSchema,
} from './hozo-catalog-schemas.ts'
import { numberOf, stringArrayOf, textOf } from './presenter-values.ts'
import type { A2uiAction, ChildList } from './protocol.ts'

export { HOZO_A2UI_CATALOG_ID }

// Inline ternaries inside `cx(...)` so Hozo compiles every bounded variant and
// tone statically on both Web and Native with zero runtime fallback warnings.
//
// A2UI's `Text` carries simple Markdown, so it is drawn by `Markdown`: the
// agent's text is parsed at runtime, and the variant and tone are the class
// on it, which every paragraph inherits, on React Native too (#2569).
function A2uiText({
  text,
  variant = 'body',
  tone = 'body',
}: {
  text: string
  variant?: 'heading' | 'subheading' | 'body' | 'caption'
  tone?: 'body' | 'subtle' | 'accent' | 'danger'
}) {
  return (
    <Markdown
      className={cx(
        variant === 'heading'
          ? 'text-xl font-bold'
          : variant === 'subheading'
            ? 'text-base font-semibold'
            : variant === 'caption'
              ? 'text-xs font-normal'
              : 'text-sm font-normal',
        tone === 'subtle'
          ? 'text-hozo-text-subtle'
          : tone === 'accent'
            ? 'text-hozo-accent-text'
            : tone === 'danger'
              ? 'text-hozo-danger-text'
              : 'text-hozo-text-body',
      )}
    >
      {text}
    </Markdown>
  )
}

// Static branches on `orientation` and `decorative` so both Web and Native
// compilers see literal props and emit the exact `role="separator"` /
// `role="none"` and axis dimensions at build time. `h-auto` upright, because
// preflight sets `hr { height: 0 }` and only an automatic height stretches.
function A2uiSeparator({
  orientation = 'horizontal',
  decorative = false,
  accessibilityLabel,
}: {
  orientation?: 'horizontal' | 'vertical'
  decorative?: boolean
  accessibilityLabel?: string
}) {
  if (orientation === 'vertical') {
    return decorative ? (
      <Separator
        orientation="vertical"
        decorative
        className="h-auto w-px self-stretch bg-hozo-border border-0"
      />
    ) : (
      <Separator
        orientation="vertical"
        accessibilityLabel={accessibilityLabel}
        className="h-auto w-px self-stretch bg-hozo-border border-0"
      />
    )
  }
  return decorative ? (
    <Separator decorative className="h-px w-full bg-hozo-border border-0" />
  ) : (
    <Separator
      accessibilityLabel={accessibilityLabel}
      className="h-px w-full bg-hozo-border border-0"
    />
  )
}

type ModalOpenerRef =
  NonNullable<ComponentProps<typeof Dialog>['restoreFocusTo']> extends RefObject<infer T>
    ? T
    : never

/** Why a table is not drawn. A component, because a presenter cannot call a hook. */
function TableNotice({
  reason,
  children,
}: {
  reason: 'hozo.a2ui.waiting' | 'hozo.a2ui.invalidTable' | 'hozo.a2ui.noRows'
  children?: string
}) {
  const say = useHozoMessage(hozoA2uiMessages)
  return <Text className="text-sm text-hozo-text-muted">{say(reason, {}, children)}</Text>
}

function A2uiModal({
  title,
  triggerLabel,
  triggerTone,
  triggerSize,
  closeLabel: closeLabelProp,
  controlledOpen,
  defaultOpen,
  accessibilityLabel,
  onOpenChange,
  children,
}: {
  title: string
  triggerLabel: string
  triggerTone?: 'accent' | 'neutral' | 'quiet' | 'danger'
  triggerSize?: 'sm' | 'md'
  closeLabel?: string
  controlledOpen?: boolean
  defaultOpen: boolean
  accessibilityLabel?: string
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  const closeLabel = useHozoMessage(hozoA2uiMessages)('hozo.a2ui.close', {}, closeLabelProp)
  const [localOpen, setLocalOpen] = useState(defaultOpen)
  const openerRef = useRef<ModalOpenerRef>(null)
  const isOpen = controlledOpen ?? localOpen
  const updateOpen = (next: boolean) => {
    setLocalOpen(next)
    onOpenChange(next)
  }

  return (
    <View className="flex flex-col items-start">
      <Button
        ref={openerRef}
        tone={triggerTone}
        size={triggerSize}
        onPress={() => updateOpen(true)}
      >
        {triggerLabel}
      </Button>
      <Dialog
        open={isOpen}
        onClose={() => updateOpen(false)}
        accessibilityLabel={accessibilityLabel ?? title}
        restoreFocusTo={openerRef}
      >
        <View className="flex flex-col gap-4">
          <View className="flex flex-row items-center justify-between gap-3">
            <Text className="text-lg font-semibold text-hozo-text">{title}</Text>
            <Button tone="quiet" size="sm" onPress={() => updateOpen(false)}>
              {closeLabel}
            </Button>
          </View>
          {children}
        </View>
      </Dialog>
    </View>
  )
}

/** `hidden` is about assistive technology only: the component stays on screen. */
function withHidden(component: A2uiCatalogComponent): A2uiCatalogComponent {
  const Presenter = component.presenter
  return {
    ...component,
    presenter: (args) =>
      args.accessibility.hidden ? (
        <View aria-hidden>
          <Presenter {...args} />
        </View>
      ) : (
        <Presenter {...args} />
      ),
  }
}

/**
 * Semantic-only A2UI catalog backed by `@hozo/ui` and `@hozo/core`.
 *
 * Notice that `className` and `style` are deliberately absent from every schema
 * (and `.strict()` rejects them), so an agent chooses component meaning and
 * bounded design-system tokens without stepping outside Hozo's theme.
 */
export const hozoUiCatalog = defineA2uiCatalog({
  id: HOZO_A2UI_CATALOG_ID,
  description: 'Semantic @hozo/ui catalog for cross-platform Web and Native A2UI rendering.',
  components: [
    defineA2uiComponent({
      name: 'Stack',
      description:
        'Vertical or horizontal flex container with bounded design-system gaps. Rows (`direction: "row"`) wrap by default (`wrap: true`) so titles, badges, and actions fit narrow cards and mobile screens.',
      schema: StackSchema,
      presenter: ({ props, renderChildren }) => {
        const direction = props.direction as 'row' | 'column' | undefined
        // Agents cannot pass `className="flex-wrap"`, so horizontal rows wrap by
        // default to avoid overflowing narrow cards or phone screens unless
        // explicitly opted out with `wrap: false`.
        const wrap = typeof props.wrap === 'boolean' ? props.wrap : direction === 'row'
        return (
          <Stack
            direction={direction}
            gap={props.gap as 'none' | 'tight' | 'normal' | 'loose' | undefined}
            align={props.align as 'start' | 'center' | 'end' | 'stretch' | undefined}
            className={wrap ? 'flex-wrap' : 'flex-nowrap'}
          >
            {renderChildren(props.children as ChildList)}
          </Stack>
        )
      },
    }),
    defineA2uiComponent({
      name: 'Card',
      description: 'Bordered surface container with optional elevation.',
      schema: CardSchema,
      presenter: ({ props, renderChildren }) => (
        <Card flat={props.flat as boolean | undefined}>
          {renderChildren(props.children as ChildList)}
        </Card>
      ),
    }),
    defineA2uiComponent({
      name: 'Text',
      description: TEXT_DESCRIPTION,
      schema: TextSchema,
      presenter: ({ props }) => (
        <A2uiText
          text={textOf(props.text) ?? ''}
          variant={props.variant as 'heading' | 'subheading' | 'body' | 'caption' | undefined}
          tone={props.tone as 'body' | 'subtle' | 'accent' | 'danger' | undefined}
        />
      ),
    }),
    defineA2uiComponent({
      name: 'Alert',
      description: 'Semantic notice or status banner with optional live-region announcement.',
      schema: AlertSchema,
      presenter: ({ props, accessibility }) => {
        const liveChoice =
          accessibility.live ?? (props.live as 'off' | 'polite' | 'assertive' | undefined)
        const live = liveChoice === 'polite' || liveChoice === 'assertive' ? liveChoice : false
        return (
          <Alert tone={props.tone as 'neutral' | 'accent' | 'danger' | undefined} live={live}>
            {typeof props.text === 'string' ? props.text : ''}
          </Alert>
        )
      },
    }),
    defineA2uiComponent({
      name: 'Badge',
      description:
        'Compact status pill showing a short semantic label (`text`) or bounded numeric `count` with optional `max` overflow.',
      schema: BadgeSchema,
      presenter: ({ props, accessibility }) => (
        <Badge
          tone={props.tone as 'neutral' | 'accent' | 'danger' | undefined}
          count={typeof props.count === 'number' ? props.count : undefined}
          max={typeof props.max === 'number' ? props.max : undefined}
          accessibilityLabel={accessibility.label}
        >
          {typeof props.count === 'number' ? undefined : textOf(props.text)}
        </Badge>
      ),
    }),
    defineA2uiComponent({
      name: 'Separator',
      description: 'Horizontal or vertical visual divider between sections.',
      schema: SeparatorSchema,
      presenter: ({ props, accessibility }) => (
        <A2uiSeparator
          orientation={props.orientation as 'horizontal' | 'vertical' | undefined}
          decorative={props.decorative === true}
          accessibilityLabel={accessibility.label}
        />
      ),
    }),
    defineA2uiComponent({
      name: 'Tabs',
      description:
        'Accessible tab strip switching between child component panels by ID. Selecting a tab is local state and does not send an action.',
      schema: TabsSchema,
      presenter: ({ props, accessibility, renderChildren }) => {
        const items = props.tabs as readonly {
          label: unknown
          child: string
          disabled?: unknown
        }[]
        return (
          <Tabs
            accessibilityLabel={accessibility.label}
            orientation={props.orientation as 'horizontal' | 'vertical' | 'both' | undefined}
            defaultIndex={typeof props.defaultIndex === 'number' ? props.defaultIndex : undefined}
            tabs={items.map((item) => ({
              label: textOf(item.label) ?? '',
              disabled: toBoolean(item.disabled),
              content: renderChildren([item.child]),
            }))}
          />
        )
      },
    }),
    defineA2uiComponent({
      name: 'Accordion',
      description:
        'Collapsible sections revealing child component panels by ID (`items[].child`). Expanding or collapsing is local state and does not send an action.',
      schema: AccordionSchema,
      presenter: ({ props, accessibility, renderChildren }) => {
        const rawItems = props.items as readonly {
          id?: string
          title: unknown
          child: string
          disabled?: unknown
        }[]
        const items = rawItems.map((item) => ({
          ...(item.id ? { id: item.id } : {}),
          header: textOf(item.title) ?? '',
          disabled: toBoolean(item.disabled),
          content: renderChildren([item.child]),
        }))
        const defaultExpanded = Array.isArray(props.defaultExpanded)
          ? (props.defaultExpanded as readonly string[])
          : undefined
        if (props.multiple === true) {
          return (
            <Accordion
              multiple
              accessibilityLabel={accessibility.label}
              defaultExpanded={defaultExpanded}
              items={items}
            />
          )
        }
        return (
          <Accordion
            accessibilityLabel={accessibility.label}
            defaultExpanded={defaultExpanded?.[0]}
            items={items}
          />
        )
      },
    }),
    defineA2uiComponent({
      name: 'Modal',
      description:
        'Accessible modal dialog opened by a trigger button (or controlled via an optional boolean `open` binding) that renders a single `content` component by ID.',
      schema: ModalSchema,
      presenter: ({ props, accessibility, renderChildren, write }) => {
        const title = textOf(props.title) ?? ''
        const contentId = typeof props.content === 'string' ? props.content : undefined
        return (
          <A2uiModal
            title={title}
            triggerLabel={textOf(props.triggerLabel) ?? title}
            triggerTone={props.triggerTone as 'accent' | 'neutral' | 'quiet' | 'danger' | undefined}
            triggerSize={props.triggerSize as 'sm' | 'md' | undefined}
            closeLabel={textOf(props.closeLabel)}
            controlledOpen={typeof props.open === 'boolean' ? props.open : undefined}
            defaultOpen={props.defaultOpen === true}
            accessibilityLabel={accessibility.label}
            onOpenChange={(next) => write('open', next)}
          >
            {contentId ? renderChildren([contentId]) : null}
          </A2uiModal>
        )
      },
    }),
    defineA2uiComponent({
      name: 'Button',
      description: 'Interactive button with bounded tone/size tokens and A2UI action dispatch.',
      schema: ButtonSchema,
      presenter: ({ props, accessibility, dispatch }) => {
        const action = props.action as A2uiAction | undefined
        const disabled = toBoolean(props.disabled)
        return (
          <Button
            tone={props.tone as 'accent' | 'neutral' | 'quiet' | 'danger' | undefined}
            size={props.size as 'sm' | 'md' | undefined}
            disabled={disabled}
            accessibilityLabel={accessibility.label}
            onPress={action ? () => dispatch(action) : undefined}
          >
            {typeof props.label === 'string' ? props.label : ''}
          </Button>
        )
      },
    }),
    defineA2uiComponent({
      name: 'TextField',
      description:
        'Labelled single-line text input, written back to the bound value. Supports inline client-side validation `@checks`.',
      schema: TextFieldSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => (
        <Field
          label={textOf(props.label) ?? ''}
          description={textOf(props.description)}
          error={textOf(props.error) ?? validationErrors[0]}
        >
          {(control) => (
            <Input
              {...control}
              {...(accessibility.label ? { accessibilityLabel: accessibility.label } : {})}
              value={textOf(props.value) ?? ''}
              onChangeText={(text) => write('value', text)}
              disabled={toBoolean(props.disabled)}
            />
          )}
        </Field>
      ),
    }),
    defineA2uiComponent({
      name: 'TextArea',
      description:
        'Labelled auto-growing multiline text input, written back to the bound string value. Use for notes, incident summaries, or multi-sentence input. Supports `minRows`, `maxRows`, `maxLength`, and inline `@checks`.',
      schema: TextAreaSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => (
        <Field
          label={textOf(props.label) ?? ''}
          description={textOf(props.description)}
          error={textOf(props.error) ?? validationErrors[0]}
        >
          {(control) => (
            <TextArea
              {...control}
              {...(accessibility.label ? { accessibilityLabel: accessibility.label } : {})}
              value={textOf(props.value) ?? ''}
              onChangeText={(text) => write('value', text)}
              placeholder={textOf(props.placeholder)}
              minRows={typeof props.minRows === 'number' ? props.minRows : undefined}
              maxRows={typeof props.maxRows === 'number' ? props.maxRows : undefined}
              maxLength={typeof props.maxLength === 'number' ? props.maxLength : undefined}
              disabled={toBoolean(props.disabled)}
            />
          )}
        </Field>
      ),
    }),
    defineA2uiComponent({
      name: 'Select',
      description:
        'Dropdown choosing one value from a list (use when there are 5+ options; use `RadioGroup` for 2–4 visible options). Written back as a single string (`string`). Set `placeholder` for an unselected initial state.',
      schema: SelectSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const options = props.options as readonly {
          label: unknown
          value: string
          disabled?: unknown
        }[]
        return (
          <Field
            label={textOf(props.label) ?? ''}
            description={textOf(props.description)}
            error={textOf(props.error) ?? validationErrors[0]}
          >
            {(control) => (
              <NativeSelect
                {...control}
                {...(accessibility.label ? { accessibilityLabel: accessibility.label } : {})}
                options={options.map((option) => ({
                  label: textOf(option.label) ?? '',
                  value: option.value,
                  disabled: toBoolean(option.disabled),
                }))}
                value={textOf(props.value) ?? ''}
                placeholder={textOf(props.placeholder)}
                onValueChange={(value) => write('value', value)}
                disabled={toBoolean(props.disabled)}
              />
            )}
          </Field>
        )
      },
    }),
    defineA2uiComponent({
      name: 'MultiSelect',
      description:
        'Accessible list choosing zero or more options, written back as a string array (`string[]`). Use `RadioGroup` or `Select` for a single choice. Supports `required` and `length` `@checks`.',
      schema: MultiSelectSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const label = textOf(props.label) ?? ''
        const description = textOf(props.description)
        const errorText = textOf(props.error) ?? validationErrors[0]
        const options = props.options as readonly {
          label: unknown
          value: string
          disabled?: unknown
        }[]
        const allDisabled = toBoolean(props.disabled)
        return (
          <View className="flex flex-col gap-2">
            <Text className="text-sm font-medium text-hozo-text">{label}</Text>
            {description ? (
              <Text className="text-sm text-hozo-text-muted">{description}</Text>
            ) : null}
            {/* The type argument is for TypeScript 5: this file ships as
                source, and there `T` is inferred as `string[]`. */}
            <Listbox<string>
              multiple
              accessibilityLabel={accessibility.label ?? label}
              options={options.map((option) => ({
                label: textOf(option.label) ?? '',
                value: option.value,
                disabled: allDisabled || toBoolean(option.disabled),
              }))}
              value={stringArrayOf(props.value)}
              onValueChange={(selected) => write('value', selected)}
            />
            {errorText ? (
              <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
                {errorText}
              </Text>
            ) : null}
          </View>
        )
      },
    }),
    defineA2uiComponent({
      name: 'Slider',
      description:
        'Numeric range slider with live value readout, written back as a number (`number`). Supports `min`, `max`, `step`, `orientation`, and `numeric` `@checks`.',
      schema: SliderSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const label = textOf(props.label) ?? ''
        const description = textOf(props.description)
        const errorText = textOf(props.error) ?? validationErrors[0]
        const min = typeof props.min === 'number' ? props.min : 0
        const max = typeof props.max === 'number' ? props.max : 100
        const step = typeof props.step === 'number' ? props.step : 1
        const current = numberOf(props.value, min)
        return (
          <View className="flex flex-col gap-2">
            <View className="flex flex-row items-center justify-between gap-2">
              <Text className="text-sm font-medium text-hozo-text">{label}</Text>
              <Text className="text-sm font-mono text-hozo-text-muted">{String(current)}</Text>
            </View>
            {description ? (
              <Text className="text-sm text-hozo-text-muted">{description}</Text>
            ) : null}
            <Slider
              accessibilityLabel={accessibility.label ?? label}
              value={current}
              min={min}
              max={max}
              step={step}
              orientation={props.orientation as 'horizontal' | 'vertical' | undefined}
              disabled={toBoolean(props.disabled)}
              onValueChange={(next) => write('value', next)}
            />
            {errorText ? (
              <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
                {errorText}
              </Text>
            ) : null}
          </View>
        )
      },
    }),
    defineA2uiComponent({
      name: 'DateTimeInput',
      description:
        'Date, time, or date-time picker (`mode`: `"date"` | `"time"` | `"datetime"`, default `"date"`). Reads and writes civil ISO-8601 strings (`YYYY-MM-DD`, `HH:mm`, or `YYYY-MM-DDTHH:mm`). Supports `min`, `max`, and inline `@checks`.',
      schema: DateTimeInputSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const label = textOf(props.label) ?? ''
        const description = textOf(props.description)
        const errorText = textOf(props.error) ?? validationErrors[0]
        const mode = (props.mode as 'date' | 'time' | 'datetime' | undefined) ?? 'date'
        const disabled = toBoolean(props.disabled)
        const placeholder = textOf(props.placeholder)
        const a11yLabel = accessibility.label ?? label

        let control: ReactNode
        if (mode === 'time') {
          control = (
            <TimePicker
              accessibilityLabel={a11yLabel}
              value={parseIsoTime(props.value)}
              min={parseIsoTime(props.min) ?? undefined}
              max={parseIsoTime(props.max) ?? undefined}
              disabled={disabled}
              onChange={(time) => write('value', formatIsoTime(time))}
            />
          )
        } else if (mode === 'datetime') {
          control = (
            <DateTimePicker
              accessibilityLabel={a11yLabel}
              value={parseIsoDateTime(props.value)}
              min={parseIsoDateTime(props.min) ?? undefined}
              max={parseIsoDateTime(props.max) ?? undefined}
              placeholder={placeholder}
              disabled={disabled}
              onChange={(dateTime) => write('value', formatIsoDateTime(dateTime))}
            />
          )
        } else {
          control = (
            <DatePicker
              accessibilityLabel={a11yLabel}
              value={parseIsoDate(props.value)}
              min={parseIsoDate(props.min) ?? undefined}
              max={parseIsoDate(props.max) ?? undefined}
              placeholder={placeholder}
              disabled={disabled}
              onChange={(date) => write('value', formatIsoDate(date))}
            />
          )
        }

        return (
          <View className="flex flex-col gap-2">
            <Text className="text-sm font-medium text-hozo-text">{label}</Text>
            {description ? (
              <Text className="text-sm text-hozo-text-muted">{description}</Text>
            ) : null}
            {control}
            {errorText ? (
              <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
                {errorText}
              </Text>
            ) : null}
          </View>
        )
      },
    }),
    defineA2uiComponent({
      name: 'CheckBox',
      description:
        'Labelled checkbox, written back to the bound value. Supports inline client-side validation `@checks`.',
      schema: CheckBoxSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const errorText = textOf(props.error) ?? validationErrors[0]
        const box = (
          <Checkbox
            checked={props.value === true}
            onCheckedChange={(checked) => write('value', checked)}
            disabled={toBoolean(props.disabled)}
            accessibilityLabel={accessibility.label}
          >
            {textOf(props.label) ?? ''}
          </Checkbox>
        )
        if (!errorText) return box
        return (
          <View className="flex flex-col gap-1">
            {box}
            <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
              {errorText}
            </Text>
          </View>
        )
      },
    }),
    defineA2uiComponent({
      name: 'Switch',
      description:
        'Labelled on/off toggle switch, written back to the bound boolean value. Toggling is local: a Button sends an action.',
      schema: SwitchSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const errorText = textOf(props.error) ?? validationErrors[0]
        const toggle = (
          <Switch
            checked={props.value === true}
            onCheckedChange={(checked) => write('value', checked)}
            disabled={toBoolean(props.disabled)}
            accessibilityLabel={accessibility.label}
          >
            {textOf(props.label) ?? ''}
          </Switch>
        )
        if (!errorText) return toggle
        return (
          <View className="flex flex-col gap-1">
            {toggle}
            <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
              {errorText}
            </Text>
          </View>
        )
      },
    }),
    defineA2uiComponent({
      name: 'RadioGroup',
      description:
        'One choice out of several, written back to the bound value. Supports `description`, `error`, and client-side `@checks`. Choosing sends nothing: a Button does. When one tap is the whole answer, use Buttons instead.',
      schema: RadioGroupSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const label = textOf(props.label) ?? ''
        const description = textOf(props.description)
        const errorText = textOf(props.error) ?? validationErrors[0]
        const options = props.options as readonly { label: unknown; value: string }[]
        return (
          <View className="flex flex-col gap-2">
            <Text className="text-sm font-medium text-hozo-text">{label}</Text>
            {description ? (
              <Text className="text-sm text-hozo-text-muted">{description}</Text>
            ) : null}
            <RadioGroup
              accessibilityLabel={accessibility.label ?? label}
              options={options.map((option) => ({
                label: textOf(option.label) ?? '',
                value: option.value,
                disabled: toBoolean(props.disabled),
              }))}
              // Never undefined, which would leave the group keeping its own choice.
              value={textOf(props.value) ?? ''}
              onValueChange={(value) => write('value', value)}
            />
            {errorText ? (
              <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
                {errorText}
              </Text>
            ) : null}
          </View>
        )
      },
    }),
    defineA2uiComponent({
      name: 'Progress',
      description:
        'Accessible progress bar (`role="progressbar"`). Pass a numeric `value` (0 to `max`, default 100) for determinate progress, or omit `value` for an indeterminate busy bar.',
      schema: ProgressSchema,
      presenter: ({ props, accessibility }) => {
        const label = accessibility.label ?? textOf(props.label) ?? ''
        const value =
          typeof props.value === 'number' && Number.isFinite(props.value) ? props.value : undefined
        const max = typeof props.max === 'number' && props.max > 0 ? props.max : 100
        return <Progress accessibilityLabel={label} value={value} max={max} />
      },
    }),
    defineA2uiComponent({
      name: 'Spinner',
      description:
        'Compact loading indicator with bounded `size` (`sm`, `md`, `lg`). Set `decorative: true` when adjacent text already describes the loading state.',
      schema: SpinnerSchema,
      presenter: ({ props, accessibility }) => (
        <Spinner
          size={props.size as 'sm' | 'md' | 'lg' | undefined}
          accessibilityLabel={accessibility.label ?? textOf(props.label)}
          decorative={props.decorative === true}
        />
      ),
    }),
    defineA2uiComponent({
      name: 'NumberInput',
      description:
        'Labelled numeric spinbutton with +/- step buttons, keyboard stepping, and clamping to `min`/`max`/`step`. Writes a number or `null` back to the bound value and supports inline `@checks`.',
      schema: NumberInputSchema,
      presenter: ({ props, accessibility, validationErrors, write }) => {
        const label = textOf(props.label) ?? ''
        const description = textOf(props.description)
        const errorText = textOf(props.error) ?? validationErrors[0]
        const current =
          typeof props.value === 'number' && Number.isFinite(props.value) ? props.value : null
        return (
          <View className="flex flex-col gap-2">
            <Text className="text-sm font-medium text-hozo-text">{label}</Text>
            {description ? (
              <Text className="text-sm text-hozo-text-muted">{description}</Text>
            ) : null}
            <NumberInput
              accessibilityLabel={accessibility.label ?? label}
              value={current}
              min={typeof props.min === 'number' ? props.min : undefined}
              max={typeof props.max === 'number' ? props.max : undefined}
              step={typeof props.step === 'number' ? props.step : undefined}
              disabled={toBoolean(props.disabled)}
              onValueChange={(next) => write('value', next)}
            />
            {errorText ? (
              <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
                {errorText}
              </Text>
            ) : null}
          </View>
        )
      },
    }),
    defineA2uiComponent({
      name: 'Table',
      description:
        'Accessible tabular summary backed by `@hozo/ui` `Table`. Bind `rows` to an array of plain records (or pass up to 100 inline rows) and declare `columns` with `key`, `label`, and optional `align` (`start` or `end` for numbers).',
      schema: TableSchema,
      presenter: ({ props, accessibility }) => {
        const caption = textOf(props.caption)
        const columns = props.columns as readonly {
          key: string
          label: unknown
          align?: 'start' | 'end'
        }[]
        const rawRows = props.rows
        if (rawRows === undefined) {
          return <TableNotice reason="hozo.a2ui.waiting" />
        }
        if (!Array.isArray(rawRows)) {
          return <TableNotice reason="hozo.a2ui.invalidTable" />
        }
        const rows = rawRows
          .slice(0, 100)
          .filter(
            (item): item is Record<string, unknown> =>
              typeof item === 'object' && item !== null && !Array.isArray(item),
          )
        if (rows.length === 0) {
          return <TableNotice reason="hozo.a2ui.noRows">{textOf(props.emptyMessage)}</TableNotice>
        }
        const cellText = (value: unknown): string => {
          if (value === null || value === undefined) return '—'
          if (typeof value === 'string') return value
          if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '—'
          if (typeof value === 'boolean') return value ? 'true' : 'false'
          return ''
        }
        return (
          <Table accessibilityLabel={accessibility.label ?? caption}>
            {caption ? <TableCaption>{caption}</TableCaption> : null}
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.key} align={column.align}>
                    {textOf(column.label) ?? column.key}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, rowIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: bound A2UI row payloads do not require an id field
                <TableRow key={rowIndex}>
                  {columns.map((column) => (
                    <TableCell key={column.key} align={column.align}>
                      {cellText(row[column.key])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      },
    }),
  ].map(withHidden),
})
