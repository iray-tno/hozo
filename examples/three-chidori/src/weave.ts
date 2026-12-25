/** What is woven: which bar is in front where two cross, and of which wood each is. */

export const CHIDORI_PATTERNS = ['plain', 'hozo', 'houndstooth'] as const
export type ChidoriPattern = (typeof CHIDORI_PATTERNS)[number]

/** How many bars lie across. */
export const ROWS = 9

/**
 * `#` is where the upright bar is in front. The plain weave above, below and
 * between the words is not there for its looks: a bar that has all others on one
 * side of it would fall out.
 */
const WORD = [
  '#.#.#.#.#.#.#.#.#.#.#.',
  '.................#.#.#',
  '.#.#.###.###.###..#.#.',
  '.#.#.#.#...#.#.#.#.#.#',
  '.###.#.#..#..#.#..#.#.',
  '.#.#.#.#.#...#.#.#.#.#',
  '.#.#.###.###.###..#.#.',
  '.................#.#.#',
  '#.#.#.#.#.#.#.#.#.#.#.',
]

export interface Weave {
  /** After so many upright bars it begins again. */
  repeat: number
  /** So many of them, from the first one on, show what it is. */
  full: number
  /** And after so many another pattern has its turn. */
  long: number
  /** Whether an upright bar is in front of one across. Those are counted from below. */
  over(column: number, row: number): boolean
  /** Which bars are of the light wood. */
  lightColumn(column: number): boolean
  lightRow(row: number): boolean
}

export const WEAVES: Record<ChidoriPattern, Weave> = {
  plain: {
    repeat: 2,
    full: 14,
    long: 22,
    over: (column, row) => (column + row) % 2 === 0,
    lightColumn: () => true,
    lightRow: () => false,
  },
  hozo: {
    repeat: WORD[0].length,
    full: 17,
    long: 2 * WORD[0].length,
    over: (column, row) => WORD[ROWS - 1 - row][column] === '#',
    // The letters stand out better with dark ones between them.
    lightColumn: (column) => column % 4 > 0 || column > 16,
    lightRow: () => false,
  },
  // Over two and under two, one further on with every bar, and four of each wood
  // in turn: that makes the check which has the same name as the lattice.
  houndstooth: {
    repeat: 8,
    full: 16,
    long: 32,
    over: (column, row) => (column + row) % 4 < 2,
    lightColumn: (column) => column < 4,
    lightRow: (row) => row % 8 < 4,
  },
}
