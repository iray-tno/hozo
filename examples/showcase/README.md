# Shared showcase demos

Private, source-only example package for the Web Storybook and Expo Native
showcase. The hosts own their Storybook version, decorators, platform focus
treatment, scrolling and bundler configuration. This package owns the actual
button, typography, form, preferences (checkbox/switch), tabs, confirmation
dialog, SVG filter, chart, canvas, icon, presence, map, web view and A2UI examples, without DOM or React Native imports. The dialog has closed
and initially-open stories in both hosts; the latter also audits its initial
reading order. Its opener ref uses the host's Pressable instance rather than
an HTMLElement or React Native-specific type.

It is a workspace dependency rather than a relative import into another app:
Turbo can invalidate both hosts when a shared demo changes. Both hosts must
resolve hooks to their renderer's React (Vite deduplication / Metro singleton
resolution); the demo package's development React is not another renderer.

For device setup, see [the Native showcase](../native-showcase/README.md).

## Canvas viewport prototype (#3242)

Open **Media / Canvas / Viewport** on either host. Zoom over Museum and
select it, pan, resize, then reset and select Pier. The station should stay
under the pointer or pinch midpoint until the view reaches a boundary.
Resize keeps the scene centre and zoom. Reset fits the entire line.

- Web reserves Shift + wheel for zoom. Plain wheel scrolls the page.
  Focus the map group for arrow keys, +, − and 0. Station buttons keep
  their own keys.
- Native reserves two fingers for pan and pinch. One finger can tap a
  station or scroll the parent. Starting a pinch cancels a pending tap.
- Both hosts offer buttons. The camera never claims a single-pointer drag,
  so an editor can use it to move a selected annotation.

The prototype changes the root Canvas viewBox. Canvas still handles nested
transforms and hit testing. The second fixture models ImageAnnotator's
normalized rectangles with stretch fit. Its editable overlays need their
own drag and selection rules, so the demo leaves the editor unchanged.
The chart brush selects discrete row indices and keeps its own scale.
Run `pnpm --filter @hozo/example-showcase test` to check both fixtures.

## Styled UI state checks

Both hosts publish **UI / Shared state checks**, ten stories referencing the
same `uiStateScenes` functions in `src/ui-states.tsx`. Tabs, Accordion, Radio,
Listbox, Menu, Pagination and Tree use `@hozo/ui`, as do the six-state Checkbox
and four-state Switch matrices. Chip is the canonical `@hozo/patterns` component
with an explicitly shared token-based look; it is not an `@hozo/ui` export.

Each story starts deterministically and can be reloaded to restore that state.
Tabs/Radio/Listbox/Tree have selected and disabled choices; Accordion starts
with Shipping expanded, Returns collapsed and Gift wrapping disabled. Open the
Menu once to see its enabled and disabled actions. Pagination's **Show first
page** / **Show last page** buttons expose each disabled boundary. Checkbox has
unchecked, checked and mixed states both enabled and disabled; Switch has off
and on both enabled and disabled. Enabled rows remain interactive.

Native's Metro config reads `src/index.css`, including `@hozo/ui/theme.css`;
it is build input, not a CSS import in the Native app. Web uses its existing
UI theme. The fixture tests check shared scene identity, initial state and
callbacks; Native lowering and candidate-resolution tests check compiler input.
These are not screenshots, accessibility-device results or proof of Web/Native
visual parity. Capture each story on Android and iOS, record initial/changed
states and platform details, and keep failures; #898 tracks that evidence.

For each platform, keep an initial capture per story and the changed states
below. Record the source commit, OS/device, viewport, colour scheme and font
scale. These are present-version captures, not historical before/after #886.

| Story | Initial state to inspect | Follow-up capture |
| --- | --- | --- |
| Tabs | Overview selected; Unavailable disabled | Select Activity |
| Accordion | Shipping open; Returns closed; Gift wrapping disabled | Open Returns |
| Radio | Express selected; Unavailable disabled | Select Standard |
| Listbox | Standard selected; Unavailable disabled | Add Express to the selection |
| Menu | Closed trigger | Open once; capture disabled Delete, then choose Archive |
| Chip | Remote selected; Full time unselected; two disabled references | Toggle Remote off |
| Pagination | Page 2 of 5 | Use each boundary button; capture disabled previous/next |
| Tree | Documentation expanded; Introduction selected; Assets closed; Locked file disabled | Select Guide; expand Assets |
| Checkbox | Six labelled indicator references | Toggle an enabled row; disabled references stay unchanged |
| Switch | Four labelled track/knob references | Toggle an enabled row; disabled references stay unchanged |

