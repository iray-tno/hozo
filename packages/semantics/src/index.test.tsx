import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  Address,
  Article,
  Aside,
  Description,
  Details,
  Fieldset,
  Figcaption,
  Figure,
  Footer,
  Header,
  Legend,
  List,
  ListItem,
  Main,
  Nav,
  Search,
  Section,
  Summary,
  TableCell,
  TableRow,
  Term,
  TermList,
  Time,
} from './index.tsx'

test('semantic landmark and document structure primitives render HTML5 elements', () => {
  const html = renderToStaticMarkup(
    <div>
      <Header>
        <Nav accessibilityLabel="Primary Navigation">Nav</Nav>
      </Header>
      <Main>
        <Section>
          <Article>
            <Time dateTime="2026-09-02">September 2, 2026</Time>
            <Figure>
              <Figcaption>Figure Caption</Figcaption>
            </Figure>
          </Article>
        </Section>
        <Aside>
          <Search>Search form</Search>
        </Aside>
      </Main>
      <Footer>
        <Address>support@hozo.dev</Address>
      </Footer>
    </div>,
  )

  assert.ok(html.includes('<header class="hozo-view">'), 'Header rendered as header')
  assert.ok(
    html.includes('<nav class="hozo-view" aria-label="Primary Navigation">'),
    'Nav rendered as nav with aria-label',
  )
  assert.ok(html.includes('<main class="hozo-view">'), 'Main rendered as main')
  assert.ok(html.includes('<section class="hozo-view">'), 'Section rendered as section')
  assert.ok(html.includes('<article class="hozo-view">'), 'Article rendered as article')
  assert.ok(
    html.includes('<time dateTime="2026-09-02">September 2, 2026</time>'),
    'Time rendered with dateTime',
  )
  assert.ok(html.includes('<figure class="hozo-view">'), 'Figure rendered as figure')
  assert.ok(
    html.includes('<figcaption>Figure Caption</figcaption>'),
    'Figcaption rendered as figcaption',
  )
  assert.ok(html.includes('<aside class="hozo-view">'), 'Aside rendered as aside')
  assert.ok(
    html.includes('<search class="hozo-view">Search form</search>'),
    'Search rendered as search',
  )
  assert.ok(html.includes('<footer class="hozo-view">'), 'Footer rendered as footer')
  assert.ok(
    html.includes('<address class="hozo-view">support@hozo.dev</address>'),
    'Address rendered as address',
  )
})

test('structural form, disclosure, and term list primitives render HTML5 elements', () => {
  const html = renderToStaticMarkup(
    <div>
      <Fieldset accessibilityLabel="Contact Options">
        <Legend>Contact Options</Legend>
      </Fieldset>
      <Details open>
        <Summary>More Information</Summary>
        <div>Detailed content</div>
      </Details>
      <TermList>
        <Term>Hozo</Term>
        <Description>A universal UI compiler</Description>
        <TermList.Term>License</TermList.Term>
        <TermList.Description>MIT</TermList.Description>
      </TermList>
      <List ordered accessibilityLabel="Steps">
        <ListItem>First</ListItem>
        <ListItem>Second</ListItem>
      </List>
    </div>,
  )

  assert.ok(
    html.includes('<fieldset class="hozo-view" aria-label="Contact Options">'),
    'Fieldset rendered as fieldset',
  )
  assert.ok(html.includes('<legend>Contact Options</legend>'), 'Legend rendered as legend')
  assert.ok(html.includes('<details open="">'), 'Details rendered as details with open')
  assert.ok(html.includes('<summary>More Information</summary>'), 'Summary rendered as summary')
  assert.ok(html.includes('<dl class="hozo-view">'), 'TermList rendered as dl')
  assert.ok(html.includes('<dt>Hozo</dt>'), 'Term rendered as dt')
  assert.ok(
    html.includes('<dd class="hozo-view">A universal UI compiler</dd>'),
    'Description rendered as dd',
  )
  assert.ok(html.includes('<dt>License</dt>'), 'TermList.Term rendered as dt')
  assert.ok(html.includes('<dd class="hozo-view">MIT</dd>'), 'TermList.Description rendered as dd')
  assert.ok(
    html.includes('<ol class="hozo-view" aria-label="Steps">'),
    'ordered List rendered as ol',
  )
  assert.ok(html.includes('<li class="hozo-view">First</li>'), 'ListItem rendered as li')
})

test('fallback boxes share one SSR stylesheet without overriding authored styles', () => {
  const html = renderToStaticMarkup(
    <Main>
      <Nav className="flex-row shrink" style={{ flexShrink: 2 }}>
        Navigation
      </Nav>
      <Section className="hozo-view custom">
        <Article />
      </Section>
    </Main>,
  )
  assert.equal((html.match(/data-href="hozo-view-base"/g) ?? []).length, 1)
  assert.ok(
    html.indexOf('<style') < html.indexOf('<main'),
    'resource is hoisted, not a landmark child',
  )
  assert.match(html, /class="hozo-view flex-row shrink" style="flex-shrink:2"/)
  assert.match(html, /class="hozo-view custom"/)
  assert.doesNotMatch(html, /hozo-view hozo-view/)
  assert.match(html, /@layer base/)
  assert.match(html, /flex-direction:column|flex-direction: column/)
})

