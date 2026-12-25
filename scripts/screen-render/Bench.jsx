import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Compiled, Direct, Hoisted, Explicit, Joined } from './Rows'
import { order, rounds, rows } from './trials'

const labels = Array.from({ length: rows }, (_, i) => `Row ${i}`)
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))

// Measure through React commit, not a frame boundary or an OS screenshot.
// Pace and verify outside the interval. Remount after every pair, never
// remount between the two states of a row.
export default function Bench({ Hand, Host, height, finish }) {
  const host = useRef(null)
  const pending = useRef(null)
  const [trial, setTrial] = useState(null)
  useLayoutEffect(() => {
    if (pending.current) {
      const { start, resolve } = pending.current
      pending.current = null
      resolve(performance.now() - start)
    }
  })

  useEffect(() => {
    const commit = (value) =>
      new Promise((resolve) => {
        pending.current = { resolve, start: performance.now() }
        setTrial(value)
      })
    async function sample(Row, active) {
      await frame()
      const elapsed = await commit({ Row, active })
      await frame()
      await frame()
      const actual = await height(host.current)
      const expected = rows * (active ? 40 : 32)
      if (Math.abs(actual - expected) > 1 || !Number.isFinite(actual))
        throw new Error(`Expected height ${expected}, got ${actual}`)
      return Math.round(elapsed * 1000)
    }
    async function run() {
      const components = { hand: Hand, compiled: Compiled, direct: Direct, hoisted: Hoisted, explicit: Explicit, joined: Joined }
      const samples = []
      for (let round = -2; round < rounds; round++) {
        for (const mode of order(round + 6)) {
          const Row = components[mode]
          const mount = await sample(Row, false)
          const update = await sample(Row, true)
          if (round >= 0) samples.push([mount, update])
          await commit(null)
          await frame()
        }
      }
      finish(samples)
    }
    run().catch((error) => finish(String(error)))
  }, [Hand, finish, height])

  const Row = trial?.Row
  return (
    <Host ref={host}>
      {Row && labels.map((label) => <Row key={label} label={label} active={trial.active} />)}
    </Host>
  )
}
