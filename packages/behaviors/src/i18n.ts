// How Hozo's own strings and locale reach an application's i18n library
// (decision 008).
//
// Hozo does not translate. Applications already have a library for that --
// i18next, react-intl, Lingui -- with plural rules, interpolation and
// catalogues, and Hozo's strings belong in the same catalogue as the rest.
// So this is only the connection: a context carrying `locale`, `dir` and a
// `translate` function, the English every component falls back to, and two
// adapters that are a few lines each and typed structurally, so no
// `@hozo/*` package depends on any library.
//
// Platform-neutral on purpose: one file, imported by both entry points, so a
// provider on one side is the same object on the other.

import { createContext, createElement, type ReactNode, useCallback, useContext } from 'react'

/**
 * Every string Hozo's components show or announce, in English, by key.
 *
 * Exported so a project can seed its catalogue from it, and so a test can
 * check none is missing. Parameters are named (`{remaining}`), because every
 * library this connects to interpolates by name.
 */
export const hozoMessages = {
  'hozo.a2ui.close': 'Close',
  'hozo.a2ui.invalidChart': 'Invalid chart data',
  'hozo.a2ui.invalidTable': 'Invalid table data',
  'hozo.a2ui.noData': 'No data',
  'hozo.a2ui.noPositive': 'No positive values',
  'hozo.a2ui.noRows': 'No rows',
  'hozo.a2ui.waiting': 'Waiting for data',
  'hozo.alert.dismiss': 'Dismiss',
  'hozo.alert.dismissNamed': 'Dismiss: {title}',
  'hozo.alertDialog.cancel': 'Cancel',
  'hozo.passwordInput.show': 'Show',
  'hozo.passwordInput.showLabel': 'Show password',
  'hozo.passwordInput.hide': 'Hide',
  'hozo.passwordInput.hideLabel': 'Hide password',
  'hozo.searchInput.clear': 'Clear',
  'hozo.searchInput.clearLabel': 'Clear {label}',
  'hozo.code.label': 'Code',
  'hozo.code.contents': 'Code contents: {title}',
  'hozo.code.lines': '{title}, {count} lines',
  'hozo.code.added': 'Added',
  'hozo.code.removed': 'Removed',
  'hozo.code.highlighted': 'Highlighted',
  'hozo.code.copy': 'Copy code',
  'hozo.code.copied': 'Copied',
  'hozo.code.copyFailed': 'Could not copy code',
  'hozo.sortButton.ascending': '{label}, sorted ascending',
  'hozo.sortButton.descending': '{label}, sorted descending',
  'hozo.spinner.label': 'Loading',
  'hozo.splitter.label': 'Resize {label}',
  'hozo.splitter.value': '{size} pixels',
  'hozo.splitter.expand': 'Expand',
  'hozo.splitter.collapse': 'Collapse',
  'hozo.avatar.label': '{name}, {status}',
  'hozo.avatar.statusBusy': 'busy',
  'hozo.avatar.statusOffline': 'offline',
  'hozo.avatar.statusOnline': 'online',
  'hozo.badge.overflow': 'more than {max}',
  'hozo.bottomSheet.handle': 'Resize',
  'hozo.breadcrumb.current': '{label}, current page',
  'hozo.breadcrumb.label': 'Breadcrumb',
  'hozo.calendar.nextMonth': 'Next month',
  'hozo.calendar.previousMonth': 'Previous month',
  'hozo.calendar.rangeEnd': 'end of range',
  'hozo.calendar.rangeStart': 'start of range',
  'hozo.calendar.today': 'today',
  'hozo.carousel.carousel': 'carousel',
  'hozo.carousel.next': 'Next slide',
  'hozo.carousel.position': 'Slide {index} of {count}',
  'hozo.carousel.picker': 'Choose a slide',
  'hozo.carousel.previous': 'Previous slide',
  'hozo.carousel.slide': 'slide',
  'hozo.carousel.slideName': '{index} of {count}',
  'hozo.chip.remove': 'Remove {label}',
  'hozo.toast.region': 'Notifications',
  'hozo.sortable.roleDescription': 'sortable',
  'hozo.sortable.instructions':
    'Press Space or Enter to pick up. Use the arrow keys to move, Space or Enter to drop, Escape to cancel.',
  'hozo.sortable.lifted': '{label} picked up, position {position} of {count}',
  'hozo.sortable.moved': '{label} moved to position {position} of {count}',
  'hozo.sortable.dropped': '{label} dropped at position {position} of {count}',
  'hozo.sortable.cancelled': '{label} returned to position {position} of {count}',
  'hozo.sortable.moveUp': 'Move up',
  'hozo.sortable.moveDown': 'Move down',
  'hozo.sortable.moveToTop': 'Move to top',
  'hozo.sortable.moveToBottom': 'Move to bottom',
  'hozo.sortable.moveEarlier': 'Move earlier',
  'hozo.sortable.moveLater': 'Move later',
  'hozo.sortable.moveToStart': 'Move to start',
  'hozo.sortable.moveToEnd': 'Move to end',
  'hozo.sortable.listInstructions': 'Use [ and ] to reach another list or target.',
  'hozo.sortable.moveToList': 'Move to {list}',
  'hozo.sortable.dropOnTarget': 'Drop on {target}',
  'hozo.sortable.overTarget': '{label} over {target}',
  'hozo.sortable.droppedOnTarget': '{label} dropped on {target}',
  'hozo.sortable.movedToList': '{label} moved from {from} to {to}, position {position} of {count}',
  'hozo.sortable.droppedInList':
    '{label} dropped from {from} in {to}, position {position} of {count}',
  'hozo.toast.dismiss': 'Dismiss: {message}',
  'hozo.color.black': 'black',
  'hozo.color.blue': 'blue',
  'hozo.color.cyan': 'cyan',
  'hozo.color.dark': 'dark {color}',
  'hozo.color.gray': 'gray',
  'hozo.color.green': 'green',
  'hozo.color.light': 'light {color}',
  'hozo.color.orange': 'orange',
  'hozo.color.pink': 'pink',
  'hozo.color.purple': 'purple',
  'hozo.color.red': 'red',
  'hozo.color.white': 'white',
  'hozo.color.yellow': 'yellow',
  'hozo.colorPicker.alpha': 'Opacity',
  'hozo.colorPicker.alphaValue': '{value}% opaque',
  'hozo.colorPicker.described': '{name}, {hex}',
  'hozo.colorPicker.eyeDropper': 'Pick a colour from the screen',
  'hozo.colorPicker.hex': 'Hex colour',
  'hozo.colorPicker.hue': 'Hue',
  'hozo.colorPicker.hueValue': '{degrees} degrees, {name}',
  'hozo.colorPicker.lightness': 'Lightness',
  'hozo.colorPicker.percent': '{value}%',
  'hozo.colorPicker.presets': 'Presets',
  'hozo.colorPicker.saturation': 'Saturation',
  'hozo.combobox.chosen': 'Chosen',
  'hozo.combobox.removed': '{label} removed',
  'hozo.commandPalette.empty': 'No results',
  'hozo.commandPalette.label': 'Command palette',
  'hozo.commandPalette.oneResult': '1 result',
  'hozo.commandPalette.results': '{count} results',
  'hozo.contextMenu.actions': 'Actions',
  'hozo.datePicker.dialog': 'Choose a date',
  'hozo.datePicker.placeholder': 'Select a date',
  'hozo.dateRangePicker.dialog': 'Choose a range of dates',
  'hozo.dateRangePicker.placeholder': 'Select dates',
  'hozo.dateTimePicker.dialog': 'Choose a date and time',
  'hozo.dateTimePicker.placeholder': 'Select a date and time',
  'hozo.dateTimePicker.done': 'Done',
  'hozo.errorBoundary.message': 'This part of the app hit an error it could not recover from.',
  'hozo.errorBoundary.retry': 'Try again',
  'hozo.errorBoundary.title': 'Something went wrong',
  'hozo.field.required': 'Required',
  'hozo.fileDropzone.selectedMany': '{count} files selected',
  'hozo.fileDropzone.selectedOne': '{name} selected, {size}',
  'hozo.fileDropzone.tooLarge': '{name} is too large: {size}, and the limit is {limit}',
  'hozo.fileDropzone.tooMany': '{name} was not added: one pick takes {max}',
  'hozo.fileDropzone.tooSmall': '{name} is too small: {size}',
  'hozo.fileDropzone.unavailable': 'No file picker is available',
  'hozo.fileDropzone.wrongType': '{name} is not an accepted kind of file',
  'hozo.listbox.chooseMany': 'Choose one or more',
  'hozo.nativeSelect.cancel': 'Cancel',
  'hozo.otpInput.hint': '{length} characters',
  'hozo.pagination.label': 'Pagination',
  'hozo.pagination.next': 'Next page',
  'hozo.pagination.page': 'Page {page}',
  'hozo.pagination.previous': 'Previous page',
  'hozo.stepper.completed': 'completed',
  'hozo.stepper.current': 'current',
  'hozo.stepper.error': 'has an error',
  'hozo.stepper.label': 'Progress',
  'hozo.stepper.step': 'Step {step} of {count}: {label}, {status}',
  'hozo.stepper.upcoming': 'not started',
  'hozo.textArea.remaining': '{remaining} of {maxLength} characters left',
  'hozo.timePicker.decrease': 'Decrease',
  'hozo.timePicker.empty': '--',
  'hozo.timePicker.hour': 'Hour',
  'hozo.timePicker.increase': 'Increase',
  'hozo.numberInput.decrease': 'Decrease {label}',
  'hozo.numberInput.increase': 'Increase {label}',
  'hozo.timePicker.minute': 'Minute',
  'hozo.timePicker.period': 'AM or PM',
  'hozo.codeDiff.label': 'Code diff',
  'hozo.codeDiff.labelNamed': 'Diff for {title}',
  'hozo.codeDiff.empty': 'No differences.',
  'hozo.codeDiff.oneHunk': '{count} hunk',
  'hozo.codeDiff.hunks': '{count} hunks',
  'hozo.codeDiff.previousHunk': 'Prev hunk',
  'hozo.codeDiff.nextHunk': 'Next hunk',
  'hozo.codeDiff.unified': 'Unified',
  'hozo.codeDiff.split': 'Split',
  'hozo.codeDiff.switchedUnified': 'Switched to unified diff view.',
  'hozo.codeDiff.switchedSplit': 'Switched to split diff view.',
  'hozo.codeDiff.expand': 'Expand',
  'hozo.codeDiff.collapse': 'Collapse',
  'hozo.codeDiff.expanded': 'Expanded hunk {index} of {count}.',
  'hozo.codeDiff.collapsed': 'Collapsed hunk {index} of {count}.',
  'hozo.codeDiff.atHunk': 'Hunk {index} of {count}: {header}',
  'hozo.dataGrid.label': 'Data grid',
  'hozo.dataGrid.labelNamed': 'Data grid: {title}',
  'hozo.dataGrid.empty': 'No rows to display.',
  'hozo.dataGrid.oneRow': '{count} row',
  'hozo.dataGrid.rows': '{count} rows',
  'hozo.dataGrid.activeCell': 'Cell {row}:{column}',
  'hozo.dataGrid.undo': 'Undo',
  'hozo.dataGrid.redo': 'Redo',
  'hozo.dataGrid.undone': 'Undid last change.',
  'hozo.dataGrid.redone': 'Redid change.',
  'hozo.dataGrid.copy': 'Copy TSV',
  'hozo.dataGrid.copied': 'Prepared TSV for {rows} rows × {columns} columns.',
  'hozo.dataGrid.paste': 'Paste TSV',
  'hozo.dataGrid.pasteHint': 'Paste tab-separated values starting at row {row}, column {column}:',
  'hozo.dataGrid.pasteLabel': 'TSV paste input',
  'hozo.dataGrid.pastePlaceholder': 'Paste tab-separated rows here',
  'hozo.dataGrid.applyPaste': 'Apply paste',
  'hozo.dataGrid.nothingToPaste': 'Nothing to paste here.',
  'hozo.dataGrid.pastedOne': 'Pasted {count} cell starting at row {row}, col {column}.',
  'hozo.dataGrid.pasted': 'Pasted {count} cells starting at row {row}, col {column}.',
  'hozo.dataGrid.refusedOne': '{count} cell was not pasted. {reason}',
  'hozo.dataGrid.refused': '{count} cells were not pasted. {reason}',
  'hozo.dataGrid.refusedCell': 'Row {row}, {column}: {reason}',
  'hozo.dataGrid.save': 'Save',
  'hozo.dataGrid.cancel': 'Cancel',
  'hozo.dataGrid.moveGroup': 'Move the active cell',
  'hozo.dataGrid.up': 'Up',
  'hozo.dataGrid.down': 'Down',
  'hozo.dataGrid.left': 'Left',
  'hozo.dataGrid.right': 'Right',
  'hozo.dataGrid.moved': 'Row {row}, {column}.',
  'hozo.dataGrid.updated': 'Updated row {row}, {column}.',
  'hozo.dataGrid.setTrue': 'Set row {row}, {column} to true.',
  'hozo.dataGrid.setFalse': 'Set row {row}, {column} to false.',
  'hozo.dataGrid.cell': 'Row {row} {column}',
  'hozo.dataGrid.cellValue': 'Row {row} {column}: {value}',
  'hozo.dataGrid.emptyCell': 'Row {row} {column}: empty',
  'hozo.dataGrid.none': 'None',
  'hozo.dataGrid.editCell': 'Edit row {row} {column}',
  'hozo.dataGrid.typeText': 'text',
  'hozo.dataGrid.typeNumber': 'number',
  'hozo.dataGrid.typeSelect': 'select',
  'hozo.dataGrid.typeBoolean': 'boolean',
  'hozo.dataGrid.needsNumber': '{column} requires a number.',
  'hozo.dataGrid.notNumber': '{column} must be a finite number.',
  'hozo.dataGrid.notBoolean': '{column} must be true or false.',
  'hozo.dataGrid.notOption': '{column} must be one of: {options}.',
  'hozo.imageAnnotator.labelNamed': 'Image annotator: {title}',
  'hozo.imageAnnotator.oneAnnotation': '{count} annotation',
  'hozo.imageAnnotator.annotations': '{count} annotations',
  'hozo.imageAnnotator.addPin': 'Add pin',
  'hozo.imageAnnotator.addRegion': 'Add region',
  'hozo.imageAnnotator.pinName': 'Pin {number}',
  'hozo.imageAnnotator.regionName': 'Region {number}',
  'hozo.imageAnnotator.kindPin': 'pin',
  'hozo.imageAnnotator.kindRegion': 'rect',
  'hozo.imageAnnotator.pinAt': 'Pin at {x}% across, {y}% down',
  'hozo.imageAnnotator.regionAt': 'Region from {x}%, {y}% to {endX}%, {endY}%',
  'hozo.imageAnnotator.marker': '{label}. {position}',
  'hozo.imageAnnotator.selected': 'Selected {label}. {position}.',
  'hozo.imageAnnotator.added': 'Added {label}. {position}.',
  'hozo.imageAnnotator.moved': 'Moved {label}. {position}.',
  'hozo.imageAnnotator.removed': 'Removed {label}.',
  'hozo.imageAnnotator.noteUpdated': 'Updated note for {label}.',
  'hozo.imageAnnotator.listHeading': 'Annotations',
  'hozo.imageAnnotator.empty': 'No annotations yet.',
  'hozo.imageAnnotator.editing': 'Editing: {label}',
  'hozo.imageAnnotator.note': 'Note for {label}',
  'hozo.imageAnnotator.notePlaceholder': 'Add a review note',
  'hozo.imageAnnotator.moveLeft': 'Move left',
  'hozo.imageAnnotator.moveRight': 'Move right',
  'hozo.imageAnnotator.moveUp': 'Move up',
  'hozo.imageAnnotator.moveDown': 'Move down',
  'hozo.imageAnnotator.placeHint': 'Drag it, or press the image, to move it.',
  'hozo.imageAnnotator.placeRegionHint':
    'Drag it, or press the image, to move it. Drag its corner to resize it.',
  'hozo.imageAnnotator.wider': 'Wider',
  'hozo.imageAnnotator.narrower': 'Narrower',
  'hozo.imageAnnotator.taller': 'Taller',
  'hozo.imageAnnotator.shorter': 'Shorter',
  'hozo.imageAnnotator.resized': 'Resized {label}. {position}.',
  'hozo.imageAnnotator.remove': 'Remove',
  'hozo.audioWaveform.label': 'Audio waveform',
  'hozo.audioWaveform.empty': 'No waveform to display.',
  'hozo.audioWaveform.position': 'Playback position',
  'hozo.audioWaveform.positionValue': '{time} of {duration}',
  'hozo.audioWaveform.movedTo': 'Playback position {time}',
  'hozo.audioWaveform.oneMarker': '{count} marker',
  'hozo.audioWaveform.markers': '{count} markers',
  'hozo.audioWaveform.range': 'range {range}',
  'hozo.audioWaveform.back': 'Back {seconds} s',
  'hozo.audioWaveform.forward': 'Forward {seconds} s',
  'hozo.audioWaveform.seconds': '{seconds} s',
  'hozo.audioWaveform.setStart': 'Set start',
  'hozo.audioWaveform.setEnd': 'Set end',
  'hozo.audioWaveform.clearRange': 'Clear range',
  'hozo.audioWaveform.rangeSet': 'Range set to {range}',
  'hozo.audioWaveform.rangeCleared': 'Range cleared',
  'hozo.audioWaveform.addMarker': 'Add marker',
  'hozo.audioWaveform.markerName': 'Marker {number}',
  'hozo.audioWaveform.markerAdded': 'Added {label} at {time}',
  'hozo.audioWaveform.markerRemoved': 'Removed {label}',
  'hozo.audioWaveform.markerSelected': 'Selected {label} at {time}',
  'hozo.audioWaveform.selectionCleared': 'Marker selection cleared',
  'hozo.audioWaveform.listHeading': 'Markers',
  'hozo.audioWaveform.noMarkers': 'No markers yet.',
  'hozo.audioWaveform.marker': '{label} at {time} ({tone})',
  'hozo.audioWaveform.markerWithNote': '{label} at {time} ({tone}): {note}',
  'hozo.audioWaveform.remove': 'Remove',
  'hozo.audioWaveform.removeMarker': 'Remove {label}',
  'hozo.audioWaveform.toneAccent': 'cue',
  'hozo.audioWaveform.toneNeutral': 'note',
  'hozo.audioWaveform.toneWarn': 'warn',
  'hozo.audioWaveform.toneDanger': 'issue',
  'hozo.resourceScheduler.label': 'Resource scheduler',
  'hozo.resourceScheduler.empty': 'No resources to display.',
  'hozo.resourceScheduler.oneBooking': '{count} booking',
  'hozo.resourceScheduler.bookings': '{count} bookings',
  'hozo.resourceScheduler.oneFreeSlot': '{count} free slot',
  'hozo.resourceScheduler.freeSlots': '{count} free slots',
  'hozo.resourceScheduler.overlapping': '{count} overlapping',
  'hozo.resourceScheduler.overlapCount': '{count} overlap',
  'hozo.resourceScheduler.conflictsOnly': 'Conflicts only',
  'hozo.resourceScheduler.resource': 'Resource',
  'hozo.resourceScheduler.booking': '{resource}: {title}, {time}',
  'hozo.resourceScheduler.bookingOverlapping': '{resource}: {title}, {time}, overlapping booking',
  'hozo.resourceScheduler.free': 'Free:',
  'hozo.resourceScheduler.noFreeSlots': 'No free slots',
  'hozo.resourceScheduler.selectSlot': 'Select free slot for {resource}, {time}',
  'hozo.resourceScheduler.statusOverlap': 'overlap',
  'hozo.resourceScheduler.statusBooked': 'booked',
  'hozo.resourceScheduler.statusOpen': 'open',
  'hozo.resourceScheduler.slotSelected': 'Available slot selected',
  'hozo.resourceScheduler.clear': 'Clear',
  'hozo.resourceScheduler.factResource': 'resource: {resource}',
  'hozo.resourceScheduler.factTime': 'time: {time}',
  'hozo.resourceScheduler.factAssignee': 'assignee: {assignee}',
  'hozo.traceWaterfall.label': 'Trace waterfall',
  'hozo.traceWaterfall.labelNamed': 'Trace waterfall: {title}',
  'hozo.traceWaterfall.empty': 'No trace spans to display.',
  'hozo.traceWaterfall.oneSpan': '{count} span',
  'hozo.traceWaterfall.spans': '{count} spans',
  'hozo.traceWaterfall.oneError': '{count} error',
  'hozo.traceWaterfall.errors': '{count} errors',
  'hozo.traceWaterfall.errorsOnly': 'Errors only',
  'hozo.traceWaterfall.expandAll': 'Expand all',
  'hozo.traceWaterfall.expand': 'Expand {label}',
  'hozo.traceWaterfall.collapse': 'Collapse {label}',
  'hozo.traceWaterfall.spanHeading': 'Span',
  'hozo.traceWaterfall.span': '{label}, {status}, {duration}, offset {offset}',
  'hozo.traceWaterfall.statusOk': 'ok',
  'hozo.traceWaterfall.statusWarn': 'warn',
  'hozo.traceWaterfall.statusError': 'error',
  'hozo.traceWaterfall.statusRunning': 'running',
  'hozo.traceWaterfall.start': 'Start: +{time}',
  'hozo.traceWaterfall.duration': 'Duration: {time}',
  'hozo.traceWaterfall.self': 'Self: {time}',
  'hozo.traceWaterfall.group': 'Group: {group}',
} as const

