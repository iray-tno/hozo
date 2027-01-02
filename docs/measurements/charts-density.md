# Charts at density: what a line of many values costs, and drawing less of it

[charts-scale.md](charts-scale.md) did not justify a Canvas renderer. #3241 asked another question:
when many values land in each pixel, can a Line or Area chart do less work without changing what a
reader can inspect? It can, and the line itself was only one of three places to save.

**Adopted.** A line is thinned when it has more than eight values to a point of plot width, about
6,000 rows on an 800 point chart. Below that the thinning could not be relied on to drop anything,
and 1,000 rows gained nothing from it.

- **Script:** `node examples/storybook-demo/scripts/measure-charts-density.mjs`. `--charts=<src>`
  times another copy of the charts' source, which is how "before" was measured.
- **Web machine:** Intel Xeon at 2.10 GHz, 4 cores, Linux, headless Chromium without a GPU, so
  painting is on the CPU. A machine with a GPU may gain less on a step. Production React bundle.
- **Data:** two series against an irregular time axis: a noisy walk with a one-row spike, a one-row
  gap and a gap of a fiftieth of the rows. `brush` shows 200 of them, and its step moves the range.
- **First draw, step:** as in charts-scale.md. 16.7 ms is one frame on this display.
- **Update:** one row arrives and one leaves, to the frame after it. **Still:** the same, until
  nothing on the chart changes any more.

## Web, 800 × 300, median of 3 pages

| kind | n | first draw | step | update | still | heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| line | 1,000 | 97 → 79 ms | 17 → 17 ms | 45 → 34 ms | 318 → 325 ms | 10 → 10 MB |
| line | 5,000 | 67 → 55 ms | 17 → 17 ms | 43 → 24 ms | 345 → 324 ms | 10 → 10 MB |
| line | 20,000 | 103 → 87 ms | 34 → 17 ms | 183 → 40 ms | 407 → 49 ms | 16 → 14 MB |
| line | 100,000 | 359 → 203 ms | 211 → 17 ms | 886 → 138 ms | 793 → 123 ms | 69 → 51 MB |
| stacked area | 1,000 | 98 → 79 ms | 17 → 17 ms | 57 → 38 ms | 334 → 316 ms | 10 → 10 MB |
| stacked area | 5,000 | 87 → 62 ms | 17 → 17 ms | 68 → 43 ms | 341 → 333 ms | 10 → 10 MB |
| stacked area | 20,000 | 159 → 90 ms | 36 → 17 ms | 284 → 55 ms | 434 → 46 ms | 20 → 15 MB |
| stacked area | 100,000 | 573 → 234 ms | 199 → 17 ms | 1,058 → 159 ms | 978 → 137 ms | 82 → 51 MB |
| brush | 20,000 | 87 → 65 ms | 27 → 17 ms | 46 → 18 ms | 354 → 314 ms | 11 → 10 MB |
| brush | 100,000 | 219 → 105 ms | 101 → 30 ms | 218 → 35 ms | 542 → 330 ms | 38 → 17 MB |

The first row of a run includes the browser warming up, so the 1,000 row first draws are no gain.

## Native, 360 × 240, median of 3 mounts

