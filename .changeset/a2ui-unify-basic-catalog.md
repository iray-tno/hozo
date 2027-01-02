---
"@hozo/a2ui": minor
---

**Breaking:** Unify `@hozo/a2ui/catalog` (`hozoUiCatalog`) and `@hozo/a2ui/schemas` (`hozoUiSchemaCatalog`) on top of A2UI's standard Basic Catalog (18 standard components + 14 built-in functions) with 9 non-overlapping `@hozo/ui` extensions (`Alert`, `Badge`, `Accordion`, `Select`, `Switch`, `Progress`, `Spinner`, `NumberInput`, `Table`), bumping `HOZO_A2UI_CATALOG_ID` to `urn:hozo:a2ui:ui:v2` and `HOZO_A2UI_CHARTS_CATALOG_ID` to `urn:hozo:a2ui:ui+charts:v2` (#3321, RFC 028).

How to migrate from `urn:hozo:a2ui:ui:v1`:
- Update agent prompts and surface `catalogId` to `HOZO_A2UI_CATALOG_ID` (`urn:hozo:a2ui:ui:v2`, or `urn:hozo:a2ui:ui+charts:v2` with charts) and re-export the schema via `npx @hozo/cli spec a2ui --format json`.
- Replace removed duplicate components with A2UI Basic Catalog equivalents: `Stack` → `Row` / `Column` / `List`, `Separator` → `Divider`, `TextArea` → `TextField` (`variant: "longText"`), `MultiSelect` → `ChoicePicker` (`variant: "multipleSelection"`), `RadioGroup` → `ChoicePicker` (`variant: "mutuallyExclusive"`).
- Update props on the 9 Basic-aligned components (`Text`, `Card`, `Tabs`, `Modal`, `Button`, `TextField`, `CheckBox`, `Slider`, `DateTimeInput`) to match A2UI Basic Catalog schemas (e.g., `Card.child`, `Button.child` + `variant` + `@checks`, `Tabs.tabs[].title`, `DateTimeInput.enableDate`/`enableTime`, Basic `formatString` `${/path}` syntax).
- `@hozo/svg` is now a direct dependency of `@hozo/a2ui` (install `react-native-svg` on React Native) so Basic `Icon` renders out of the box; use `createHozoUiCatalog(options)` or `createHozoChartsCatalog(options)` to pass locale, icons, link handlers, or opt-in `@hozo/a2ui/basic/media`.