export type HozoMessageKey = keyof typeof hozoMessages
export type HozoMessageParams = Readonly<Record<string, string | number>>

export interface HozoI18n {
  /** BCP 47. Used for `Intl`: dates, numbers, the first day of the week. */
  locale?: string
  /**
   * Which way the content runs. Read by behaviours that cannot ask the
   * platform; never applied. The Web's direction is `<html dir>` and
   * Native's is `I18nManager`, and both are the application's to set.
   */
  dir?: 'ltr' | 'rtl'
  /**
   * The project's translation of `key`. `fallback` is Hozo's English with
   * `params` already filled in, for a library that shows its default when a
   * key is missing.
   */
  translate?: (key: HozoMessageKey, params: HozoMessageParams, fallback: string) => string
}

const HozoI18nContext = createContext<HozoI18n>({})

export interface HozoI18nProviderProps {
  value: HozoI18n
  children?: ReactNode
}

/**
 * Puts a project's i18n where Hozo's components can read it.
 *
 * Give it a new `value` when the language changes -- `useMemo` on the
 * language -- and every Hozo string below re-renders in it.
 */
export function HozoI18nProvider({ value, children }: HozoI18nProviderProps) {
  return createElement(HozoI18nContext.Provider, { value }, children)
}

export function useHozoI18n(): HozoI18n {
  return useContext(HozoI18nContext)
}

