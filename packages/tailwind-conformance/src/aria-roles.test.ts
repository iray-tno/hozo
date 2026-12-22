import assert from 'node:assert/strict'
import test from 'node:test'

import { ariaRoleCases, compareAriaRole, scoreAriaRole } from './aria-roles.ts'

test('a role with no compiled component is neither clean nor a false positive', () => {
  const fixture = { family: 'static', role: 'button', source: '<View role="button" />' } as const
  const quiet = { diagnostics: [] }
  assert.throws(() => scoreAriaRole(fixture, undefined, quiet), /static button: .*web/)
  assert.throws(() => scoreAriaRole(fixture, quiet, undefined), /no component on native/)
  assert.throws(() => scoreAriaRole(fixture, undefined, undefined), /web and native/)
  assert.equal(scoreAriaRole(fixture, quiet, quiet).verdict, 'CLEAN')
})

test('valid role controls compile without complaints on Web and Native', () => {
  const cases = ariaRoleCases()
  assert.ok(cases.some((fixture) => fixture.family === 'static'))
  assert.ok(cases.some((fixture) => fixture.family === 'interactive'))
  for (const fixture of cases) {
    const result = compareAriaRole(fixture)
    assert.deepEqual(result.codes, [], `${fixture.family} ${fixture.role}`)
  }
})
