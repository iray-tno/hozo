/**
 * A2UI's own Basic Catalog, drawn with `@hozo/ui`, so an agent written for it
 * needs no change to reach a Hozo app on the Web or on React Native.
 *
 * It is a second catalog and not an extension of Hozo's: nine names, such as
 * `Button` and `Card`, are in both with different props.
 */

import { Button } from '@hozo/ui'
import { openUrl } from '#open-url'
import { type A2uiBasicMedia, type Presenter, Slot } from './basic-context.tsx'
import { type A2uiBasicFunctionsOptions, createA2uiBasicFunctions } from './basic-functions.ts'
import { type A2uiBasicIcons, imagePresenters } from './basic-images.tsx'
import { inputPresenters } from './basic-inputs.tsx'
import { type A2uiBasicLabels, BASIC_LABELS } from './basic-labels.ts'
import { LAYOUT_PRESENTERS } from './basic-layout.tsx'
import {
  A2UI_BASIC_CATALOG_ID,
  A2UI_BASIC_CATALOG_V0_9_ID,
  a2uiBasicSchemaCatalog,
  a2uiBasicSchemaCatalogV0_9,
} from './basic-schemas.ts'
import { type A2uiCatalog, defineA2uiCatalog } from './engine.ts'
import { textOf } from './presenter-values.ts'
import type { A2uiSchemaCatalog } from './protocol.ts'
import { isAllowedUrl } from './url-policy.ts'

export { A2UI_BASIC_CATALOG_ID, A2UI_BASIC_CATALOG_V0_9_ID }

function present(name: string, presenters: Readonly<Record<string, Presenter>>): Presenter {
  const Presenter = presenters[name]
  if (!Presenter) throw new Error(`The Basic Catalog has no presenter for "${name}"`)
  return (args) => (
    <Slot
      name={name}
      variant={args.props.variant}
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
  presenters: Readonly<Record<string, Presenter>>,
): A2uiCatalog {
  return defineA2uiCatalog({
    id: schemas.id,
    description: schemas.description,
    components: [...schemas.components.values()].map((component) => ({
      ...component,
      presenter: present(component.name, presenters),
    })),
    functions,
  })
}

export type { A2uiBasicIconName } from './basic-schemas.ts'
export type { A2uiBasicIcons, A2uiBasicLabels, A2uiBasicMedia }

export interface A2uiBasicCatalogOptions extends A2uiBasicFunctionsOptions {
  /** The few words the catalog itself shows or reads out. English by default. */
  readonly labels?: Partial<A2uiBasicLabels>
  /** Your icon set's drawing for any of the names the catalog has. */
  readonly icons?: A2uiBasicIcons
  /**
   * `a2uiBasicMedia` from `@hozo/a2ui/basic/media`, to play video and sound in
   * place. Without it both are links that open where the platform plays them.
   */
  readonly media?: A2uiBasicMedia
}

/** What an app without players shows: the address, opened outside it. */
function mediaLinks(open: (url: string) => void): A2uiBasicMedia {
  const link =
    (label: 'openVideo' | 'openAudio'): A2uiBasicMedia['Video'] =>
    ({ props, accessibility, labels }) => {
      const url = textOf(props.url)
      if (!url || !isAllowedUrl(url, 'navigation')) return null
      const what = accessibility.label ?? textOf(props.description)
      return (
        <Button
          tone="quiet"
          onPress={() => open(url)}
          accessibilityLabel={what ? `${labels[label]}: ${what}` : undefined}
        >
          {labels[label]}
        </Button>
      )
    }
  return { Video: link('openVideo'), AudioPlayer: link('openAudio') }
}

/**
 * The Basic Catalog of each protocol version, to register together: v1.0 and
 * v0.9.1 give theirs different ids. Links open in the platform's browser, and
 * numbers and dates follow the device, unless `options` says otherwise.
 */
export function createA2uiBasicCatalogs(
  options: A2uiBasicCatalogOptions = {},
): readonly [v1: A2uiCatalog, v0_9: A2uiCatalog] {
  const open = options.openUrl ?? openUrl
  const functions = createA2uiBasicFunctions({ locale: options.locale, openUrl: open })
  const labels = { ...BASIC_LABELS, ...options.labels }
  const media = options.media ?? mediaLinks(open)
  const presenters: Readonly<Record<string, Presenter>> = {
    ...LAYOUT_PRESENTERS,
    ...imagePresenters(options.icons),
    ...inputPresenters(labels),
    Video: (args) => <media.Video {...args} labels={labels} />,
    AudioPlayer: (args) => <media.AudioPlayer {...args} labels={labels} />,
  }
  return [
    drawn(a2uiBasicSchemaCatalog, functions, presenters),
    drawn(a2uiBasicSchemaCatalogV0_9, functions, presenters),
  ]
}

export const a2uiBasicCatalogs = createA2uiBasicCatalogs()
