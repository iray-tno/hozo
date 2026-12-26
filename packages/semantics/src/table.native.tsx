import {
  HozoCollectionContext,
  hozoDescribesCollections,
} from '@hozo/engine/generated/native-collection'
import {
  HozoInheritedLeafText,
  HozoInheritedScope,
} from '@hozo/primitives/generated/inherited-leaves'
import {
  Children,
  type ComponentRef,
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  ScrollView,
  type StyleProp,
  StyleSheet,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'

/**
 * A data table on React Native, which has none.
 *
 * ## The columns are sized the way a browser sizes them
 *
 * A Web table's columns are as wide as their widest cell, so every row lines
 * up; a React Native row is a flex row that knows nothing of the rows above
 * it. So the table measures: each cell renders at its natural width first,
 * reports it, and every cell in a column is then given the widest. That is
 * the browser's automatic table layout (CSS 2.2 section 17.5.2.2), reduced
 * to what a reader of the result can see:
 *
 * - a table is as wide as its columns, unless it is told to fill (`w-full`),
 *   when the room left over is shared in proportion to the columns' widths;
 * - a table wider than the room it has shrinks its columns in the same
 *   proportion and lets their text wrap -- or, with `scrollable`, keeps its
 *   width and scrolls sideways;
 * - a cell spanning columns takes their sum and is not measured into them.
 *
 * The table is invisible until the measurement is in, so the frame with
 * every row its own width is never seen; a change to a cell's text measures
 * again. A cell holding more than text is one the table cannot read: give it
 * a `key` that changes with what it holds, and it is measured again too.
 *
 * A cell is asked for its width in a layout effect, and answers before
 * anything is drawn. `onLayout` alone is not enough: React Native does not
 * repeat it for a frame that did not change, and the widest cell of a column
 * is already as wide as the column. After a change the table waited for that
 * cell and stayed invisible. It is still listened to, for a table laid out
 * later than it was mounted.
 *
 * ## A reader hears the column with the cell
 *
 * Android has no table role and no table navigation, so a data cell whose
 * content is text is named with its column's header -- "Price, $12" -- and
 * every cell carries `accessibilityCollectionItem`, the row and column
 * TalkBack reads where it has a collection to read them against. A list
 * around the table is the wrong one to read them against, so there a cell
 * leaves them out.
 *
 * The right one is the table's own, and only a scroll area can be a
 * collection: that is where React Native takes `accessibilityCollection`. So
 * a `scrollable` table is one, from 0.89 up, and TalkBack says "In grid
 * Orders, 3 rows, 2 columns", then the row and the column as either changes.
 * It names the column from the header cells itself, so there a data cell is
 * not named with it as well. A table that does not scroll is not put in a
 * scroll area to be heard: that would change how it is laid out.
 *
 * ## The table and its rows stay views
 *
 * React Native leaves a view that only lays out its children out of the native
 * tree, and puts the children beside it even when it is drawn. Both hurt a
 * keyboard on Android, so both say `collapsable={false}`:
 *
 * - Android orders what is in one parent by where it is. With every cell of
 *   the table in one, Tab went down each column in turn.
 * - The table is transparent while it measures, and a transparent view is
 *   kept. So each change to a cell put the table into the native tree and took
 *   it out again, everything in it was attached anew, and a button that changed
 *   the table lost focus to the first one in it.
 */

type Element = ReactElement<Record<string, unknown>>

interface ColumnInfo {
  widths: readonly number[] | null
  headers: readonly (string | undefined)[]
  /** How many columns, when the table is a collection of its own. */
  collection: number | undefined
  measuring: boolean
  report: (key: string, column: number, width: number) => void
}

const TableContext = createContext<ColumnInfo | null>(null)
const RowContext = createContext<{ row: number } | null>(null)
const CellContext = createContext<{ column: number; span: number } | null>(null)

/** The words in a cell, for naming it, or `undefined` if it holds more. */
function textOf(node: ReactNode): string | undefined {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) {
    const parts = node.map((part) =>
      part === null || part === undefined || typeof part === 'boolean' ? '' : textOf(part),
    )
    return parts.every((part) => part !== undefined) ? parts.join('') : undefined
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    // A component that draws words it was not given as children says which:
    // nothing here has rendered yet, so it cannot be looked into.
    const { hozoWords } = node.type as { hozoWords?: (props: object) => string | undefined }
    return hozoWords ? hozoWords(node.props) : textOf(node.props.children)
  }
  return undefined
}

