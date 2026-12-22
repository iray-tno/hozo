/**
 * A2UI's own Basic Catalog, drawn with `@hozo/ui`, so an agent written for it
 * needs no change to reach a Hozo app on the Web or on React Native.
 *
 * It is a second catalog and not an extension of Hozo's: nine names, such as
 * `Button` and `Card`, are in both with different props.
 */

import { cx, List, ListItem, ScrollView, Separator, Text, View } from '@hozo/core'
import { Card, Tabs } from '@hozo/ui'
import { Markdown } from '@hozo/ui/markdown'
import { Children, createContext, type ReactNode, useContext } from 'react'
import { openUrl } from '#open-url'
import { type A2uiBasicFunctionsOptions, createA2uiBasicFunctions } from './basic-functions.ts'
import {
  A2UI_BASIC_CATALOG_ID,
  A2UI_BASIC_CATALOG_V0_9_ID,
  a2uiBasicSchemaCatalog,
  a2uiBasicSchemaCatalogV0_9,
} from './basic-schemas.ts'
import { type A2uiCatalog, type A2uiPresenterProps, defineA2uiCatalog } from './engine.ts'
import { textOf } from './presenter-values.ts'
import type { A2uiSchemaCatalog, ChildList } from './protocol.ts'

export { A2UI_BASIC_CATALOG_ID, A2UI_BASIC_CATALOG_V0_9_ID }

type Align = 'start' | 'center' | 'end' | 'stretch'
type Justify =
  | 'start'
  | 'center'
  | 'end'
  | 'spaceBetween'
  | 'spaceAround'
  | 'spaceEvenly'
  | 'stretch'

/**
 * What a component sits directly in. `slot` is the box `Slot` puts around a
 * child of a row, or around one with a weight: a container fills it, so cards
 * side by side are as tall as each other. Anything that is not a `Row` or
 * `Column` clears it, because `weight` means nothing there.
 */
type Place = 'row' | 'column' | 'slot' | undefined
const PlaceContext = createContext<Place>(undefined)
const InsideCardContext = createContext(false)

/** Its own size matters more than the room there is: it does not shrink in a row. */
const RIGID = new Set<string>([])

/**
 * A component's box in the `Row` or `Column` it is in.
 *
 * React Native shrinks nothing on its own, so a sentence in a row would run
 * past the edge of the screen where the Web wraps it. `basis-0` only in a
 * row: in a column without a height it leaves nothing to see on React Native.
 */
function Slot({
  name,
  weight,
  hidden,
  children,
}: {
  name: string
  weight: number | undefined
  hidden: boolean | undefined
  children: ReactNode
}) {
  const place = useContext(PlaceContext)
  const inLine = place === 'row' || place === 'column'
  const grow = inLine && weight !== undefined && weight > 0 ? weight : undefined
  // A `Divider` sizes itself across the row, which a box would hide from it.
  const boxed = grow !== undefined || (place === 'row' && name !== 'Divider')
  if (!boxed && !hidden) return children
  return (
    <PlaceContext.Provider value={boxed ? 'slot' : place}>
      <View
        aria-hidden={hidden || undefined}
        className={cx(
          boxed ? 'flex flex-col' : '',
          !boxed ? '' : RIGID.has(name) ? 'max-w-full shrink-0' : 'shrink',
          place === 'row' && grow !== undefined ? 'min-w-0 basis-0' : '',
        )}
        style={grow === undefined ? undefined : { flexGrow: grow }}
      >
        {children}
      </View>
    </PlaceContext.Provider>
  )
}

/** The place its children are in, and whether it fills the box it has. */
function Container({ place, children }: { place: Place; children: ReactNode }) {
  return <PlaceContext.Provider value={place}>{children}</PlaceContext.Provider>
}

const useFills = () => useContext(PlaceContext) === 'slot'

function BasicText({ text, variant }: { text: string; variant?: string }) {
  // v0.9.1 names the level of a heading; Markdown, and v1.0, write it.
  const level = /^h([1-5])$/.exec(variant ?? '')?.[1]
  const source = level
    ? `${'#'.repeat(Number(level))} ${text.replace(/^\s*#+\s+/, '').replace(/\s*\n\s*/g, ' ')}`
    : text
  return (
    <Markdown
      className={
        variant === 'caption' ? 'text-xs text-hozo-text-muted' : 'text-base text-hozo-text-body'
      }
    >
      {source}
    </Markdown>
  )
}

function Line({
  axis,
  justify,
  align,
  children,
}: {
  axis: 'row' | 'column'
  justify?: Justify
  align?: Align
  children: ReactNode
}) {
  const fills = useFills()
  return (
    <View
      className={cx(
        axis === 'row' ? 'flex w-full flex-row gap-2' : 'flex w-full flex-col gap-2',
        fills ? 'grow' : '',
        // `stretch` has nothing to stretch along the main axis: `weight` does that.
        justify === 'center'
          ? 'justify-center'
          : justify === 'end'
            ? 'justify-end'
            : justify === 'spaceBetween'
              ? 'justify-between'
              : justify === 'spaceAround'
                ? 'justify-around'
                : justify === 'spaceEvenly'
                  ? 'justify-evenly'
                  : 'justify-start',
        align === 'start'
          ? 'items-start'
          : align === 'center'
            ? 'items-center'
            : align === 'end'
              ? 'items-end'
              : 'items-stretch',
      )}
    >
      <Container place={axis}>{children}</Container>
    </View>
  )
}