function interpolate(template: string, params: HozoMessageParams): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  )
}

/** Resolves one of Hozo's strings to the text to show. */
export type HozoMessageResolver = (key: HozoMessageKey, params?: HozoMessageParams) => string

/** Hozo's English for `key`: what a helper outside React says when given no resolver. */
export const englishHozoMessage: HozoMessageResolver = (key, params = {}) =>
  interpolate(hozoMessages[key], params)

/**
 * A function resolving one of Hozo's strings: the component's own prop if
 * there is one, then the project's translation, then Hozo's English.
 */
export function useHozoMessage() {
  const { translate } = useHozoI18n()
  return useCallback(
    (key: HozoMessageKey, params: HozoMessageParams = {}, explicit?: string): string => {
      if (explicit !== undefined) return explicit
      const fallback = englishHozoMessage(key, params)
      return translate ? translate(key, params, fallback) : fallback
    },
    [translate],
  )
}

/** The part of an i18next instance this reads. */
export interface I18nextLike {
  t(key: string, options?: Record<string, unknown>): string
  language?: string
  dir?(language?: string): 'ltr' | 'rtl'
}

/**
 * Hozo's i18n from an i18next instance: Hozo's keys are i18next keys, and
 * Hozo's English is i18next's `defaultValue`.
 */
