// #2524, Native half, in Node: the tables compiled on the device and the
// module the Metro build writes, handed to the same `createClassResolver`,
// resolve the same styles enabled and disabled.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createClassResolver } from '../../../packages/engine/src/class-resolver.ts'

const require = createRequire(import.meta.url)
const { compileStyle } = require('./pkg-node/hozo_style_spike.js')
const napi = require('../../../packages/compiler/hozo_napi.node')

const classes = process.argv[2] ?? 'bg-[#7c3aed] disabled:opacity-50'

// The precomputed path: the Metro candidate module, its one import replaced.
const cache = new napi.CandidateCache(null, null)
cache.scanFile('/app.tsx', `const c = ${JSON.stringify(classes)}`, 1)
const module = cache.renderNativeModule(null)
const body = module.replace(/^import .*$/m, '').replace(/export const (\w+) =/g, 'exports.$1 =')
const exports = {}
new Function('createClassResolver', 'exports', body)(createClassResolver, exports)
const precomputed = exports.hozoClasses

const compiled = JSON.parse(compileStyle(classes, ''))
assert.deepEqual(compiled.diagnostics, [])
const { styles, unsupported, states } = compiled.native
const onDevice = createClassResolver(styles, unsupported, undefined, states)

const flat = (list) => Object.assign({}, ...list)
const result = {}
for (const [label, state] of [
  ['enabled', {}],
  ['disabled', { disabled: true }],
  ['reenabled', { disabled: false }],
]) {
  const a = flat(precomputed(classes, state))
  const b = flat(onDevice(classes, state))
  assert.deepEqual(b, a, label)
  result[label] = b
}
console.log(JSON.stringify({ classes, result, tables: compiled.native }, null, 2))
