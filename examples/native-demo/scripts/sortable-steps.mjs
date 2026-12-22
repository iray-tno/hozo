// The moves both screen-reader harnesses make on `SortableScreen.tsx`, and
// what each has to leave behind: `android-sortable-talkback.mjs` and
// `ios-sortable-actions.mjs` (#2729).

const MIDDLE = ['Move up', 'Move to top', 'Move down', 'Move to bottom', 'Move to Done']
const LAST = ['Move up', 'Move to top', 'Move to Done']

/** What the first row offers before anything moved. */
export const FIRST = ['Move down', 'Move to bottom', 'Move to Done']

/** Each performed on Alpha's handle, in this order. */
export const MOVES = [
  {
    step: 'Move down',
    focus: 'Move Alpha',
    actions: MIDDLE,
    said: ['Alpha moved to position 2 of 4'],
    order: { Tasks: ['Bravo', 'Alpha', 'Charlie', 'Pinned'], Done: ['Echo'] },
  },
  {
    step: 'Move to bottom',
    focus: 'Move Alpha',
    actions: LAST,
    said: ['Alpha moved to position 4 of 4'],
    order: { Tasks: ['Bravo', 'Charlie', 'Pinned', 'Alpha'], Done: ['Echo'] },
  },
  {
    step: 'Move up',
    focus: 'Move Alpha',
    actions: MIDDLE,
    said: ['Alpha moved to position 3 of 4'],
    order: { Tasks: ['Bravo', 'Charlie', 'Alpha', 'Pinned'], Done: ['Echo'] },
  },
  {
    step: 'Move to top',
    focus: 'Move Alpha',
    actions: FIRST,
    said: ['Alpha moved to position 1 of 4'],
    order: { Tasks: ['Alpha', 'Bravo', 'Charlie', 'Pinned'], Done: ['Echo'] },
  },
  {
    step: 'Move to Done',
    focus: 'Move Alpha',
    actions: ['Move down', 'Move to bottom', 'Move to Tasks'],
    said: ['Alpha moved from Tasks to Done, position 1 of 2'],
    order: { Tasks: ['Bravo', 'Charlie', 'Pinned'], Done: ['Alpha', 'Echo'] },
  },
]
