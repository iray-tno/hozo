import { z } from '#zod'
import { createA2uiBasicFunctions } from './basic-functions.ts'
import {
  type A2uiSchemaCatalog,
  type CatalogComponentSchemaEntry,
  ChildListSchema,
  ComponentIdSchema,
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

const TEXT = 'Text with simple Markdown: headings, emphasis, inline code, lists and quotes.'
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
