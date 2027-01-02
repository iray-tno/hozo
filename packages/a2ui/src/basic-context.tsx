// Where a component of the Basic Catalog is, and the box that gives it there.

import { cx, View } from '@hozo/core'
import { createContext, type ReactNode, useContext } from 'react'
import type { A2uiBasicLabels } from './basic-labels.ts'
import type { A2uiPresenterProps } from './engine.ts'

export type Presenter = (args: A2uiPresenterProps) => ReactNode

type MediaPresenter = (args: A2uiPresenterProps & { labels: A2uiBasicLabels }) => ReactNode
/** What draws `Video` and `AudioPlayer`; see `@hozo/a2ui/basic/media`. */
export interface A2uiBasicMedia {
  readonly Video: MediaPresenter
  readonly AudioPlayer: MediaPresenter
}

/**
 * What a component sits directly in. `slot` is the box `Slot` puts around a
 * child of a row, or around one with a weight: a container fills it, so cards
 * side by side are as tall as each other. Anything that is not a `Row` or
 * `Column` clears it, because `weight` means nothing there.
 */
export type Place = 'row' | 'column' | 'slot' | undefined
export const PlaceContext = createContext<Place>(undefined)
/** The look of the button around a component, whose text and icons take its colour. */
export type InsideButton = 'primary' | 'default' | 'borderless' | 'disabled' | undefined
export const InsideButtonContext = createContext<InsideButton>(undefined)
/** An icon that is all a button holds, and so has to name it. */
export const NamedByIconContext = createContext(false)
export const InsideCardContext = createContext(false)

/** Its own size matters more than the room there is: it does not shrink in a row. */
const RIGID = new Set(['Badge', 'Button', 'Icon', 'Modal', 'Spinner'])
const RIGID_PICTURES = new Set<unknown>(['icon', 'avatar', 'smallFeature'])
/** Nothing in it says how wide it is, so in a row it takes the room that is left. */
const ROOMY = new Set([
  'AudioPlayer',
  'DateRangePicker',
  'NumberInput',
  'Progress',
  'Select',
  'Slider',
  'TextField',
  'Video',
])

/**
 * A component's box in the `Row` or `Column` it is in.
 *
 * React Native shrinks nothing on its own, so a sentence in a row would run
 * past the edge of the screen where the Web wraps it. `basis-0` only in a
 * row: in a column without a height it leaves nothing to see on React Native.
 */
export function Slot({
  name,
  variant,
  weight,
  hidden,
  children,
}: {
  name: string
  variant: unknown
  weight: number | undefined
  hidden: boolean | undefined
  children: ReactNode
}) {
  const place = useContext(PlaceContext)
  const inLine = place === 'row' || place === 'column'
  const grow = inLine && weight !== undefined && weight > 0 ? weight : undefined
  // A `Divider` sizes itself across the row, which a box would hide from it.
  const boxed = grow !== undefined || (place === 'row' && name !== 'Divider')
  const rigid = RIGID.has(name) || (name === 'Image' && RIGID_PICTURES.has(variant))
  if (!boxed && !hidden) return children
  return (
    <PlaceContext.Provider value={boxed ? 'slot' : place}>
      <View
        aria-hidden={hidden || undefined}
        className={cx(
          boxed ? 'flex flex-col' : name === 'Divider' ? 'flex flex-row self-stretch' : '',
          !boxed ? '' : rigid ? 'max-w-full shrink-0' : 'shrink',
          // Never narrower than a word: a `View` would let the next one run over it.
          place === 'row' ? 'min-w-auto' : '',
          place === 'row' && grow !== undefined ? 'basis-0' : '',
          place === 'row' && grow === undefined && ROOMY.has(name) ? 'grow' : '',
        )}
        style={grow === undefined ? undefined : { flexGrow: grow }}
      >
        {children}
      </View>
    </PlaceContext.Provider>
  )
}

/** The place its children are in, and whether it fills the box it has. */
export function Container({ place, children }: { place: Place; children: ReactNode }) {
  return <PlaceContext.Provider value={place}>{children}</PlaceContext.Provider>
}

export const useFills = () => useContext(PlaceContext) === 'slot'
