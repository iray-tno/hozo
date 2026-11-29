# Charts at scale: where SVG stops being enough

RFC 015 §8 deferred a Canvas renderer for `@hozo/charts` until a measurement showed at what size
one SVG element per mark costs too much. This is that measurement. It finds that SVG elements are
not the cost. Before this change, the cost was rebuilding everything on each step of the active
datum. After it, the cost is the accessible table.

- **Script:** `node examples/storybook-demo/scripts/measure-charts-scale.mjs`
- **Machine:** Intel Core i7-12700KF (20 threads), Windows 11, Chrome stable, production React
  bundle.
- **Chart:** 800 × 300.
  - Bar has one series and draws one `rect` per value.
  - Line has two series and no dots, so it draws one `path` per series however many values there
    are.
  - `table` is the accessible table alone, as the chart builds it.
- **First draw:** from the render call to the frame after it.
- **Step:** one ArrowRight, then the frame after it. That is what each key press or pointer move
  costs once the chart is up. 7.4 ms is one frame on this display.

## Before: every step rebuilt the layout, the table and every mark

| kind | n | SVG elements | first draw | step median | step max | heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| bar | 1,000 | 1,052 | 58 ms | 7.3 ms | 11.9 ms | 22 MB |
| bar | 5,000 | 5,049 | 161 ms | 18.1 ms | 31.1 ms | 111 MB |
| bar | 20,000 | 20,047 | 475 ms | 63.3 ms | 105.4 ms | 117 MB |
| line | 1,000 | 51 | 58 ms | 7.4 ms | 11.5 ms | 32 MB |
| line | 5,000 | 48 | 159 ms | 17.8 ms | 32.7 ms | 125 MB |
| line | 20,000 | 46 | 526 ms | 64.6 ms | 103.9 ms | 561 MB |

Line costs the same as Bar with a thousandth of the SVG elements. So the time was not going into
SVG. `Chart` computed the model twice and rebuilt the table and every mark on each change of the
active datum.

## After: the model, the table and the marks are reused across steps

| kind | n | SVG elements | table cells | first draw | step median | step max | heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bar | 1,000 | 1,052 | 2,002 | 55 ms | 7.4 ms | 7.9 ms | 10 MB |
| bar | 5,000 | 5,049 | 10,002 | 176 ms | 7.4 ms | 9.0 ms | 15 MB |
| bar | 20,000 | 20,047 | 40,002 | 457 ms | 7.4 ms | 13.3 ms | 48 MB |
| line | 1,000 | 51 | 3,003 | 59 ms | 7.3 ms | 8.0 ms | 10 MB |
| line | 5,000 | 48 | 15,003 | 155 ms | 7.4 ms | 8.4 ms | 15 MB |
| line | 20,000 | 46 | 60,003 | 485 ms | 7.4 ms | 8.2 ms | 48 MB |
| table | 1,000 | 0 | 2,002 | 45 ms | | | 10 MB |
| table | 5,000 | 0 | 10,002 | 113 ms | | | 11 MB |
| table | 20,000 | 0 | 40,002 | 351 ms | | | 30 MB |

A step now takes one frame at every size. The fixes:

- The layout model is memoised per drawn width.
- The table element is memoised.
- The axes and marks moved into a memoised `Drawing` that only the tooltip sits beside.

The first step's maximum of about 148 ms at 100 values is the first focus and is not part of the
step cost. The layout model itself is not the cost either: Node computes it in 8.8 ms for 20,000
bars and 14.0 ms for 20,000 two-series points.

## What this says about a Canvas renderer

At 20,000 bars the first draw is 457 ms, and the table alone is 351 ms of it. The 20,000 `rect`s
cost about 100 ms. A Canvas renderer could remove at most those 100 ms. For Line it removes
nothing, because Line already draws one element per series.

What grows with the data is the accessible table: every value is a cell in the tree whether or not
anyone reads it. A 20,000-row table is also not something a screen-reader user can use. So what
large data needs first is a different accessible equivalent, such as a summary or a windowed or
paged table. A second renderer is not the first fix.

## Then: a summary in place of a table past 1,000 rows