## SVG filters

`SvgFiltersDemo` is shared by Web's **Showcase / Shared Web and Native / Svg Filters**
and Native's **SVG / Shared filters / Filters**. Its toggle enables/disables the
same five scenes: grayscale, blur, drop shadow, a named-input shadow graph and
screen blend. Each mounted gallery scopes its filter IDs independently.

```sh
pnpm --filter @hozo/example-showcase test
```

This renders the actual `src/svg-filter-scene.tsx` through both the uncompiled
Web namespace and `lowerModule`, then captures both outputs in Chromium at
the same 96x96 viewport coordinates. Both on/off states must have **zero pixel
difference** across the two paths. Independent checks require a visible effect,
gray channels, blur outside the source, an offset red shadow, source-over-shadow
merge order and a magenta screen blend. Unit mutation checks reject equally
blank outputs, unchanged effects, lost offsets and reversed merge order.

Each `artifacts/svg-filters/run-*/` retains its 20 screenshots, the compiled scene
and `evidence.json` with source/compiled hashes; PR CI uploads these as
`svg-filter-web-evidence`, even after a
failed run. Missing Chrome fails CI (locally set `CHROME_PATH`). This is evidence
for these **five Chromium scenes**, not complete filter-property compatibility,
Safari/Firefox parity or Android/iOS rendering. Native currently has transform,
type and Metro bundle checks plus the interactive story; device pixel evidence
is a separate follow-up. The API coverage denominator is unchanged by this test.

## PNG snapshots (#3243)

Open **Media / Canvas PNG** and choose **Verify PNG**. The two hosts capture
only the diagram at its current 160 × 96 logical size and device scale. The
nonzero viewBox origin and two translations place the blue path inside a
clip. A local PNG supplies the green texture. The controls stay outside the
capture. The Native docs walk waits for “PNG verified” after an automatic
round trip. It retries for up to 13 attempts as the surface loads.
The app receives PNG bytes and decides whether to save or share them.

The Web example encodes the Canvas backing store after the document fonts
settle. Native uses Skia to snapshot the non-collapsible view containing
the Canvas. Each decodes the PNG and checks dimensions, transparency, paint
inside and outside the clip, texture colour and ink in the text area. An
early capture can fail while the image loads. Retry after it appears.
System font fallback is allowed. The ink check cannot identify a typeface.

The fixture accepts only its embedded image. It never fetches arbitrary
URLs, and a tainted Web canvas fails capture. This prototype covers the
visible viewport at its existing resolution. Cropped content, a different
scale or a full-scene export would require another render. It captures
effects as drawn and gives no fidelity guarantee for other effects.

### SVG from the same scene

Open **Media / Canvas SVG** in Web Storybook to compare the Canvas with
the downloadable SVG. Both use the PNG example's scene and current
160 × 96 logical viewport, with its origin at (10, 5). A PNG records the
backing pixels at device scale. The SVG keeps the geometry at logical size
and can be scaled by the viewer. It does not expand to the full scene.

The example serializer accepts nested translations, rectangular clips,
solid six-digit RGB fills, closed absolute polygons (M, L, H, V and Z
with space-separated integer operands) and single-line sans-serif text.
Text is XML-escaped. The viewer supplies its default sans-serif font,
so glyphs may differ. Explicit font choices and effects fail the export.

Serialization is synchronous once the host has the bundled PNG data URI.
Only a rectangular pair of triangles mapping that whole image with nearest
sampling becomes an embedded image. The host supplies the trusted asset
separately. External URLs, Native resource IDs, other mappings and unknown
drawing operations throw before any SVG is returned. Saving and sharing
belong to the host. The Native demo still exports PNG only.

The Web showcase check decodes the download preview, compares the shapes
against a decoded PNG at 1× and checks the label area for ink.
The Canvas triangles can leave a faint seam where their antialiased
edges meet. The check allows 75–100% Canvas opacity on that diagonal
while requiring an opaque SVG image and comparing all colour channels.
