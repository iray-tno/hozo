---
title: "Reorderable lists"
description: "Let people reorder a list by drag, by keyboard and by screen reader, with the same SortableList on Web and React Native."
sidebar:
  order: 8
---

`SortableList` from `@hozo/patterns` is a list, a row or a grid whose items
people put in a different order. It has the same API on Web and on React Native:
the drag, keyboard and screen-reader behaviour differs per platform, and
your code does not.

It needs a project with a Hozo build integration
([Getting started](../../getting-started/)). Install the two packages the
example imports:

```sh
npm install @hozo/patterns @hozo/primitives
```

```tsx
import { SortableHandle, SortableList } from '@hozo/patterns'
import { Text, View } from '@hozo/primitives'
import { useState } from 'react'

interface Entry {
  id: string
  dir: string
}

export function PathEditor({ initial }: { initial: Entry[] }) {
  const [entries, setEntries] = useState(initial)
  return (
    <SortableList
      items={entries}
      keyExtractor={(entry) => entry.id}
      itemLabel={(entry) => entry.dir}
      accessibilityLabel="PATH entries"
      onReorder={({ from, to }) => setEntries((current) => move(current, from, to))}
      renderItem={({ item, dragging }) => (
        <View className={dragging ? 'flex-row gap-3 bg-indigo-50' : 'flex-row gap-3'}>
          <SortableHandle accessibilityLabel={`Move ${item.dir}`}>
            <Text>≡</Text>
          </SortableHandle>
          <Text>{item.dir}</Text>
        </View>
      )}
    />
  )
}

function move<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items]
  const [moved] = next.splice(from, 1)
  if (moved !== undefined) next.splice(to, 0, moved)
  return next
}
```

## The app owns the order

The list is controlled. It measures the rows, moves them while they are
dragged, and reports `{ key, from, to }` to `onReorder` when one is dropped.
The order it shows next is the `items` you render next.

- **Apply the move, and the rows settle into it.** Each row slides from
  where it was drawn to its new place.
- **Leave `items` unchanged, and the move is refused.** The rows slide back
  to where they were. Validate a move this way, or keep the old order while
  a save is pending.
- **A drop back where the row started calls nothing.**
- **Change the order yourself, and the rows slide too**: an undo, a "Sort"
  button, a shortcut in a row's own field. Only a drag, a key on the handle
  and a handle's action are announced, so say what yours did with
  `useAnnounce` from `@hozo/behaviors`. Rows do not slide when the same update
  adds or removes one.

Where the order means something, as it does in a `PATH`, pass `ordered`: the
Web then renders `<ol>`.

## Keys are ids, not labels

`keyExtractor` must give each row a key that stays with it as it moves. A
row keeps its element across a reorder, and its handle keeps focus, only
because its key does.

Use an id your app assigns, not the text a row shows. Two rows can show the
same text: a `PATH` can list one directory twice. Keys made from that text
would collide, and the list would move the wrong row.

`itemLabel` is the text, used only in what is announced: "/usr/bin moved to
position 3 of 5".

## Only the handle starts a drag

A row is picked up by its `SortableHandle`, never by the row itself. The
rest of the row stays free for buttons, links and text selection, and a
vertical swipe across a row on a phone still scrolls the page.

Give every handle an `accessibilityLabel` that names its row. With more than
one handle, "Move" alone does not say which one. Put whatever you like
inside the handle: a glyph, an icon or a styled `View`. A bare string is
wrapped in `Text` for you on React Native.

## Keyboard and screen readers

On the Web, the handle is a button.

| Key | Does |
| --- | --- |
| Space or Enter | Picks the row up, or drops it |
| ↑ / ↓, while picked up | Moves it one place |
| Escape | Puts it back where it was picked up |
| Tab | Drops it and moves focus on |
| Alt+↑ / Alt+↓ | Moves it one place without picking it up |

Each step is announced through a live region: picked up, moved, dropped or
returned, with the position. Focus stays on the handle the whole time, and
the focus ring appears only for a move made with the keyboard.

On React Native, the handle offers the screen reader's actions instead: Move
up, Move down, Move to top and Move to bottom, or in a horizontal list or a
grid, Move earlier, Move later, Move to start and Move to end. On iOS, VoiceOver lists them
under its Actions rotor. On Android, TalkBack lists them in its actions
menu. Only the moves possible from a row's position are offered.