/** As said aloud: the padding drawn around inline code is not part of it. */
const spoken = (words: string | undefined) => words?.replace(/\s+/g, ' ').trim()

const handles = (name: string) => /^on[A-Z]/.test(name) && name !== 'onLayout'

/**
 * Whether something in a cell can be operated: a button, a link, a field. Read
 * off its props, since a component's own output is not known here.
 */
function operable(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(operable)
  if (!isValidElement<Record<string, unknown>>(node)) return false
  const { props } = node
  return (
    props.href !== undefined ||
    Object.keys(props).some((name) => handles(name) && props[name] !== undefined) ||
    operable(props.children as ReactNode)
  )
}

/** Whether React Native would refuse these directly inside a `View`. */
const hasBareWords = (children: ReactNode) =>
  Children.toArray(children).some((child) => typeof child === 'string' || typeof child === 'number')

const elements = (children: ReactNode) =>
  Children.toArray(children).filter(isValidElement) as Element[]

/**
 * What a child of the table is: read off a marker on its component rather
 * than by identity, so `TableHeader` and `TableHead` -- the names an
 * uncompiled file renders -- are recognised as the section and the header
 * cell they stand for. A component wrapped around a part says which it is the
 * same way, as `@hozo/ui`'s do: without the marker a table does not know how
 * many rows and columns it has.
 */
type Part = 'section' | 'row' | 'cell' | 'head'
const part = (element: Element): Part | undefined =>
  (element.type as { hozoTablePart?: Part }).hozoTablePart
const isHeadCell = (cell: Element) => part(cell) === 'head' || isHead(cell.props.head)

const span = (cell: Element) =>
  typeof cell.props.colSpan === 'number' && cell.props.colSpan > 1 ? cell.props.colSpan : 1

/**
 * Rows in document order and the cells in each, read off the element tree
 * rather than counted as they render, so the numbering does not depend on
 * render order and survives `rows.map(...)`.
 */
function structure(children: ReactNode): Element[][] {
  const rows: Element[] = []
  for (const child of elements(children)) {
    if (part(child) === 'section') rows.push(...elements(child.props.children as ReactNode))
    else if (part(child) === 'row') rows.push(child)
  }
  return rows.map((row) => elements(row.props.children as ReactNode))
}

export interface HozoTableProps {
  children?: ReactNode
  style?: StyleProp<ViewStyle | TextStyle>
  /** Keep the table's width and scroll sideways when it does not fit. */
  scrollable?: boolean
  accessibilityLabel?: string
  accessibilityLanguage?: string
  testID?: string
  /** Read by the compiler; see `SemanticsNativeProps.className`. */
  className?: string
}

