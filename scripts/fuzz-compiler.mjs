// Compiles damaged copies of this repository's own components, to find a
// source that crashes the compiler before somebody's half-typed file does.
//
//   node scripts/fuzz-compiler.mjs [--count 20000] [--start 0]
//   node scripts/fuzz-compiler.mjs show <seed>     prints that seed's source
//
// It needs the addon (`pnpm --filter @hozo/compiler build:native`), and a
// debug one: that build also checks the compiler's own assertions. It exits
// 1 when it finds something. A seed always gives the same source on the same
// commit; another commit has other files to damage.
//
// `.github/workflows/compiler-fuzz.yml` runs it weekly with new seeds, and
// no pull request does: random input would turn an unrelated change red.

import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('..', import.meta.url))
const BATCH = 500
// The slowest source measured took 25 ms, so a batch this slow has hung.
const BATCH_TIMEOUT_MS = 120_000
// One bug can end the process for many seeds. Past this, something common is
// broken, and the rest of the run would only repeat it.
const MAX_FINDINGS = 100

// Pieces that open or close something, or that the class parser reads.
// biome-ignore format: one list, read as one
const TOKENS = [
  '<', '>', '/>', '{', '}', '(', ')', '`', "'", '"', '${', '?', ':', '=>', '...', '&&', '||',
  '[', ']', '-', '!', '\0', '\u202e', '😀', '\ud800', 'className=', 'not-', 'group-', '[&>',
  'calc(', 'var(--', '1e999', '<>', '</>', '<View', '</View>', 'style={{', '/*', '//',
]

/** A small seeded generator (mulberry32), as `Math.random` cannot be replayed. */
function random(seed) {
  let state = seed
  return (limit) => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) % limit
  }
}

/** One of `files` with one to six edits, chosen by `seed`. */
export function damaged(seed, files, read) {
  const next = random(seed)
  let text = read(files[next(files.length)])
  for (let edits = 1 + next(6); edits > 0; edits--) {
    const at = next(text.length + 1)
    const piece = text.slice(at, at + (next(5) === 0 ? next(2000) : next(12)))
    const token = TOKENS[next(TOKENS.length)]
    const other = next(text.length + 1)
    const change = [
      '',
      token,
      token + piece,
      piece.repeat(3),
      text.slice(other, other + 40) + piece,
    ][next(5)]
    text = text.slice(0, at) + change + text.slice(at + piece.length)
  }
  return text
}

/**
 * Runs every seed from `start` to `start + count`, a batch per process, and
 * returns what went wrong. `runBatch(from, to)` gives the child's `status`,
 * `stdout` (each seed as it begins) and `stderr`. A batch that dies goes on
 * from the seed after the one that ended it.
 */
export function fuzz({ start, count, runBatch, batch = BATCH, maxFindings = MAX_FINDINGS }) {
  const findings = []
  const stop = start + count
  let seed = start
  while (seed < stop && findings.length < maxFindings) {
    const end = Math.min(seed + batch, stop)
    const { status, stdout, stderr } = runBatch(seed, end)
    // Rust prints a panic's place before the addon hands it on as an
    // exception, so the place that goes with an exception is the last one.
    let place
    for (const line of stderr.split('\n')) {
      place = line.match(/panicked at .*/)?.[0] ?? place
      const [, at, message] = line.match(/^threw (\d+): (.*)$/) ?? []
      if (at === undefined) continue
      findings.push({ seed: Number(at), message: place ? `${message}\n${place}` : message })
      place = undefined
    }
    if (status === 0) {
      seed = end
      continue
    }
    const last = stdout.trim().split('\n').at(-1)
    // Without a seed the child never began, and there is nothing to skip.
    if (!last) throw new Error(`the batch from ${seed} did not start:\n${stderr}`)
    const why = stderr.replaceAll(/^threw .*$/gm, '').trim()
    findings.push({
      seed: Number(last),
      message: `ended the process (${status ?? 'timed out'})${why ? `\n${why}` : ''}`,
    })
    seed = Number(last) + 1
  }
  return { findings: findings.slice(0, maxFindings), tried: seed - start }
}

/** Findings with one cause together: a panic by its place, anything else by its message. */
export function byCause(findings) {
  const causes = new Map()
  for (const { seed, message } of findings) {
    const cause = message.match(/panicked at (.*)/)?.[1] ?? message
    const known = causes.get(cause)
    // One source can throw for the Web and again for React Native.
    if (known) known.seeds.add(seed)
    else causes.set(cause, { message, seeds: new Set([seed]) })
  }
  return [...causes.values()].map(({ message, seeds }) => ({ message, seeds: [...seeds] }))
}

function repositorySources() {
  const files = execFileSync('git', ['ls-files', '*.tsx'], { cwd: root, encoding: 'utf8' })
  const read = (file) => readFileSync(path.join(root, file), 'utf8')
  return (seed) => damaged(seed, files.trim().split('\n'), read)
}

async function compileBatch(from, to) {
  const { compile, compileNative } = await import('../packages/compiler/src/index.ts')
  const sourceOf = repositorySources()
  for (let seed = from; seed < to; seed++) {
    // Synchronous, so that the seed is out before it can end the process.
    writeSync(1, `${seed}\n`)
    const source = sourceOf(seed)
    for (const run of [compile, compileNative]) {
      try {
        run(source)
      } catch (error) {
        // Damaged code is reported as a diagnostic, so an exception is a bug.
        writeSync(2, `threw ${seed}: ${run.name}: ${error.message.replaceAll('\n', ' ')}\n`)
      }
    }
  }
}

function inChildProcess(from, to) {
  return spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'batch', from, to], {
    encoding: 'utf8',
    timeout: BATCH_TIMEOUT_MS,
  })
}

function integer(value, name) {
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 0) throw new Error(`${name} is not a whole number`)
  return number
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      count: { type: 'string', default: '20000' },
      start: { type: 'string', default: '0' },
    },
  })
  const [command, ...rest] = positionals
  if (command === 'show') {
    process.stdout.write(repositorySources()(integer(rest[0], 'the seed')))
    return
  }
  if (command === 'batch') {
    await compileBatch(Number(rest[0]), Number(rest[1]))
    return
  }
  const start = integer(values.start, '--start')
  const count = integer(values.count, '--count')
  const { findings, tried } = fuzz({ start, count, runBatch: inChildProcess })
  const causes = byCause(findings)
  for (const { message, seeds } of causes) console.log(`seed ${seeds.join(', ')}: ${message}\n`)
  console.log(
    `${tried} sources from seed ${start}: ${findings.length} found, ${causes.length} different`,
  )
  if (findings.length === 0) return
  console.log('See one on this commit: node scripts/fuzz-compiler.mjs show <seed>')
  process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
