import { z } from '#zod'
import { a2uiBasicSchemaCatalog } from './basic-schemas.ts'
import {
  type CatalogComponentSchemaEntry,
  ChecksSchema,
  ComponentIdSchema,
  DataBindingSchema,
  DynamicBooleanSchema,
  DynamicNumberSchema,
  DynamicStringSchema,
  extendA2uiSchemaCatalog,
} from './protocol.ts'
import { HOZO_UI_SPEC_ENUMS } from './spec-enums.ts'

export const HOZO_A2UI_CATALOG_ID = 'urn:hozo:a2ui:ui:v2'

const weight = z.number().optional().meta({
  description: 'Share of the free space, for a direct child of a Row or Column.',
})

export const DateRangePickerSchema = z
  .object({
    label: z.string().regex(/\S/),
    value: DataBindingSchema,
    weight,
    disabled: DynamicBooleanSchema.optional(),
  })
  .strict()

export const dateRangeEntry = {
  name: 'DateRangePicker',
  description:
    'Choose an inclusive date range. Bind value to a pair of YYYY-MM-DD strings in ascending order. Missing or null means empty. Writes both dates together.',
  schema: DateRangePickerSchema,
}

export const AlertSchema = z
  .object({
    text: DynamicStringSchema,
    tone: z.enum(HOZO_UI_SPEC_ENUMS.Alert.tone).optional(),
    live: z.enum(HOZO_UI_SPEC_ENUMS.Alert.live).optional(),
    weight,
  })
  .strict()

export const BadgeSchema = z
  .object({
    text: DynamicStringSchema.optional(),
    count: DynamicNumberSchema.optional(),
    max: z.number().int().min(1).optional(),
    tone: z.enum(HOZO_UI_SPEC_ENUMS.Badge.tone).optional(),
    weight,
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
    weight,
  })
  .strict()

export const SelectOptionSchema = z
  .object({
    label: DynamicStringSchema,
    value: z.string().min(1),
    disabled: DynamicBooleanSchema.optional(),
  })
  .strict()

// An input's `value` has to be a binding: a literal would leave what the user
// enters nowhere to go, and the control would never change.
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
    weight,
  })
  .strict()

export const SwitchSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    '@checks': ChecksSchema.optional(),
    weight,
  })
  .strict()

export const ProgressSchema = z
  .object({
    label: DynamicStringSchema,
    value: DynamicNumberSchema.optional(),
    max: z.number().positive().optional(),
    weight,
  })
  .strict()

export const SpinnerSchema = z
  .object({
    size: z.enum(HOZO_UI_SPEC_ENUMS.Spinner.size).optional(),
    label: DynamicStringSchema.optional(),
    decorative: z.boolean().optional(),
    weight,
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
    weight,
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
    weight,
  })
  .strict()

/**
 * Non-overlapping Hozo extension schemas layered onto A2UI's Basic Catalog (#3321).
 */
export const HOZO_EXTENSION_SCHEMA_ENTRIES: readonly CatalogComponentSchemaEntry[] = [
  dateRangeEntry,
  {
    name: 'Alert',
    description: 'Semantic notice or status banner with optional live-region announcement.',
    schema: AlertSchema,
  },
  {
    name: 'Badge',
    description:
      'Compact status pill showing a short semantic label (`text`) or bounded numeric `count` with optional `max` overflow.',
    schema: BadgeSchema,
  },
  {
    name: 'Accordion',
    description:
      'Collapsible sections revealing child component panels by ID (`items[].child`). Expanding or collapsing is local state and does not send an action.',
    schema: AccordionSchema,
  },
  {
    name: 'Select',
    description:
      'Compact dropdown choosing one value from a list (use for 5+ options or compact pickers; use `ChoicePicker` for visible radio, checkbox, or chip choices). Written back as a single string (`string`). Set `placeholder` for an unselected initial state.',
    schema: SelectSchema,
  },
  {
    name: 'Switch',
    description:
      'Labelled on/off toggle switch, written back to the bound boolean value. Toggling is local: a Button sends an action.',
    schema: SwitchSchema,
  },
  {
    name: 'Progress',
    description:
      'Accessible progress bar (`role="progressbar"`). Pass a numeric `value` (0 to `max`, default 100) for determinate progress, or omit `value` for an indeterminate busy bar.',
    schema: ProgressSchema,
  },
  {
    name: 'Spinner',
    description:
      'Compact loading indicator with bounded `size` (`sm`, `md`, `lg`). Set `decorative: true` when adjacent text already describes the loading state.',
    schema: SpinnerSchema,
  },
  {
    name: 'NumberInput',
    description:
      'Labelled numeric spinbutton with +/- step buttons, keyboard stepping, and clamping to `min`/`max`/`step`. Writes a true number or `null` back to the bound value (prefer over `TextField` `variant: "number"` when numeric bounds or stepping matter) and supports inline `@checks`.',
    schema: NumberInputSchema,
  },
  {
    name: 'Table',
    description:
      'Accessible tabular summary backed by `@hozo/ui` `Table`. Bind `rows` to an array of plain records (or pass up to 100 inline rows) and declare `columns` with `key`, `label`, and optional `align` (`start` or `end` for numbers).',
    schema: TableSchema,
  },
]

/**
 * Pure schema inventory for the unified Hozo A2UI catalog: A2UI's Basic Catalog
 * (18 standard components + 14 built-in functions) extended with 10 non-overlapping
 * semantic `@hozo/ui` components (#3321).
 *
 * Kept JSX-free so CLI tooling, agent prompt builders, and backend validators
 * can inspect or export the catalog JSON Schema without importing UI presenters.
 */
export const hozoUiSchemaCatalog = extendA2uiSchemaCatalog(a2uiBasicSchemaCatalog, {
  id: HOZO_A2UI_CATALOG_ID,
  description:
    'A2UI Basic Catalog extended with non-overlapping semantic @hozo/ui components for cross-platform Web and React Native rendering.',
  components: HOZO_EXTENSION_SCHEMA_ENTRIES,
})
