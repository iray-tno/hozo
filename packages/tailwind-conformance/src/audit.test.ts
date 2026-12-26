import assert from 'node:assert/strict'
import test from 'node:test'
import { auditRefusal } from './audit.ts'
import { buildOracle } from './oracle.ts'

test('an inherited colour needs CSS, but the same key with a literal is still suspect', async () => {
  const { rules, registerDefaults } = await buildOracle(['bg-inherit', 'bg-[#123456]'])
  const check = (name: string) => auditRefusal(name, rules.get(name), registerDefaults)
  assert.equal(check('bg-inherit').verdict, 'CONFIRMED')
  assert.equal(check('bg-[#123456]').verdict, 'SUSPECT')
})

test('the compositing hint is a reviewed refusal, not an exemption for transforms', async () => {
  const rotationCandidate = 'transform-[rotate(45deg)]'
  const { rules, registerDefaults } = await buildOracle(['transform-gpu', rotationCandidate])
  const gpu = rules.get('transform-gpu')
  assert.match(gpu ?? '', /translateZ\(0\)/)
  const reviewed = auditRefusal('transform-gpu', gpu, registerDefaults)
  assert.equal(reviewed.verdict, 'CONFIRMED')
  assert.deepEqual(reviewed.expressible, ['transform'])
  assert.match(reviewed.inexpressible.join(' '), /compositing/)

  const rotation = auditRefusal(rotationCandidate, rules.get(rotationCandidate), registerDefaults)
  assert.equal(rotation.verdict, 'SUSPECT')
})
