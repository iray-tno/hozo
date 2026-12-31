# Native pickers with TalkBack (#762)

**TalkBack announced the new time once before the next Tab on 3 of 3 button
presses, up from 0 of 3.** The [baseline run of #3223](https://github.com/iray-tno/hozo/actions/runs/52816363209/job/163490674228)
(`d66b56760`) and the [run after #3225's fix](https://github.com/iray-tno/hozo/actions/runs/52844070069/job/163584773492)
(`a51765575`) used a Pixel 6 emulator on API 36 with TalkBack 16.0.0.738667889.
Each press produced the same single app callback in both runs.

| Button press | Before: speech after Enter | After: speech after Enter |
| --- | --- | --- |
| TimePicker: increase hour | None | “10:30 AM” |
| TimePicker: increase minute by 15 | None | “10:45 AM” |
| DateTimePicker: increase hour after selecting September 25 | None | “10:30 AM” |

These are three different actions in one run per revision, not repeated
trials. The date selection, dismissal and range announcements below were
unchanged in the second run.

## Baseline walk before the fix

| Control | Action and result | What reached the speech engine |
| --- | --- | --- |
| DatePicker | Chose September 3 instead of September 10 | After dismissal, “collapsed” and “Departure date, Thursday, September 3, 2026”. This is evidence of focus return by speech, not a continuous focus trace. |
| TimePicker | Increased the hour, then the minute in 15-minute steps: 9:30 → 10:30 → 10:45 | Both presses were silent. Tabbing to each field read “Hour, 10:30 AM” and “Minute, 10:45 AM”. |
| DateRangePicker | Traversed September 10–12 | TalkBack appended “start of range” to September 10 and “end of range” to September 12. |
| DateTimePicker | September 24 → 25 preserved 9:30. Increasing the hour preserved September 25. | The day was read as selected. The hour step was silent. Back returned to “Departure, Friday, September 25, 2026 at 10:30 AM”. |

## How to compare a run

In the Native workflow's TalkBack job, inspect `talkback-speech-1/talkback-speech.json`.
The [walk](../../examples/native-demo/scripts/android-talkback.sh) sends Tab and Enter
to the [controlled example](../../examples/native-demo/FormScreen.tsx). In
`pickers`, check that `step hour`, `step minute`, `departure day` and
`departure hour` all ran. Missing controls can produce warnings rather than
fail the job. Compare each row's `changes` (app callbacks) with `said`
(TalkBack requests before the next key). The three time steps should each
say the new time once. A later field announcement does not count.

Native TimePicker has adjustable fields and buttons, not text inputs.
This walk does not test typing, swipe adjustment, touch exploration on a
phone, or VoiceOver. Those distinctions matter for [#762](https://github.com/iray-tno/hozo/issues/762).
