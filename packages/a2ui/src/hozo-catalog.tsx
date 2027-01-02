import { hozoA2uiMessages, Text, useHozoMessage, View } from '@hozo/core'
import {
  Accordion,
  Alert,
  Badge,
  DateRangePicker,
  Field,
  NativeSelect,
  NumberInput,
  Progress,
  Spinner,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@hozo/ui'
import { type A2uiBasicCatalogOptions, createA2uiBasicCatalogs } from './basic-catalog.tsx'
import { Container, Slot } from './basic-context.tsx'
import { formatIsoDate, parseIsoDate } from './datetime.ts'
import {
  type A2uiCatalog,
  type A2uiCatalogComponent,
  defineA2uiComponent,
  extendA2uiCatalog,
} from './engine.ts'
import { toBoolean } from './functions.ts'
import {
  AccordionSchema,
  AlertSchema,
  BadgeSchema,
  dateRangeEntry,
  HOZO_A2UI_CATALOG_ID,
  hozoUiSchemaCatalog,
  NumberInputSchema,
  ProgressSchema,
  SelectSchema,
  SpinnerSchema,
  SwitchSchema,
  TableSchema,
} from './hozo-catalog-schemas.ts'
import { textOf } from './presenter-values.ts'

export type { A2uiBasicCatalogOptions }
export { HOZO_A2UI_CATALOG_ID }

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

/**
 * Wraps each Hozo extension component in Basic's `Slot` so it participates in
 * `Row` / `Column` `weight` distribution and `aria-hidden` handling identically
 * to the 18 standard Basic Catalog components.
 */
function withSlot(component: A2uiCatalogComponent): A2uiCatalogComponent {
  const Presenter = component.presenter
  return {
    ...component,
    presenter: (args) => (
      <Slot
        name={component.name}
        variant={args.props.variant}
        weight={typeof args.props.weight === 'number' ? args.props.weight : undefined}
        hidden={args.accessibility.hidden}
      >
        <Presenter {...args} />
      </Slot>
    ),
  }
}

// Bound values bypass component validation. Reject malformed pairs without
// changing the agent's model, but let the reader choose a replacement.
function DateRangeField({
  label,
  name,
  value,
  disabled,
  change,
}: {
  label: string
  name: string
  value: unknown
  disabled: boolean
  change: (dates: string[]) => void
}) {
  const say = useHozoMessage(hozoA2uiMessages)
  const pair =
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((date) => typeof date === 'string' && date.length === 10)
      ? value
      : null
  const start = parseIsoDate(pair?.[0])
  const end = parseIsoDate(pair?.[1])
  const range = pair && start && end && pair[0] <= pair[1] ? { start, end } : null
  return (
    <View className="flex flex-col gap-2">
      <Text className="text-sm font-medium text-hozo-text">{label}</Text>
      <DateRangePicker
        accessibilityLabel={name}
        value={range}
        disabled={disabled}
        onChange={({ start, end }) => change([formatIsoDate(start), formatIsoDate(end)])}
      />
      {value != null && !range ? (
        <Text role="alert" className="text-sm font-medium text-hozo-danger-text">
          {say('hozo.a2ui.invalidRange')}
        </Text>
      ) : null}
    </View>
  )
}

const HOZO_EXTENSION_COMPONENTS: readonly A2uiCatalogComponent[] = [
  defineA2uiComponent({
    ...dateRangeEntry,
    presenter: ({ props, accessibility, write }) => {
      const label = String(props.label)
      return (
        <DateRangeField
          label={label}
          name={accessibility.label ?? label}
          value={props.value}
          disabled={toBoolean(props.disabled)}
          change={(dates) => write('value', dates)}
        />
      )
    },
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
        content: <Container place={undefined}>{renderChildren([item.child])}</Container>,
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
    name: 'Select',
    description:
      'Compact dropdown choosing one value from a list (use for 5+ options or compact pickers; use `ChoicePicker` for visible radio, checkbox, or chip choices). Written back as a single string (`string`). Set `placeholder` for an unselected initial state.',
    schema: SelectSchema,
    presenter: ({ props, accessibility, validationErrors, write }) => {
      const options = props.options as readonly {
        label: unknown
        value: string
        disabled?: unknown
      }[]
      return (
        <Field
          className="w-full"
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
      'Labelled numeric spinbutton with +/- step buttons, keyboard stepping, and clamping to `min`/`max`/`step`. Writes a true number or `null` back to the bound value (prefer over `TextField` `variant: "number"` when numeric bounds or stepping matter) and supports inline `@checks`.',
    schema: NumberInputSchema,
    presenter: ({ props, accessibility, validationErrors, write }) => {
      const label = textOf(props.label) ?? ''
      const description = textOf(props.description)
      const errorText = textOf(props.error) ?? validationErrors[0]
      const current =
        typeof props.value === 'number' && Number.isFinite(props.value) ? props.value : null
      return (
        <View className="flex w-full flex-col gap-2">
          <Text className="text-sm font-medium text-hozo-text">{label}</Text>
          {description ? <Text className="text-sm text-hozo-text-muted">{description}</Text> : null}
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
].map(withSlot)

/**
 * Creates the unified Hozo A2UI catalog: A2UI's Basic Catalog (18 standard
 * components + 14 built-in functions) extended with 10 non-overlapping semantic
 * `@hozo/ui` components (`Alert`, `Badge`, `Accordion`, `Select`, `Switch`,
 * `Progress`, `Spinner`, `NumberInput`, `DateRangePicker`, `Table`).
 *
 * Pass `options` to customize locale, link opening, labels, icons, or opt-in
 * media players (`media: a2uiBasicMedia`).
 */
export function createHozoUiCatalog(options: A2uiBasicCatalogOptions = {}): A2uiCatalog {
  const [basic] = createA2uiBasicCatalogs(options)
  return extendA2uiCatalog(basic, {
    id: HOZO_A2UI_CATALOG_ID,
    description: hozoUiSchemaCatalog.description,
    components: HOZO_EXTENSION_COMPONENTS,
  })
}

/**
 * Unified Hozo A2UI catalog backed by A2UI's Basic Catalog and `@hozo/ui`.
 *
 * Notice that `className` and `style` are deliberately absent from every schema
 * (and `.strict()` rejects them), so an agent chooses component meaning and
 * bounded design-system tokens without stepping outside Hozo's theme.
 */
export const hozoUiCatalog = createHozoUiCatalog()
