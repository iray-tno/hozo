import { z } from '#zod'
import {
  ActionSchema,
  type CatalogComponentSchemaEntry,
  ChecksSchema,
  ChildListSchema,
  ComponentIdSchema,
  DataBindingSchema,
  DynamicBooleanSchema,
  DynamicNumberSchema,
  DynamicStringSchema,
} from './protocol.ts'
import { HOZO_UI_SPEC_ENUMS } from './spec-enums.ts'

export const HOZO_A2UI_CATALOG_ID = 'urn:hozo:a2ui:ui:v1'

export const StackSchema = z
  .object({
    direction: z.enum(HOZO_UI_SPEC_ENUMS.Stack.direction).optional(),
    gap: z.enum(HOZO_UI_SPEC_ENUMS.Stack.gap).optional(),
    align: z.enum(HOZO_UI_SPEC_ENUMS.Stack.align).optional(),
    wrap: z.boolean().optional(),
    children: ChildListSchema,
  })
  .strict()

export const CardSchema = z
  .object({
    flat: z.boolean().optional(),
    children: ChildListSchema,
  })
  .strict()

export const TEXT_DESCRIPTION =
  'Text with a bounded variant and tone. Use a string literal or bind to a string or number. Supports simple Markdown: emphasis, strong, inline code, lists, quotes and fenced code. Links, images and HTML are not drawn.'

export const TextSchema = z
  .object({
    text: DynamicStringSchema,
    variant: z.enum(['heading', 'subheading', 'body', 'caption']).optional(),
    tone: z.enum(['body', 'subtle', 'accent', 'danger']).optional(),
  })
  .strict()

export const AlertSchema = z
  .object({
    text: DynamicStringSchema,
    tone: z.enum(HOZO_UI_SPEC_ENUMS.Alert.tone).optional(),
    live: z.enum(HOZO_UI_SPEC_ENUMS.Alert.live).optional(),
  })
  .strict()

export const ButtonSchema = z
  .object({
    label: DynamicStringSchema,
    tone: z.enum(HOZO_UI_SPEC_ENUMS.Button.tone).optional(),
    size: z.enum(HOZO_UI_SPEC_ENUMS.Button.size).optional(),
    disabled: DynamicBooleanSchema.optional(),
    action: ActionSchema.optional(),
  })
  .strict()

// An input's `value` has to be a binding: a literal would leave what the user
// enters nowhere to go, and the control would never change.
export const TextFieldSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const TextAreaSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    placeholder: DynamicStringSchema.optional(),
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    minRows: z.number().int().min(1).max(20).optional(),
    maxRows: z.number().int().min(1).max(40).optional(),
    maxLength: z.number().int().min(1).optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const SelectOptionSchema = z
  .object({
    label: DynamicStringSchema,
    value: z.string().min(1),
    disabled: DynamicBooleanSchema.optional(),
  })
  .strict()

export const SelectSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    options: z.array(SelectOptionSchema).min(1),
    placeholder: DynamicStringSchema.optional(),
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const MultiSelectSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    options: z.array(SelectOptionSchema).min(1),
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const SliderSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().positive().optional(),
    orientation: z.enum(HOZO_UI_SPEC_ENUMS.Slider.orientation).optional(),
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const DateTimeInputSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    mode: z.enum(['date', 'time', 'datetime']).optional(),
    min: DynamicStringSchema.optional(),
    max: DynamicStringSchema.optional(),
    placeholder: DynamicStringSchema.optional(),
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const AccordionItemSchema = z
  .object({
    id: z.string().min(1).optional(),
    title: DynamicStringSchema,
    child: ComponentIdSchema,
    disabled: DynamicBooleanSchema.optional(),
  })
  .strict()

export const AccordionSchema = z
  .object({
    items: z.array(AccordionItemSchema).min(1),
    multiple: z.boolean().optional(),
    defaultExpanded: z.array(z.string().min(1)).optional(),
  })
  .strict()

export const ModalSchema = z
  .object({
    title: DynamicStringSchema,
    triggerLabel: DynamicStringSchema,
    triggerTone: z.enum(HOZO_UI_SPEC_ENUMS.Button.tone).optional(),
    triggerSize: z.enum(HOZO_UI_SPEC_ENUMS.Button.size).optional(),
    closeLabel: DynamicStringSchema.optional(),
    open: DataBindingSchema.optional(),
    defaultOpen: z.boolean().optional(),
    content: ComponentIdSchema,
  })
  .strict()

export const CheckBoxSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const SwitchSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

