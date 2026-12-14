import assert from 'node:assert/strict'
import test from 'node:test'
import { createDrag1DSession, type Drag1DDetails, type Drag1DOptions } from './drag-1d-session.ts'

/** Where the pointer goes down, which only `canStart` is told. */
const AT = { x: 4, y: 9 }

test('moves coalesce to a frame; release flushes the final movement exactly once', () => {
  const frames = new Map<number, () => void>()
  const moves: number[] = []
  const ends: number[] = []
  let serial = 0
  const session = createDrag1DSession(
    () => ({ axis: 'x', onMove: (n) => moves.push(n), onEnd: (n) => ends.push(n) }),
    (callback) => {
      frames.set(++serial, callback)
      return serial
    },
    (id) => {
      frames.delete(id)
    },
  )
  assert.equal(session.start(AT), true)
  assert.equal(session.start(AT), false)
  session.move(3)
  session.move(17)
  assert.equal(frames.size, 1)
  frames.values().next().value!()
  assert.deepEqual(moves, [17])
  session.move(22)
  session.end(28)
  session.end(40)
  assert.deepEqual(moves, [17, 28])
  assert.deepEqual(ends, [28])
  assert.equal(frames.size, 0)
})

test('cancellation, lost capture and disabling discard pending moves without a commit', () => {
  let callback: (() => void) | undefined
  const values: unknown[] = []
  const options: Drag1DOptions = {
    axis: 'x',
    onMove: (n) => values.push(n),
    onEnd: () => values.push('end'),
    onCancel: () => values.push('cancel'),
  }
  const session = createDrag1DSession(
    () => options,
    (next) => {
      callback = next
      return 1
    },
    () => {
      callback = undefined
    },
  )
  session.start(AT)
  session.move(8)
  session.cancel()
  session.cancel()
  assert.equal(callback, undefined)
  assert.deepEqual(values, ['cancel'])
  session.start(AT)
  options.disabled = true
  session.end(20)
  assert.deepEqual(values, ['cancel', 'cancel'])
  assert.equal(session.start(AT), false)
})

test('coalescing retains the latest velocity and release delivers its own sample', () => {
  const events: Array<[string, number, number]> = []
  const record = (name: string) => (delta: number, details: Drag1DDetails) =>
    events.push([name, delta, details.velocity])
  const session = createDrag1DSession(
    () => ({ axis: 'y', onMove: record('move'), onEnd: record('end') }),
    () => 1,
    () => {},
  )
  session.start(AT)
  session.move(4, { velocity: 0.2 })
  session.move(8, { velocity: 0.5 })
  session.end(16, { velocity: 1.2 })
  assert.deepEqual(events, [
    ['move', 16, 1.2],
    ['end', 16, 1.2],
  ])
})

test('invalid geometry vetoes start without starting or cancelling a gesture', () => {
  const events: string[] = []
  const session = createDrag1DSession(
    () => ({
      axis: 'y',
      canStart: () => false,
      onStart: () => events.push('start'),
      onCancel: () => events.push('cancel'),
      onEnd: () => events.push('end'),
    }),
    () => 1,
    () => {},
  )
  assert.equal(session.start(AT), false)
  session.move(100)
  session.end(100)
  session.cancel()
  assert.deepEqual(events, [])
})

test('a consumer cancellation during the final move cannot also commit', () => {
  const events: string[] = []
  const session = createDrag1DSession(
    () => ({
      axis: 'y',
      onMove: () => session.cancel(),
      onCancel: () => events.push('cancel'),
      onEnd: () => events.push('end'),
    }),
    () => 1,
    () => {},
  )
  session.start(AT)
  session.end(100)
  assert.deepEqual(events, ['cancel'])
})

test('a move across the axis is delivered once', () => {
  const moves: Array<[number, number | undefined]> = []
  const session = createDrag1DSession(
    () => ({ axis: 'y', onMove: (delta, { cross }) => moves.push([delta, cross]) }),
    (callback) => {
      callback()
      return 1
    },
    () => {},
  )
  session.start(AT)
  session.move(0, { velocity: 0, cross: 5 })
  session.move(0, { velocity: 0, cross: 5 })
  session.move(3, { velocity: 0, cross: 5 })
  session.end(3, { velocity: 0, cross: 5 })
  assert.deepEqual(moves, [
    [0, 5],
    [3, 5],
  ])
})

test('canStart is told where the pointer went down', () => {
  const told: unknown[] = []
  const session = createDrag1DSession(
    () => ({ axis: 'x', canStart: (at) => told.push(at) > 1 }),
    () => 1,
    () => {},
  )
  assert.equal(session.start(AT), false)
  assert.equal(session.start(AT), true)
  assert.deepEqual(told, [AT, AT])
})
