import { hozoSplitTextStyle } from '@hozo/engine'
import { hozoDescribesCollections } from '@hozo/engine/generated/native-collection'
import { HozoTextSizeContext } from '@hozo/engine/generated/text-size-context'
import { hozoClasses } from '@hozo/engine/project'
import { HozoFlatList } from '@hozo/primitives/generated/flat-list'
import { type ComponentProps, type ReactNode, useContext } from 'react'
import {
  type FlatList,
  type FlatListProps,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { useWindowedTable, type WindowedTableProps } from './windowed-table-types.ts'

export type { WindowedTableColumn, WindowedTableProps } from './windowed-table-types.ts'

// Metro selects the Native leaf; the package's default TypeScript condition
// describes the Web list instead. Keep that bridge local to the Native owner.
const NativeList = HozoFlatList as unknown as typeof FlatList
type CellProps = ComponentProps<NonNullable<FlatListProps<unknown>['CellRendererComponent']>>

function TableListCell({ children, style, onLayout, onFocusCapture }: CellProps) {
  // The individual table cells carry two-dimensional absolute indices. Avoid
  // the list wrapper's separate one-dimensional item metadata, but retain the
  // handlers VirtualizedList needs for layout and focus tracking.
  return (
    <View style={style} onLayout={onLayout} onFocusCapture={onFocusCapture}>
      {children}
    </View>
  )
}

function TableCell({
  label,
  content,
  width,
  height,
  rowIndex,
  columnIndex,
  heading = false,
  control = false,
  className,
}: {
  label: string
  content: ReactNode
  width: number
  height: number
  rowIndex: number
  columnIndex: number
  heading?: boolean
  /** The content is a control: it fills the cell, and a reader reaches it. */
  control?: boolean
  className?: string
}) {
  const fontSize = useContext(HozoTextSizeContext)
  // Given inside a list as well, unlike a `Table`'s: wherever a list counts
  // its items this table gives its own shape, and TalkBack reads a position
  // against the nearest one.
  const metadata =
    Platform.OS === 'android'
      ? {
          accessibilityCollectionItem: {
            rowIndex,
            columnIndex,
            rowSpan: 1,
            columnSpan: 1,
            heading,
          },
        }
      : {}
  if (control) {
    // Not accessible itself: iOS does not look inside an accessible view, so
    // the control would be out of reach. Not clipped, for its focus ring.
    return (
      <View {...metadata} collapsable={false} style={{ width, height, flexShrink: 0 }}>
        {hozoTextChildren(content, { fontSize, lineHeight: fontSize * 1.5 })}
      </View>
    )
  }
  // The box takes what a View draws and the words the rest: React Native does
  // not inherit a View's colour or size.
  const [box, words] =
    className === undefined
      ? [{ padding: 4 }, { fontSize, lineHeight: fontSize * 1.5 }]
      : (hozoSplitTextStyle(StyleSheet.flatten(hozoClasses(className)) ?? {}) as [
          ViewStyle,
          TextStyle,
        ])
  const boxStyle = className === undefined ? box : [box, { height }]
  return (
    <View
      {...metadata}
      accessible
      collapsable={false}
      accessibilityLabel={label}
      style={{ width, height, flexShrink: 0, overflow: 'hidden' }}
    >
      {/* Keep padding inside the clip: Yoga otherwise grows a sub-8px cell. */}
      <View
        style={boxStyle}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {typeof content === 'string' || typeof content === 'number' ? (
          <Text numberOfLines={1} style={words}>
            {content}
          </Text>
        ) : (
          hozoTextChildren(content, words)
        )}
      </View>
    </View>
  )
}

/** Fixed geometry, no natural-width probes and no offscreen cell formatting. */
export function WindowedTable<Row>(props: WindowedTableProps<Row>) {
  const { data, columns, rowHeight, accessibilityLabel } = props
  const { width, height, keys } = useWindowedTable(props)
  const described = hozoDescribesCollections()
  return (
    <ScrollView
      horizontal
      // Here rather than on the list inside. Measured with TalkBack: on the
      // list it was ignored, and read "502 of 3" once the list had a list's
      // role; here it says "In grid Orders", then the row and the column as
      // either changes. React Native's scroll view also looks for the cells
      // among its own children, and crashes on one with no `itemIndex`; from
      // here it finds the list instead.
      // Untyped by React Native. The header is a row like the others, as in
      // the cells' own indices.
      {...((described
        ? {
            accessibilityLabel,
            accessibilityCollection: {
              itemCount: (data.length + 1) * columns.length,
              rowCount: data.length + 1,
              columnCount: columns.length,
              hierarchical: false,
            },
          }
        : undefined) as object | undefined)}
      style={{ height, flexGrow: 0 }}
      contentContainerStyle={{ width, height }}
    >
      <NativeList
        data={data}
        // On one of the two only: with both named, TalkBack stopped on the
        // table itself and said "Orders" before it reached a cell.
        accessibilityLabel={described ? undefined : accessibilityLabel}
        style={{ width, height, flexGrow: 0 }}
        keyExtractor={(_row, index) => keys[index]!}
        getItemLayout={(_data, index) => ({
          length: rowHeight,
          offset: (index + 1) * rowHeight,
          index,
        })}
        initialNumToRender={Math.max(1, Math.ceil(height / rowHeight))}
        maxToRenderPerBatch={8}
        windowSize={3}
        removeClippedSubviews={false}
        CellRendererComponent={TableListCell}
        extraData={columns}
        ListHeaderComponent={
          // Each row stays a view of its own, or Android puts the controls of
          // every row in one parent and Tab goes down a column at a time.
          <View collapsable={false} style={{ width, height: rowHeight, flexDirection: 'row' }}>
            {columns.map((column, columnIndex) => (
              <TableCell
                key={column.key}
                width={column.width}
                height={rowHeight}
                content={column.renderHeader ? column.renderHeader(column.header) : column.header}
                control={column.renderHeader !== undefined}
                className={column.headerClassName}
                label={column.header}
                rowIndex={0}
                columnIndex={columnIndex}
                heading
              />
            ))}
          </View>
        }
        renderItem={({ item: row, index }) => (
          <View collapsable={false} style={{ width, height: rowHeight, flexDirection: 'row' }}>
            {columns.map((column, columnIndex) => {
              const text = column.getText(row)
              return (
                <TableCell
                  key={column.key}
                  width={column.width}
                  height={rowHeight}
                  content={
                    column.renderControl
                      ? column.renderControl(text, row)
                      : column.renderCell
                        ? column.renderCell(text, row)
                        : text
                  }
                  control={column.renderControl !== undefined}
                  className={column.cellClassName}
                  // TalkBack names the column from the header cell itself
                  // where it knows the table's shape.
                  label={described ? text : `${column.header}, ${text}`}
                  rowIndex={index + 1}
                  columnIndex={columnIndex}
                />
              )
            })}
          </View>
        )}
      />
    </ScrollView>
  )
}

import { hozoTextChildren } from '@hozo/behaviors'
