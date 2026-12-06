import { z } from 'zod'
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
    children: ChildListSchema,
  })
  .strict()

export const CardSchema = z
  .object({
    flat: z.boolean().optional(),
    children: ChildListSchema,
  })
  .strict()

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
    checks: ChecksSchema.optional(),
  })
  .strict()

export const CheckBoxSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    checks: ChecksSchema.optional(),
  })
  .strict()

export const SwitchSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    error: DynamicStringSchema.optional(),
    disabled: DynamicBooleanSchema.optional(),
    checks: ChecksSchema.optional(),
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
    checks: ChecksSchema.optional(),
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
        description: 'Vertical or horizontal flex container with bounded design-system gaps.',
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
        description:
          'Text using bounded variant and semantic tone tokens. Supports simple Markdown: emphasis, strong, inline code, lists, quotes and fenced code. Links, images and HTML are not drawn.',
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
          'Labelled single-line text input, written back to the bound value. Supports inline client-side validation `checks`.',
        schema: TextFieldSchema,
      },
    ],
    [
      'CheckBox',
      {
        name: 'CheckBox',
        description:
          'Labelled checkbox, written back to the bound value. Supports inline client-side validation `checks`.',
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
          'One choice out of several, written back to the bound value. Supports `description`, `error`, and client-side `checks`. Choosing sends nothing: a Button does. When one tap is the whole answer, use Buttons instead.',
        schema: RadioGroupSchema,
      },
    ],
  ]),
} as const
