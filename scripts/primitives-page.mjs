// What the documentation site says about each primitive.
//
// `docs/primitives.md` prints the doc comments in `hozo_ir`, which are written
// for people who work on the compiler. Somebody choosing a primitive needs
// other words, so the site's page has its own, here. The Web and React Native
// columns are still what the compiler wrote, passed in by
// `primitives-reference.mjs`.
//
// A primitive in no group, or a name here that is no longer a primitive, stops
// the generator.

/** The groups in reading order: a title, a sentence, and what each one is for. */
export const PRIMITIVE_GROUPS = [
  {
    title: 'Boxes and text',
    intro: 'What most screens are made of.',
    primitives: {
      View: 'A box. Its children stack in a column, on both platforms.',
      Text: 'A run of text, inside a sentence or on its own.',
      Heading: 'A heading. `level` is 1 to 6.',
      Paragraph: 'A paragraph.',
      ScrollView: 'A box that scrolls, down by default and sideways with `horizontal`.',
      Image: 'A picture. Describe it with `alt`.',
      Separator: 'A line between two parts of the content.',
    },
  },
  {
    title: 'Controls',
    intro:
      'Things people press or type in. Each one needs a name: its text, or `accessibilityLabel`.',
    primitives: {
      Button: 'Does something when pressed.',
      Link: 'Goes somewhere: a page, a screen or another app.',
      TextInput: 'A text field.',
      Pressable:
        'A box that can be pressed, for a control you build yourself. Give it a `role`. Use `Button` when a button is what you want.',
      Details: 'A section that opens and closes. Its first child is a `Summary`.',
      Summary: 'The part of a `Details` that is always shown, and is pressed to open it.',
      Fieldset: 'A group of related fields.',
      Legend: 'The name of a `Fieldset`.',
    },
  },
  {
    title: 'Parts of a page',
    intro:
      'Boxes with a meaning. On the Web, a screen reader can list most of them and jump from one to the next.',
    primitives: {
      Main: 'The main content. Use one per page.',
      Header: 'The top of the page: a logo, a title, a menu.',
      Footer: 'The bottom of the page: contacts, legal links.',
      Nav: 'A group of links for getting around.',
      Aside: 'Content beside the main content, such as a sidebar.',
      Search: 'The search field and its controls.',
      Section: 'A part of the content with its own heading.',
      Article: 'Content that makes sense by itself, such as a post or a comment.',
      Figure: 'A picture, chart or code sample, together with its caption.',
      Figcaption: 'The caption of a `Figure`.',
      Address: 'Contact details.',
    },
  },
  {
    title: 'Lists',
    intro: 'Use these rather than a stack of boxes, so that a screen reader knows it is a list.',
    primitives: {
      List: 'A short list. `ordered` numbers it.',
      ListItem: 'One item of a `List`.',
      FlatList:
        'A list drawn from `data`, for a long one: only the rows near the screen are drawn.',
      RefreshControl: 'Pull down to refresh, for a `ScrollView` or a `FlatList`.',
      TermList: 'A list of terms and their descriptions, or of names and values.',
      Term: 'The term in a `TermList`.',
      Description: 'The description in a `TermList`.',
    },
  },
  {
    title: 'Tables',
    intro:
      'The columns line up on React Native too, and a screen reader hears a cell with the name of its column.',
    primitives: {
      Table: 'A table of data.',
      TableCaption: "The table's name.",
      TableHeader: 'The rows at the top that name the columns.',
      TableBody: 'The rows of data.',
      TableFooter: 'The rows at the bottom, such as a total.',
      TableRow: 'One row.',
      TableHead: 'A cell that names its column.',
      TableCell: 'A cell of data.',
    },
  },
  {
    title: 'Words inside a sentence',
    intro: 'Use the one that says what you mean, and change how it looks with a class.',
    primitives: {
      Strong: 'Important text.',
      Emphasis: 'Text you would stress when reading aloud.',
      Mark: 'Text to point out, such as a search match.',
      Small: 'Small print.',
      Underline: 'Underlined text.',
      Strikethrough: 'Text that is no longer right, such as an old price.',
      Sub: 'Text below the line, as in H₂O.',
      Sup: 'Text above the line, as in x².',
      Code: 'A piece of code in a sentence.',
      Preformatted: 'A block of code. Spaces and line breaks stay as you wrote them.',
      Time: 'A date or a time. `dateTime` holds it in a form a program can read.',
      NoBreak: 'Words that must stay on one line.',
      Ruby: 'Text with its reading above it, such as kanji with furigana.',
      RubyText: 'The reading inside a `Ruby`.',
    },
  },
  {
    title: 'Progress and loading',
    primitives: {
      Progress: 'How far a task has got.',
      Meter: 'How full or how strong something is, such as a disk or a password.',
      Skeleton:
        'Holds the place of content that is still loading. A screen reader skips it, and it stops moving when the person asked for less motion.',
    },
  },
  {
    title: 'Ready-made behaviour, your styles',
    intro:
      'Whole controls with the keyboard and the screen reader handled, and no look of their own. The classes for their parts are in [Patterns and form](../patterns-and-form/). For the same things already styled, see [Components](../../components/).',
    primitives: {
      Dialog: 'A window over the page that has to be answered or closed.',
      Menu: 'A button that opens a list of actions.',
      Listbox: 'A list to choose from.',
      Combobox: 'A text field that filters a list to choose from.',
      CommandPalette: 'A searchable list of commands, over the page.',
      ColorPicker: 'A colour, from swatches, sliders or its hex code.',
      OtpInput: 'A one-time code, one box per digit.',
      Pagination: 'Page numbers, with previous and next.',
      Breadcrumb: 'The path to this page, as links.',
      Stepper: 'The steps of a process, and which one this is.',
      Avatar: "A person's picture, or their initials when there is none.",
      Badge: 'A short label or a count.',
      Chip: 'A small label that can be switched on, removed, or both.',
    },
  },
  {
    title: 'Drawing',
    intro: 'From `@hozo/svg`. See [SVG](../../graphics-and-media/svg/).',
    primitives: {
      Svg: 'A drawing. Its shapes are `Svg.Rect`, `Svg.Path` and so on.',
    },
  },
  {
    title: 'For code that comes from React Native',
    intro:
      'From `@hozo/rn-compat`, so that an existing React Native app runs on the Web. In new code, use the ones above.',
    primitives: {
      ActivityIndicator: 'A spinner.',
      AnimatedView: "`Animated.View`, for React Native's `Animated`.",
      Modal: 'A layer over the whole screen. In new code, use `Dialog`.',
      TouchableOpacity: 'A pressable that fades while pressed. In new code, use `Pressable`.',
      TouchableWithoutFeedback:
        'Makes its one child pressable, with no box of its own. In new code, use `Pressable`.',
    },
  },
]