// #2498: what the compiler already writes through, the uncompiled
// components write too, and TypeScript accepts it.
test('semantic primitives write data-* attributes to the element', () => {
  const html = renderToStaticMarkup(
    <List>
      <ListItem data-status="ok" data-snapshot-id={7}>
        i
      </ListItem>
      <Section data-state="open">s</Section>
    </List>,
  )
  assert.match(html, /<li [^>]*data-status="ok"/)
  assert.match(html, /<li [^>]*data-snapshot-id="7"/)
  assert.match(html, /<section [^>]*data-state="open"/)
})

// #2500: a sortable row's `setNodeRef`, or a roving-focus list's item refs,
// need the element itself. The compiled `<li>` already carried the ref; the
// uncompiled component hands it to the element it renders.
test('semantic primitives hand their ref to the element they render', () => {
  const ref = (_node: HTMLElement | null) => {}
  // The element itself, under any fragment the component wraps it in.
  const refsIn = (node: unknown): unknown[] => {
    if (Array.isArray(node)) return node.flatMap(refsIn)
    if (!node || typeof node !== 'object' || !('props' in node)) return []
    const props = (node as ReactElement<{ ref?: unknown; children?: unknown }>).props
    return [...(props.ref ? [props.ref] : []), ...refsIn(props.children)]
  }
  for (const Component of [ListItem, Section, Article, Nav]) {
    assert.deepEqual(refsIn(Component({ ref, children: 'x' })), [ref], Component.name)
  }
})

// #2500: a row press is a click on the `<li>` -- no role, no tab stop --
// and a click on a control in the row is left to that control.
test('ListItem onPress is a click on the li that skips the controls inside it', () => {
  let pressed = 0
  const element = ListItem({
    onPress: () => {
      pressed += 1
    },
    children: 'row',
  }) as ReactElement<{ children: unknown[] }>
  const html = renderToStaticMarkup(element)
  assert.doesNotMatch(html, /role=|tabindex=/i)

  // The `<li>` under the fragment that brings the base rule.
  const li = element.props.children.find(
    (child) => (child as ReactElement | null)?.type === 'li',
  ) as ReactElement<{ onClick?: (event: unknown) => void }>
  const { onClick } = li.props
  assert.ok(onClick)
  const row = { closest: () => null, contains: () => true }
  const global = globalThis as { Element?: unknown }
  const saved = global.Element
  // Any object stands for an element here; the stand-ins carry `closest`.
  global.Element = Object
  try {
    onClick({ target: row, currentTarget: row })
    const button = { closest: () => button, contains: () => false }
    onClick({ target: button, currentTarget: row })
  } finally {
    global.Element = saved
  }
  assert.equal(pressed, 1)
})

// #2681: TableRow takes ListItem's row press, and both it and TableCell
// write their test id and data attributes.
test('TableRow onPress is a click on the tr that skips the controls inside it', () => {
  let pressed = 0
  const row = TableRow({
    onPress: () => {
      pressed += 1
    },
    testID: 'row',
    'data-key': 'PATH',
    children: TableCell({ testID: 'cell', 'data-column': 'name', children: 'PATH' }),
  }) as ReactElement<{ onClick?: (event: unknown) => void }>
  const html = renderToStaticMarkup(
    <table>
      <tbody>{row}</tbody>
    </table>,
  )
  assert.match(html, /<tr data-testid="row" data-key="PATH">/)
  assert.match(html, /<td data-testid="cell" data-column="name">PATH<\/td>/)
  assert.doesNotMatch(html, /role=|tabindex=/i)

  const { onClick } = row.props
  assert.ok(onClick)
  const tr = { closest: () => null, contains: () => true }
  const global = globalThis as { Element?: unknown }
  const saved = global.Element
  global.Element = Object
  try {
    onClick({ target: tr, currentTarget: tr })
    const checkbox = { closest: () => checkbox, contains: () => false }
    onClick({ target: checkbox, currentTarget: tr })
  } finally {
    global.Element = saved
  }
  assert.equal(pressed, 1)
})

test('a container hears focus enter and leave it, not move inside it (#2686)', () => {
  const heard: boolean[] = []
  const element = Fieldset({
    onFocusWithinChange: (focused) => heard.push(focused),
    children: 'fields',
  }) as ReactElement<{ children: unknown[] }>
  const fieldset = element.props.children.find(
    (child) => (child as ReactElement | null)?.type === 'fieldset',
  ) as ReactElement<{
    onFocus?: (event: unknown) => void
    onBlur?: (event: unknown) => void
  }>
  const inside = {}
  const box = { contains: (node: unknown) => node === inside }
  fieldset.props.onFocus?.({ currentTarget: box, relatedTarget: null })
  fieldset.props.onBlur?.({ currentTarget: box, relatedTarget: inside })
  fieldset.props.onBlur?.({ currentTarget: box, relatedTarget: null })
  assert.deepEqual(heard, [true, false])
  assert.doesNotMatch(renderToStaticMarkup(element), /focuswithin/i)
})

test('a container can be inert (#2783)', () => {
  assert.match(renderToStaticMarkup(<Section inert>a</Section>), /<section[^>]* inert=""/)
  assert.doesNotMatch(renderToStaticMarkup(<Section inert={false}>a</Section>), /inert/)
})
