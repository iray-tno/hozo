// The weekly run only means something if a crash is counted, the seeds after
// it still run, and the seed it prints gives the source back.

import assert from 'node:assert/strict'
import test from 'node:test'

import { byCause, damaged, fuzz } from './fuzz-compiler.mjs'

const files = ['a.tsx', 'b.tsx']
const read = (file) => `export const ${file[0]} = () => <View className="flex p-4" />\n`.repeat(20)

/** A compiler that dies on `crash`, throws on `throws` and hangs on `hang`. */
function child({ crash = [], throws = [], hang = [] }) {
  const ran = []
  const runBatch = (from, to) => {
    let stdout = ''
    let stderr = ''
    for (let seed = from; seed < to; seed++) {
      ran.push(seed)
      stdout += `${seed}\n`
      if (crash.includes(seed)) return { status: 134, stdout, stderr: `${stderr}panicked at x.rs` }
      if (hang.includes(seed)) return { status: null, stdout, stderr }
      if (throws.includes(seed)) stderr += `threw ${seed}: compile: bad\n`
    }
    return { status: 0, stdout, stderr }
  }
  return { ran, runBatch }
}

test('a seed always gives the same source, and seeds differ', () => {
  const sources = Array.from({ length: 50 }, (_, seed) => damaged(seed, files, read))
  assert.deepEqual(
    sources,
    Array.from({ length: 50 }, (_, seed) => damaged(seed, files, read)),
  )
  assert.ok(new Set(sources).size > 45)
})

test('a crash, a hang and an exception are each found, and no seed is skipped', () => {
  const { ran, runBatch } = child({ crash: [103], hang: [111], throws: [101, 105] })
  const { findings, tried } = fuzz({ start: 100, count: 20, batch: 8, runBatch })
  assert.deepEqual(
    findings.map(({ seed }) => seed),
    [101, 103, 105, 111],
  )
  assert.match(findings[1].message, /ended the process \(134\)\npanicked at x\.rs/)
  assert.match(findings[3].message, /timed out/)
  assert.deepEqual(
    ran,
    Array.from({ length: 20 }, (_, i) => 100 + i),
  )
  assert.equal(tried, 20)
})

test('one panic met by several seeds is one cause', () => {
  const panic = (thread, at) =>
    `ended the process (134)\nthread (${thread}) panicked at ${at}:\nspan ${thread}`
  const causes = byCause([
    { seed: 1, message: panic(7, 'a.rs:9:1') },
    { seed: 2, message: 'compile: bad' },
    { seed: 3, message: panic(8, 'a.rs:9:1') },
    { seed: 4, message: panic(8, 'b.rs:9:1') },
  ])
  assert.deepEqual(
    causes.map(({ seeds }) => seeds),
    [[1, 3], [2], [4]],
  )
})

test('a panic that arrives as an exception keeps its place', () => {
  const stderr = [
    'threw 1: compile: refused',
    'thread (7) panicked at a.rs:9:1:',
    'span 5',
    'threw 2: compile: span 5',
    'thread (7) panicked at a.rs:9:1:',
    'span 5',
    'threw 2: compileNative: span 5',
    'thread (7) panicked at a.rs:9:1:',
    'span 6',
    'threw 3: compile: span 6',
  ].join('\n')
  const { findings } = fuzz({
    start: 0,
    count: 4,
    runBatch: () => ({ status: 0, stdout: '', stderr }),
  })
  assert.deepEqual(byCause(findings), [
    { message: 'compile: refused', seeds: [1] },
    { message: 'compile: span 5\npanicked at a.rs:9:1:', seeds: [2, 3] },
  ])
})

test('a clean run finds nothing', () => {
  assert.deepEqual(fuzz({ start: 0, count: 20, batch: 8, ...child({}) }).findings, [])
})

test('a child that never starts is an error, not a clean run', () => {
  const runBatch = () => ({ status: 1, stdout: '', stderr: 'no addon' })
  assert.throws(() => fuzz({ start: 0, count: 20, runBatch }), /did not start:\nno addon/)
})
