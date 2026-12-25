import { TAPER } from './joint.ts'

export const KANAWA_STEPS = ['apart', 'beside', 'home', 'locked'] as const
export type KanawaStep = (typeof KANAWA_STEPS)[number]

/** When each step begins to be on its way and when all of it is there, in seconds of a round. */
const STEPS: Record<KanawaStep, readonly [from: number, there: number]> = {
  apart: [0, 2.3],
  beside: [3, 5.1],
  home: [5.5, 6.9],
  locked: [7.3, 10.5],
}
/** A round joins one timber on. The next one starts from there. */
export const ROUND = 11.2
/** The blows that drive the key, and how long each takes to carry it. */
const BLOWS = [7.4, 7.95, 8.5]
const BLOW = 0.09
/** The key's way in, once it is far enough in to touch both timbers. */
const DRIVE = 0.9
/** How far apart the timbers are along their length while they come together sideways. */
const CLEAR = 0.17

export interface Placement {
  x: number
  y: number
  z: number
  /** Turned about its own length. */
  roll: number
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
/** From 0 at one time to 1 at the other, starting and stopping gently. */
function ease(time: number, from: number, to: number) {
  const x = clamp01((time - from) / (to - from))
  return x * x * x * (x * (x * 6 - 15) + 10)
}
/** The same, but already moving when it starts. */
const settle = (time: number, from: number, to: number) =>
  1 - (1 - clamp01((time - from) / (to - from))) ** 3

/** What is left of the key's way in. */
export function keyOut(time: number) {
  const arriving = 5 * (1 - settle(time, 5.6, STEPS.home[1]))
  const driven = BLOWS.reduce((sum, blow) => sum + settle(time, blow, blow + BLOW), 0)
  return arriving + DRIVE * (1 - driven / BLOWS.length)
}

/** Seconds since the last blow, or Infinity before the first. */
export function sinceBlow(time: number) {
  return time - Math.max(...BLOWS.map((blow) => (blow <= time ? blow : -Infinity)))
}

/** Where the new timber is, from its place in the finished beam. */
export function placeTimber(time: number): Placement {
  const arrive = settle(time, 0.2, STEPS.apart[1])
  const over = ease(time, 3, 4.25)
  const near = ease(time, 4.1, STEPS.beside[1])
  const slide = ease(time, 5.5, 6.4)
  // The slide leaves a little, which the key's taper closes.
  const left = TAPER * Math.min(DRIVE, keyOut(time))
  return {
    x: mix(3.4, 0, arrive) + mix(mix(0.9, CLEAR, over), left, slide),
    y: mix(1.4, 0, arrive) + mix(0.3, 0, over) + Math.sin(Math.PI * over) * 0.35,
    z: mix(-4.5, 0, arrive) + mix(mix(-1.75, -1.3, over), 0, near),
    roll: Math.PI * (1 - over) + mix(1.2, 0, arrive),
  }
}

/** How far the beam has moved along to make room for the next timber, 0 to 1. */
export const movedOn = (time: number) => ease(time, 0, 1.9)

/** The light held between the timbers, which the key shuts in. */
export function lightInside(time: number) {
  const open = clamp01(keyOut(time) / DRIVE)
  return ease(time, 3.9, STEPS.beside[1]) * open + Math.exp(-sinceBlow(time) * 7) * 0.8
}

/** How closely the finished joint is looked at. The round starts where the last one ended. */
export const upClose = (time: number) =>
  time < STEPS.beside[0] ? 1 - movedOn(time) : ease(time, 5.4, STEPS.home[1])

/** How far the wood around the joint has turned to glass. */
export const seenThrough = (time: number) =>
  ease(time, 8.5, 8.9) * (1 - ease(time, 9.8, STEPS.locked[1]))

export function stepAt(time: number): KanawaStep {
  return KANAWA_STEPS.filter((step) => STEPS[step][0] <= time).at(-1) ?? 'apart'
}

/** When a step is there and everything has come to rest. */
export const restOf = (step: KanawaStep) => STEPS[step][1]
