import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withMotion } from './android-motion.mjs'

test('motion is on for the work, and back to what the device had after it, whatever happens', async () => {
  const settings = new Map([
    ['window_animation_scale', '0.0'],
    ['transition_animation_scale', '0.0'],
  ])
  const before = new Map(settings)
  const adb = (_shell, _settings, verb, _global, name, value) => {
    if (verb === 'get') return `${settings.get(name) ?? 'null'}\n`
    if (verb === 'put') settings.set(name, value)
    else settings.delete(name)
    return ''
  }
  await assert.rejects(
    withMotion(adb, async () => {
      assert.deepEqual([...settings.values()], ['1', '1', '1'])
      throw new Error('the work failed')
    }),
    /the work failed/,
  )
  assert.deepEqual(settings, before)
})
