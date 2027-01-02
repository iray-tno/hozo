# @hozo/charts

## 0.14.0

### Minor Changes

- [#3344](https://github.com/iray-tno/hozo/pull/3344) [`153c557`](https://github.com/iray-tno/hozo/commit/153c557ede58f5949f33980c18f5637017fae844) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `CandlestickChart`: an open, high, low and close per row, drawn hollow when the close is higher and filled when it is lower, so direction does not depend on colour. Put a `BarChart` of the volume under it in a `ChartSync` to show one day in both. A row without all four prices, or whose high and low do not contain the open and close, is not drawn, and the table and summary say so.

### Patch Changes

- Updated dependencies [[`ef466a6`](https://github.com/iray-tno/hozo/commit/ef466a6cbbc7036b6951935af4ae92c8444cce86)]:
  - @hozo/svg@0.14.0
  - @hozo/behaviors@0.14.0
  - @hozo/engine@0.14.0
  - @hozo/semantics@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [[`3c18393`](https://github.com/iray-tno/hozo/commit/3c183934581bc7769ab3301b9ca25f082d5f712e), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131), [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e), [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6), [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573), [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb), [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e)]:
  - @hozo/behaviors@0.13.0
  - @hozo/engine@0.13.0
  - @hozo/semantics@0.13.0
  - @hozo/svg@0.13.0

## 0.12.0

### Patch Changes

- [#3109](https://github.com/iray-tno/hozo/pull/3109) [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5) Thanks [@iray-tno](https://github.com/iray-tno)! - Export `useReducedMotion()` publicly from `@hozo/behaviors` (`.` and `./native`) and `@hozo/core`, returning `true` during SSR and until the platform preference resolves on Web (`matchMedia`) and React Native (`AccessibilityInfo`). Migrate `@hozo/charts`, the landing 3D studies, and the Native showcase to share this hook.
- Updated dependencies [[`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/engine@0.12.0
  - @hozo/behaviors@0.12.0
  - @hozo/semantics@0.12.0
  - @hozo/svg@0.12.0

## 0.11.0

### Patch Changes

- [#3029](https://github.com/iray-tno/hozo/pull/3029) [`2b09c0c`](https://github.com/iray-tno/hozo/commit/2b09c0ca148bf88100b58305714c39c3945249aa) Thanks [@iray-tno](https://github.com/iray-tno)! - A table shown with `showTable` has room between its columns, where headers used to run together, and on the Web its headers start where their columns do.
  
  A time axis can count in steps of two weeks. A range of about a month on a narrow screen had one tick, for the month, and now has one every second Monday.
- Updated dependencies [[`e6d8ab0`](https://github.com/iray-tno/hozo/commit/e6d8ab0ac4c9b766c671909f99dfdae024fef60c), [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`d5b7cd5`](https://github.com/iray-tno/hozo/commit/d5b7cd5b11398f414c46824522280e32e86a4bec), [`2a1b7e4`](https://github.com/iray-tno/hozo/commit/2a1b7e4a0e8159aa42fabfcbb05a06465909d102), [`fef7d63`](https://github.com/iray-tno/hozo/commit/fef7d633dd796a7ae390a567246b3a4e3cd66469), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b), [`6201369`](https://github.com/iray-tno/hozo/commit/6201369aac17245979651aea27881ce51a373307)]:
  - @hozo/semantics@0.11.0
  - @hozo/engine@0.11.0
  - @hozo/svg@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.10.1
  - @hozo/semantics@0.10.1
  - @hozo/svg@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0
  - @hozo/semantics@0.10.0
  - @hozo/svg@0.10.0

## 0.9.0

### Patch Changes

- [#2787](https://github.com/iray-tno/hozo/pull/2787) [`44e73cc`](https://github.com/iray-tno/hozo/commit/44e73cc8e18ee57dfbecbad1dc580436858a17e5) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a chart's axis text and lines take the surrounding text colour when `textColor` is not given, as they do on the Web: the colour a `text-*` class on an enclosing `View` gives its text, in dark mode too. They were always black. A2UI's charts draw their title, axes and empty states in the theme's text colours.
- Updated dependencies [[`76ee81e`](https://github.com/iray-tno/hozo/commit/76ee81e8acbc3ba62d97fdc5c43cdec54280fdba), [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`d4e13c8`](https://github.com/iray-tno/hozo/commit/d4e13c8691a08555e28e0fcd3949c64e453f85fd), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/svg@0.9.0
  - @hozo/engine@0.9.0
  - @hozo/semantics@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [[`af46bf8`](https://github.com/iray-tno/hozo/commit/af46bf8302dbbba01232d5fc9f6a575f07d18e81), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`ebaa600`](https://github.com/iray-tno/hozo/commit/ebaa6002252b0f7497c169e8df507b0b7ae5d1ed), [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a)]:
  - @hozo/semantics@0.8.0
  - @hozo/svg@0.8.0

## 0.7.0

### Patch Changes

- [#2560](https://github.com/iray-tno/hozo/pull/2560) [`986aeb9`](https://github.com/iray-tno/hozo/commit/986aeb9c60f00b4a03b7445372b2bf157ed2793e) Thanks [@iray-tno](https://github.com/iray-tno)! - A long category name no longer takes a chart's whole width. Names that do not fit are cut with an ellipsis, and the tooltip and the table still give them in full.

- [#2492](https://github.com/iray-tno/hozo/pull/2492) [`c7747ea`](https://github.com/iray-tno/hozo/commit/c7747ea36cae2b4d68bd81aebaff903c79fe03cd) Thanks [@iray-tno](https://github.com/iray-tno)! - On Web, a `{ light, dark }` palette now follows the page's own `color-scheme` when the root declares one (`light` or `dark`, as a site with a theme switch sets it), and the system colour scheme only when the page offers both or says nothing. A chart on a page switched to light no longer draws its dark palette because the operating system prefers dark.

- [#2493](https://github.com/iray-tno/hozo/pull/2493) [`ac9e4b6`](https://github.com/iray-tno/hozo/commit/ac9e4b6254e67b062e67a3f95d3b041339db2a7c) Thanks [@iray-tno](https://github.com/iray-tno)! - An app that draws one chart no longer bundles every chart kind's layout. Each chart is now made on its own: on Web, as a separate pure call that a bundler can drop, and on Native, in a module of its own that `@hozo/metro` sends the import to. A `LineChart`-only Web build goes from 106,888 to 68,995 bytes minified (31,659 to 20,886 gzip).

- [#2549](https://github.com/iray-tno/hozo/pull/2549) [`6d6e09b`](https://github.com/iray-tno/hozo/commit/6d6e09b139c2abd33c5c901995b8cccd22806300) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep the accessible name of a Native chart on Android after its transient pointer announcement clears.
- Updated dependencies [[`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f), [`1a4ae8c`](https://github.com/iray-tno/hozo/commit/1a4ae8c36d07a60430b65a543583fb97d83327a2), [`2d3ef81`](https://github.com/iray-tno/hozo/commit/2d3ef818a589c83dfa74bd58ba09c801d315ebff), [`b34b360`](https://github.com/iray-tno/hozo/commit/b34b36051404c6283aa0dd61fbfff23b3931c725), [`e1f1548`](https://github.com/iray-tno/hozo/commit/e1f154838795d0a349df79d09232b5d6658d56b0)]:
  - @hozo/semantics@0.7.0
  - @hozo/svg@0.7.0

## 0.6.0

### Minor Changes

- [#2370](https://github.com/iray-tno/hozo/pull/2370) [`509b411`](https://github.com/iray-tno/hozo/commit/509b4110e4e332aad6e9aa412ce3180a3a411aba) Thanks [@iray-tno](https://github.com/iray-tno)! - Charts move their marks to new data over 300 ms instead of jumping: bars grow and shrink, new bars rise from the baseline, and lines and points slide. Nothing moves when the reader asks for reduced motion, and `animate={false}` turns it off. The table, summary and announcement describe the new data at once.

- [#2336](https://github.com/iray-tno/hozo/pull/2336) [`43b49ae`](https://github.com/iray-tno/hozo/commit/43b49ae2bf05302bfed4e1c315a836baa1322946) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `AreaChart`: lines with the band under each filled, or stacked so the top edge is the
  total. A gap breaks the band as it breaks the line, and the table still reads each series' own
  value.

- [#2370](https://github.com/iray-tno/hozo/pull/2370) [`ac9a3b4`](https://github.com/iray-tno/hozo/commit/ac9a3b479273f9739b11519608e939ce4c82f839) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `brush` to `BarChart`, `LineChart`, `AreaChart` and `ComposedChart`: a strip under the chart
  that picks which run of rows it shows, each end a slider moved by keys or dragged. The summary
  says how many rows are shown and the table is named with their range.

- [#2420](https://github.com/iray-tno/hozo/pull/2420) [`df67612`](https://github.com/iray-tno/hozo/commit/df6761243a239a2cb64457978ff11606c3fe4a1b) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `endLabels` to `ComposedChart`: each line series named right of the plot, past the right
  axis' labels, level with where it ends on its own axis. Bars are not named.

- [#2341](https://github.com/iray-tno/hozo/pull/2341) [`97c90fb`](https://github.com/iray-tno/hozo/commit/97c90fbd3b13e84b2de3f12b3b90f3a0b1d2b71a) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ComposedChart`: bars and lines over one category axis, for example revenue as bars against a
  target line. A series is drawn as bars unless it has `type: 'line'`. The table and what a
  reader hears are the same for every series, whatever its mark.

- [#2366](https://github.com/iray-tno/hozo/pull/2366) [`fd934e0`](https://github.com/iray-tno/hozo/commit/fd934e02b369341c4324ac6bd8cdd895d9ce4151) Thanks [@iray-tno](https://github.com/iray-tno)! - `curve="monotone"` on `LineChart`, `AreaChart` and `ComposedChart` draws the lines as a monotone curve through each value, which never overshoots one. A gap still breaks the line, and nothing read aloud changes.

- [#2419](https://github.com/iray-tno/hozo/pull/2419) [`6a4f344`](https://github.com/iray-tno/hozo/commit/6a4f344a78b8722ec3b8dc96a88deecc5d70d475) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `endLabels` to `LineChart` and `AreaChart`: each series' name right of the plot, level with
  where it ends, beside a swatch of its line, spread a line apart where lines end close together.

- [#2370](https://github.com/iray-tno/hozo/pull/2370) [`01296e0`](https://github.com/iray-tno/hozo/commit/01296e07d7aa3032bdc61d0e2786b181b5d4071c) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `FunnelChart`: one trapezoid per stage, each value read with what it kept of the stage
  before, in the table, the tooltip, the sentence and the summary. A series may now carry a
  `format` of its own, over the chart's `y.format`.

- [#2434](https://github.com/iray-tno/hozo/pull/2434) [`6c916a6`](https://github.com/iray-tno/hozo/commit/6c916a6ec68698a7980744587da483dbb710a23e) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `HeatmapChart`: a grid of cells, each the palette's first colour at a strength along one scale, with the scale drawn above it. Each cell is read with its row and column ("Tue, 14:00. Visits: 42."), the table is the grid itself, and the arrow keys move a cell at a time. `pivotRows` turns one record per cell into the rows and columns it takes.

- [#2340](https://github.com/iray-tno/hozo/pull/2340) [`acc2435`](https://github.com/iray-tno/hozo/commit/acc2435a5c630cb778e2783ad6796f22f8aae491) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `horizontal` to `BarChart`: bars run left to right with the categories down the left, for
  long labels and rankings. Down and Up step through the rows as well as Right and Left.

- [#2363](https://github.com/iray-tno/hozo/pull/2363) [`3eb6de1`](https://github.com/iray-tno/hozo/commit/3eb6de1c512fea7052b4b732cb00efc25777d5c4) Thanks [@iray-tno](https://github.com/iray-tno)! - Charts with two or more series now draw a key above the plot, each swatch shaped like its series'
  mark, so colour is no longer the only way to tell series apart; `legend={false}` turns it off.
  `DEFAULT_PALETTE` is reordered from the third colour on: the old order put emerald beside pink, which
  deuteranopia renders as one colour. Bars are at most 24px thick and round their value end, with a
  2px gap between neighbours and between stacked segments. Gridlines, the baseline and value tick
  labels are quieter, with tick labels kept at 4.5:1. Bar marks gain `end`, and `ChartModel` gains
  `legend`.

- [#2322](https://github.com/iray-tno/hozo/pull/2322) [`d8b7414`](https://github.com/iray-tno/hozo/commit/d8b7414c97c2a3fb5b578a9fe295c21f4d970b41) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `PieChart` and `DonutChart`: one value per row, read with its share of the whole, with a
  legend, the same table, summary, active datum and tooltip as Bar and Line, and a pointer that
  finds a slice by its angle.

- [#2321](https://github.com/iray-tno/hozo/pull/2321) [`2ee4b00`](https://github.com/iray-tno/hozo/commit/2ee4b00f46c0cc51dc76d3a7b051e70b6bd3a8c4) Thanks [@iray-tno](https://github.com/iray-tno)! - Publish `@hozo/charts`: accessible Bar (grouped and stacked) and Line charts on Web and
  React Native. Each chart is one named focus stop whose active value moves by keys, pointer,
  touch or screen-reader swipe, with a tooltip and a spoken sentence, and it carries a table of
  its data for screen readers.

- [#2386](https://github.com/iray-tno/hozo/pull/2386) [`326ae0b`](https://github.com/iray-tno/hozo/commit/326ae0be433c9b906218246fbbc31f523d073c8c) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `RadarChart`: one spoke per row and one closed outline per series, read as a line chart is.
  The arrow keys go round clockwise from the top in the table's order.

- [#2386](https://github.com/iray-tno/hozo/pull/2386) [`ae2bbcd`](https://github.com/iray-tno/hozo/commit/ae2bbcd704474885053f46498d6a3251cb8c9829) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `RadialBarChart`: one ring per row, each series a bar bent round the centre over three quarters
  of a turn, read as bars are. Down and Up step through the rings.

- [#2341](https://github.com/iray-tno/hozo/pull/2341) [`e997269`](https://github.com/iray-tno/hozo/commit/e9972695d9773173ea94473771d93ea451dea071) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `references` to every chart with a value axis: `{ value, label }` draws a dashed line, for example
  a target, and `{ value, to, label }` shades a range. The axis widens to show them. The summary reads
  each one after the series, for example "Target: $150.", so a reader is not left with only the
  drawing.

- [#2386](https://github.com/iray-tno/hozo/pull/2386) [`5e31492`](https://github.com/iray-tno/hozo/commit/5e314926234633a48ed74d5fbc0d5885185f0897) Thanks [@iray-tno](https://github.com/iray-tno)! - Add a right value axis to `ComposedChart`: a series with `axis: 'right'` is drawn against `y2`,
  whose ticks sit level with the left axis'. Each value is read in its own axis' format, and the
  summary names the series on the right axis.

- [#2400](https://github.com/iray-tno/hozo/pull/2400) [`548d9a8`](https://github.com/iray-tno/hozo/commit/548d9a83da5d7c26dacfe675c0ebe82a7f029dae) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `SankeyChart`: nodes in columns joined by flows as thick as their value, one row of `data`
  per flow. Each flow is read by both ends, its value and its share of what leaves its source, in
  the table, the tooltip, the sentence and the summary, and the arrow keys step through the flows
  in the table's order.

- [#2341](https://github.com/iray-tno/hozo/pull/2341) [`a51e3a3`](https://github.com/iray-tno/hozo/commit/a51e3a31fcfe61741c013608c41d0c1699e4b358) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ScatterChart`: two numeric axes and a dot per row and series. The rows are read in x order,
  each by its `name` and x value ("Cobalt, Price: $30. Rating: 4.1."). The table has an x column,
  and the summary gives the x range and counts the rows left out for having no x.

- [#2322](https://github.com/iray-tno/hozo/pull/2322) [`1ea405b`](https://github.com/iray-tno/hozo/commit/1ea405b282327f1448e0a90432c98917ed6b0b4b) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Sparkline`: a word-sized line for a sentence or a table cell, one image whose name says
  where the line starts and ends and its extremes.

- [#2322](https://github.com/iray-tno/hozo/pull/2322) [`a1e5163`](https://github.com/iray-tno/hozo/commit/a1e516304a6ba059a2eab5c390fa5e2a0ba269a9) Thanks [@iray-tno](https://github.com/iray-tno)! - Describe every chart with a summary of its range and each series' extremes, and leave the
  table out above 1,000 categories unless `showTable` asks for it. Page Up and Page Down move
  the active datum a tenth of the data at a time.

- [#2366](https://github.com/iray-tno/hozo/pull/2366) [`b6f88ae`](https://github.com/iray-tno/hozo/commit/b6f88ae4f6607a2c5ee066f2bd86c34220a921bf) Thanks [@iray-tno](https://github.com/iray-tno)! - `ChartSync`: charts inside it share the active category, matched by label, so pointing at or stepping to a month in one shows it in all. Only the chart in use announces. `category` and `onCategoryChange` control it from outside.

- [#2418](https://github.com/iray-tno/hozo/pull/2418) [`a7b5539`](https://github.com/iray-tno/hozo/commit/a7b553956185f5dbcb1803ffd9281a02e8661d0c) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the theme's `texture`: with it on, each filled series after the first wears its own pattern and
  each line after the first its own dash, in the marks and in every key, legend and tooltip swatch,
  so series are told apart without their colours. Off by default.

- [#2363](https://github.com/iray-tno/hozo/pull/2363) [`7eb50cd`](https://github.com/iray-tno/hozo/commit/7eb50cdfdefbd5033510a7899dc9639afeca8270) Thanks [@iray-tno](https://github.com/iray-tno)! - Add a chart theme. `ChartThemeProvider` sets it for every chart inside, and each chart takes a
  `theme` prop on top: `palette` (one set for light and dark, or a `{ light, dark }` pair picked by the
  system colour scheme or the provider's `colorScheme`), `bar` (`radius`, `maxWidth`, `gap`), `line`
  (`width`, `pointRadius`) and `frame` (`grid`, `axis`). `Sparkline` takes its colour from it too.
  `seriesColor` and `datumRows` take an optional palette, and the bar models take `bar`.

- [#2366](https://github.com/iray-tno/hozo/pull/2366) [`9be0e22`](https://github.com/iray-tno/hozo/commit/9be0e2256f21c9ba27bee75d6add15792634b5ef) Thanks [@iray-tno](https://github.com/iray-tno)! - A time axis and a log value axis. `x.type: 'time'` places Line and Area rows by date, with ticks on calendar boundaries, and makes every chart read the field as a date; it is UTC unless `timeZone: 'local'`. `y.scale: 'log'` on Line and Scatter spaces each tenfold step evenly, leaves zero and below undrawn but read, and the summary says "Values on a log scale."

- [#2386](https://github.com/iray-tno/hozo/pull/2386) [`87685dd`](https://github.com/iray-tno/hozo/commit/87685dd9cd0b3a237a0481600ed1db63d143ac60) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `TreemapChart`: nested rows as squarified rectangles, each read with its groups and its share
  of its group in the table, the tooltip, the sentence and the summary. The arrow keys move among
  neighbours, and Enter and Escape between levels.

### Patch Changes

- [#2366](https://github.com/iray-tno/hozo/pull/2366) [`c1780db`](https://github.com/iray-tno/hozo/commit/c1780db1bdf0793c31ac9d0d9bbe9fc8f0a3e591) Thanks [@iray-tno](https://github.com/iray-tno)! - The first and last category labels stay inside the chart: one that would run past an edge is drawn against it, and a neighbour it would then touch is left out.

- [#2430](https://github.com/iray-tno/hozo/pull/2430) [`d22bd96`](https://github.com/iray-tno/hozo/commit/d22bd9646a1379913c5db54f1f563eaabbf2a2fc) Thanks [@iray-tno](https://github.com/iray-tno)! - A chart re-rendered with props of the same values, as a screen's state change does, keeps its model, its table and its marks instead of rebuilding them. On the iOS simulator that re-render cost 200–930 ms at 1,000 rows and more. An options object written inline for `brush` no longer rebuilds the chart either; `data`, `series` and the axes still need to keep their identity, as React's other memoised components ask.

- [#2431](https://github.com/iray-tno/hozo/pull/2431) [`cd2322e`](https://github.com/iray-tno/hozo/commit/cd2322e2adfb9619d779d5716220b05971fd9a1e) Thanks [@iray-tno](https://github.com/iray-tno)! - On Native, a chart's hidden table is mounted only while a screen reader is running, and when one is turned on over a chart already drawn. At 1,000 rows the table took 2–3.5 s of a chart's first draw on the Android emulator and the iOS simulator. `showTable` still puts it on screen for everyone, and the summary is always there.

- [#2322](https://github.com/iray-tno/hozo/pull/2322) [`acb94cf`](https://github.com/iray-tno/hozo/commit/acb94cf86a3c44676872fcfcd465bad824b51d5a) Thanks [@iray-tno](https://github.com/iray-tno)! - Moving the active datum no longer rebuilds the layout, the table and every mark: a step
  takes one frame at 20,000 values, where it took about 64 ms.

- [#2444](https://github.com/iray-tno/hozo/pull/2444) [`b29af30`](https://github.com/iray-tno/hozo/commit/b29af3092590ef2ef9c16caacab06995934ee527) Thanks [@iray-tno](https://github.com/iray-tno)! - Large charts draw faster. A scatter's dots and a heatmap's cells are drawn as one path per fill from 1,000 marks, and bars thinner than a point as one rect per series per point column. At 20,000 values the first draw on the iOS simulator fell from 1.4–1.8 s to 0.17–0.37 s. The table, the tooltip and the keys still read every value.

- [#2451](https://github.com/iray-tno/hozo/pull/2451) [`2b14f64`](https://github.com/iray-tno/hozo/commit/2b14f64b62f025e916483490ac6dbac67696c5da) Thanks [@iray-tno](https://github.com/iray-tno)! - A heatmap with many rows names every row that fits a line apart, rather than every row on top of one another, and draws cells smaller than a point merged per point, so a 20,000-cell heatmap first draws in under 0.2 s on the devices.
- Updated dependencies [[`f4a6286`](https://github.com/iray-tno/hozo/commit/f4a62860d7c36e781ec71d5fe6146c750f2acdef), [`b366e9e`](https://github.com/iray-tno/hozo/commit/b366e9e32ea7b7fd1f7d77db94301825a0280a21), [`dc338c1`](https://github.com/iray-tno/hozo/commit/dc338c12f9547f965b81f4a19b12b922a1e92823), [`bc3a23a`](https://github.com/iray-tno/hozo/commit/bc3a23a0644c110f67ac5168c926a94c75bbcc1c), [`f4fc769`](https://github.com/iray-tno/hozo/commit/f4fc7697d0a6864cd5b561dc4708da23819eb29d), [`b8bf5a4`](https://github.com/iray-tno/hozo/commit/b8bf5a4b07dd934e6b710deaa6445c32f1b4493a)]:
  - @hozo/semantics@0.6.0
  - @hozo/svg@0.6.0