// Not A2UI's ChoicePicker, whose value is a list even when only one can be chosen.
export const RadioGroupSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    options: z
      .array(z.object({ label: DynamicStringSchema, value: z.string().min(1) }).strict())
      .min(1),
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const BadgeSchema = z
  .object({
    text: DynamicStringSchema.optional(),
    count: DynamicNumberSchema.optional(),
    max: z.number().int().min(1).optional(),
    tone: z.enum(HOZO_UI_SPEC_ENUMS.Badge.tone).optional(),
  })
  .strict()

export const SeparatorSchema = z
  .object({
    orientation: z.enum(['horizontal', 'vertical']).optional(),
    decorative: z.boolean().optional(),
  })
  .strict()

export const TabItemSchema = z
  .object({
    label: DynamicStringSchema,
    child: ComponentIdSchema,
    disabled: DynamicBooleanSchema.optional(),
  })
  .strict()

export const TabsSchema = z
  .object({
    tabs: z.array(TabItemSchema).min(1),
    orientation: z.enum(HOZO_UI_SPEC_ENUMS.Tabs.orientation).optional(),
    defaultIndex: z.number().int().min(0).optional(),
  })
  .strict()

export const ProgressSchema = z
  .object({
    label: DynamicStringSchema,
    value: DynamicNumberSchema.optional(),
    max: z.number().positive().optional(),
  })
  .strict()

export const SpinnerSchema = z
  .object({
    size: z.enum(HOZO_UI_SPEC_ENUMS.Spinner.size).optional(),
    label: DynamicStringSchema.optional(),
    decorative: z.boolean().optional(),
  })
  .strict()

export const NumberInputSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().positive().optional(),
    description: DynamicStringSchema.optional(),
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
  })
  .strict()

export const TableColumnSchema = z
  .object({
    key: z.string().regex(/\S/),
    label: DynamicStringSchema,
    align: z.enum(['start', 'end']).optional(),
  })
  .strict()

// Inline rows carry literal scalar cells only; disallow `@call`/`@path` keys so
// the A2UI dynamic resolver never mistakes a row object for an expression.
export const TableRowSchema = z.record(
  z.string().regex(/^(?!@(?:call|path)$)/),
  z.union([z.string(), z.number().finite(), z.boolean(), z.null()]),
)

export const TableSchema = z
  .object({
    caption: DynamicStringSchema.optional(),
    columns: z.array(TableColumnSchema).min(1).max(12),
    rows: z.union([DataBindingSchema, z.array(TableRowSchema).max(100)]),
    emptyMessage: DynamicStringSchema.optional(),
  })
  .strict()

/**
 * Pure schema inventory for the semantic `@hozo/ui` catalog.
 *
 * Kept JSX-free so CLI tooling, agent prompt builders, and backend validators
 * can inspect or export the catalog JSON Schema without importing UI presenters.
 */
