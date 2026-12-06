import { z } from 'zod'
import {
  ActionSchema,
  type CatalogComponentSchemaEntry,
  ChildListSchema,
  DataBindingSchema,
  DynamicBooleanSchema,
  DynamicStringSchema,
} from './protocol.ts'

export const HOZO_A2UI_CATALOG_ID = 'urn:hozo:a2ui:ui:v1'

export const StackSchema = z
  .object({
    direction: z.enum(['row', 'column']).optional(),
    gap: z.enum(['none', 'tight', 'normal', 'loose']).optional(),
    align: z.enum(['start', 'center', 'end', 'stretch']).optional(),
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
    tone: z.enum(['neutral', 'accent', 'danger']).optional(),
    live: z.enum(['off', 'polite', 'assertive']).optional(),
  })
  .strict()

export const ButtonSchema = z
  .object({
    label: DynamicStringSchema,
    tone: z.enum(['accent', 'neutral', 'quiet', 'danger']).optional(),
    size: z.enum(['sm', 'md']).optional(),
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
  })
  .strict()

export const CheckBoxSchema = z
  .object({
    label: DynamicStringSchema,
    value: DataBindingSchema,
    disabled: DynamicBooleanSchema.optional(),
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
    disabled: DynamicBooleanSchema.optional(),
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
        description: 'Labelled single-line text input, written back to the bound value.',
        schema: TextFieldSchema,
      },
    ],
    [
      'CheckBox',
      {
        name: 'CheckBox',
        description: 'Labelled checkbox, written back to the bound value.',
        schema: CheckBoxSchema,
      },
    ],
    [
      'RadioGroup',
      {
        name: 'RadioGroup',
        description:
          'One choice out of several, written back to the bound value. Choosing sends nothing: a Button does. When one tap is the whole answer, use Buttons instead.',
        schema: RadioGroupSchema,
      },
    ],
  ]),
} as const