export function HozoTable({
  children,
  style,
  scrollable,
  accessibilityLabel,
  accessibilityLanguage,
  testID,
}: HozoTableProps) {
  const rows = structure(children)
  const columnCount = Math.max(
    0,
    ...rows.map((cells) => cells.reduce((sum, cell) => sum + span(cell), 0)),
  )
  // What the measurement depends on: every cell's text and key, and the
  // shape. The key is how a cell holding more than text, or the same words
  // in another weight, says that it changed.
  const signature = rows
    .map((cells) =>
      cells
        .map(
          (cell) =>
            `${span(cell)}:${cell.key ?? ''}:${textOf(cell.props.children as ReactNode) ?? '*'}`,
        )
        .join('|'),
    )
    .join('\n')
  const headers: (string | undefined)[] = []
  for (const cells of rows) {
    let column = 0
    for (const cell of cells) {
      if (isHeadCell(cell) && cell.props.scope !== 'row' && headers[column] === undefined) {
        headers[column] = spoken(textOf(cell.props.children as ReactNode))
      }
      column += span(cell)
    }
  }

  const measured = useRef(new Map<string, { column: number; width: number }>())
  const takenFor = useRef(signature)
  if (takenFor.current !== signature) {
    // The cells changed since these were taken: start again.
    measured.current = new Map()
    takenFor.current = signature
  }
  const [natural, setNatural] = useState<number[] | null>(null)
  const [measuredFor, setMeasuredFor] = useState<string | null>(null)
  const [available, setAvailable] = useState<number | null>(null)
  const measuring = measuredFor !== signature
  const expected = rows.reduce(
    (sum, cells) => sum + cells.filter((cell) => span(cell) === 1).length,
    0,
  )

  const report = useCallback(
    (key: string, column: number, width: number) => {
      measured.current.set(key, { column, width })
      if (measured.current.size < expected) return
      const widths = Array.from({ length: columnCount }, () => 0)
      for (const entry of measured.current.values()) {
        widths[entry.column] = Math.max(widths[entry.column] ?? 0, entry.width)
      }
      setNatural(widths)
      setMeasuredFor(signature)
    },
    [columnCount, expected, signature],
  )

  // As the cells do, so the first widths drawn are already the scaled ones.
  const outer = useRef<ComponentRef<typeof View>>(null)
  useLayoutEffect(() => widthOf(outer.current, setAvailable), [])

  const { box, text } = splitText(style)
  const flat = box as ViewStyle
  const fills = flat.width !== undefined || flat.flex !== undefined || flat.alignSelf === 'stretch'
  const widths = useMemo(() => {
    if (!natural || measuring) return null
    const total = natural.reduce((sum, w) => sum + w, 0)
    if (available === null || total === 0) return natural
    const scale =
      (fills && total < available) || (!scrollable && total > available) ? available / total : 1
    return natural.map((w) => w * scale)
  }, [available, fills, measuring, natural, scrollable])

  const described = scrollable === true && hozoDescribesCollections()
  const info: ColumnInfo = {
    widths,
    headers,
    collection: described ? columnCount : undefined,
    measuring,
    report,
  }
  const table = (
    <View
      // Kept, see "The table and its rows stay views" above.
      collapsable={false}
      style={[TABLE, flat, measuring ? HIDDEN : null]}
      accessibilityLabel={described ? undefined : accessibilityLabel}
      accessibilityLanguage={accessibilityLanguage}
      testID={testID}
    >
      <TableContext.Provider value={info}>{passOn(text, numbered(children))}</TableContext.Provider>
    </View>
  )
  return (
    <View
      ref={outer}
      onLayout={(event: LayoutChangeEvent) => setAvailable(event.nativeEvent.layout.width)}
      style={OUTER}
    >
      {scrollable ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator
          // Untyped by React Native, like the cells' half of it below. The
          // name goes with it, because TalkBack names the collection.
          {...((described
            ? {
                accessibilityLabel,
                accessibilityCollection: {
                  itemCount: rows.length * columnCount,
                  rowCount: rows.length,
                  columnCount,
                  hierarchical: false,
                },
              }
            : undefined) as object | undefined)}
        >
          {described ? (
            // For a table inside a cell, which has no collection of its own.
            <HozoCollectionContext.Provider value={true}>{table}</HozoCollectionContext.Provider>
          ) : (
            table
          )}
        </ScrollView>
      ) : (
        table
      )}
    </View>
  )
}

/** The width `view` was just laid out at, if it has been. */
function widthOf(view: ComponentRef<typeof View> | null, take: (width: number) => void) {
  view?.measure?.((_x, _y, width) => {
    if (width > 0) take(width)
  })
}

const isHead = (value: unknown) => value !== undefined && value !== false

/** Gives each row its index in document order, sections included. */
function numbered(children: ReactNode): ReactNode {
  let row = 0
  const wrap = (child: Element): ReactNode => {
    const index = row++
    return (
      <RowContext.Provider key={child.key ?? index} value={{ row: index }}>
        {child}
      </RowContext.Provider>
    )
  }
  return elements(children).map((child) => {
    if (part(child) === 'section') {
      const rows = elements(child.props.children as ReactNode).map(wrap)
      return { ...child, props: { ...child.props, children: rows } }
    }
    if (part(child) === 'row') return wrap(child)
    return child
  })
}

export interface HozoTableSectionProps {
  children?: ReactNode
  section?: 'header' | 'body' | 'footer'
  style?: StyleProp<ViewStyle | TextStyle>
  testID?: string
  /** Read by the compiler; see `SemanticsNativeProps.className`. */
  className?: string
}

/** `<thead>`, `<tbody>` or `<tfoot>`: a group of rows, and nothing to read. */
export function HozoTableSection({ children, style, testID }: HozoTableSectionProps) {
  const { box, text } = splitText(style)
  return (
    <View style={box} testID={testID}>
      {passOn(text, children)}
    </View>
  )
}

