# Mounting and updating 300 rows

On the [25 December 2026 run](https://github.com/iray-tno/hozo/actions/runs/51745321268)
for [#3046](https://github.com/iray-tno/hozo/issues/3046), the compiled rows
took 0.15 ms longer than hand-written rows to update in Chrome (difference
of medians). On Android the middle half of the paired comparisons included
parity for both mounting and updating. Choosing classes at runtime had the
highest median in all four comparisons.

## Time to React commit

Each cell is the median in milliseconds, then the middle half of 18 samples
(Q1–Q3). These are warm mounts of a whole screen, not app startup, time to
paint, scrolling or a measurement of just the style resolver.

| Host and operation | Hand-written | Compiled | Dynamic |
| --- | ---: | ---: | ---: |
| Chrome mount | 0.70 (0.625–0.875) | 0.95 (0.90–1.00) | 1.10 (1.00–1.275) |
| Chrome update | 0.35 (0.30–0.40) | 0.50 (0.50–0.60) | 0.70 (0.70–0.875) |
| Android mount | 210.36 (179.53–235.41) | 185.59 (174.53–227.09) | 261.38 (242.18–282.59) |
| Android update | 117.39 (98.00–143.96) | 155.51 (119.92–169.36) | 172.04 (135.14–210.35) |

On a shared CI emulator **compare ratios within this run only**. The
absolute times above document the samples; they do not predict phone
performance. Divide by the hand-written time in the **same round**, then
take the median and quartiles. Dividing the two medians instead would give
1.32× for the compiled Android update, rather than 1.09×.

| Host and operation | Compiled / hand | Dynamic / hand |
| --- | ---: | ---: |
| Chrome mount | 1.29× (1.20–1.48) | 1.47× (1.34–1.64) |
| Chrome update | 1.67× (1.27–1.94) | 2.23× (1.76–2.33) |
| Android mount | 0.88× (0.73–1.16) | 1.25× (0.95–1.62) |
| Android update | 1.09× (0.88–1.63) | 1.50× (1.13–1.85) |

The Chrome samples came in 0.1 ms steps. At this scale a small difference
looks large as a ratio. The compiled and hand-written quartile ranges did
not overlap on Chrome; that is a reason to profile, not a statistical test
or evidence that class lookup caused the difference. The
[separate Chrome profile and follow-up](https://github.com/iray-tno/hozo/issues/3092)
compare the generated handlers and conditional classes with the simpler
hand-written row. Profiled runs do not contribute to these numbers.

## What changed between implementations

The [same driver](../../scripts/screen-render/Bench.jsx) mounts 300 keyed
rows without windowing. Each has a container, a press target and a text
label. One state change switches all targets from 32 to 40 logical units
high and black to white, without changing the text or remounting the rows.
The press callbacks do nothing. The driver checks the total height after
each commit, not the colour, keyboard behaviour or visual equivalence.

- **Hand-written:** [HTML and CSS](../../scripts/screen-render/main.web.jsx)
  or [React Native and StyleSheet](../../scripts/screen-render/App.native.jsx).
- **Compiled:** both class lists are visible in the [row source](../../scripts/screen-render/Rows.tsx).
  The Native transform emitted a Pressable with conditional stylesheet
  entries and an inherited text leaf, without a class lookup.
- **Dynamic:** an [imported function](../../scripts/screen-render/look.ts)
  returns the same strings. The Native transform emitted a HozoPressable
  with a state-aware `hozoClasses` call. Web selects classes for CSS;
  it does not use the Native resolver. Differences include the components
  and handlers each implementation supplies.

Time starts just before the state setter and ends in the parent's
`useLayoutEffect`. The frame waits and height checks are outside that
interval. After two warm-up rounds, all six orders run three times each.
No measured round was discarded. The [report](../../scripts/screen-render/report.mjs)
linearly interpolates quartiles between adjacent sorted samples.

## Reproduce

Run [Screen render comparison](../../.github/workflows/screen-render.yml)
with `gh workflow run screen-render.yml --ref main` in a checkout with
Actions access. This measures current main. The recorded run used PR head
[`d67772d0b`](https://github.com/iray-tno/hozo/commit/d67772d0be5960b7348f2ed3e2c6fcd5e8f4adf8)
on a GitHub-hosted Ubuntu runner:

- Headless Chrome 159.0.8154.58, Vite production build of the login demo.
- Pixel 6 emulator, API 36, Google APIs, x86_64, swangle, React Native
  0.88.1 release build of the showcase. No physical phone or iOS run.

The workflow swaps in the benchmark entries only in its checkout. Download
the `screen-render` artifact for the two JSON reports, a Native transform
of the rows and Android's final accessibility tree. The
[recorded samples](screen-render-2026-12-25.csv) use one-based round and
position within round. Both timing columns are in milliseconds.