Above `TABLE_ROW_LIMIT` (1,000 categories) the chart leaves the table out unless `showTable`
asks for it. Every chart is now described by a summary of its range and extremes, and Page Up and
Page Down move a tenth of the data at a time.

| kind | n | table cells | first draw before | first draw after |
| --- | ---: | ---: | ---: | ---: |
| bar | 5,000 | 0 | 176 ms | 69 ms |
| bar | 20,000 | 0 | 457 ms | 170 ms |
| line | 5,000 | 0 | 155 ms | 36 ms |
| line | 20,000 | 0 | 485 ms | 53 ms |

At 20,000 bars, what remains is the 20,000 `rect`s. Line is down to its two paths. Sizes at or
below 1,000 are unchanged.

## On React Native: the Android emulator and the iOS simulator

Measured for #2337, whose "When to start" asked for this measurement on a device. The same data as
above, drawn 360 × 240 through `@hozo/charts`' Native entry (react-native-svg) in a Release build
with Hermes.

- **Screen:** `examples/native-demo/ChartsScale.tsx`, built from its own entry `charts-scale.js`
  by `scripts/android-charts-scale.sh` and `scripts/ios-charts-scale.sh` in the `native`
  workflow. The numbers below are from run
  [46236720883](https://github.com/iray-tno/hozo/actions/runs/46236720883).
- **Android:** the `canvas-android` job's emulator, API 36, pixel_6 profile, x86_64 with KVM. It
  draws with SwiftShader, a CPU renderer, so a frame that draws a lot costs more here than on a
  phone's GPU. Read the Android numbers as an upper bound.
- **iOS:** the `ios` job's iPhone 16 simulator on a `macos-15` runner, which draws with the Mac's
  CPU and GPU.
- **Times:**
  - `commit` is React committing the chart.
  - `first draw` is the render call to the second frame after the commit.
  - `step` is moving the active datum through `ChartSync` to the second frame after. The step's
    state sits below the screen, so only the chart re-renders, as with a key press above.
  - `re-render` is the screen around the chart re-rendering with the chart's props unchanged in
    value, as any state change in an app's screen does.
  - Both platforms draw at 60 Hz, so two frames, about 33 ms, is the floor of `first draw`,
    `step` and `re-render`.
- A warm-up case runs first and is not recorded.
- Each number comes from one run on a shared CI runner. One earlier run gave Android's 20,000 bars
  a first draw of 15.8 s, against 2.5 s here. Treat the emulator's large numbers as noisy.

| kind | n | table cells | Android commit | Android first draw | Android step (median / max) | Android re-render | iOS commit | iOS first draw | iOS step (median / max) | iOS re-render |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bar | 100 | 202 | 223 ms | 440 ms | 40 / 58 ms | 33 ms | 270 ms | 300 ms | 33 / 219 ms | 34 ms |
| bar | 1,000 | 2,002 | 2,482 ms | 4,911 ms | 56 / 282 ms | 200 ms | 2,306 ms | 2,368 ms | 33 / 1,802 ms | 249 ms |
| bar | 5,000 | 0 | 575 ms | 1,214 ms | 90 / 178 ms | 200 ms | 1,192 ms | 1,217 ms | 34 / 73 ms | 217 ms |
| bar | 20,000 | 0 | 2,264 ms | 2,536 ms | 438 / 6,818 ms | 733 ms | 1,578 ms | 1,601 ms | 50 / 183 ms | 933 ms |
| line | 100 | 303 | 282 ms | 592 ms | 38 / 80 ms | 33 ms | 424 ms | 451 ms | 33 / 33 ms | 34 ms |
| line | 1,000 | 3,003 | 3,487 ms | 7,496 ms | 51 / 66 ms | 233 ms | 3,061 ms | 3,183 ms | 33 / 35 ms | 217 ms |
| line | 5,000 | 0 | 94 ms | 158 ms | 59 / 101 ms | 67 ms | 52 ms | 83 ms | 33 / 35 ms | 67 ms |
| line | 20,000 | 0 | 220 ms | 353 ms | 114 / 196 ms | 217 ms | 204 ms | 233 ms | 33 / 35 ms | 217 ms |

### What it says

**At or below 1,000 rows, the accessible table is the cost, much more than on Web.**
- Line at 1,000 values commits in 3.1–3.5 s and at 5,000 values in 52–94 ms. The only difference is
  that the 5,000-value chart leaves its 3,003-cell table out.
- On Native each cell is a `View` and a `Text` in a hidden box, and React Native mounts every one.
  Chrome built the same table in about 45 ms.
- `TABLE_ROW_LIMIT` was chosen from the Chrome numbers. On Native, a chart of a few hundred rows
  already pays seconds before it first appears.

**A step costs one or two frames, except 20,000 bars on Android.**
- On iOS every step's median is at the two-frame floor up to 20,000 values.
- On Android, Line at 20,000 values takes 114 ms and Bar takes 438 ms. Each step redraws the whole
  drawing, because the active highlight and the tooltip are in the same SVG, and SwiftShader draws
  20,000 rects on the CPU.

**The SVG elements themselves matter on Native at 20,000 bars.**
- Without a table, Bar at 20,000 values commits in 1.6–2.3 s, against 204–220 ms for Line at the
  same size. Line draws two paths and Bar 20,000 rects.
- So creating 20,000 react-native-svg elements costs 1.4–2 s on Native. Chrome drew all 20,000 in
  170 ms.

**A re-render of the screen rebuilds the chart.**
- Re-rendering the screen around a chart costs 200–930 ms from 1,000 values up, against a step's
  33–56 ms on iOS.
- Each chart component passes `Chart` a new model function on every render. The layout model and the
  table are memoised on it, so they are rebuilt whenever anything above the chart re-renders. The
  same holds on Web.

### What this says about a Canvas renderer

On Native, a Canvas renderer (Skia, through `@hozo/canvas`) could remove the 1.4–2 s that 20,000 bars
cost to create, and Android's 438 ms step at that size. That is the first case in this document
where SVG itself is the cost. It needs thousands of marks, though, and no chart in this repository
draws that many.

Before that, two cheaper fixes cover far more charts:
- **The table on Native.** A few hundred rows already cost seconds. Possible fixes are a lower row
  limit on Native, a table that mounts only when a screen reader or `showTable` asks for it, or a
  windowed one.
- **The model across re-renders.** Keep it when the props are the same, so that a screen
  re-rendering does not rebuild the chart.

Measure again after both. Whatever cost is left at 20,000 bars is the case for a Canvas renderer.

## On React Native, after the two fixes, with Scatter and Heatmap

Measured again after #2430 kept the model across re-renders and #2431 mounted the hidden table on
Native only while a screen reader runs. Scatter (#2434) and Heatmap (#2439) were added at the same
time: Scatter with one series, so one circle per value as Bar has one rect, and Heatmap as a grid
24 columns wide with `n` cells, one rect each.

- **Run:** [46252010755](https://github.com/iray-tno/hozo/actions/runs/46252010755). The setup is
  the same as above. TalkBack is off and no screen reader is running, so no chart mounts its table.
- **Bar and Line:** the after-fix numbers agree with an earlier run of the fixes alone
  ([46247112947](https://github.com/iray-tno/hozo/actions/runs/46247112947)), except Android's
  20,000 bars. That run took 15.3 s to first draw, and this one 2.5 s; the emulator stays noisy at
  that size.

| kind | n | Android commit | Android first draw | Android step (median / max) | Android re-render | iOS commit | iOS first draw | iOS step (median / max) | iOS re-render |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bar | 100 | 31 ms | 109 ms | 40 / 62 ms | 33 ms | 11 ms | 33 ms | 33 / 35 ms | 33 ms |
| bar | 1,000 | 138 ms | 256 ms | 49 / 109 ms | 33 ms | 98 ms | 117 ms | 33 / 52 ms | 33 ms |
| bar | 5,000 | 542 ms | 1,173 ms | 93 / 182 ms | 33 ms | 384 ms | 400 ms | 34 / 83 ms | 33 ms |
| bar | 20,000 | 2,227 ms | 2,457 ms | 283 / 5,985 ms | 33 ms | 1,795 ms | 1,817 ms | 51 / 167 ms | 33 ms |
| line | 100 | 11 ms | 68 ms | 40 / 63 ms | 33 ms | 9 ms | 35 ms | 33 / 183 ms | 33 ms |
| line | 1,000 | 28 ms | 69 ms | 50 / 98 ms | 33 ms | 26 ms | 32 ms | 33 / 36 ms | 33 ms |
| line | 5,000 | 73 ms | 143 ms | 67 / 161 ms | 33 ms | 53 ms | 83 ms | 33 / 36 ms | 33 ms |
| line | 20,000 | 215 ms | 352 ms | 118 / 203 ms | 33 ms | 229 ms | 250 ms | 33 / 35 ms | 33 ms |
| scatter | 100 | 19 ms | 43 ms | 38 / 63 ms | 33 ms | 18 ms | 33 ms | 33 / 35 ms | 33 ms |
| scatter | 1,000 | 99 ms | 163 ms | 42 / 85 ms | 33 ms | 84 ms | 101 ms | 34 / 35 ms | 33 ms |
| scatter | 5,000 | 505 ms | 551 ms | 93 / 584 ms | 33 ms | 536 ms | 565 ms | 33 / 35 ms | 33 ms |
| scatter | 20,000 | 2,012 ms | 2,211 ms | 259 / 5,696 ms | 32 ms | 1,423 ms | 1,450 ms | 66 / 83 ms | 33 ms |
| heatmap | 100 | 38 ms | 87 ms | 37 / 61 ms | 33 ms | 18 ms | 33 ms | 33 / 35 ms | 33 ms |
| heatmap | 1,000 | 153 ms | 257 ms | 45 / 68 ms | 33 ms | 91 ms | 117 ms | 33 / 35 ms | 33 ms |
| heatmap | 5,000 | 568 ms | 1,271 ms | 80 / 132 ms | 33 ms | 363 ms | 382 ms | 33 / 35 ms | 33 ms |
| heatmap | 20,000 | 2,306 ms | 2,499 ms | 276 / 6,848 ms | 33 ms | 1,371 ms | 1,400 ms | 49 / 68 ms | 33 ms |

### What it says

**The two fixes did what they were for.**
- Line at 1,000 values commits in 26–28 ms, against 3.1–3.5 s before. Bar at 1,000 commits in
  98–138 ms, against 2.3–2.5 s.
- A re-render of the screen is at the two-frame floor at every size on both platforms, against
  200–930 ms before.

**What is left is one SVG element per value, and it is the same for every chart that draws one.**
- Bar, Scatter and Heatmap each draw a rect or a circle per value, and cost about the same:
  - about 1 ms per 15 elements on iOS: 1.4–1.8 s at 20,000;
  - 2.0–2.3 s at 20,000 on Android;
  - 0.4–0.6 s at 5,000 on both.
- Line draws a path per series, so it stays at 0.2–0.35 s at 20,000 values.
- Android's step at 20,000 elements is 259–283 ms, with single steps of 6–7 s. iOS stays at one
  to two frames.

### What this says about a Canvas renderer

The case is now the charts with one mark per value at thousands of values: Scatter and Heatmap
more than Bar.
- **Bar** has a cheaper way out. At 20,000 values over 360 points a bar is under 0.02 points wide,
  so bars can be thinned to the drawing's width without changing what is seen.
- **Scatter** cannot be thinned without losing the outliers it is read for, and 20,000 points is
  ordinary data for it.
- **Heatmap** at a year by the hour is 8,760 cells, and every cell is seen.

At 5,000 elements, a first draw of 0.4–0.6 s is noticeable but usable. At 20,000, 1.4–2.5 s is not.
A Canvas renderer for those charts is worth starting, measured against this table.

## Then: dots and cells drawn as one path per fill

The table above left one SVG element per value as the cost. So #2442 draws a scatter's dots as one
path per series, and a heatmap's cells as one path per strength (32 steps), from 1,000 marks up.
On React Native, each element had been its own native view. Measured in run
[46260314432](https://github.com/iray-tno/hozo/actions/runs/46260314432); each cell is first draw,
then step median.

| case | Android before | Android after | iOS before | iOS after |
| --- | ---: | ---: | ---: | ---: |
| scatter 5,000 | 551 / 93 ms | 100 / 46 ms | 565 / 33 ms | 67 / 33 ms |
| scatter 20,000 | 2,211 / 259 ms | 322 / 138 ms | 1,450 / 66 ms | 167 / 33 ms |
| heatmap 5,000 | 1,271 / 80 ms | 322 / 46 ms | 382 / 33 ms | 100 / 33 ms |
| heatmap 20,000 | 2,499 / 276 ms | 1,314 / 95 ms | 1,400 / 49 ms | 367 / 33 ms |

**Bars were tried the same way and made worse.**
- In one path, 1,000 bars took 491 ms per step on the Android emulator and 20,000 took 6 s, against
  49 and 283 ms as separate rects.
- Every bar spans the plot's height, so the path crosses each scanline once per bar, and the
  emulator rasterizes on the CPU. iOS gained (434 ms at 20,000), but not by enough to keep it.
- Bars stay an element each. Thousands of them are thinner than a point, and want thinning to the
  drawing's width instead.

### What this says about a Canvas renderer

- **Scatter and Heatmap.** With their marks gathered, both draw 20,000 values in a third of a
  second or less on iOS. On the emulator, Scatter takes 0.3 s and Heatmap 1.3 s. That is the
  first-draw cost a Canvas renderer was wanted for, mostly removed inside SVG.
- **What is left:**
  - the emulator's 20,000-cell heatmap;
  - Bar above a few thousand values, which thinning addresses.
- Neither case is a reason to start Canvas. Measure again after thinning bars.

## Then: bars thinned to the drawing's width

Bars narrower than a point are drawn as one rect per series per point column, reaching as far as
the bars in it (`thin.ts`). At 20,000 bars across 360 points that is at most 360 rects. The model,
the table and the active datum still have a mark per value. Measured in run
[46266079854](https://github.com/iray-tno/hozo/actions/runs/46266079854); each cell is first draw,
then step median.

| bars | Android before | Android after | iOS before | iOS after |
| --- | ---: | ---: | ---: | ---: |
| 1,000 | 256 / 49 ms | 105 / 35 ms | 117 / 33 ms | 48 / 33 ms |
| 5,000 | 1,173 / 93 ms | 87 / 39 ms | 400 / 34 ms | 82 / 33 ms |
| 20,000 | 2,457 / 283 ms | 177 / 44 ms | 1,817 / 51 ms | 181 / 33 ms |

At 20,000 values, Bar now draws as fast as Line. Of the cases measured here, only the emulator's
20,000-cell heatmap (1.3 s) is still above half a second. Nothing measured calls for a Canvas
renderer (#2337).

## Then: a heatmap's rows named a line apart, and cells under a point merged

Two things were left in the 20,000-cell heatmap, 834 rows of 24 columns:
- Every row had its own name: 834 text elements, drawn over one another in 220 points.
- Every cell was a quarter of a point tall.

Row names now thin like the column names do, every k-th row so they are a line apart. Cells under
a point merge, per series per point, at the mean of their strengths (`thinTiles` in `thin.ts`), and
a corner radius under a point is dropped from the path. Only the drawing merges; the model, the
table and the tooltip keep every cell. Measured in run
[46320286572](https://github.com/iray-tno/hozo/actions/runs/46320286572); each cell is first draw,
then step median, and "before" is the table above.

| cells | Android before | Android after | iOS before | iOS after |
| --- | ---: | ---: | ---: | ---: |
| 5,000 | 322 / 46 ms | 141 / 55 ms | 100 / 33 ms | 50 / 33 ms |
| 20,000 | 1,314 / 95 ms | 171 / 61 ms | 367 / 33 ms | 83 / 33 ms |

Every case measured here now draws in under 0.35 s on both, most under 0.2 s. A step on the
emulator is 35-61 ms, against a 33 ms frame on iOS. Nothing measured calls for a Canvas renderer
(#2337).
