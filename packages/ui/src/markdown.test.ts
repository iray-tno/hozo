import assert from 'node:assert/strict'
import test from 'node:test'
import { type CodeClipboard, CodeClipboardProvider } from '@hozo/patterns'
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { decodeEntities, linkTarget, Markdown, type MarkdownProps } from './markdown.tsx'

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

test('a fenced code block has a copy button wherever there is a clipboard', () => {
  // The button waits for a clipboard: the browser's after mount, or one the
  // app supplies, which is the only kind React Native has.
  const html = renderToStaticMarkup(
    createElement(
      // Its props type requires `children`, which createElement passes apart.
      CodeClipboardProvider as FunctionComponent<{ value: CodeClipboard }>,
      { value: { writeText: () => {} } },
      createElement(Markdown, null, '```sh\nnpm test\n```'),
    ),
  )
  assert.match(html, /<figure[^>]*>.*npm test.*<button[^>]*aria-label="[^"]*"[^>]*>/s)
  assert.doesNotMatch(render('```sh\nnpm test\n```'), /<button/)
})

const TABLE = [
  '| Plan | Seats | Price |',
  '| :--- | :---: | ---: |',
  '| Free | 1 | $0 |',
  '| **Team** | `20` | a \\| b |',
].join('\n')

test('a table is a table: column headers, rows, and each column aligned as it says', () => {
  const html = render(TABLE)
  assert.match(html, /<table[^>]*><thead[^>]*><tr[^>]*><th scope="col"[^>]*>Plan<\/th>/)
  const cells = [...html.matchAll(/<(t[hd])\b[^>]*class="([^"]*)"[^>]*>(.*?)<\/\1>/g)]
  assert.deepEqual(
    cells.map(([, tag, classes]) => [
      tag,
      classes?.split(' ').find((name) => /^text-(start|center|end)$/.test(name)),
    ]),
    [
      ...['start', 'center', 'end'].map((align) => ['th', `text-${align}`]),
      ...['start', 'center', 'end'].map((align) => ['td', `text-${align}`]),
      ...['start', 'center', 'end'].map((align) => ['td', `text-${align}`]),
    ],
  )
  assert.match(cells[6]?.[3] ?? '', /<strong>Team<\/strong>/)
  assert.match(cells[7]?.[3] ?? '', /<code/)
  assert.equal(cells[8]?.[3], 'a | b')
})

test('a wide table scrolls in a box of its own, so the page does not', () => {
  assert.match(render(TABLE), /<div style="[^"]*overflow-x:auto[^"]*"><table/)
})

test('an empty corner is not a header, a short row is filled, and <br> breaks a line', () => {
  const html = render('| | A |\n| --- | --- |\n| one |\n| x<br>y | z |')
  assert.match(html, /<tr[^>]*><td[^>]*><\/td><th scope="col"/)
  assert.equal([...html.matchAll(/<td/g)].length, 5)
  assert.match(html, /x<br\/>y/)
})

test('raw HTML never reaches the page, though the text around it does', () => {
  const html = render(
    'Hello <b onclick="x()">there</b>\n\n<script>alert(1)</script>\n\n<div>block</div>',
  )
  assert.doesNotMatch(html, /<b\b|<script|<div>block|onclick/)
  assert.equal(words(html), 'Hello there')
})

test('an image shows its alternative text; without onLinkPress a link is its text', () => {
  const html = render('![a chart of sales](chart.png) and [the docs](https://example.com)')
  assert.doesNotMatch(html, /<img|href=|example\.com|chart\.png/)
  assert.equal(words(html), 'a chart of sales and the docs')
})

const renderWith = (source: string, props: Partial<MarkdownProps>) =>
  renderToStaticMarkup(createElement(Markdown, props as MarkdownProps, source)).replace(
    /<style[^>]*>.*?<\/style>/s,
    '',
  )

test('with onLinkPress a link is a link inside the sentence, with its address', () => {
  const html = renderWith('See [the **docs**](https://example.com/a?b=1&amp;c=2) first.', {
    onLinkPress: () => {},
  })
  assert.match(
    html,
    /<p[^>]*>See <a href="https:\/\/example\.com\/a\?b=1&amp;c=2" class="[^"]*\btext-hozo-accent-text\b[^"]*\bunderline\b[^"]*">the <strong>docs<\/strong><\/a> first\.<\/p>/,
  )
})

test('only http, https and mailto become links; anything else stays its text', () => {
  const html = renderWith(
    '[a](javascript:alert(1)) [b](data:text/html,x) [c](/relative) [d](HTTPS://example.com) [e](mailto:a@example.com) <https://auto.example>',
    { onLinkPress: () => {} },
  )
  assert.doesNotMatch(html, /javascript:|data:|\/relative/)
  assert.match(html, /href="HTTPS:\/\/example\.com"/)
  assert.match(html, /href="mailto:a@example\.com"/)
  assert.match(html, /href="https:\/\/auto\.example"/)
  assert.equal(words(html), 'a b c d e https://auto.example')
})

test('linkTarget needs one of the schemes a person expects a link to open', () => {
  assert.equal(linkTarget(' https://example.com '), 'https://example.com')
  assert.equal(linkTarget('mailto:a@example.com'), 'mailto:a@example.com')
  for (const href of [
    'javascript:x',
    'JaVaScRiPt:x',
    'java\nscript:x',
    'data:x',
    'vbscript:x',
    '/a',
    '#a',
    '//example.com',
    'example.com',
  ]) {
    assert.equal(linkTarget(href), undefined, href)
  }
})

test('a hard break is a line break on the Web too, not a newline the page collapses', () => {
  // Two trailing spaces, then a backslash: both are a hard break in Markdown.
  const html = render('Line one  \nline two\\\nline three')
  assert.match(html, /<p[^>]*>Line one<br\/>line two<br\/>line three<\/p>/)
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
    '# Release 0.7\n\nThe **charts** now cut _long names_ and `rowOfNames` fits them.\n\n- one\n- two\n\n> note\n\n```ts\nconst x = 1\n```\n\n| Plan | Price |\n| --- | ---: |\n| **Free** | $0 |\n\nDone.'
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
    render(`# A\n\npara **b** \`c\`\n\n- x\n- y\n\n> q\n\n---\n\n${TABLE}`)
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

test("a caller's text classes go on the root, for every paragraph to inherit", () => {
  // Paragraphs and markers set no size or colour of their own, so they cannot
  // beat the caller's. React Native gets the same through the compiler's
  // inherited scope (#2569).
  const html = renderToStaticMarkup(
    createElement(
      Markdown,
      { className: 'p-4 text-xs text-hozo-danger-text' } as MarkdownProps,
      'Small print.\n\n- one',
    ),
  ).replace(/<style[^>]*>.*?<\/style>/s, '')
  assert.match(html, /<div class="[^"]*\btext-xs\b[^"]*\btext-hozo-danger-text\b[^"]*"/)
  assert.doesNotMatch(html, /<p class="[^"]*\btext-(xs|sm|base|lg)\b/)
  assert.doesNotMatch(html, /class="[^"]*\btext-(xs|sm|base|lg)\b[^"]*"[^>]*>•/)
})
