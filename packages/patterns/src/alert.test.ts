import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Alert, type AlertProps } from './index.ts'

const render = (props: AlertProps, children: AlertProps['children'] = 'Declined.') =>
  renderToStaticMarkup(createElement(Alert, props, children))
const nothing = () => {}

test('an alert with no title, action or dismiss button is one element', () => {
  assert.equal(
    render({ live: 'assertive', className: 'p-3' }),
    '<div role="alert" class="p-3">Declined.</div>',
  )
  assert.equal(render({}), '<div>Declined.</div>')
})

test('the title and the message are in the live region, and the buttons are beside it', () => {
  const html = render({
    live: 'assertive',
    title: 'Payment failed',
    action: { label: 'Try again', onPress: nothing },
    onDismiss: nothing,
  })
  const region = html.match(/<div role="alert">(.*?)<button/)?.[1]
  assert.equal(region, '<div>Payment failed</div>Declined.</div>')
  assert.equal(html.match(/role=/g)?.length, 1)
  assert.equal(html.match(/<button type="button"/g)?.length, 2)
})

test('the dismiss button is named after the title, then the message, then nothing', () => {
  const name = (props: AlertProps, children?: AlertProps['children']) =>
    render({ ...props, onDismiss: nothing }, children).match(/aria-label="([^"]*)"/)?.[1]
  assert.equal(name({ title: 'Payment failed' }), 'Dismiss: Payment failed')
  assert.equal(name({}), 'Dismiss: Declined.')
  assert.equal(name({}, createElement('b', null, 'Declined.')), 'Dismiss')
})
