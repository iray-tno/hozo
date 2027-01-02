// The Basic Catalog's text, containers and dividers.

import { cx, List, ListItem, ScrollView, Separator, Text, View } from '@hozo/core'
import { Card, Tabs } from '@hozo/ui'
import { Markdown } from '@hozo/ui/markdown'
import { Children, type ReactNode, useContext } from 'react'
import {
  Container,
  InsideButtonContext,
  InsideCardContext,
  PlaceContext,
  type Presenter,
  useFills,
} from './basic-context.tsx'
import { textOf } from './presenter-values.ts'
import type { ChildList } from './protocol.ts'

type Align = 'start' | 'center' | 'end' | 'stretch'
type Justify =
  | 'start'
  | 'center'
  | 'end'
  | 'spaceBetween'
  | 'spaceAround'
  | 'spaceEvenly'
  | 'stretch'

/** What a button says, without the Markdown: it holds one line in one style. */
const withoutMarkdown = (text: string) =>
  text.replace(/^\s*#{1,6}\s+/, '').replace(/(\*\*|__|\*|`)(.+?)\1/g, '$2')

function BasicText({ text, variant }: { text: string; variant?: string }) {
  const button = useContext(InsideButtonContext)
  if (button)
    return (
      <Text
        className={cx(
          'text-sm font-semibold',
          button === 'primary'
            ? 'text-hozo-on-accent'
            : button === 'borderless'
              ? 'text-hozo-accent-text'
              : button === 'disabled'
                ? 'text-hozo-text-subtle'
                : 'text-hozo-text-body',
        )}
      >
        {withoutMarkdown(text)}
      </Text>
    )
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
        axis === 'row' ? 'flex w-full flex-row flex-wrap gap-2' : 'flex w-full flex-col gap-2',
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

export const LAYOUT_PRESENTERS: Readonly<Record<string, Presenter>> = {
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