const OWN = 'a Hozo component'

/** What is wrong with the groups, as sentences. Empty when nothing is. */
export function groupProblems(names) {
  const grouped = PRIMITIVE_GROUPS.flatMap((group) => Object.keys(group.primitives))
  const twice = grouped.filter((name, at) => grouped.indexOf(name) !== at)
  const missing = names.filter((name) => !grouped.includes(name))
  const stale = grouped.filter((name) => !names.includes(name))
  return [
    [missing, 'say what it is for, in one of the groups in scripts/primitives-page.mjs'],
    [stale, 'not a primitive any more, so take it out of scripts/primitives-page.mjs'],
    [twice, 'in two groups in scripts/primitives-page.mjs'],
  ]
    .filter(([found]) => found.length > 0)
    .map(([found, what]) => `${found.join(', ')}: ${what}`)
}

/**
 * The element a lowering starts with, and its role when it has one.
 *
 * Only that. The classes and handlers around it are the snippet's, and a
 * component of Hozo's own is named by a word: `HozoTableSection` is not a name
 * anybody writes.
 */
export function shortTag(tag) {
  const name = /^<([\w.]+)/.exec(tag ?? '')?.[1]
  if (!name) return '—'
  if (name.startsWith('Hozo')) return OWN
  const role = /\s(?:accessibilityRole|role)="(\w+)"/.exec(tag)?.[1]
  return `\`<${name}>\`${role ? `, role \`${role}\`` : ''}`
}

/** The body of the site's page. `rows` is `{ name, web, native }` per primitive. */
export function primitivesPage(rows) {
  const row = new Map(rows.map((entry) => [entry.name, entry]))
  return [
    `Hozo compiles these ${rows.length} primitives to plain HTML on the Web and to React Native's own components on iOS and Android, or to a small component of Hozo's where the platform has none.`,
    '',
    'Choose one by what the content **is**, not by how it looks. The Web and React Native',
    'columns show what each becomes. HTML elements carry their role already; React Native has',
    'no such elements, so Hozo adds the role there where it has one.',
    '',
    'Import them from `@hozo/core`, unless a section names another package.',
    '',
    ...PRIMITIVE_GROUPS.flatMap((group) => {
      const entries = Object.entries(group.primitives).map(([name, purpose]) => {
        const { web, native } = row.get(name)
        return { name, purpose, becomes: [shortTag(web), shortTag(native)] }
      })
      // Two columns that say "a Hozo component" on every row say nothing.
      const plain = entries.some(({ becomes }) => becomes.some((what) => what !== OWN))
      const line = (cells) => `| ${cells.join(' | ')} |`
      return [
        `## ${group.title}`,
        '',
        ...(group.intro ? [group.intro, ''] : []),
        line(['Primitive', 'What it is for', ...(plain ? ['Web', 'React Native'] : [])]),
        line(Array(plain ? 4 : 2).fill('---')),
        ...entries.map(({ name, purpose, becomes }) =>
          line([`\`${name}\``, purpose, ...(plain ? becomes : [])]),
        ),
        '',
      ]
    }),
    '## The full output',
    '',
    'To see everything the compiler writes for your own code, use the',
    '[playground](../../../repl/) or run `npx @hozo/cli show`. The',
    '[contributor reference](https://github.com/iray-tno/hozo/blob/main/docs/primitives.md)',
    'lists the full output for one example of each primitive, and the tests that hold it.',
    '',
  ].join('\n')
}