export interface HozoTableRowProps {
  children?: ReactNode
  style?: StyleProp<ViewStyle | TextStyle>
  testID?: string
  /** Read by the compiler; see `SemanticsNativeProps.className`. */
  className?: string
  /** The row's View, as the Web half hands over its `<tr>`. */
  ref?: Ref<ComponentRef<typeof View>>
  /**
   * A press anywhere in the row that no control inside it took, as the Web
   * half and `ListItem`: the row takes the responder, and a `Pressable`
   * inside is asked first (#2681).
   */
  onPress?: (event: GestureResponderEvent) => void
}

/** `<tr>`: numbers its cells, columns spanned included. */
export function HozoTableRow({ children, style, testID, ref, onPress }: HozoTableRowProps) {
  let column = 0
  const press = onPress
    ? { onStartShouldSetResponder: () => true, onResponderRelease: onPress }
    : undefined
  const { box, text } = splitText(style)
  const cells = elements(children).map((cell, index) => {
    const at = column
    column += span(cell)
    return (
      <CellContext.Provider key={cell.key ?? index} value={{ column: at, span: span(cell) }}>
        {cell}
      </CellContext.Provider>
    )
  })
  return (
    <View ref={ref} collapsable={false} style={[ROW, box]} testID={testID} {...press}>
      {passOn(text, cells)}
    </View>
  )
}

export interface HozoTableCellProps {
  children?: ReactNode
  /** A header cell: `<th>`. */
  head?: boolean
  /** `"row"` for a header that heads its row rather than its column. */
  scope?: 'col' | 'row'
  colSpan?: number
  accessibilityLabel?: string
  accessibilityLanguage?: string
  /**
   * Taken and not used: React Native has no such state. The button in the
   * header says the direction in its name, as `@hozo/ui`'s `TableSortHead`.
   */
  'aria-sort'?: 'ascending' | 'descending' | 'none' | 'other'
  style?: StyleProp<ViewStyle | TextStyle>
  testID?: string
  /** Read by the compiler; see `SemanticsNativeProps.className`. */
  className?: string
  /**
   * The cell's View: for focusing it, or measuring where it landed. A prop
   * rather than `forwardRef`, as React 19 hands a function component its ref.
   */
  ref?: Ref<ComponentRef<typeof View>>
}

/**
 * What a `View` cannot draw. A cell hands it to its `Text`; the table, a
 * section and a row pass it on to the cells inside, as the elements they stand
 * for do by CSS inheritance.
 */
const TEXT_KEYS = new Set([
  'color',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textDecorationLine',
  'textTransform',
])

function splitText(style: StyleProp<ViewStyle | TextStyle>) {
  const box: Record<string, unknown> = {}
  const text: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(StyleSheet.flatten(style) ?? {})) {
    ;(TEXT_KEYS.has(name) ? text : box)[name] = value
  }
  return { box, text }
}

// Around the children whether or not there is anything to pass on, so that a
// style coming or going does not mount them again.
const passOn = (text: Record<string, unknown>, children: ReactNode) => (
  <HozoInheritedScope style={text}>{children}</HozoInheritedScope>
)

