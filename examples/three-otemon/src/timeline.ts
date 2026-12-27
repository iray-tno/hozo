export const OTEMON_STEPS = ['dovetail', 'peak', 'apart'] as const
export type OtemonStep = (typeof OTEMON_STEPS)[number]

/** How far forward the foot comes, which is all the way out of the pillar. */
export const OUT = 1.2

/** Everything that changes. */
export interface State {
  /** Where the pillar is seen from: 0 is its front, and a quarter of a turn on is a side. */
  turn: number
  /** How far the foot has come forward. */
  out: number
  /** How far the plate has slid in behind the joint, 0 to 1. */
  plate: number
  /** Light in the seams of the two faces with a dovetail, and of the two with a peak. */
  dovetails: number
  peaks: number
}

const TURN = Math.PI * 2
const degrees = (angle: number) => (angle * Math.PI) / 180
const FROM: Record<OtemonStep, number> = {
  dovetail: degrees(24),
  peak: degrees(66),
  apart: degrees(58),
}
/** When each step begins to be on its way, and when all of it is there and at rest. */
const STEPS: Record<OtemonStep, readonly [from: number, there: number]> = {
  dovetail: [19.4, 0.9],
  peak: [1.8, 4],
  apart: [12.2, 17.2],
}
/** Once through all of it, in seconds. */
export const ROUND = 22.4

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
/** From 0 at one time to 1 at the other, starting and stopping gently. */
function ease(time: number, from: number, to: number) {
  const x = clamp01((time - from) / (to - from))
  return x * x * x * (x * (x * 6 - 15) + 10)
}
/** Up to 1 and back to 0. */
const glint = (time: number, from: number, to: number) =>
  Math.sin(Math.PI * clamp01((time - from) / (to - from))) ** 2

export function stateAt(time: number): State {
  // The pillar goes all the way round while the plate is there, which gives the lines on
  // it their depth. Then the foot comes out before the plate, and goes back without it.
  const shutIn = ease(time, 20, 20.4) * Math.exp(-3.2 * Math.max(0, time - 20.4))
  return {
    turn:
      FROM.dovetail +
      (FROM.peak - FROM.dovetail) * ease(time, 1.8, 3.6) +
      (FROM.apart - FROM.peak + TURN) * ease(time, 5.4, 12.2) +
      (FROM.dovetail - FROM.apart) * ease(time, 20.2, ROUND),
    out: OUT * (ease(time, 12.2, 14.6) - ease(time, 18.6, 20.4)),
    plate: ease(time, 4.6, 5.8) - ease(time, 15, 16.6),
    dovetails: glint(time, 0, 2) + shutIn,
    peaks: glint(time, 3, 5) + shutIn,
  }
}

/** When a step is there and everything has come to rest. */
export const restOf = (step: OtemonStep) => STEPS[step][1]

/** The step that is there, or on its way. */
export function stepAt(time: number): OtemonStep {
  const begun = OTEMON_STEPS.filter((step) => STEPS[step][0] <= time)
  return begun.sort((a, b) => STEPS[b][0] - STEPS[a][0])[0] ?? 'dovetail'
}
