import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  Code,
  Del,
  Emphasis,
  Heading,
  Ins,
  LineBreak,
  Mark,
  NoBreak,
  Paragraph,
  Preformatted,
  Ruby,
  RubyText,
  Small,
  Strikethrough,
  Strong,
  Sub,
  Sup,
  Text,
  Underline,
} from './index.tsx'

test('typography primitives render semantic HTML tags', () => {
  const html = renderToStaticMarkup(
    <div>
      <Heading level={1}>Heading 1</Heading>
      <Heading level={3}>Heading 3</Heading>
      <Paragraph>
        <Text>Regular text</Text>
        <Strong>Bold</Strong>
        <Emphasis>Italic</Emphasis>
        <Underline>Underlined</Underline>
        <Strikethrough>Strikethrough</Strikethrough>
        <Del>Deleted</Del>
        <Ins>Inserted</Ins>
        <Sub>Subscript</Sub>
        <Sup>Superscript</Sup>
        <Code>const x = 1;</Code>
        <Small>Fine print</Small>
        <Mark>Highlighted</Mark>
        <NoBreak>No Break Text</NoBreak>
        <Ruby>
          漢字<RubyText>かんじ</RubyText>
        </Ruby>
      </Paragraph>
      <Preformatted>
        <Code>{'a\n  b'}</Code>
      </Preformatted>
    </div>,
  )

  assert.ok(html.includes('<h1>Heading 1</h1>'), 'Heading level 1 rendered as h1')
  assert.ok(html.includes('<h3>Heading 3</h3>'), 'Heading level 3 rendered as h3')
  assert.ok(html.includes('<p>'), 'Paragraph rendered as p')
  assert.ok(html.includes('<span>Regular text</span>'), 'Text rendered as span')
  assert.ok(html.includes('<strong>Bold</strong>'), 'Strong rendered as strong')
  assert.ok(html.includes('<em>Italic</em>'), 'Emphasis rendered as em')
  assert.ok(html.includes('<u>Underlined</u>'), 'Underline rendered as u')
  assert.ok(html.includes('<s>Strikethrough</s>'), 'Strikethrough rendered as s')
  assert.ok(html.includes('<del>Deleted</del>'), 'Del rendered as del')
  assert.ok(html.includes('<ins>Inserted</ins>'), 'Ins rendered as ins')
  assert.ok(html.includes('<sub>Subscript</sub>'), 'Sub rendered as sub')
  assert.ok(html.includes('<sup>Superscript</sup>'), 'Sup rendered as sup')
  assert.ok(html.includes('<code>const x = 1;</code>'), 'Code rendered as code')
  assert.ok(
    html.includes('<pre><code>a\n  b</code></pre>'),
    'Preformatted rendered as pre, its text as written',
  )
  assert.ok(html.includes('<small>Fine print</small>'), 'Small rendered as small')
  assert.ok(html.includes('<mark>Highlighted</mark>'), 'Mark rendered as mark')
  assert.ok(html.includes('white-space:nowrap'), 'NoBreak contains white-space:nowrap style')
  assert.ok(
    html.includes('<ruby>漢字<rt>かんじ</rt></ruby>'),
    'Ruby and RubyText render semantic ruby tags',
  )
})

test('typography primitives forward accessibility labels as aria-label', () => {
  const html = renderToStaticMarkup(
    <Ruby accessibilityLabel="かんじ">
      漢字<RubyText>かんじ</RubyText>
    </Ruby>,
  )
  assert.ok(html.includes('aria-label="かんじ"'), 'Ruby forwards accessibilityLabel to aria-label')
})

// #2498: what the compiler already writes through, the uncompiled
// components write too, and TypeScript accepts it.
test('typography primitives write data-* attributes to the element', () => {
  const html = renderToStaticMarkup(
    <div>
      <Paragraph data-status="error" testID="message">
        p
      </Paragraph>
      <Heading level={2} data-state="open" data-testid="own">
        h
      </Heading>
    </div>,
  )
  assert.match(html, /<p [^>]*data-status="error"/)
  assert.match(html, /<p [^>]*data-testid="message"/)
  assert.match(html, /<h2 [^>]*data-state="open"/)
  // An absent `testID` does not erase the author's own `data-testid`.
  assert.match(html, /<h2 [^>]*data-testid="own"/)
})

// #2499: an inline validation message stays a paragraph and is announced.
// The compiler already wrote `role` and `aria-live` onto the `<p>`.
test('Paragraph and Heading take role and accessibilityLiveRegion', () => {
  const html = renderToStaticMarkup(
    <div>
      <Paragraph role="alert" accessibilityLiveRegion="assertive">
        invalid
      </Paragraph>
      <Heading level={2} role="status" accessibilityLiveRegion="none">
        saved
      </Heading>
    </div>,
  )
  assert.match(html, /<p role="alert" aria-live="assertive">invalid<\/p>/)
  assert.match(html, /<h2 role="status">saved<\/h2>/)
})

test('LineBreak is a <br> inside text on the Web (decision 016)', () => {
  const html = renderToStaticMarkup(
    <Paragraph>
      one
      <LineBreak />
      two
    </Paragraph>,
  )
  assert.equal(html, '<p>one<br/>two</p>')
})
