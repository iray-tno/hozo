import assert from 'node:assert/strict'
import test from 'node:test'
import { HozoI18nProvider } from '@hozo/behaviors'
import { renderToStaticMarkup } from 'react-dom/server'
import { Breadcrumb } from './index.tsx'

test('Breadcrumb is a named list of parent links followed by one non-interactive current page', () => {
  const html = renderToStaticMarkup(
    <Breadcrumb
      ancestors={[
        { label: 'Docs', href: '/docs' },
        { label: 'Components', href: '/docs/components' },
      ]}
      current="Button"
      separator="·"
      testID="trail"
    />,
  )
  assert.match(html, /^<nav aria-label="Breadcrumb" data-testid="trail"><ol /)
  assert.match(html, /flex-wrap:wrap/)
  assert.deepEqual(
    Array.from(html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)/g), ([, href, label]) => [
      href,
      label,
    ]),
    [
      ['/docs', 'Docs'],
      ['/docs/components', 'Components'],
    ],
  )
  assert.equal(html.match(/<span aria-hidden="true">·<\/span>/g)?.length, 2)
  assert.equal(html.match(/aria-current="page"/g)?.length, 1)
  assert.match(html, /<span aria-current="page"[^>]*>Button<\/span><\/li><\/ol><\/nav>$/)
  assert.doesNotMatch(html, /tabindex|<button/)
})

test('a root page needs no parent or separator, and the landmark name is localizable', () => {
  const html = renderToStaticMarkup(
    <HozoI18nProvider
      value={{
        translate: (key, _, fallback) =>
          key === 'hozo.breadcrumb.label' ? 'パンくずリスト' : fallback,
      }}
    >
      <Breadcrumb current="Home" />
      <Breadcrumb current="Home" accessibilityLabel="Docs hierarchy" />
    </HozoI18nProvider>,
  )
  assert.match(html, /aria-label="パンくずリスト"/)
  assert.match(html, /aria-label="Docs hierarchy"/)
  assert.doesNotMatch(html, /<a\b|aria-hidden|>\/<\/span>/)
})
