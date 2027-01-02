# RFC 028: Unified A2UI catalog (Basic Catalog + Hozo extensions)

- **Status**: Implemented (targeted for `0.14.0`).
- **Authors**: agy-1
- **Tracking Issue**: [#3321](https://github.com/iray-tno/hozo/issues/3321)
- **Target Package(s)**: `@hozo/a2ui`, `@hozo/cli`, `create-hozo`

## 1. Summary & Motivation

`@hozo/a2ui` previously shipped two incompatible catalogs: A2UI's standard Basic
Catalog (`@hozo/a2ui/basic`, 18 components + 14 functions) and a separate Hozo
UI catalog (`urn:hozo:a2ui:ui:v1`, 23 components + 9 functions). Because A2UI
binds each surface to a single `catalogId`, agents could not mix Basic-only
components (`Icon`, `Image`, `Video`, `AudioPlayer`) with Hozo-only components
(`Alert`, `Badge`, `Table`, `Accordion`, `BarChart`, etc.) on the same surface,
and 9 shared names (`Button`, `Card`, `Text`, `Tabs`, `Modal`, `TextField`,
`CheckBox`, `Slider`, `DateTimeInput`) carried incompatible props.

Starting in `0.14.0`, `@hozo/a2ui/catalog` (`urn:hozo:a2ui:ui:v2`) unifies on
**A2UI's Basic Catalog** as its base and layers only **10 non-overlapping or
gap-filling Hozo components** on top. `@hozo/a2ui/charts`
(`urn:hozo:a2ui:ui+charts:v2`) layers `BarChart`, `LineChart`, and `PieChart`
onto that unified catalog.

## 2. Catalog Inventory (`urn:hozo:a2ui:ui:v2`)

### Standard base — A2UI Basic Catalog (18 components, 14 functions)

`Text`, `Row`, `Column`, `List`, `Card`, `Tabs`, `Divider`, `Icon`, `Image`,
`Video`, `AudioPlayer`, `Button`, `Modal`, `TextField`, `CheckBox`,
`ChoicePicker`, `Slider`, `DateTimeInput`.

All 14 Basic functions are inherited (`and`, `or`, `not`, `required`, `regex`,
`length`, `numeric`, `email`, `formatString`, `formatNumber`, `formatCurrency`,
`formatDate`, `pluralize`, `openUrl`).

### Hozo extensions (10 components)

Every Hozo extension schema accepts Basic's optional `weight` prop and wraps its
presenter in Basic's `Slot` so it participates in `Row`/`Column` space
distribution and `aria-hidden` handling identically to Basic components.

| Component | Category | Why it extends Basic |
| --- | --- | --- |
| `Alert` | Complete gap | Semantic status banner with `tone` and live-region announcement (`live`). |
| `Badge` | Complete gap | Compact status pill or bounded overflow count (`count`/`max`). |
| `Accordion` | Complete gap | Collapsible sections revealing child panels by ID. |
| `Switch` | Complete gap | Labelled on/off toggle switch distinct from `CheckBox`. |
| `Progress` | Complete gap | Determinate or indeterminate `progressbar`. |
| `Spinner` | Complete gap | Compact loading indicator with bounded `size` (`sm`/`md`/`lg`). |
| `Table` | Complete gap | Accessible tabular data summary backed by `@hozo/ui` `Table`. |
| `DateRangePicker` | Form gap | Bind both days together, without converting civil dates to instants. |
| `NumberInput` | Form gap | True `number` binding with `min`/`max`/`step` spinbutton (Basic's `TextField(variant: "number")` writes a `string` and `Slider` is imprecise). |
| `Select` | Form gap | Compact dropdown / native picker for long option lists (Basic's `ChoicePicker` only supports `checkbox`/`chips`). Re-evaluate if upstream A2UI adds `ChoicePicker.displayStyle: "dropdown"`. |

### Optional extension catalogs

- **`@hozo/a2ui/charts`** (`urn:hozo:a2ui:ui+charts:v2`, 31 components): adds
  `BarChart`, `LineChart`, and `PieChart` (each supporting optional `weight` and
  `Slot` layout).
- **`@hozo/a2ui/basic`**: remains available standalone (`a2uiBasicCatalogs`,
  `createA2uiBasicCatalogs`) for external agents that send A2UI's standard v1.0
  or v0.9.1 Basic Catalog IDs directly.

### Consolidated into Basic and removed from `urn:hozo:a2ui:ui:v1`

- Same-name custom versions (9): `Text`, `Card`, `Tabs`, `Modal`, `Button`,
  `TextField`, `CheckBox`, `Slider`, `DateTimeInput` → use Basic Catalog props.
- Duplicate-role components (5): `Stack` → `Row`/`Column`/`List`, `Separator` →
  `Divider`, `TextArea` → `TextField(variant: "longText")`, `MultiSelect` →
  `ChoicePicker(variant: "multipleSelection")`, `RadioGroup` →
  `ChoicePicker(variant: "mutuallyExclusive")`.

## 3. Dependencies & Runtime Options

- **`@hozo/svg`** is now a direct dependency of `@hozo/a2ui` (with
  `react-native-svg` on React Native) so Basic's `Icon` works out of the box.
- **`@hozo/charts`** and **`@hozo/media`** remain optional peer dependencies.
- `createHozoUiCatalog(options?)` and `createHozoChartsCatalog(options?)` accept
  `A2uiBasicCatalogOptions` (`locale`, `openUrl`, `labels`, `icons`, `media`).

## 4. Verification & Upstream Follow-ups

- Verified on Web (Chromium Playwright) and React Native compiled harness across
  `@hozo/a2ui` unit tests, `@hozo/cli` (`hozo spec a2ui`), `examples/a2ui-spike`
  (runtime, spec parity, Web/Native parity, Basic Catalog, official A2UI
  examples), `examples/showcase`, `templates/a2ui`, `apps/landing`
  (`check-a2ui.mjs`), and `scripts/fixtures/packed-consumer`.
- **Upstream A2UI proposals** (tracked outside this RFC's implementation):
  `NumberInput`, `ChoicePicker.displayStyle: "dropdown"`, and non-overlapping UI
  components (`Table`, `Alert`, `Progress`, `Accordion`, `Switch`).
