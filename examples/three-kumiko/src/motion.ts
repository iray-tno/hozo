// Which pattern each cell is on its way to, and how brightly each point is lit
// while that travels. Plain state over time, so a test can step it without a
// renderer and a host can drive it from any clock.

import type { Cell } from './lattice.ts'

/** Lattice units a wave travels in a second. */
const SPEED = 3.2
/** Seconds a cell takes to lift its leaves out, turn them and lay them down. */
const CHANGE = 0.9
/** Seconds the light takes to come up ahead of a wave, and to die down behind it. */
const DAWN = 0.35
const AFTERGLOW = 1.4

/** No pattern yet: the cell's leaves have not come out. */
export const EMPTY = -1

interface Wave {
  pattern: number
  x: number
  y: number
  /** Seconds since it set out. It starts below 0, so its light can come up first. */
  age: number
  /** Seconds it needs to get to the furthest cell. */
  journey: number
  turn: number
}

export interface Motion {
  /** The pattern each cell leaves, or `EMPTY`, and the one it goes to. */
  from: Int8Array
  to: Int8Array
  /** How far each cell has got between the two, from 0 up to 1. */
  change: Float32Array
  /** How brightly the waves light a point as they pass, from 0 to 1. */
  brightness(x: number, y: number): number
  /** Send `pattern` across the lattice from a point. The latest wave wins. */
  send(pattern: number, x: number, y: number): void
  /** Show `pattern` everywhere at once, with nothing left moving. */
  settle(pattern: number): void
  /** Move on by some seconds. Returns whether anything is still moving. */
  advance(seconds: number): boolean
}

export function createMotion(cells: readonly Cell[]): Motion {
  const from = new Int8Array(cells.length).fill(EMPTY)
  const to = new Int8Array(cells.length).fill(EMPTY)
  const next = new Int8Array(cells.length).fill(EMPTY)
  const change = new Float32Array(cells.length)
  // The number of the last wave to pass a cell. Two waves can cross, and one
  // sent earlier must not undo the later one where it arrives second.
  const heard = new Uint32Array(cells.length)
  let waves: Wave[] = []
  let turn = 0

  /** Seconds since a wave passed a point: negative while it is still coming. */
  const since = (wave: Wave, x: number, y: number) =>
    wave.age - Math.hypot(x - wave.x, y - wave.y) / SPEED

  return {
    from,
    to,
    change,
    brightness(x, y) {
      let light = 0
      for (const wave of waves) {
        const passed = since(wave, x, y)
        const level = 1 + passed / (passed < 0 ? DAWN : -AFTERGLOW)
        if (level > 0) light = Math.max(light, level * level * (3 - 2 * level))
      }
      return light
    },
    send(pattern, x, y) {
      turn += 1
      const furthest = Math.max(...cells.map((cell) => Math.hypot(cell.x - x, cell.y - y)))
      waves.push({ pattern, x, y, age: -DAWN, journey: furthest / SPEED, turn })
    },
    settle(pattern) {
      waves = []
      for (const state of [from, to, next]) state.fill(pattern)
      change.fill(0)
      heard.fill(turn)
    },
    advance(seconds) {
      for (const wave of waves) wave.age += seconds
      let moving = false
      cells.forEach((cell, i) => {
        for (const wave of waves) {
          if (heard[i] >= wave.turn || since(wave, cell.x, cell.y) < 0) continue
          heard[i] = wave.turn
          next[i] = wave.pattern
        }
        if (from[i] !== to[i]) {
          change[i] += seconds / CHANGE
          if (change[i] >= 1) {
            from[i] = to[i]
            change[i] = 0
          }
        }
        // Only a cell at rest takes the next pattern up. One whose leaves are
        // out of the lattice lays them down first, so nothing ever jumps.
        if (from[i] === to[i]) to[i] = next[i]
        if (from[i] !== to[i]) moving = true
      })
      waves = waves.filter((wave) => wave.age < wave.journey + AFTERGLOW)
      return moving || waves.length > 0
    },
  }
}
