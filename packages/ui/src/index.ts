import { warnIfUncompiled } from './compiled-check.tsx'

export {
  type CodeClipboard,
  CodeClipboardProvider,
  type RowSelection,
  type RowSelectionOptions,
  type SelectableRow,
  type SortDirection,
  type TableSort,
  type ToastAction,
  type ToastHandle,
  type ToastOptions,
  ToastProvider,
  type ToastProviderProps,
  type ToastTone,
  useRowSelection,
  useToast,
} from '@hozo/patterns'
// What `icon` takes, so that an application names it without `@hozo/svg`.
export type { IconNode } from '@hozo/svg'
export {
  HozoAccordion as Accordion,
  HozoAccordion,
  type HozoAccordionItem as AccordionItem,
  type HozoAccordionItem,
  type HozoAccordionProps as AccordionProps,
  type HozoAccordionProps,
} from './accordion.tsx'
export {
  AlertDialog,
  type AlertDialogProps,
  type AlertDialogTone,
  HozoAlertDialog,
  type HozoAlertDialogProps,
  type HozoAlertDialogTone,
} from './alert-dialog.tsx'
export {
  AudioWaveform,
  type AudioWaveformProps,
  bucketWaveformPeaks,
  clampTimeMs,
  formatWaveformRange,
  formatWaveformTime,
  HozoAudioWaveform,
  type HozoAudioWaveformProps,
  layoutAudioWaveform,
  nextMarkerNumber,
  normalizeTimeRange,
  sortWaveformMarkers,
  timeToPercent,
  type WaveformBar,
  type WaveformLayout,
  type WaveformLayoutOptions,
  type WaveformMarker,
  type WaveformMarkerTone,
  type WaveformTick,
  type WaveformTimeRange,
  waveformScaleTicks,
} from './audio-waveform.tsx'
export {
  Avatar,
  type AvatarProps,
  HozoAvatar,
  type HozoAvatarProps,
  type HozoAvatarSize as AvatarSize,
  type HozoAvatarSize,
} from './avatar.tsx'
export {
  HozoBottomSheet as BottomSheet,
  HozoBottomSheet,
  type HozoBottomSheetProps as BottomSheetProps,
  type HozoBottomSheetProps,
} from './bottom-sheet.tsx'
export { Breadcrumb, type BreadcrumbProps } from './breadcrumb.tsx'
export {
  HozoButton as Button,
  HozoButton,
  type HozoButtonIconPosition,
  type HozoButtonIconPosition as ButtonIconPosition,
  type HozoButtonProps as ButtonProps,
  type HozoButtonProps,
  type HozoButtonShape,
  type HozoButtonShape as ButtonShape,
  type HozoButtonSize as ButtonSize,
  type HozoButtonSize,
  type HozoButtonTone as ButtonTone,
  type HozoButtonTone,
} from './button.tsx'
export type {
  HozoButtonIcon as ButtonIcon,
  HozoButtonIcon,
} from './button-icon.tsx'
export {
  HozoCalendar as Calendar,
  HozoCalendar,
  type HozoCalendarDay as CalendarDay,
  type HozoCalendarDay,
  type HozoCalendarProps as CalendarProps,
  type HozoCalendarProps,
} from './calendar.tsx'
export {
  HozoCard as Card,
  HozoCard,
  type HozoCardProps as CardProps,
  type HozoCardProps,
} from './card.tsx'
export {
  Carousel,
  type CarouselProps,
  HozoCarousel,
  type HozoCarouselProps,
} from './carousel.tsx'
export {
  HozoCheckboxGroup,
  HozoCheckboxGroup as CheckboxGroup,
  type HozoCheckboxGroupProps,
  type HozoCheckboxGroupProps as CheckboxGroupProps,
  type HozoCheckboxOption,
  type HozoCheckboxOption as CheckboxOption,
} from './checkbox-group.tsx'
export { Chip, type ChipProps, HozoChip, type HozoChipProps } from './chip.tsx'
export { CodeBlock, type CodeBlockHandle, type CodeBlockProps } from './code-block.tsx'
export {
  CodeDiff,
  type CodeDiffHunk,
  type CodeDiffLine,
  type CodeDiffLineKind,
  type CodeDiffProps,
  type CodeDiffSplitRow,
  type CodeDiffSummary,
  type CodeDiffView,
  type DiffTextOptions,
  diffTextLines,
  HozoCodeDiff,
  type HozoCodeDiffProps,
  parseUnifiedDiff,
  splitHunkRows,
  summarizeDiff,
} from './code-diff.tsx'
export {
  ColorPicker,
  type ColorPickerProps,
  HozoColorPicker,
  type HozoColorPickerProps,
} from './color-picker.tsx'
export {
  HozoCombobox as Combobox,
  HozoCombobox,
  type HozoComboboxOption as ComboboxOption,
  type HozoComboboxOption,
  type HozoComboboxProps as ComboboxProps,
  type HozoComboboxProps,
} from './combobox.tsx'
export {
  CommandPalette,
  type CommandPaletteProps,
  HozoCommandPalette,
  type HozoCommandPaletteProps,
} from './command-palette.tsx'
export {
  ContextMenu,
  type ContextMenuProps,
  HozoContextMenu,
  type HozoContextMenuProps,
} from './context-menu.tsx'
export {
  applyTsvPaste,
  createGridHistory,
  DataGrid,
  type DataGridCellCoord,
  type DataGridCellValue,
  type DataGridColumn,
  type DataGridColumnType,
  type DataGridHistory,
  type DataGridNormalizedRange,
  type DataGridPasteResult,
  type DataGridProps,
  type DataGridRange,
  type DataGridRow,
  formatGridCellValue,
  gridCellAtKey,
  HozoDataGrid,
  type HozoDataGridProps,
  moveGridCell,
  normalizeGridRange,
  parseGridCellInput,
  parseGridTsv,
  pushGridHistory,
  redoGridHistory,
  serializeGridTsv,
  undoGridHistory,
} from './data-grid.tsx'
export {
  HozoDatePicker as DatePicker,
  HozoDatePicker,
  type HozoDatePickerProps as DatePickerProps,
  type HozoDatePickerProps,
} from './date-picker.tsx'
export {
  HozoDateRangePicker as DateRangePicker,
  HozoDateRangePicker,
  type HozoDateRangePickerProps as DateRangePickerProps,
  type HozoDateRangePickerProps,
} from './date-range-picker.tsx'
export {
  HozoDateTimePicker as DateTimePicker,
  HozoDateTimePicker,
  type HozoDateTimePickerProps as DateTimePickerProps,
  type HozoDateTimePickerProps,
} from './date-time-picker.tsx'
export {
  HozoDialog as Dialog,
  HozoDialog,
  type HozoDialogProps as DialogProps,
  type HozoDialogProps,
} from './dialog.tsx'
export {
  HozoDrawer as Drawer,
  HozoDrawer,
  type HozoDrawerProps as DrawerProps,
  type HozoDrawerProps,
} from './drawer.tsx'
export {
  ErrorBoundary,
  type ErrorBoundaryProps,
  ErrorFallback,
  type ErrorFallbackProps,
  HozoErrorBoundary,
  type HozoErrorBoundaryProps,
  HozoErrorFallback,
  type HozoErrorFallbackProps,
} from './error-boundary.tsx'
export {
  HozoField as Field,
  HozoField,
  type HozoFieldControl as FieldControl,
  type HozoFieldControl,
  type HozoFieldProps as FieldProps,
  type HozoFieldProps,
} from './field.tsx'
export {
  FileDropzone,
  type FileDropzoneProps,
  HozoFileDropzone,
  type HozoFileDropzoneProps,
} from './file-dropzone.tsx'
export {
  HozoForm as Form,
  HozoForm,
  type HozoFormProps as FormProps,
  type HozoFormProps,
  useFormSubmit,
} from './form.tsx'
export {
  type GanttCapacity,
  type GanttChange,
  GanttChart,
  type GanttChartProps,
  type GanttPerson,
  type GanttScale,
  type GanttSpan,
  type GanttTask,
  ganttEffortBetween,
  ganttTaskSpan,
  ganttWeekdays,
  HozoGanttChart,
  type HozoGanttChartProps,
} from './gantt-chart.tsx'
export {
  HozoIconButton,
  HozoIconButton as IconButton,
  type HozoIconButtonProps,
  type HozoIconButtonProps as IconButtonProps,
  type HozoIconButtonShape,
  type HozoIconButtonShape as IconButtonShape,
} from './icon-button.tsx'
export {
  clampNormalized,
  clampPoint,
  clampRect,
  formatAnnotationPosition,
  HozoImageAnnotator,
  type HozoImageAnnotatorProps,
  type ImageAnnotation,
  type ImageAnnotationBase,
  type ImageAnnotationPin,
  type ImageAnnotationRect,
  type ImageAnnotationTone,
  ImageAnnotator,
  type ImageAnnotatorProps,
  type NormalizedPoint,
  type NormalizedRect,
  nudgeAnnotation,
  pixelToNormalized,
  placeAnnotation,
  rectFromPoints,
  resizeAnnotation,
} from './image-annotator.tsx'
export {
  HozoInput as Input,
  HozoInput,
  type HozoInputProps as InputProps,
  type HozoInputProps,
} from './input.tsx'
export {
  HozoInputGroup,
  HozoInputGroup as InputGroup,
  HozoInputGroupEnd,
  HozoInputGroupEnd as InputGroupEnd,
  type HozoInputGroupEndProps,
  type HozoInputGroupEndProps as InputGroupEndProps,
  type HozoInputGroupProps,
  type HozoInputGroupProps as InputGroupProps,
  HozoInputGroupStart,
  HozoInputGroupStart as InputGroupStart,
} from './input-group.tsx'
export {
  HozoListbox as Listbox,
  HozoListbox,
  type HozoListboxOption as ListboxOption,
  type HozoListboxOption,
  type HozoListboxProps as ListboxProps,
  type HozoListboxProps,
} from './listbox.tsx'
export {
  HozoMenu as Menu,
  HozoMenu,
  type HozoMenuItem as MenuItem,
  type HozoMenuItem,
  type HozoMenuProps as MenuProps,
  type HozoMenuProps,
} from './menu.tsx'
export {
  HozoNativeSelect as NativeSelect,
  HozoNativeSelect,
  type HozoNativeSelectProps as NativeSelectProps,
  type HozoNativeSelectProps,
} from './native-select.tsx'
export {
  HozoNumberInput,
  hozoNumberInputValue,
  hozoParseNumber,
  NumberInput,
  type NumberInputProps,
} from './number-input.tsx'
export {
  HozoOtpInput,
  type HozoOtpInputProps,
  OtpInput,
  type OtpInputProps,
} from './otp-input.tsx'
export {
  HozoPagination,
  type HozoPaginationProps,
  Pagination,
  type PaginationProps,
} from './pagination.tsx'
export {
  HozoPasswordInput,
  HozoPasswordInput as PasswordInput,
  type HozoPasswordInputProps,
  type HozoPasswordInputProps as PasswordInputProps,
} from './password-input.tsx'
export {
  HozoPopover as Popover,
  HozoPopover,
  type HozoPopoverProps as PopoverProps,
  type HozoPopoverProps,
} from './popover.tsx'
export {
  HozoProgress,
  type HozoProgressProps,
  HozoSpinner,
  type HozoSpinnerProps,
  type HozoSpinnerSize,
  Progress,
  type ProgressProps,
  Spinner,
  type SpinnerProps,
  type SpinnerSize,
} from './progress.tsx'
export {
  HozoRadioGroup as RadioGroup,
  HozoRadioGroup,
  type HozoRadioGroupProps as RadioGroupProps,
  type HozoRadioGroupProps,
  type HozoRadioOption as RadioOption,
  type HozoRadioOption,
} from './radio.tsx'
export {
  bookingsOverlap,
  computeFreeSlots,
  type FreeTimeSlot,
  formatScheduleRange,
  formatScheduleTime,
  HozoResourceScheduler,
  type HozoResourceSchedulerProps,
  layoutResourceSchedule,
  type PlacedScheduleBooking,
  type ResourceScheduleRow,
  ResourceScheduler,
  type ResourceSchedulerProps,
  type ScheduleBooking,
  type ScheduleBookingTone,
  type ScheduleLayout,
  type ScheduleLayoutOptions,
  type ScheduleResource,
} from './resource-scheduler.tsx'
export {
  HozoSearchInput,
  HozoSearchInput as SearchInput,
  type HozoSearchInputProps,
  type HozoSearchInputProps as SearchInputProps,
} from './search-input.tsx'
export {
  HozoSegmentedControl as SegmentedControl,
  HozoSegmentedControl,
  type HozoSegmentedControlProps as SegmentedControlProps,
  type HozoSegmentedControlProps,
  type HozoSegmentedOption as SegmentedOption,
  type HozoSegmentedOption,
} from './segmented-control.tsx'
export {
  HozoSelect,
  HozoSelect as Select,
  type HozoSelectGroup,
  type HozoSelectGroup as SelectGroup,
  type HozoSelectOption,
  type HozoSelectOption as SelectOption,
  type HozoSelectProps,
  type HozoSelectProps as SelectProps,
} from './select.tsx'
export {
  HozoSeparator,
  type HozoSeparatorProps,
  Separator,
  type SeparatorProps,
} from './separator.tsx'
export {
  HozoSkeleton,
  HozoSkeleton as Skeleton,
  type HozoSkeletonProps,
  type HozoSkeletonProps as SkeletonProps,
} from './skeleton.tsx'
export {
  HozoSlider as Slider,
  HozoSlider,
  type HozoSliderProps as SliderProps,
  type HozoSliderProps,
} from './slider.tsx'
export {
  ResizablePane,
  type ResizablePaneProps,
  Splitter,
  type SplitterProps,
} from './splitter.tsx'
export {
  HozoStack as Stack,
  HozoStack,
  type HozoStackGap as StackGap,
  type HozoStackGap,
  type HozoStackProps as StackProps,
  type HozoStackProps,
} from './stack.tsx'
export {
  HozoAlert as Alert,
  HozoAlert,
  type HozoAlertProps as AlertProps,
  type HozoAlertProps,
  HozoBadge as Badge,
  HozoBadge,
  type HozoBadgeProps as BadgeProps,
  type HozoBadgeProps,
  type HozoStatusTone as StatusTone,
  type HozoStatusTone,
} from './status.tsx'
export {
  HozoStepper,
  type HozoStepperProps,
  Stepper,
  type StepperProps,
} from './stepper.tsx'
export {
  HozoTable,
  type HozoTableAlign,
  HozoTableBody,
  HozoTableCaption,
  type HozoTableCaptionProps,
  HozoTableCell,
  type HozoTableCellProps,
  HozoTableFooter,
  HozoTableHead,
  HozoTableHeader,
  type HozoTableProps,
  HozoTableRow,
  type HozoTableRowProps,
  type HozoTableSectionProps,
  HozoTableSelectCell,
  HozoTableSelectHead,
  type HozoTableSelectProps,
  HozoTableSortHead,
  type HozoTableSortHeadProps,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  TableSelectCell,
  TableSelectHead,
  TableSortHead,
} from './table.tsx'
export {
  type HozoTab as Tab,
  type HozoTab,
  HozoTabs as Tabs,
  HozoTabs,
  type HozoTabsProps as TabsProps,
  type HozoTabsProps,
} from './tabs.tsx'
export {
  HozoTextArea as TextArea,
  HozoTextArea,
  type HozoTextAreaProps as TextAreaProps,
  type HozoTextAreaProps,
} from './text-area.tsx'
export {
  HozoTimePicker as TimePicker,
  HozoTimePicker,
  type HozoTimePickerProps as TimePickerProps,
  type HozoTimePickerProps,
} from './time-picker.tsx'
export {
  HozoToaster,
  type HozoToasterProps,
  type HozoToasterProps as ToasterProps,
  Toaster,
} from './toast.tsx'
export {
  HozoCheckbox as Checkbox,
  HozoCheckbox,
  type HozoCheckboxProps as CheckboxProps,
  type HozoCheckboxProps,
  HozoSwitch as Switch,
  HozoSwitch,
  type HozoSwitchProps as SwitchProps,
  type HozoSwitchProps,
} from './toggle.tsx'
export {
  HozoToolbar as Toolbar,
  HozoToolbar,
  type HozoToolbarItem as ToolbarItem,
  type HozoToolbarItem,
  type HozoToolbarProps as ToolbarProps,
  type HozoToolbarProps,
} from './toolbar.tsx'
export {
  HozoTooltip as Tooltip,
  HozoTooltip,
  type HozoTooltipProps as TooltipProps,
  type HozoTooltipProps,
} from './tooltip.tsx'
export {
  formatTraceDuration,
  HozoTraceWaterfall,
  type HozoTraceWaterfallProps,
  layoutTraceWaterfall,
  type TraceSpan,
  type TraceSpanStatus,
  TraceWaterfall,
  type TraceWaterfallLayout,
  type TraceWaterfallLayoutOptions,
  type TraceWaterfallProps,
  type TraceWaterfallRow,
  traceScaleTicks,
} from './trace-waterfall.tsx'
export {
  HozoTree as Tree,
  HozoTree,
  type HozoTreeNode as TreeNode,
  type HozoTreeNode,
  type HozoTreeProps as TreeProps,
  type HozoTreeProps,
} from './tree.tsx'
export {
  HozoWindowedTable,
  type HozoWindowedTableColumn,
  type HozoWindowedTableColumn as WindowedTableColumn,
  type HozoWindowedTableProps,
  type HozoWindowedTableProps as WindowedTableProps,
  type HozoWindowedTableSelection,
  type HozoWindowedTableSelection as WindowedTableSelection,
  WindowedTable,
} from './windowed-table.tsx'

// Here rather than in each component: every import of the package but
// `./markdown` passes this file. It is listed in `sideEffects` so that a
// bundler keeps the call.
warnIfUncompiled()
