/** The words the Basic Catalog adds of its own; everything else is the agent's. */
export interface A2uiBasicLabels {
  /** On the button that closes a `Modal`. */
  readonly close: string
  /** Names a `Modal` whose component has no `@accessibility` label. */
  readonly dialog: string
  /** Names the search field of a filterable `ChoicePicker`. */
  readonly filter: string
  /** Names a `DateTimeInput` without a label. */
  readonly date: string
  readonly time: string
  /** Names a `Slider` without a label. */
  readonly slider: string
  /** For v0.9.1's `validationRegexp`, which has no message. */
  readonly invalid: string
  /** Name a player whose component says nothing about what it plays. */
  readonly video: string
  readonly audio: string
  /** On the link an app without players shows instead. */
  readonly openVideo: string
  readonly openAudio: string
}

export const BASIC_LABELS: A2uiBasicLabels = {
  close: 'Close',
  dialog: 'Dialog',
  filter: 'Filter options',
  date: 'Date',
  time: 'Time',
  slider: 'Value',
  invalid: 'This is not in the expected format.',
  video: 'Video',
  audio: 'Audio',
  openVideo: 'Open video',
  openAudio: 'Open audio',
}