const BULLET = String.fromCodePoint(0x2022)

function BasicList({
  direction,
  align,
  listStyle,
  accessibilityLabel,
  children,
}: {
  direction?: 'vertical' | 'horizontal'
  align?: Align
  listStyle?: 'ordered' | 'unordered' | 'none'
  accessibilityLabel?: string
  children: ReactNode
}) {
  const fills = useFills()
  const horizontal = direction === 'horizontal'
  return (
    <ScrollView
      horizontal={horizontal}
      showsHorizontalScrollIndicator={false}
      nestedScrollEnabled
      className={fills ? 'w-full grow' : 'w-full'}
    >
      <List
        ordered={listStyle === 'ordered'}
        accessibilityLabel={accessibilityLabel}
        className={cx(
          horizontal ? 'flex flex-row gap-2' : 'flex flex-col gap-2',
          align === 'start'
            ? 'items-start'
            : align === 'center'
              ? 'items-center'
              : align === 'end'
                ? 'items-end'
                : 'items-stretch',
        )}
      >
        {/* `toArray` keeps the key each child came with. */}
        {Children.toArray(children).map((child, index) => (
          <ListItem
            key={typeof child === 'object' && 'key' in child ? child.key : index}
            className={cx(
              horizontal ? 'max-w-72 shrink-0' : '',
              listStyle === 'ordered' || listStyle === 'unordered' ? 'flex flex-row gap-2' : '',
            )}
          >
            {listStyle === 'ordered' || listStyle === 'unordered' ? (
              <>
                {/* The list already says it is one, and counts its items. */}
                <Text aria-hidden className="text-base text-hozo-text-muted">
                  {listStyle === 'ordered' ? `${index + 1}.` : BULLET}
                </Text>
                <View className="min-w-0 flex-1">
                  <Container place={undefined}>{child}</Container>
                </View>
              </>
            ) : (
              <Container place={undefined}>{child}</Container>
            )}
          </ListItem>
        ))}
      </List>
    </ScrollView>
  )
}

function BasicCard({ children }: { children: ReactNode }) {
  const fills = useFills()
  const inside = useContext(InsideCardContext)
  return (
    <Card flat={inside} className={fills ? 'grow' : ''}>
      <InsideCardContext.Provider value={true}>
        <Container place={undefined}>{children}</Container>
      </InsideCardContext.Provider>
    </Card>
  )
}

function BasicDivider({
  axis,
  accessibilityLabel,
}: {
  axis?: 'horizontal' | 'vertical'
  accessibilityLabel?: string
}) {
  const place = useContext(PlaceContext)
  if (axis === 'vertical')
    return (
      <Separator
        orientation="vertical"
        accessibilityLabel={accessibilityLabel}
        // `h-auto`: a browser gives the `<hr>` this is no height, and nothing stretches.
        className="h-auto w-px self-stretch border-0 bg-hozo-border"
      />
    )
  return (
    <Separator
      accessibilityLabel={accessibilityLabel}
      // In a row it is the line beside a word, as in "or" between two choices.
      className={
        place === 'row'
          ? 'h-px grow self-center border-0 bg-hozo-border'
          : 'h-px w-full border-0 bg-hozo-border'
      }
    />
  )
}

type Presenter = (args: A2uiPresenterProps) => ReactNode

const PRESENTERS: Readonly<Record<string, Presenter>> = {
  Text: ({ props }) => (
    <BasicText text={textOf(props.text) ?? ''} variant={props.variant as string | undefined} />
  ),
  Row: ({ props, renderChildren }) => (
    <Line axis="row" justify={props.justify as Justify} align={props.align as Align}>
      {renderChildren(props.children as ChildList)}
    </Line>
  ),
  Column: ({ props, renderChildren }) => (
    <Line axis="column" justify={props.justify as Justify} align={props.align as Align}>
      {renderChildren(props.children as ChildList)}
    </Line>
  ),
  List: ({ props, accessibility, renderChildren }) => (
    <BasicList
      direction={props.direction as 'vertical' | 'horizontal' | undefined}
      align={props.align as Align | undefined}
      listStyle={props.listStyle as 'ordered' | 'unordered' | 'none' | undefined}
      accessibilityLabel={accessibility.label}
    >
      {renderChildren(props.children as ChildList)}
    </BasicList>
  ),
  Card: ({ props, renderChildren }) => (
    <BasicCard>{renderChildren([props.child as string])}</BasicCard>
  ),
  Tabs: ({ props, accessibility, renderChildren }) => (
    <Container place={undefined}>
      <Tabs
        accessibilityLabel={accessibility.label}
        tabs={(props.tabs as readonly { title: unknown; child: string }[]).map((tab) => ({
          label: textOf(tab.title) ?? '',
          content: renderChildren([tab.child]),
        }))}
      />
    </Container>
  ),
  Divider: ({ props, accessibility }) => (
    <BasicDivider
      axis={props.axis as 'horizontal' | 'vertical' | undefined}
      accessibilityLabel={accessibility.label}
    />
  ),
}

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
