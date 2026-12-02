// Only re-exports. Each component lives in a module that loads what it
// needs and no more, because `@hozo/metro` binds an import to the module
// that defines the name: a component defined here would bring every
// re-export below into every app that used it (#2462). The bundle check in
// `examples/native-demo` fails if this file reaches a Native bundle.

import type { DetailsNativeProps } from './details.native.tsx'
import type { TimeNativeProps } from './elements.native.tsx'

export { Breadcrumb, type BreadcrumbProps } from './breadcrumb.native.tsx'
export type { BreadcrumbAncestor, BreadcrumbTextPart } from './breadcrumb-types.ts'

export {
  Details,
  type DetailsNativeProps,
  Summary,
} from './details.native.tsx'
export {
  Address,
  Article,
  Aside,
  Badge,
  type BadgeProps,
  Description,
  Fieldset,
  Figcaption,
  Figure,
  Footer,
  Header,
  Legend,
  List,
  ListItem,
  type ListItemProps,
  type ListProps,
  Main,
  Nav,
  Progress,
  type ProgressProps,
  Search,
  Section,
  type SemanticsNativeProps,
  type SemanticsTextNativeProps,
  type SemanticsUniversalProps,
  Separator,
  type SeparatorProps,
  Skeleton,
  type SkeletonProps,
  Term,
  TermList,
  Time,
  type TimeNativeProps,
} from './elements.native.tsx'
export {
  Meter,
  type MeterProps,
} from './meter.native.tsx'

/**
 * The names `@hozo/core` re-exports on the Web.
 *
 * The interfaces here are spelled `…NativeProps` because they are not the
 * DOM ones, but a caller importing `DetailsProps` from `@hozo/core` should
 * get a type on both platforms rather than one.
 */
export type DetailsProps = DetailsNativeProps
export type TimeProps = TimeNativeProps

export {
  HozoTable,
  HozoTableCaption,
  HozoTableCell,
  HozoTableRow,
  HozoTableSection,
  Table,
  TableBody,
  TableCaption,
  type TableCaptionProps,
  TableCell,
  type TableCellProps,
  TableFooter,
  TableHead,
  TableHeader,
  type TableProps,
  TableRow,
  type TableRowProps,
  type TableSectionProps,
} from './table.native.tsx'