/** `<th>` or `<td>`. */
export function HozoTableCell({
  children,
  head,
  scope,
  accessibilityLabel,
  accessibilityLanguage,
  style,
  testID,
  ref,
}: HozoTableCellProps) {
  const table = useContext(TableContext)
  const row = useContext(RowContext)
  const cell = useContext(CellContext) ?? { column: 0, span: 1 }
  const collection = table?.collection
  // Of something else's, such as a list's.
  const inCollection = useContext(HozoCollectionContext) && collection === undefined
  const key = `${row?.row ?? 0}:${cell.column}`
  const { box, text } = splitText(style)
  const width = table?.widths
    ? table.widths.slice(cell.column, cell.column + cell.span).reduce((sum, w) => sum + w, 0)
    : undefined
  const words = textOf(children)
  // Read as one, a cell hides what is inside it: VoiceOver could not reach
  // its button. So such a cell is left to its contents, without a name.
  const controls = operable(children)
  const merged = words !== undefined && !controls
  const header = isHead(head)
  const columnHeader = table?.headers[cell.column]
  const heading = header && scope !== 'row'
  const label =
    accessibilityLabel ??
    (!header && merged && columnHeader && collection === undefined
      ? `${columnHeader}, ${spoken(words)}`
      : undefined)

  const view = useRef<ComponentRef<typeof View>>(null)
  const { report, measuring } = table ?? {}
  useLayoutEffect(() => {
    if (measuring && cell.span === 1)
      widthOf(view.current, (natural) => report?.(key, cell.column, natural))
  }, [measuring, report, key, cell.column, cell.span])
  const attach = useCallback(
    (node: ComponentRef<typeof View> | null) => {
      view.current = node
      if (typeof ref === 'function') return ref(node)
      if (ref) ref.current = node
    },
    [ref],
  )

  return (
    <View
      ref={attach}
      style={[CELL, box, width !== undefined ? { width } : null]}
      testID={testID}
      onLayout={
        table?.measuring && cell.span === 1
          ? (event: LayoutChangeEvent) =>
              table.report(key, cell.column, event.nativeEvent.layout.width)
          : undefined
      }
      accessible={merged ? true : undefined}
      accessibilityLabel={label}
      accessibilityLanguage={accessibilityLanguage}
      // Not `accessibilityRole="header"`: TalkBack calls that a heading,
      // and it made row headers headings too (#804). A column header is
      // still read "Price, Heading", from `heading` in its collection item
      // below, which is Android's own mark for a header cell. Inside a list
      // that counts its items there is no collection item, because TalkBack
      // would read the cell's row as one of them, "1 of 60". The role is
      // then the only way to say a column header is one.
      // A View prop on Android that React Native's types do not declare;
      // `BaseViewManager` reads it and `ReactAccessibilityDelegate` turns
      // it into the node's `CollectionItemInfo`.
      {...((inCollection
        ? heading && { accessibilityRole: 'header' }
        : {
            accessibilityCollectionItem: {
              // React Native's scroll view reads this one off the cells it
              // finds, and crashes the app where it is missing.
              ...(collection === undefined
                ? undefined
                : { itemIndex: (row?.row ?? 0) * collection + cell.column }),
              rowIndex: row?.row ?? 0,
              rowSpan: 1,
              columnIndex: cell.column,
              columnSpan: cell.span,
              heading,
            },
          }) as object)}
    >
      {merged || (words !== undefined && hasBareWords(children)) ? (
        <HozoInheritedLeafText style={text}>{children}</HozoInheritedLeafText>
      ) : (
        passOn(text, children)
      )}
    </View>
  )
}

export interface HozoTableCaptionProps {
  children?: ReactNode
  style?: StyleProp<TextStyle>
  testID?: string
  /** Read by the compiler; see `SemanticsNativeProps.className`. */
  className?: string
}

/** `<caption>`: the table's name, above it. */
export function HozoTableCaption({ children, style, testID }: HozoTableCaptionProps) {
  return (
    <HozoInheritedLeafText style={style} testID={testID}>
      {children}
    </HozoInheritedLeafText>
  )
}

const OUTER: ViewStyle = { alignSelf: 'stretch' }
// Shrink-to-fit, as a Web table with no width is.
const TABLE: ViewStyle = { alignSelf: 'flex-start' }
const ROW: ViewStyle = { flexDirection: 'row' }
const CELL: ViewStyle = { flexShrink: 0 }
const HIDDEN: ViewStyle = { opacity: 0 }

HozoTableSection.hozoTablePart = 'section' as const
HozoTableRow.hozoTablePart = 'row' as const
HozoTableCell.hozoTablePart = 'cell' as const

/**
 * The names a file the compiler did not read renders. Compiled, each is
 * lowered to the component above it.
 */
export function TableHeader(props: Omit<HozoTableSectionProps, 'section'>) {
  return <HozoTableSection {...props} section="header" />
}
TableHeader.hozoTablePart = 'section' as const
export function TableBody(props: Omit<HozoTableSectionProps, 'section'>) {
  return <HozoTableSection {...props} section="body" />
}
TableBody.hozoTablePart = 'section' as const
export function TableFooter(props: Omit<HozoTableSectionProps, 'section'>) {
  return <HozoTableSection {...props} section="footer" />
}
TableFooter.hozoTablePart = 'section' as const
export function TableHead(props: Omit<HozoTableCellProps, 'head'>) {
  return <HozoTableCell {...props} head />
}
TableHead.hozoTablePart = 'head' as const

export {
  HozoTable as Table,
  HozoTableCaption as TableCaption,
  type HozoTableCaptionProps as TableCaptionProps,
  HozoTableCell as TableCell,
  type HozoTableCellProps as TableCellProps,
  type HozoTableProps as TableProps,
  HozoTableRow as TableRow,
  type HozoTableRowProps as TableRowProps,
  type HozoTableSectionProps as TableSectionProps,
}
