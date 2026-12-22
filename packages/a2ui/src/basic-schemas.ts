import { z } from '#zod'
import { createA2uiBasicFunctions } from './basic-functions.ts'
import { FunctionCallSchema } from './functions.ts'
import {
  type A2uiSchemaCatalog,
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

/** The Basic Catalog of A2UI v1.0. */
export const A2UI_BASIC_CATALOG_ID =
  'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json'
/** The Basic Catalog of A2UI v0.9.1, which kept the address it had in v0.9. */
export const A2UI_BASIC_CATALOG_V0_9_ID =
  'https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json'

const weight = z.number().optional().meta({
  description: 'Share of the free space, for a direct child of a Row or Column.',
})
const JUSTIFY = [
  'start',
  'center',
  'end',
  'spaceBetween',
  'spaceAround',
  'spaceEvenly',
  'stretch',
] as const
const ALIGN = ['start', 'center', 'end', 'stretch'] as const

const line = {
  children: ChildListSchema,
  justify: z.enum(JUSTIFY).optional(),
  align: z.enum(ALIGN).optional(),
  weight,
}

const entry = (
  name: string,
  description: string,
  shape: z.ZodRawShape,
): CatalogComponentSchemaEntry => ({ name, description, schema: z.object(shape).strict() })

const text = {
  text: DynamicStringSchema,
  variant: z.enum(['caption', 'body']).optional(),
  weight,
}
const list = {
  children: ChildListSchema,
  direction: z.enum(['vertical', 'horizontal']).optional(),
  align: z.enum(ALIGN).optional(),
  weight,
}

export const A2UI_BASIC_ICON_NAMES = [
  'accountCircle',
  'add',
  'arrowBack',
  'arrowForward',
  'attachFile',
  'calendarToday',
  'call',
  'camera',
  'check',
  'close',
  'delete',
  'download',
  'edit',
  'event',
  'error',
  'fastForward',
  'favorite',
  'favoriteOff',
  'folder',
  'help',
  'home',
  'info',
  'locationOn',
  'lock',
  'lockOpen',
  'mail',
  'menu',
  'moreVert',
  'moreHoriz',
  'notificationsOff',
  'notifications',
  'pause',
  'payment',
  'person',
  'phone',
  'photo',
  'play',
  'print',
  'refresh',
  'rewind',
  'search',
  'send',
  'settings',
  'share',
  'shoppingCart',
  'skipNext',
  'skipPrevious',
  'star',
  'starHalf',
  'starOff',
  'stop',
  'upload',
  'visibility',
  'visibilityOff',
  'volumeDown',
  'volumeMute',
  'volumeOff',
  'volumeUp',
  'warning',
] as const
export type A2uiBasicIconName = (typeof A2UI_BASIC_ICON_NAMES)[number]

const checked = { '@checks': ChecksSchema.optional(), weight }
const textField = {
  label: DynamicStringSchema,
  value: DynamicStringSchema,
  variant: z.enum(['shortText', 'longText', 'number', 'obscured']).optional(),
  ...checked,
}

const TEXT = 'Text with simple Markdown: headings, emphasis, inline code, lists and quotes.'
const video = { url: DynamicStringSchema, weight }
const VIDEO = 'Plays a video, with controls.'
const TEXT_FIELD = 'A labelled text field, written back as a string.'
const LIST = 'A scrollable list, down the page or across it.'

const COMPONENTS: readonly CatalogComponentSchemaEntry[] = [
  entry('Text', TEXT, text),
  entry('Row', 'Children side by side.', line),
  entry('Column', 'Children one below another.', line),
  entry('List', LIST, list),
  entry('Card', 'An outlined surface around one child. Use a Column to hold several.', {
    child: ComponentIdSchema,
    weight,
  }),
  entry('Tabs', 'Titled tabs, each showing one child. Choosing a tab sends nothing.', {
    tabs: z
      .array(z.object({ title: DynamicStringSchema, child: ComponentIdSchema }).strict())
      .min(1),
    weight,
  }),
  entry('Divider', 'A line between pieces of content.', {
    axis: z.enum(['horizontal', 'vertical']).optional(),
    weight,
  }),
  entry('Icon', 'A named icon, or one drawn from `svgPath` on a 24-unit grid.', {
    name: z.union([
      z.enum(A2UI_BASIC_ICON_NAMES),
      z.object({ svgPath: DynamicStringSchema }).strict(),
      DataBindingSchema,
    ]),
    weight,
  }),
  entry('Image', 'A picture from an `https:`, `http:` or `data:` address.', {
    url: DynamicStringSchema,
    description: DynamicStringSchema.optional(),
    fit: z.enum(['contain', 'cover', 'fill', 'none', 'scaleDown']).optional(),
    variant: z
      .enum(['icon', 'avatar', 'smallFeature', 'mediumFeature', 'largeFeature', 'header'])
      .optional(),
    weight,
  }),
  entry('Video', VIDEO, { ...video, posterUrl: DynamicStringSchema.optional() }),
  entry('AudioPlayer', 'Plays a sound, with controls and a line about what it is.', {
    url: DynamicStringSchema,
    description: DynamicStringSchema.optional(),
    weight,
  }),
  entry('Button', 'Sends its action when pressed. A failing check disables it.', {
    child: ComponentIdSchema,
    variant: z.enum(['default', 'primary', 'borderless']).optional(),
    action: ActionSchema,
    ...checked,
  }),
  entry('Modal', 'Shows `trigger`; pressing it opens `content` in a dialog.', {
    trigger: ComponentIdSchema,
    content: ComponentIdSchema,
    weight,
  }),
  entry('TextField', TEXT_FIELD, {
    ...textField,
    placeholder: DynamicStringSchema.optional(),
  }),
  entry('CheckBox', 'A labelled checkbox, written back as a boolean.', {
    label: DynamicStringSchema,
    value: DynamicBooleanSchema,
    ...checked,
  }),
  entry('ChoicePicker', 'One choice or several, always written back as a list of strings.', {
    label: DynamicStringSchema.optional(),
    variant: z.enum(['multipleSelection', 'mutuallyExclusive']).optional(),
    options: z.array(z.object({ label: DynamicStringSchema, value: z.string() }).strict()),
    value: z.union([z.array(z.string()), DataBindingSchema, FunctionCallSchema]),
    displayStyle: z.enum(['checkbox', 'chips']).optional(),
    filterable: z.boolean().optional(),
    ...checked,
  }),
  entry('Slider', 'A number between `min` and `max`, in `steps` equal parts when given.', {
    label: DynamicStringSchema.optional(),
    min: z.number().optional(),
    max: z.number(),
    value: DynamicNumberSchema,
    steps: z.number().int().min(1).optional(),
    ...checked,
  }),
  entry('DateTimeInput', 'A date, a time, or both, as an ISO 8601 string.', {
    value: DynamicStringSchema,
    enableDate: z.boolean().optional(),
    enableTime: z.boolean().optional(),
    min: DynamicStringSchema.optional(),
    max: DynamicStringSchema.optional(),
    label: DynamicStringSchema.optional(),
    ...checked,
  }),
]

/** Where v0.9.1 has props that v1.0 dropped. */
const V0_9_COMPONENTS: readonly CatalogComponentSchemaEntry[] = [
  entry('Text', TEXT, {
    ...text,
    variant: z.enum(['h1', 'h2', 'h3', 'h4', 'h5', 'caption', 'body']).optional(),
  }),
  entry('List', LIST, {
    ...list,
    listStyle: z.enum(['ordered', 'unordered', 'none']).optional(),
  }),
  entry('TextField', TEXT_FIELD, {
    ...textField,
    value: DynamicStringSchema.optional(),
    validationRegexp: z.string().optional(),
  }),
  entry('Video', VIDEO, video),
]

const byName = (entries: readonly CatalogComponentSchemaEntry[]) =>
  new Map(entries.map((component) => [component.name, component]))

// An agent is told what it can call; only the app's catalog can run it.
const functions = createA2uiBasicFunctions()

export const a2uiBasicSchemaCatalog: A2uiSchemaCatalog = {
  id: A2UI_BASIC_CATALOG_ID,
  description: "A2UI's Basic Catalog, v1.0.",
  components: byName(COMPONENTS),
  functions,
}

export const a2uiBasicSchemaCatalogV0_9: A2uiSchemaCatalog = {
  id: A2UI_BASIC_CATALOG_V0_9_ID,
  description: "A2UI's Basic Catalog, v0.9.1.",
  components: byName([...COMPONENTS, ...V0_9_COMPONENTS]),
  functions,
}
