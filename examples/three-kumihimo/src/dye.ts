import { Color } from 'three'

/** Colours by strand. The moves are always the same, so these are what makes the pattern. */
const INDIGO = '#27468f'
const GOLD = '#e2a02f'
const IVORY = '#f3e9d6'
const VERMILION = '#c8361c'
const PINE = '#2c7558'

const COLOURS = {
  dots: [GOLD, INDIGO, INDIGO, INDIGO, GOLD, INDIGO, INDIGO, INDIGO],
  swirl: [IVORY, VERMILION, IVORY, INDIGO, IVORY, VERMILION, IVORY, INDIGO],
  stripes: [PINE, IVORY, PINE, IVORY, PINE, IVORY, PINE, IVORY],
}

export type KumihimoPattern = keyof typeof COLOURS
export const KUMIHIMO_PATTERNS = Object.keys(COLOURS) as KumihimoPattern[]

/** The silk of each strand, for a pattern. */
export function dye(pattern: KumihimoPattern) {
  return COLOURS[pattern].map((colour) => new Color(colour))
}
