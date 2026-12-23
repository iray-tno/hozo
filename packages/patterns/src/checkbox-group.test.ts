import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CheckboxGroup, type CheckboxGroupProps } from './index.ts'

const render = (props: Partial<CheckboxGroupProps<string>> = {}) =>
  renderToStaticMarkup(
    createElement(CheckboxGroup<string>, {
      label: 'Days',
      options: [
        { value: 'mon', label: 'Monday' },
        { value: 'tue', label: 'Tuesday' },
        { value: 'sun', label: 'Sunday', disabled: true },
      ],
      ...props,
    }),
  )
const states = (html: string) =>
  [...html.matchAll(/aria-checked="(\w+)"/g)].map((match) => match[1]).join(' ')

test('the group is a fieldset named by its legend, and each box is a button of its own', () => {
  const html = render()
  assert.match(html, /^<fieldset><legend>Days<\/legend>/)
  assert.equal(html.match(/<button/g)?.length, 3)
  assert.doesNotMatch(html, /tabindex|aria-describedby|aria-invalid/i)
})

test('select-all says what the others add up to', () => {
  const all = { selectAllLabel: 'Every day' }
  assert.equal(states(render({ ...all, value: [] })), 'false false false false')
  assert.equal(states(render({ ...all, value: ['mon'] })), 'mixed true false false')
  assert.equal(states(render({ ...all, value: ['mon', 'tue'] })), 'true true true false')
  assert.equal(states(render({ defaultValue: ['tue'] })), 'false true false')
})

test('the error and then the description describe the group, and an error marks each box', () => {
  const html = render({ error: 'Choose a day.', description: 'When we deliver' })
  const ids = html.match(/<fieldset aria-describedby="([^"]+)"/)?.[1]?.split(' ') ?? []
  assert.deepEqual(
    ids.map((id) => html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))?.[1]),
    ['Choose a day.', 'When we deliver'],
  )
  assert.match(html, /role="alert"[^>]*>Choose a day\./)
  assert.equal(html.match(/aria-invalid="true"/g)?.length, 3)
})
