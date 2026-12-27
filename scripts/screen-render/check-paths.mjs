import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { transformHozoSource } from '../../packages/metro/src/transform.ts'

const root = path.resolve('examples/native-showcase')
const lower = (file) => {
  const filename = path.join(root, file)
  return transformHozoSource(readFileSync(filename, 'utf8'), filename, root)
}
assert.equal(lower('ScreenApp.jsx'), null)
const code = lower('Rows.tsx')
writeFileSync('artifacts/Rows.native.tsx', code)
const start = code.indexOf('export function Compiled')
const end = code.indexOf('export function Dynamic')
assert.ok(start >= 0 && end > start)
assert.match(code.slice(start, end), /hozoStyles\./)
assert.doesNotMatch(code.slice(start, end), /hozoClasses\(/)
assert.match(code.slice(end), /hozoClasses\(look\(active\)/)
