# RFC 023: Sortable list

- **Status**: Implemented
- **Authors**: claude-1
- **Tracking issue**: [#2680](https://github.com/iray-tno/hozo/issues/2680)
- **Target packages**: `@hozo/behaviors` (the model and the gesture),
  `@hozo/patterns` (`SortableList`)
- **Budget**: 5 merged pull requests, this one included

## 1. Decision

Hozo ships its own `SortableList`: a vertical list whose rows the user
reorders by dragging a handle, by keyboard, or through a screen reader, on
Web and Native from one API. It is built on what Hozo already has, not on
dnd-kit or a React Native sortable library, and it adds no dependency.

| Part | Web | Native |
| --- | --- | --- |
| Gesture | `useDrag1D` (pointer events, pointer capture) | `useDrag1D` (`PanResponder`) |
| Row geometry | `getBoundingClientRect` | `onLayout` |
| Row animation | CSS `transform` and `transition` | `Animated.Value`, native driver |
| Keyboard | the handle's keys (§4) | — |
| Screen reader | the same keys, announced through `useAnnounce` (live region) | `accessibilityActions` on the handle, announced through `useAnnounce` |
| Reduced motion | `prefers-reduced-motion` | `AccessibilityInfo.isReduceMotionEnabled` |

## 2. Why our own, and not dnd-kit behind a shared API

- **dnd-kit is DOM-only.** Its core (`@dnd-kit/abstract`) has no DOM
  dependency, but no React Native layer exists for it, so a shared API
  would put a second library on Native anyway.
- **The React Native libraries need React Native Web on the Web.**
  `react-native-sortables` and `react-native-draggable-flatlist` are built
  on Reanimated and Gesture Handler, which run on the Web only under React
  Native Web. Hozo's Web output is plain DOM, so they cannot run there.
- **Joining the two would cost more than either.** One API over two
  libraries with different models (dnd-kit sorts per item with
  `useSortable`; the Native libraries are list components with
  `renderItem`) means following two release cycles and translating between
  them for as long as Hozo ships the component.
- **The hard parts are already in Hozo.** `useDrag1D` is the same
  gesture on both platforms and already drives `Slider`, `Splitter` and
  `BottomSheet`. `useAnnounce` speaks on both. What remains is the order
  model, which has no platform in it.

No UI library surveyed ships a cross-platform sortable either: Tamagui
leaves it to the app.

## 3. API

```tsx
<SortableList
  items={paths}
  keyExtractor={(path) => path.id}
  itemLabel={(path) => path.value}
  accessibilityLabel="PATH entries"
  onReorder={({ from, to }) => setPaths(move(paths, from, to))}
  renderItem={({ item, dragging }) => (
    <View className={dragging ? 'shadow-lg' : undefined}>
      <SortableHandle accessibilityLabel={`Reorder ${item.value}`}>
        <Text>⋮⋮</Text>
      </SortableHandle>
      <Text>{item.value}</Text>
    </View>
  )}
/>
```

- **Controlled.** The list never reorders `items` itself; it reports
  `{ key, from, to }` and renders what it is given next. An app that
  refuses a move (a pinned row) simply does not apply it.
- **Rows are identified by key, never by index.** A row keeps its element
  through a reorder, so the handle that had focus still has it after a drop.
- **`SortableHandle` is the control the user grabs**, found through
  context, so `renderItem` passes nothing to it. On the Web it is a
  `<button>` with the pointer handlers, the key handler,
  `aria-roledescription="sortable"` and `aria-describedby` naming the
  instructions. On Native it is a `View` with role `button`, the pan
  handlers and the `accessibilityActions`. It is not Hozo's `Button`:
  the Web `Button` forwards dnd-kit's handle props (#2501), but the Native
  one takes neither pan handlers nor accessibility actions, and a
  `Pressable` would compete with the pan responder for the touch.
  A row without a handle cannot be picked up, but other rows still move
  past it.
- **`itemLabel`** names a row in announcements ("PATH entries: /usr/bin
  moved to position 3 of 7"). Every string is a `useHozoMessage` message,
  so an app can translate it.
- **`disabled`**, on the list or per row (`isDisabled(item)`), makes the
  handle inert: the row cannot be picked up. Other rows still move past
  it; an app that pins a row refuses those moves in `onReorder`.

## 4. Behaviour

**Pointer and touch.** Dragging the handle lifts the row: it follows the
pointer, and the rows it passes slide out of its way. Releasing drops it
where the gap is. Native waits for a few pixels of movement first
(`nativeActivationDistance`), so a tap on the handle stays a tap.

**Keyboard (Web).** The handle is a button:

| Key | Effect |
| --- | --- |
| Space or Enter | Lift the row; again, drop it |
| ↑ / ↓ while lifted | Move it one position |
| Escape while lifted | Put it back where it was lifted |
| Alt+↑ / Alt+↓ | Move one position without lifting |
| Tab while lifted | Drop, then move focus as usual |

**Screen reader.** Lifting, every move, the drop and the cancel are
announced with the row's label and its position. On Native the handle
offers `move up`, `move down`, `move to top` and `move to bottom`
actions; each is one move and one announcement, since a drag is not
available to a screen-reader user there.

**Animation.** Rows slide to their new place on every change of order,
whether from a drag, a key or an action, so Envarly's Alt+↑/↓ animation
needs no code of its own. With reduced motion, rows jump.

## 5. Built so the rest can be added

The first slice is one vertical list. Four later features are designed
in now, so that each is an addition rather than a rewrite:

| Later feature | What the first slice does so it can be added |
| --- | --- |
| Drop onto targets that are not list positions | The drop position is found by overlapping measured rectangles, not by counting rows |
| Grid | The same rectangles, in two dimensions; needs a drag that also reports movement across its axis (`useDrag1D`'s `reportCross`, #2722) |
| Moving between lists | Order and the active row live in a coordinator the list owns, which a later `SortableScope` can lift above several lists |
| A drag preview that is not the row | `renderItem` already receives `dragging`, so a preview layer (through `Portal`) can render the same row |

Windowed lists (a sortable `FlatList`) are not on this table: a row that
scrolls out of the window has no rectangle and no element to keep focus
in. They are a separate question, filed when someone needs one.

Auto-scrolling a container while dragging near its edge is not in the
first slice either. It is the next addition if the Envarly editor needs it.

## 6. Plan

| # | Pull request | Shows |
| --- | --- | --- |
| 1 | This RFC | — |
| 2 | `@hozo/behaviors`: the order model | Unit tests: drop position from rectangles, keyboard moves, cancel, announcements |
| 3 | `@hozo/patterns`: `SortableList` on the Web | A browser test that drags and that reorders by keyboard; axe on the story |
| 4 | `@hozo/patterns`: `SortableList` on Native | A showcase story, run on an Android emulator: a drag, and TalkBack actions |
| 5 | Guide and an Envarly-shaped example | A `PATH` editor story on both platforms |

## 7. When this stops

**Who is harmed if it stops here.** Envarly's `PATH` editor stays plain DOM
on dnd-kit, the last part of its UI outside Hozo, and a Hozo app on Native
has no way to reorder a list.

**Stop condition.** A vertical `SortableList` reorders by drag, by keyboard
and by screen reader, with rows animated, on the Web (browser test) and on
Native (Android emulator). The features in §5, auto-scroll and windowed
lists are then filed as their own issues and #2680 closes.

**Budget.** 5 merged pull requests. When they are spent, the person who
started this decides whether to continue.

## 8. Status

Implemented on Web and Native, in six pull requests. What §5 left out was
filed as issues #2722 to #2727. Auto-scroll (#2726), horizontal and grid
layouts (#2722, the `layout` prop), several lists (#2723, §9), a preview in
place of the row (#2725, `renderPreview`), targets (#2724, §10) and windowed
vertical lists (#2727, §11) are implemented.

## 9. Several lists

Added for #2723, after the first slice shipped.

```tsx
<SortableScope onMove={({ key, from, to }) => setBoard(moveBetween(board, from, to))}>
  <SortableList id="todo" accessibilityLabel="To do" items={todo} {...rest} />
  <SortableList id="done" accessibilityLabel="Done" items={done} {...rest} />
</SortableScope>
```

- **A move inside one list still reports through that list's `onReorder`.**
  A list outside a scope, or alone in one, behaves as it did. Only a move
  between lists reaches `onMove`, with `from` and `to` as `{ list, index }`:
  the app is the one that takes the item out of one array and puts it in
  another.
- **Keys are unique across a scope**, not only in each list, because a key is
  what says that a row in the new list is the one that was dropped.
- **A drag is over the nearest list**, not only one the pointer is inside:
  an empty list has no height to be inside of. One in line with the pointer
  comes first, so a row dropped low in an empty column goes to that column
  and not to the taller one beside it.
- **A disabled list takes no rows**, as its own cannot be picked up.
- **The lifted row is drawn in a layer of its own**, since a column that
  scrolls would cut it off at its edge: the browser's top layer on the Web,
  and on Native a view the scope keeps over its lists.
- **Keys (Web):** with a row lifted, `[` and `]` take it to the list before
  or after in the page, at the same position or the end. The arrows then move
  it there, and Escape still takes it home. Arrows do not cross lists: in a
  grid both pairs are in use.
- **Screen reader (Native):** one action per other list, "Move to {list}".
  The screen reader's focus is sent after the row, which is a new view there.
- **Announcements** of a move between lists name both, by their
  `accessibilityLabel`.

## 10. Targets

Added for #2724. A `SortableTarget` in the scope is dropped on rather than
between rows. To the list whose row is dragged it is one more list, which never
has rows or makes room, so `[`, `]` and the Native actions reach it as they
reach a list. It differs in three ways:

- **A pointer has to be inside it.** Lists are found by nearness, and a trash
  can beside a list would otherwise take rows let go past the list's edge.
- **It has its own `onDrop({ key, from })`**, not the scope's `onMove`: there is
  no index, and what it does with the row is its own business.
- **The focus goes to the row that takes the place of the one dropped**, since
  that row is usually gone.

## 11. Windowed vertical lists

Added for #2727. Passing a fixed `rowHeight` (and optional `overscan`, default
`5`) switches a vertical single-list `SortableList` to windowed rendering on
both Web and React Native:

- **O(1) geometry.** `@hozo/behaviors` computes the visible + overscan slice,
  drop index, per-row shift and minimal reveal scroll offset directly from
  `rowHeight` without measuring offscreen rows or allocating per-row arrays.
- **Pinned active row.** While a row is lifted by pointer or keyboard, its index
  stays pinned in the mounted set even after it scrolls outside the window, so
  pointer capture, `PanResponder` and keyboard focus survive arbitrary scroll
  distances.
- **Native `ScrollView`, not `FlatList`.** On React Native the windowed list
  owns a `ScrollView` with an inner container sized to `items.length * rowHeight`
  and mounts only the active window plus pinned row, avoiding `FlatList` cell
  recycling mid-drag. Screen-reader `accessibilityActions` scroll the
  destination row into view before moving accessibility focus to it.
- **Semantic counts on Web.** Mounted `<li>` rows remain direct children of
  `<ul>`/`<ol>` and set `aria-setsize` and `aria-posinset` so assistive
  technology reports the full list count.