Both builds were in one Release app, taking turns, in
[one run of the `native` workflow](https://github.com/iray-tno/hozo/actions/runs/53313429423). The
chart is inside a `ChartSync`, which moves its active datum. The emulator and the simulator run on
the runner's CPU, so the times are not a phone's. The slowest step is the first: see the dates below.

Android emulator (API 36, x86_64):

| kind | n | first draw | step | slowest step | update |
| --- | ---: | ---: | ---: | ---: | ---: |
| line | 1,000 | 68 → 53 ms | 44 → 37 ms | 54 → 56 ms | 72 → 64 ms |
| line | 20,000 | 253 → 118 ms | 112 → 58 ms | 226 → 74 ms | 222 → 166 ms |
| line | 100,000 | 1,519 → 313 ms | 87 → 80 ms | 1,652 → 208 ms | 1,007 → 537 ms |
| stacked area | 1,000 | 67 → 66 ms | 45 → 39 ms | 65 → 53 ms | 72 → 70 ms |
| stacked area | 20,000 | 396 → 173 ms | 166 → 64 ms | 325 → 107 ms | 332 → 183 ms |
| stacked area | 100,000 | 1,874 → 450 ms | 99 → 87 ms | 1,280 → 187 ms | 1,418 → 674 ms |
| brush | 1,000 | 64 → 64 ms | 50 → 55 ms | 84 → 68 ms | 63 → 55 ms |
| brush | 20,000 | 147 → 75 ms | 97 → 69 ms | 152 → 84 ms | 109 → 79 ms |
| brush | 100,000 | 604 → 135 ms | 287 → 133 ms | 347 → 183 ms | 374 → 165 ms |

iOS simulator (iPhone 16):

| kind | n | first draw | step | slowest step | update |
| --- | ---: | ---: | ---: | ---: | ---: |
| line | 1,000 | 33 → 33 ms | 33 → 33 ms | 35 → 35 ms | 33 → 33 ms |
| line | 20,000 | 133 → 85 ms | 33 → 33 ms | 34 → 67 ms | 150 → 133 ms |
| line | 100,000 | 600 → 317 ms | 83 → 83 ms | 84 → 216 ms | 667 → 501 ms |
| stacked area | 1,000 | 34 → 33 ms | 33 → 33 ms | 34 → 35 ms | 33 → 33 ms |
| stacked area | 20,000 | 184 → 117 ms | 33 → 33 ms | 34 → 67 ms | 233 → 151 ms |
| stacked area | 100,000 | 948 → 518 ms | 83 → 84 ms | 85 → 235 ms | 982 → 617 ms |
| brush | 1,000 | 33 → 34 ms | 33 → 33 ms | 35 → 35 ms | 34 → 33 ms |
| brush | 20,000 | 84 → 32 ms | 83 → 34 ms | 83 → 35 ms | 83 → 34 ms |
| brush | 100,000 | 299 → 134 ms | 267 → 118 ms | 317 → 133 ms | 300 → 150 ms |

Memory in Hermes went either way between runs and shows nothing.

**What got slower:** the first step inside a `ChartSync`, on iOS: 84 to 216 ms at 100,000 rows, as
the dates are written then rather than before the first draw. The first draw is 280 ms sooner.

On Android the drawing was compared on the screen too, at 1080 × 2400: 4.84% of the inked pixels
differ by over an eighth and 0.23% by over a half at 100,000 rows of line, 0.95% and 0.06% of
stacked area. The screenshots taken on iOS were blank, so the drawing was not compared there.

## Where an update's time went

A profile of the 100,000 row line with only its path thinned, per update, out of about 860 ms:

| work | time |
| --- | ---: |
| moving the marks to their new places | 380 ms |
| garbage collection | 160 ms |
| writing every row's date | 120 ms |
| choosing what the line keeps | 8 ms |

So a faster structure for the choice, such as a segment tree, had nothing to win: one pass over the
values is already a hundredth of the update, and building a tree is a pass too. What was done:

1. **The motion left out what is not drawn.** A line keeps a point per value, for the tooltip and
   hit testing, and every frame of a 300 ms move placed all of them. A dense line now takes its new
   shape at once: its path holds whichever values were kept, so the numbers of two paths do not
   pair up.
2. **A date is written when it is read.** The summary, the tooltip and the announcement read a few.
   In a `ChartSync`, finding a date among the rows still writes them all, once, on the first step.
3. **The line is thinned** to the first, last, lowest and highest value of each half point, within
   each unbroken run.

## What can be seen

The chart against the same one drawn through every value: the share of its inked pixels that differ
by more than an eighth, and by more than a half. Worst of 1, 2 and 3 pixels to the point.

| kind | n | over an eighth | over a half |
| --- | ---: | ---: | ---: |
| line, smooth wave | 20,000 | 1.94% | 0.00% |
| line, smooth wave | 100,000 | 0.14% | 0.03% |
| line | 20,000 | 1.81% | 0.15% |
| line | 100,000 | 3.74% | 0.27% |
| line, `monotone` | 20,000 | 3.09% | 0.15% |
| line, `monotone` | 100,000 | 3.80% | 0.26% |
| stacked area | 20,000 | 0.29% | 0.03% |
| stacked area | 100,000 | 0.62% | 0.06% |

At 1,000 and 5,000 rows nothing is thinned and nothing differs. A dense `monotone` line is drawn
straight between what is kept: curving through it was further from the original, up to 12% over an
eighth.

**A shape-preserving sampler was worse.** Largest-triangle-three-buckets, given the same number of
points as the envelope kept, differed more in every dense case: 4.68% over an eighth and 3.74% over
a half on the 100,000 row wave, against 0.14% and 0.00%. It does not promise to keep a column's
extremes.

## What does not change

The domain, the ticks, `marks` (still a point per value), `centers`, hit testing, the keys,
`ChartSync`, the summary and the table all read every row. `packages/charts/src/dense.test.tsx`
checks that each column keeps its extremes, that a one-row spike is on the line, and that no gap is
bridged.