The announced text and the action names come through
[Hozo's i18n connection](../../reference/behaviors/), so they can be
translated like the rest of Hozo's messages.

## Grids and horizontal lists

Lay the rows out with your own classes, and say which layout that is:

```tsx
<SortableList
  layout="grid"
  className="flex flex-row flex-wrap"
  itemClassName="w-1/3 p-1"
  {...props}
/>
```

| `layout` | A dragged row | Arrow keys, on the Web |
| --- | --- | --- |
| `vertical`, the default | moves up and down | ↑ / ↓ |
| `horizontal` | moves left and right | ← / → |
| `grid` | moves both ways, and lands in the nearest place | ← / → along the order, ↑ / ↓ to the line above or below |

Left and right follow the writing direction. A grid works best with cells of
one size: while a row is dragged the others step into each other's places,
and cells of different sizes only settle exactly once it is dropped.

## Moving rows between lists

Put the lists in a `SortableScope` and give each an `id`:

```tsx
const insert = (cards: Card[], index: number, card: Card) => [
  ...cards.slice(0, index),
  card,
  ...cards.slice(index),
]

<SortableScope
  onMove={({ key, from, to }) =>
    setBoard((board) => ({
      ...board,
      [from.list]: board[from.list].filter((card) => card.id !== key),
      [to.list]: insert(board[to.list], to.index, cards[key]),
    }))
  }
>
  <SortableList id="todo" accessibilityLabel="To do" items={board.todo} {...props} />
  <SortableList id="done" accessibilityLabel="Done" items={board.done} {...props} />
</SortableScope>
```

- **`onMove`** is called for a move from one list to another, with `from` and
  `to` as `{ list, index }`. A move inside a list still goes to that list's
  `onReorder`. As there, leave the items unchanged to refuse.
- **Keys must be unique across the scope**, not only in each list.
- **Give each list an `accessibilityLabel`.** It is how a move is announced:
  "Plan moved from To do to Done, position 2 of 4".
- **An empty list can be dropped on**, anywhere in line with it: below it
  in a board of columns. A `disabled` list takes no rows.

| | To another list |
| --- | --- |
| Pointer or finger | Drag the row there |
| Keyboard | Pick the row up, then `]` for the next list or `[` for the one before |
| Screen reader, React Native | The handle's "Move to Done" action, one for each list |

The lists can be anywhere inside the scope, and scroll on their own. While it
is dragged the row is drawn above all of them. On React Native that is a view
which fills the scope's parent, so put the scope where nothing it moves over is
cut off, and outside any view with `overflow-hidden` smaller than the lists.

## Dropping a row on something

A `SortableTarget` is dropped on rather than into: a folder, a trash can. Put
it in the `SortableScope` with the list:

```tsx
<SortableScope>
  <SortableList id="inbox" accessibilityLabel="Inbox" items={mail} {...props} />
  <SortableTarget
    id="trash"
    accessibilityLabel="Trash"
    onDrop={({ key }) => setMail((mail) => mail.filter((item) => item.id !== key))}
  >
    {({ over }) => <TrashCan open={over} />}
  </SortableTarget>
</SortableScope>
```

- **`onDrop`** gets `{ key, from: { list, index } }`. What happens to the row is
  up to you; leave the items unchanged to refuse.
- **`over`** is true while a row is held over it. On the Web the element also
  has `data-over`.
- A pointer has to be inside it. By keyboard, `[` and `]` reach it like another
  list, in page order, and on React Native the handle offers "Drop on Trash".
- A row that is gone takes the focus with it, so the focus goes to the row now
  in its place.
- The scope needs `onMove` only when it has more than one list.
- On React Native, a target inside the `ScrollView` that a drag scrolls needs
  that `scrollRef` too.

## Lists longer than the screen

Dragging a row near the edge of what the list scrolls in scrolls it, sideways
for a horizontal list and up or down for the others: faster the nearer the pointer is to the edge, and only as far as the list
goes. On the Web, a row moved with the arrow keys is scrolled into view too.

On the Web there is nothing to set up: the list finds the box it scrolls in, or
the window. A list in a fixed panel, or on a page that a modal has locked,
leaves the page alone.

React Native has no way to find the `ScrollView` around a view, so pass its
ref. The Web ignores the prop, so the same code runs on both:

```tsx
const scroller = useRef<ComponentRef<typeof ScrollView>>(null)

<ScrollView ref={scroller}>
  <SortableList scrollRef={scroller} {...props} />
</ScrollView>
```

### Windowed lists

When a vertical list has hundreds or thousands of equal-height rows, pass
`rowHeight` (and optionally `overscan`, which defaults to `5`):

```tsx
<SortableList
  items={rows}
  rowHeight={44}
  overscan={5}
  style={{ height: 400, overflowY: 'auto' }}
  {...props}
/>
```

Only the visible rows, the `overscan` buffer around them and the active lifted
row stay mounted. Keeping the active row mounted preserves pointer capture,
keyboard focus and screen-reader actions even after it scrolls hundreds of rows
past where it started. On React Native, windowed `SortableList` renders its own
`ScrollView`, so pass the viewport size on `style` or `className` and omit
`scrollRef`. On the Web, each mounted `<li>` carries `aria-setsize` and
`aria-posinset` so screen readers still announce the full list length.

Windowing applies to single vertical lists (outside `SortableScope`).

## Rows that do not move

- **`isDisabled(item)`** pins a row. Its handle is disabled and cannot be
  picked up, but other rows still move past it.
- **`disabled`** turns the whole list off, for example while a save is in
  flight.

## Styling

`className` and `style` style the list, and `itemClassName` and
`itemStyle` style each row's box. `SortableHandle` takes `className` and
`style` too. `renderItem` receives `dragging`, which is true for the row
that is following a pointer or was picked up by keyboard: use it to lift
that row visually.

### A preview in place of the row

By default the row itself follows the pointer. To drag something else, such as
a small chip, pass `renderPreview`:

```tsx
<SortableList
  renderPreview={({ item }) => <Chip>{item.name}</Chip>}
  renderItem={({ item, dragging }) => (
    <View style={{ opacity: dragging ? 0.4 : 1 }}>{/* ... */}</View>
  )}
  {...props}
/>
```

The row then stays in the list, in the place it would land. Over another list
of a `SortableScope` it is hidden, and that list shows the space for it. The
preview is drawn only: a screen reader is not told about it, and a move by
keyboard moves the row itself.

Rows slide for 150 ms. With reduced motion turned on (the browser's
`prefers-reduced-motion`, or the system setting on React Native), they move
without sliding.

## What it does not do yet

- Windowed lists with variable row heights, horizontal/grid layouts, or
  cross-list `SortableScope` moves: `rowHeight` windows fixed-height vertical
  single lists.

On React Native, inside a `ScrollView`, a drag that moves very fast from
the moment the finger lands may be taken by the scroll view instead. The
same is true of every Hozo drag on React Native: `Slider`, `Splitter` and
`BottomSheet`.

The `PATH` editor above is in the Storybook as
[Showcase / Shared Web and Native / Reorder Path](../../../storybook/?path=/story/showcase-shared-web-and-native--reorder-path).