export function fromI18next(i18n: I18nextLike): HozoI18n {
  return {
    locale: i18n.language,
    dir: i18n.dir?.(i18n.language),
    translate: (key, params, fallback) => i18n.t(key, { ...params, defaultValue: fallback }),
  }
}

/**
 * Converts single-brace `{name}` placeholders (used by `hozoMessages` and ICU
 * MessageFormat) to i18next's double-brace `{{name}}` syntax so an i18next
 * project can seed its English catalogue directly from `hozoMessages`.
 */
export function toI18nextMessages<T extends Readonly<Record<string, string>> = typeof hozoMessages>(
  messages: T = hozoMessages as unknown as T,
): Record<keyof T, string> {
  const result: Record<string, string> = {}
  for (const [key, template] of Object.entries(messages)) {
    result[key] = template.replace(/(?<!\{)\{(\w+)\}(?!\})/g, '{{$1}}')
  }
  return result as Record<keyof T, string>
}

/**
 * Escapes an already-interpolated fallback string as a literal ICU MessageFormat
 * message (`'` becomes `''`; `{`, `}`, and `#` are single-quoted), so a dynamic
 * value such as a filename `{draft}.pdf` or `O'Brien's.pdf` never throws an ICU
 * syntax or missing-variable error when a key is absent from a react-intl
 * catalogue.
 */
function escapeIcuLiteral(text: string): string {
  return text.replace(/'/g, "''").replace(/[{}#]/g, "'$&'")
}

/** The part of a react-intl `IntlShape` this reads. */
export interface ReactIntlLike {
  formatMessage(
    descriptor: { id: string; defaultMessage?: string },
    values?: Record<string, string | number>,
  ): string
  locale?: string
}

/**
 * Hozo's i18n from react-intl: Hozo's keys are message ids, and Hozo's
 * pre-interpolated English is passed as an ICU-escaped `defaultMessage`.
 */
export function fromReactIntl(intl: ReactIntlLike): HozoI18n {
  return {
    locale: intl.locale,
    translate: (key, params, fallback) =>
      intl.formatMessage({ id: key, defaultMessage: escapeIcuLiteral(fallback) }, params),
  }
}
