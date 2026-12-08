import { useHozoMessage } from '@hozo/behaviors'
import { type HozoFocusTarget, moveAccessibilityFocus } from '@hozo/behaviors/native'
import { HozoTextSizeContext } from '@hozo/engine'
import { hozoClasses } from '@hozo/engine/project'
import {
  CODE_MARK_FACTS,
  type CodeMarkFacts,
  codeRowKey,
  useCodeLineRows,
  useNormalizedCodeLines,
} from '@hozo/typography/code/lines/native'
import { codeText, widestCodeLine } from '@hozo/typography/code/model'
import {
  type ComponentRef,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  FlatList,
  type LayoutChangeEvent,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import {
  type CodeBlockOptions,
  codeBlockLabels,
  codeBlockWindowed,
  codeLineStart,
} from './code-block-types.ts'
import { CodeCopy } from './code-copy.native.tsx'
import type { InteractionState } from './pressable.native.tsx'
import { splitTextStyle } from './text-style.native.ts'

type CodeStyle = StyleProp<ViewStyle | TextStyle>
export interface CodeBlockProps extends CodeBlockOptions {
  className?: string
  lineClassName?: string
  gutterClassName?: string
  insClassName?: string
  delClassName?: string
  markClassName?: string
  copyClassName?: string
  captionClassName?: string
  /** @internal Complete prepared root class contribution (RFC 010). */
  hozoCodeBlockStyle?: () => CodeStyle
  /** @internal Complete prepared line class contribution (RFC 010). */
  hozoLineStyle?: (facts: CodeMarkFacts) => CodeStyle
  /** @internal Complete prepared gutter class contribution (RFC 010). */
  hozoGutterStyle?: (facts: CodeMarkFacts) => CodeStyle
  /** @internal Complete prepared inserted-line class contribution (RFC 010). */
  hozoInsStyle?: (facts: CodeMarkFacts) => CodeStyle
  /** @internal Complete prepared deleted-line class contribution (RFC 010). */
  hozoDelStyle?: (facts: CodeMarkFacts) => CodeStyle
  /** @internal Complete prepared highlighted-line class contribution (RFC 010). */
  hozoMarkStyle?: (facts: CodeMarkFacts) => CodeStyle
  /** @internal Complete prepared copy button class contribution (RFC 010). */
  hozoCopyStyle?: (state: InteractionState) => CodeStyle
  /** @internal Complete prepared caption class contribution (RFC 010). */
  hozoCaptionStyle?: () => StyleProp<TextStyle>
  style?: CodeStyle
  lineStyle?: CodeStyle
  gutterStyle?: CodeStyle
  insStyle?: CodeStyle
  delStyle?: CodeStyle
  markStyle?: CodeStyle
  copyStyle?: StyleProp<ViewStyle>
  captionStyle?: StyleProp<TextStyle>
}

type MountedLines = Map<number, ComponentRef<typeof Text>[]>

/**
 * The copy of line `index` on screen. The widest line has a hidden copy that
 * mounts first, so for it the list's copy is a second one; on its own the
 * hidden copy is not the line and focusing it reads nothing.
 */
function shownCopy(mounted: MountedLines, index: number, hidden: number | undefined) {
  const copies = mounted.get(index)
  if (!copies || copies.length < (index === hidden ? 2 : 1)) return undefined
  return copies.at(-1)
}

/** What a line's height depends on, once it cannot wrap: its mark. */
type RowKind = 'plain' | 'ins' | 'del' | 'mark'

/**
 * The heights the rows of a windowed block were measured at, for
 * `getItemLayout`. Without it a list cannot scroll past the rows it has
 * measured -- React Native stops its spacer at the last one -- so a jump to
 * line 2500 crawls there ten rows a batch and the line is not mounted in
 * time to be focused (#1643). A line that cannot wrap is one line high, and
 * every line with the same mark is drawn the same, so one measured row of
 * each kind gives every offset. Any mounted row that disagrees turns it off
 * for good.
 */
interface RowLayout {
  origin?: number
  heights: Partial<Record<RowKind, number>>
  disagreed: boolean
}

const RowLayoutContext = createContext<
  ((index: number, event: LayoutChangeEvent) => void) | undefined
>(undefined)

/**
 * The list's own cell, which reports each row's layout to the block as well
 * as to the list. A component of its own, outside `CodeBlock`, so that its
 * identity is stable and the list does not remount every row.
 */
function CodeCell(cell: {
  index: number
  style?: StyleProp<ViewStyle>
  onLayout?: (event: LayoutChangeEvent) => void
  onFocusCapture?: ViewProps['onFocusCapture']
  children?: ReactNode
}) {
  const report = useContext(RowLayoutContext)
  return (
    <View
      style={cell.style}
      onFocusCapture={cell.onFocusCapture}
      onLayout={(event) => {
        cell.onLayout?.(event)
        report?.(cell.index, event)
      }}
    >
      {cell.children}
    </View>
  )
}

/**
 * About half a second of frames. A line scrolled to in a windowed block
 * mounts a frame or two after the scroll; one that never mounts (the block
 * went away) is given up on rather than waited for.
 */
const FOCUS_FRAMES = 30

/**
 * Accessibility focus to line `index` as soon as it is mounted. Focus lands
 * on the line's Text, which reads it, and a screen reader's next swipe goes
 * on from there.
 *
 * `current` says whether this jump is still the latest. A jump made before
 * the line mounted and then overtaken by another must not land late: focus
 * would go back to a line the caller has moved on from.
 */
function focusOnceMounted(
  mounted: MountedLines,
  index: number,
  hidden: number | undefined,
  current: () => boolean,
  frame = 0,
) {
  if (!current()) return
  const node = shownCopy(mounted, index, hidden)
  if (node) {
    // A Text is a host view like the View the mover is typed for.
    moveAccessibilityFocus(node as unknown as HozoFocusTarget)
    return
  }
  if (frame < FOCUS_FRAMES)
    requestAnimationFrame(() => focusOnceMounted(mounted, index, hidden, current, frame + 1))
}

export function CodeBlock(props: CodeBlockProps) {
  if (props.hozoCodeBlockStyle && props.className !== undefined)
    throw new Error('Prepared CodeBlock styles must consume className')
  if (props.hozoLineStyle && props.lineClassName !== undefined)
    throw new Error('Prepared CodeBlock styles must consume lineClassName')
  if (props.hozoGutterStyle && props.gutterClassName !== undefined)
    throw new Error('Prepared CodeBlock styles must consume gutterClassName')
  if (props.hozoInsStyle && props.insClassName !== undefined)
    throw new Error('Prepared CodeBlock styles must consume insClassName')
  if (props.hozoDelStyle && props.delClassName !== undefined)
    throw new Error('Prepared CodeBlock styles must consume delClassName')
  if (props.hozoMarkStyle && props.markClassName !== undefined)
    throw new Error('Prepared CodeBlock styles must consume markClassName')
  if (props.hozoCopyStyle && props.copyClassName !== undefined)
    throw new Error('Prepared CodeBlock styles must consume copyClassName')
  if (props.hozoCaptionStyle && props.captionClassName !== undefined)
    throw new Error('Prepared CodeBlock styles must consume captionClassName')
  const message = useHozoMessage()
  const inheritedSize = useContext(HozoTextSizeContext)
  const { title, name } = codeBlockLabels(props, message('hozo.code.label'))
  const lines = useNormalizedCodeLines(props.lines, props.tabSize)
  const start = codeLineStart(props.lineNumbers)
  // What `scrollToLine` needs: the scroller, and each line's Text while it
  // is mounted, to put accessibility focus on.
  const list = useRef<FlatList<(typeof lines)[number]>>(null)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const linesView = useRef<ComponentRef<typeof View>>(null)
  // Every mounted copy of a line, oldest first. The widest line has a hidden
  // copy that mounts before the list (it is drawn first), so the last copy is
  // the one on screen.
  const mounted = useRef(new Map<number, ComponentRef<typeof Text>[]>())
  const jumps = useRef(0)
  const lineRef = useCallback((index: number, node: ComponentRef<typeof Text>) => {
    const copies = mounted.current.get(index) ?? []
    copies.push(node)
    mounted.current.set(index, copies)
    return () => {
      const left = (mounted.current.get(index) ?? []).filter((copy) => copy !== node)
      if (left.length) mounted.current.set(index, left)
      else mounted.current.delete(index)
    }
  }, [])
  const hasMarks = lines.some((line) => line.mark)
  const gutter = Boolean(props.lineNumbers || hasMarks)
  const rootClassStyle = props.hozoCodeBlockStyle
    ? props.hozoCodeBlockStyle()
    : props.className
      ? hozoClasses(props.className)
      : undefined
  const [box, text] = splitTextStyle([rootClassStyle, props.style])
  const fontSize = text.fontSize ?? inheritedSize
  const lineHeight = text.lineHeight ?? fontSize * 1.5
  const width =
    ((props.lineNumbers ? String(start + lines.length - 1).length : 0) + (hasMarks ? 2 : 0) + 1) *
    fontSize
  const preparedMarks = {
    ins: props.hozoInsStyle,
    del: props.hozoDelStyle,
    mark: props.hozoMarkStyle,
  }
  const rows = useCodeLineRows({
    lines,
    lineRef,
    tabSize: props.tabSize,
    theme: props.theme,
    wrap: props.wrap,
    lineClassName: props.lineClassName,
    insClassName: props.insClassName,
    delClassName: props.delClassName,
    markClassName: props.markClassName,
    hozoLineStyle: props.hozoLineStyle,
    hozoInsStyle: props.hozoInsStyle,
    hozoDelStyle: props.hozoDelStyle,
    hozoMarkStyle: props.hozoMarkStyle,
    lineStyle: props.lineStyle,
    insStyle: props.insStyle,
    delStyle: props.delStyle,
    markStyle: props.markStyle,
    style: [{ fontFamily: 'monospace', fontSize, lineHeight }, text],
    gutterKey: codeRowKey(
      [
        start,
        width,
        hasMarks,
        props.lineNumbers,
        fontSize,
        lineHeight,
        StyleSheet.flatten(props.gutterStyle),
        ...[props.hozoGutterStyle, props.hozoInsStyle, props.hozoDelStyle, props.hozoMarkStyle].map(
          (prepared) =>
            prepared ? CODE_MARK_FACTS.map((facts) => StyleSheet.flatten(prepared(facts))) : null,
        ),
      ],
      [props.gutterClassName, props.insClassName, props.delClassName, props.markClassName],
    ),
    renderGutter: gutter
      ? (line, index) => {
          const facts: CodeMarkFacts = {
            'data-code-mark': Boolean(line.mark),
            'data-code-mark=ins': line.mark === 'ins',
            'data-code-mark=del': line.mark === 'del',
            'data-code-mark=mark': line.mark === 'mark',
          }
          const markPrepared = line.mark ? preparedMarks[line.mark] : undefined
          const markClassName = line.mark ? props[`${line.mark}ClassName`] : undefined
          const [gutterBox, gutterText] = splitTextStyle([
            props.hozoGutterStyle
              ? props.hozoGutterStyle(facts)
              : props.gutterClassName
                ? hozoClasses(props.gutterClassName, facts)
                : undefined,
            markPrepared
              ? markPrepared(facts)
              : markClassName
                ? hozoClasses(markClassName, facts)
                : undefined,
            props.gutterStyle,
          ])
          return (
            <View
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              style={[{ width, flexShrink: 0 }, gutterBox]}
            >
              <Text
                style={[
                  { fontFamily: 'monospace', fontSize, lineHeight, textAlign: 'right' },
                  gutterText,
                ]}
              >
                {hasMarks
                  ? `${line.mark === 'ins' ? '+' : line.mark === 'del' ? '−' : line.mark === 'mark' ? '•' : ' '} `
                  : ''}
                {props.lineNumbers ? start + index : ''}
              </Text>
            </View>
          )
        }
      : undefined,
  })
  const windowed = codeBlockWindowed(props, rows.lines.length)
  const count = rows.lines.length
  // A windowed list cannot be as wide as a line it has not mounted, so the
  // widest line is drawn once more, at no height and out of the reading
  // order, to hold the scrolling width open for the ones that come later.
  const widest = !windowed || props.wrap ? undefined : widestCodeLine(rows.lines)
  const hidden = widest?.index
  const kinds = useMemo(() => rows.lines.map((line): RowKind => line.mark ?? 'plain'), [rows.lines])
  // Every row height seen, kept after the row unmounts so that a row which
  // disagreed keeps the layout off until it is drawn again and agrees.
  const seen = useRef(new Map<number, number>())
  const origin = useRef<number | undefined>(undefined)
  const [rowLayout, setRowLayout] = useState<RowLayout>({ heights: {}, disagreed: false })
  const onRowLayout = useCallback(
    (index: number, event: LayoutChangeEvent) => {
      const { y, height } = event.nativeEvent.layout
      seen.current.set(index, height)
      if (index === 0) origin.current = y
      const heights: Partial<Record<RowKind, number>> = {}
      let disagreed = false
      for (const [at, length] of seen.current) {
        const kind = kinds[at] ?? 'plain'
        const known = heights[kind]
        if (known === undefined) heights[kind] = length
        else if (Math.abs(known - length) > 0.5) disagreed = true
      }
      const next: RowLayout = { origin: origin.current, heights, disagreed }
      setRowLayout((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next))
    },
    [kinds],
  )
  const getItemLayout = useMemo(() => {
    const top = rowLayout.origin
    if (!windowed || props.wrap || rowLayout.disagreed || top === undefined) return undefined
    const offsets = new Float64Array(count + 1)
    for (let at = 0; at < count; at++) {
      const length = rowLayout.heights[kinds[at] ?? 'plain']
      if (length === undefined) return undefined
      offsets[at + 1] = (offsets[at] ?? 0) + length
    }
    return (_data: unknown, index: number) => {
      const offset = offsets[index] ?? 0
      return { length: (offsets[index + 1] ?? offset) - offset, offset: top + offset, index }
    }
  }, [rowLayout, windowed, props.wrap, count, kinds])
  useImperativeHandle(
    props.ref,
    () => ({
      scrollToLine(line: number) {
        if (count === 0) return
        const index = Math.min(Math.max(Math.round(line) - start, 0), count - 1)
        if (windowed) {
          list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false })
        } else {
          const node = shownCopy(mounted.current, index, hidden)
          const scroll = scroller.current
          const drawn = linesView.current
          if (node && scroll && drawn) {
            node.measureLayout(drawn, (_x, y, _width, height) => {
              scroll.scrollTo({
                y: Math.max(0, y + height / 2 - (props.maxHeight ?? 0) / 2),
                animated: false,
              })
            })
          }
        }
        jumps.current += 1
        const jump = jumps.current
        focusOnceMounted(mounted.current, index, hidden, () => jumps.current === jump)
      },
    }),
    [count, start, windowed, hidden, props.maxHeight],
  )
  const whole = (
    <View ref={linesView} style={rows.style}>
      {rows.lines.map(rows.renderLine)}
    </View>
  )
  const content = windowed ? (
    <RowLayoutContext.Provider value={onRowLayout}>
      <FlatList
        ref={list}
        getItemLayout={getItemLayout}
        CellRendererComponent={CodeCell}
        // Until every kind of row is measured, or when lines wrap, there is no
        // `getItemLayout`: a line past the mounted ones is then reached by
        // jumping to its estimated offset, then to the line once its
        // neighbours are measured -- slowly, a batch at a time.
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
          requestAnimationFrame(() =>
            list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false }),
          )
        }}
        data={rows.lines}
        keyExtractor={(_, index) => String(index)}
        renderItem={({ item, index }) => rows.renderLine(item, index)}
        style={{ maxHeight: props.maxHeight }}
        contentContainerStyle={rows.style}
        // React Native's default window of 21 viewports. A window of 5 was
        // measured against it on the Android emulator and scrolled worse
        // (frame p50 85-98ms against 54-67ms) without mounting faster (#1382).
        nestedScrollEnabled
      />
    </RowLayoutContext.Provider>
  ) : props.maxHeight === undefined ? (
    whole
  ) : (
    <ScrollView ref={scroller} style={{ maxHeight: props.maxHeight }} nestedScrollEnabled>
      {whole}
    </ScrollView>
  )
  return (
    <View
      role="figure"
      // Only the mounted lines can be reached by swiping before the list
      // scrolls, so the name says how long the block is (#1408).
      accessibilityLabel={
        windowed ? message('hozo.code.lines', { title: name, count: rows.lines.length }) : name
      }
      style={box}
    >
      <Text
        style={[
          text,
          StyleSheet.flatten(
            props.hozoCaptionStyle
              ? props.hozoCaptionStyle()
              : props.captionClassName
                ? hozoClasses(props.captionClassName)
                : undefined,
          ),
          props.captionStyle,
        ]}
      >
        {title}
      </Text>
      {props.wrap ? (
        content
      ) : (
        <ScrollView horizontal>
          {widest ? (
            <View>
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{ height: 0, overflow: 'hidden' }}
              >
                {rows.renderLine(widest.line, widest.index)}
              </View>
              {content}
            </View>
          ) : (
            content
          )}
        </ScrollView>
      )}
      {props.copy ? (
        <CodeCopy
          text={typeof props.copy === 'object' ? props.copy.text : codeText(props.lines)}
          className={props.copyClassName}
          hozoStyle={props.hozoCopyStyle}
          style={props.copyStyle}
        />
      ) : null}
    </View>
  )
}
