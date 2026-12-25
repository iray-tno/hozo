/** Seconds from one move to the next. The hands rest for the end of it. */
export const BEAT = 0.95
const MOVING = 0.76

/** How far the braid is after so many seconds, in steps. Between two moves it rests on a half. */
export function stepsAt(clock: number) {
  const beats = clock / BEAT
  const done = Math.floor(beats)
  const part = Math.min(1, (beats - done) / MOVING)
  return done + 0.5 + part * part * (3 - 2 * part)
}

/** How far the cord has come up under the strands on their way over, 0 to 1. Then it is pulled tight. */
export function slackAt(clock: number) {
  const beats = clock / BEAT
  const part = Math.min(1, (beats - Math.floor(beats)) / MOVING)
  return Math.sin(Math.PI * part ** 1.6) ** 2
}