export const hozoUiSchemaCatalog = {
  id: HOZO_A2UI_CATALOG_ID,
  description: 'Semantic @hozo/ui catalog for cross-platform Web and Native A2UI rendering.',
  components: new Map<string, CatalogComponentSchemaEntry>([
    [
      'Stack',
      {
        name: 'Stack',
        description:
          'Vertical or horizontal flex container with bounded design-system gaps. Rows (`direction: "row"`) wrap by default (`wrap: true`) so titles, badges, and actions fit narrow cards and mobile screens.',
        schema: StackSchema,
      },
    ],
    [
      'Card',
      {
        name: 'Card',
        description: 'Bordered surface container with optional elevation.',
        schema: CardSchema,
      },
    ],
    [
      'Text',
      {
        name: 'Text',
        description: TEXT_DESCRIPTION,
        schema: TextSchema,
      },
    ],
    [
      'Alert',
      {
        name: 'Alert',
        description: 'Semantic notice or status banner with optional live-region announcement.',
        schema: AlertSchema,
      },
    ],
    [
      'Badge',
      {
        name: 'Badge',
        description:
          'Compact status pill showing a short semantic label (`text`) or bounded numeric `count` with optional `max` overflow.',
        schema: BadgeSchema,
      },
    ],
    [
      'Separator',
      {
        name: 'Separator',
        description: 'Horizontal or vertical visual divider between sections.',
        schema: SeparatorSchema,
      },
    ],
    [
      'Tabs',
      {
        name: 'Tabs',
        description:
          'Accessible tab strip switching between child component panels by ID. Selecting a tab is local state and does not send an action.',
        schema: TabsSchema,
      },
    ],
    [
      'Accordion',
      {
        name: 'Accordion',
        description:
          'Collapsible sections revealing child component panels by ID (`items[].child`). Expanding or collapsing is local state and does not send an action.',
        schema: AccordionSchema,
      },
    ],
    [
      'Modal',
      {
        name: 'Modal',
        description:
          'Accessible modal dialog opened by a trigger button (or controlled via an optional boolean `open` binding) that renders a single `content` component by ID.',
        schema: ModalSchema,
      },
    ],
    [
      'Button',
      {
        name: 'Button',
        description: 'Interactive button with bounded tone/size tokens and A2UI action dispatch.',
        schema: ButtonSchema,
      },
    ],
    [
      'TextField',
      {
        name: 'TextField',
        description:
          'Labelled single-line text input, written back to the bound value. Supports inline client-side validation `@checks`.',
        schema: TextFieldSchema,
      },
    ],
    [
      'TextArea',
      {
        name: 'TextArea',
        description:
          'Labelled auto-growing multiline text input, written back to the bound string value. Use for notes, incident summaries, or multi-sentence input. Supports `minRows`, `maxRows`, `maxLength`, and inline `@checks`.',
        schema: TextAreaSchema,
      },
    ],
    [
      'Select',
      {
        name: 'Select',
        description:
          'Dropdown choosing one value from a list (use when there are 5+ options; use `RadioGroup` for 2–4 visible options). Written back as a single string (`string`). Set `placeholder` for an unselected initial state.',
        schema: SelectSchema,
      },
    ],
    [
      'MultiSelect',
      {
        name: 'MultiSelect',
        description:
          'Accessible list choosing zero or more options, written back as a string array (`string[]`). Use `RadioGroup` or `Select` for a single choice. Supports `required` and `length` `@checks`.',
        schema: MultiSelectSchema,
      },
    ],
    [
      'Slider',
      {
        name: 'Slider',
        description:
          'Numeric range slider with live value readout, written back as a number (`number`). Supports `min`, `max`, `step`, `orientation`, and `numeric` `@checks`.',
        schema: SliderSchema,
      },
    ],
    [
      'DateTimeInput',
      {
        name: 'DateTimeInput',
        description:
          'Date, time, or date-time picker (`mode`: `"date"` | `"time"` | `"datetime"`, default `"date"`). Reads and writes civil ISO-8601 strings (`YYYY-MM-DD`, `HH:mm`, or `YYYY-MM-DDTHH:mm`). Supports `min`, `max`, and inline `@checks`.',
        schema: DateTimeInputSchema,
      },
    ],
    [
      'CheckBox',
      {
        name: 'CheckBox',
        description:
          'Labelled checkbox, written back to the bound value. Supports inline client-side validation `@checks`.',
        schema: CheckBoxSchema,
      },
    ],
    [
      'Switch',
      {
        name: 'Switch',
        description:
          'Labelled on/off toggle switch, written back to the bound boolean value. Toggling is local: a Button sends an action.',
        schema: SwitchSchema,
      },
    ],
    [
      'RadioGroup',
      {
        name: 'RadioGroup',
        description:
          'One choice out of several, written back to the bound value. Supports `description`, `error`, and client-side `@checks`. Choosing sends nothing: a Button does. When one tap is the whole answer, use Buttons instead.',
        schema: RadioGroupSchema,
      },
    ],
    [
      'Progress',
      {
        name: 'Progress',
        description:
          'Accessible progress bar (`role="progressbar"`). Pass a numeric `value` (0 to `max`, default 100) for determinate progress, or omit `value` for an indeterminate busy bar.',
        schema: ProgressSchema,
      },
    ],
    [
      'Spinner',
      {
        name: 'Spinner',
        description:
          'Compact loading indicator with bounded `size` (`sm`, `md`, `lg`). Set `decorative: true` when adjacent text already describes the loading state.',
        schema: SpinnerSchema,
      },
    ],
    [
      'NumberInput',
      {
        name: 'NumberInput',
        description:
          'Labelled numeric spinbutton with +/- step buttons, keyboard stepping, and clamping to `min`/`max`/`step`. Writes a number or `null` back to the bound value and supports inline `@checks`.',
        schema: NumberInputSchema,
      },
    ],
    [
      'Table',
      {
        name: 'Table',
        description:
          'Accessible tabular summary backed by `@hozo/ui` `Table`. Bind `rows` to an array of plain records (or pass up to 100 inline rows) and declare `columns` with `key`, `label`, and optional `align` (`start` or `end` for numbers).',
        schema: TableSchema,
      },
    ],
  ]),
} as const
