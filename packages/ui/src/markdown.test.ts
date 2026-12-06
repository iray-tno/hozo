import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { decodeEntities, Markdown, type MarkdownProps } from './markdown.tsx'

/** The rendered Markdown, without the View base stylesheet every render carries. */
const render = (source: string) =>
  renderToStaticMarkup(createElement(Markdown, null, source)).replace(
    /<style[^>]*>.*?<\/style>/s,
    '',
  )

/** What a reader gets: no tags, and nothing hidden from assistive technology. */
const words = (html: string) =>
  html
    .replace(/<span[^>]*aria-hidden="true"[^>]*>.*?<\/span>/g, '')
    .replace(/<[^>]+>/g, '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")

const NNBSP = String.fromCodePoint(0x202f)

test('headings keep their level and a look per level', () => {
  const html = render('# One\n\n## Two\n\n### Three\n\n#### Four')
  assert.match(html, /<h1 class="[^"]*\btext-2xl\b[^"]*\bfont-bold\b[^"]*">One<\/h1>/)
  assert.match(html, /<h2 class="[^"]*\btext-xl\b[^"]*">Two<\/h2>/)
  assert.match(html, /<h3 class="[^"]*\btext-lg\b[^"]*\bfont-semibold\b[^"]*">Three<\/h3>/)
  assert.match(html, /<h4 class="[^"]*\btext-base\b[^"]*">Four<\/h4>/)
})

test('emphasis, strong, strikethrough and inline code nest inside a paragraph', () => {
  const html = render('Some **bold _and italic_** with ~~old~~ and `npm test`.')
  assert.match(html, /<p[^>]*>Some <strong>bold <em>and italic<\/em><\/strong>/)
  assert.match(html, /<del>old<\/del>/)
  // The narrow no-break spaces are the padding on Native, where a nested
  // Text takes none; the Web draws the same, plus corners.
  assert.match(
    html,
    new RegExp(
      `<code class="[^"]*\\brounded-hozo-inset\\b[^"]*\\bbg-hozo-surface-sunken\\b[^"]*">${NNBSP}npm test${NNBSP}</code>`,
    ),
  )
})

test('lists are lists, with a marker a screen reader does not read twice', () => {
  const html = render('- apples\n- pears\n\n3. third\n4. fourth\n\n- [x] done\n- [ ] todo')
  assert.match(html, /<ul[^>]*>.*<li[^>]*>.*<span[^>]*aria-hidden="true">•<\/span>.*apples/s)
  // Numbering starts where the source says.
  assert.match(html, /<ol[^>]*>.*aria-hidden="true">3\.<\/span>.*third.*>4\.<\/span>.*fourth/s)
  assert.match(html, />☑<\/span>.*done.*>☐<\/span>.*todo/s)
  assert.doesNotMatch(html, /\[x\]|\[ \]/)
})

test('a quote, a rule and a fenced code block', () => {
  const html = render('> quoted\n\n---\n\n```js\nconst a = 1\nconst b = 2\n```')
  assert.match(html, /class="[^"]*\bborder-s-4\b[^"]*"><p[^>]*>quoted<\/p>/)
  assert.match(html, /role="separator"|<hr/)
  assert.match(html, /<figure[^>]*>.*const a = 1.*const b = 2/s)
})

test('raw HTML never reaches the page, though the text around it does', () => {
  const html = render(
    'Hello <b onclick="x()">there</b>\n\n<script>alert(1)</script>\n\n<div>block</div>',
  )
  assert.doesNotMatch(html, /<b\b|<script|<div>block|onclick/)
  assert.equal(words(html), 'Hello there')
})

test('an image shows its alternative text; a link shows its text and goes nowhere yet', () => {
  const html = render('![a chart of sales](chart.png) and [the docs](https://example.com)')
  assert.doesNotMatch(html, /<img|href=|example\.com|chart\.png/)
  assert.equal(words(html), 'a chart of sales and the docs')
})

test('entities resolve once: a written &amp; is one ampersand, not a literal entity', () => {
  assert.equal(
    decodeEntities('a &amp; b &lt;c&gt; &#x1F600; &#65; &bogus;'),
    'a & b <c> 😀 A &bogus;',
  )
  assert.equal(
    words(render('Tom &amp; Jerry, `a &amp;& b`')),
    `Tom & Jerry, ${NNBSP}a && b${NNBSP}`,
  )
})

test('every prefix of a streamed reply renders, as a stream delivers it', () => {
  const reply =
    '# Release 0.7\n\nThe **charts** now cut _long names_ and `rowOfNames` fits them.\n\n- one\n- two\n\n> note\n\n```ts\nconst x = 1\n```\n\nDone.'
  for (let end = 0; end <= reply.length; end++) {
    assert.doesNotThrow(() => render(reply.slice(0, end)), `prefix of ${end} characters`)
  }
  // An emphasis not yet closed shows as typed until its closing marker arrives.
  assert.equal(words(render('The **charts')), 'The **charts')
  assert.match(render('The **charts**'), /<strong>charts<\/strong>/)
})

test('rendering reports no missing keys', () => {
  const errors: string[] = []
  const original = console.error
  console.error = (...args: unknown[]) => errors.push(args.map(String).join(' '))
  try {
    render('# A\n\npara **b** `c`\n\n- x\n- y\n\n> q\n\n---')
  } finally {
    console.error = original
  }
  assert.deepEqual(errors, [])
})

test('a line break inside a paragraph is a space, on Native as on the Web', () => {
  // React Native draws a newline in a Text as a break; Markdown means a space.
  const html = render('Wrapped by the agent\n  at forty columns.\n\nNext.')
  assert.match(html, /<p[^>]*>Wrapped by the agent at forty columns\.<\/p>/)
})

test('textClassName styles every paragraph and marker, className only the box', () => {
  // React Native inherits no text style from a View, so the text's look has to
  // land on the text itself (#2566).
  const html = renderToStaticMarkup(
    createElement(
      Markdown,
      { className: 'p-4', textClassName: 'text-xs text-hozo-danger-text' } as MarkdownProps,
      'Small print.\n\n- one',
    ),
  ).replace(/<style[^>]*>.*?<\/style>/s, '')
  assert.match(html, /<div class="[^"]*\bp-4\b[^"]*"/)
  assert.doesNotMatch(html, /<div class="[^"]*\btext-xs\b/)
  assert.match(
    html,
    /<p class="[^"]*\btext-xs\b[^"]*\btext-hozo-danger-text\b[^"]*">Small print\.<\/p>/,
  )
  assert.match(html, /<span[^>]*class="[^"]*\btext-xs\b[^"]*"[^>]*>•<\/span>/)
})
