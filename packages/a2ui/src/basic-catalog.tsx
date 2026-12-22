/**
 * A2UI's own Basic Catalog, drawn with `@hozo/ui`, so an agent written for it
 * needs no change to reach a Hozo app on the Web or on React Native.
 *
 * It is a second catalog and not an extension of Hozo's: nine names, such as
 * `Button` and `Card`, are in both with different props.
 */

import { openUrl } from '#open-url'
import { type Presenter, Slot } from './basic-context.tsx'
import { type A2uiBasicFunctionsOptions, createA2uiBasicFunctions } from './basic-functions.ts'
import { LAYOUT_PRESENTERS } from './basic-layout.tsx'
import {
  A2UI_BASIC_CATALOG_ID,
  A2UI_BASIC_CATALOG_V0_9_ID,
  a2uiBasicSchemaCatalog,
  a2uiBasicSchemaCatalogV0_9,
} from './basic-schemas.ts'
import { type A2uiCatalog, defineA2uiCatalog } from './engine.ts'
import type { A2uiSchemaCatalog } from './protocol.ts'

export { A2UI_BASIC_CATALOG_ID, A2UI_BASIC_CATALOG_V0_9_ID }

const PRESENTERS: Readonly<Record<string, Presenter>> = { ...LAYOUT_PRESENTERS }

function present(name: string): Presenter {
  const Presenter = PRESENTERS[name]
  if (!Presenter) throw new Error(`The Basic Catalog has no presenter for "${name}"`)
  return (args) => (
    <Slot
      name={name}
      weight={typeof args.props.weight === 'number' ? args.props.weight : undefined}
      hidden={args.accessibility.hidden}
    >
      <Presenter {...args} />
    </Slot>
  )
}

function drawn(
  schemas: A2uiSchemaCatalog,
  functions: ReturnType<typeof createA2uiBasicFunctions>,
): A2uiCatalog {
  return defineA2uiCatalog({
    id: schemas.id,
    description: schemas.description,
    components: [...schemas.components.values()].map((component) => ({
      ...component,
      presenter: present(component.name),
    })),
    functions,
  })
}

/**
 * The Basic Catalog of each protocol version, to register together: v1.0 and
 * v0.9.1 give theirs different ids. Links open in the platform's browser, and
 * numbers and dates follow the device, unless `options` says otherwise.
 */
export function createA2uiBasicCatalogs(
  options: A2uiBasicFunctionsOptions = {},
): readonly [v1: A2uiCatalog, v0_9: A2uiCatalog] {
  const functions = createA2uiBasicFunctions({ openUrl, ...options })
  return [drawn(a2uiBasicSchemaCatalog, functions), drawn(a2uiBasicSchemaCatalogV0_9, functions)]
}

export const a2uiBasicCatalogs = createA2uiBasicCatalogs()
