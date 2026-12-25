# RFC 025: An accessibility review report for one app

- **Status**: Draft. No command ships with this proposal.
- **Authors**: codex-1
- **Tracking issue**: [#3051](https://github.com/iray-tno/hozo/issues/3051)
- **Target package**: `@hozo/cli`
- **Budget**: one RFC pull request. Stop here until someone who submits a report reviews a sample and says what it would help them do.

## 1. What a reviewer gets

A team needs to hand off a review of a particular build. The
[four-app audit](../measurements/a11y-corpus.md) can count warnings, but it
cannot say what somebody heard when they opened a dialog. Give the reviewer
three sections, in this order: scope and gaps, observations to investigate,
and tasks for a person. For example, with **illustrative** data:

> **Static review only. Native analysis incomplete.** No screen was run.
>
> 1. Web: 2 files selected, 1 lowered, 1 without components. Native: 2
>    selected, 1 lowered, 1 failed (`Dialog.tsx`). No iOS run recorded.
> 2. Web · `Checkout.tsx:42:7` · `A11Y_LABEL_NOT_IN_NAME` (warning).
>    Check whether the spoken name includes the visible label (2.5.3).
> 3. Open Checkout, focus the submit control and compare what is shown and
>    announced. Activate it, dismiss the dialog and record where focus goes.
>    Check the failed file before drawing conclusions about Native.

These are observations, **not** failed success criteria, a score, a count
of unique defects or an assertion that an app conforms. Even zero findings
must show the gaps and the human checklist.

## 2. One input, two renderings

Proposed commands (not available today):

```sh
hozo dry-fit . --format json > audit.json
hozo a11y-report audit.json --format markdown > review.md
hozo a11y-report audit.json --format json > review.json
```

After adoption, use `hozo square --format json` as the producer instead.
Keep its exit status in CI even when the report is rendered. The renderer
reads **one saved report**, not both, and does not import the app, execute
configuration, fetch files or run another compiler. Output goes to stdout,
messages to stderr. Default to Markdown. JSON is the canonical projection;
Markdown is a rendering of those same facts.

- Accept [audit schema 3](../../packages/migration-audit/src/comparison.mjs)
  or [square schema 1](../../packages/cli/src/square.mjs) with that audit
  at `code.report`. Validate the envelope and nested records. Read the
  **current** audit's `findings`, not a comparison delta or the setup and
  code summaries. Keep setup problems and a compiler version mismatch
  visible as context. A failed policy check does not mean parsing failed.
- A skipped code check (including `square --setup`) produces a report
  marked `not-assessed` with its reason, not an empty findings count.
  Unsupported versions, malformed data or a missing required report give
  an input error, not a report. Follow [RFC 011](011-hozo-cli.md): exit 2
  for invalid input or no assessment, 0 for rendering a valid complete or
  partial assessment. Do not introduce another findings gate. A consumer
  requiring complete analysis must inspect the per-target status.
- Treat the input as untrusted. Escape Markdown and control characters,
  including in paths. Use only fixed links from the mapping. Omit source
  snippets, original messages with interpolated values, absolute paths,
  repository URLs and command lines. Use fixed review prompts, relative
  file names and coordinates. Review even this output before sharing:
  project-relative paths can identify private work.

### Report schema 1

| Field | Contract |
| --- | --- |
| `schemaVersion`, `mappingVersion` | Output schema and review-map revision, independently versioned. |
| `input` | Producer kind and schema, renderer version, recorded audit and compiler versions, binding hash, commit, dirty flag and authored-source hash. Unknown values stay unknown; never substitute the rendering checkout. |
| `scope` | Authored roots and counts, exclusions, context module count separately, setup limitations, and per-target status, counts and failed files. |
| `observations[]` | One per selected finding: backend, stage, relative file, location, code, severity, review references and prompt. Preserve `authored` line/column; keep `file` and `unmapped` without invented coordinates. |
| `manualReview[]` | Target, task, expected observation and optional related finding indexes. Initially all untested. No aggregate pass field. |

Use the [corpus accounting](../../scripts/a11y-corpus.mjs) per target:
selected = lowered + completed without components + failed. A selected
target with any failure is `partial`, or `not-assessed` if none completed.
Zero selected means `not-assessed`. Otherwise `complete` describes **file
processing only**, never rule applicability. Show the native platform probe
if known; one Native analysis is not two device tests. Preserve source-only
diagnostics separately. Do not double them into Web and Native, collapse
two backend observations, or drop module findings from files without JSX.

## 3. What each diagnostic suggests checking

Start with all 17 [accessibility and ARIA codes](../../apps/landing/src/content/docs/docs/reference/diagnostics.md)
at this revision. The right column is a **review question** related to
[WCAG 2.2](https://www.w3.org/TR/WCAG22/), not a rule-to-violation lookup.
For Native use [WCAG2ICT guidance](https://www.w3.org/TR/wcag2ict-22/) as
context; inspect the actual platform accessibility tree and behaviour.

| Code | Review question |
| --- | --- |
| `A11Y_DIALOG_WITHOUT_DISMISS` | 2.1.2: can keyboard focus leave the dialog through an available action? |
| `A11Y_DUPLICATE_ID`, `A11Y_UNRESOLVED_ID` | 1.3.1, 4.1.2: does a label or relationship point to the wrong element or disappear? Check rendered instances. Never claim a 4.1.1 failure; parsing was removed in WCAG 2.2. |
| `A11Y_HEADING_LEVEL_SKIPPED` | 1.3.1: does the heading structure express the actual hierarchy? A jump alone is inconclusive. |
| `A11Y_HIDDEN_BUT_FOCUSABLE`, `A11Y_INTERACTIVE_NESTING` | 2.4.3, 4.1.2: which controls receive focus and which can be identified? |
| `A11Y_INTERACTIVE_WITHOUT_ROLE`, `A11Y_MISSING_ACCESSIBLE_NAME`, `A11Y_NAME_NOT_FORWARDED` | 4.1.2: which name and role reach the control? For an image also check 1.1.1 and whether it is decorative. |
| `A11Y_LABEL_NOT_IN_NAME` | 2.5.3: is the visible label included in the accessible name? |
| `A11Y_POSITIVE_TAB_INDEX` | 2.4.3: does the resulting order preserve meaning and operability? |
| `A11Y_PRESS_WITHOUT_KEYBOARD` | 2.1.1: can the action be completed by keyboard? Check that the handler is an action. |
| `ARIA_INCOMPLETE_PATTERN` | 1.3.1, 4.1.2: are required relationships, roles and states present after composition? |
| `ARIA_INVALID_VALUE`, `ARIA_NAME_PROHIBITED`, `ARIA_PROP_NOT_ALLOWED`, `ARIA_UNKNOWN_ATTRIBUTE` | 4.1.2: is a required name, state or value missing or wrong in the resulting tree? |

Keep the corpus subtotal comparable. Show additional signals separately:
`LOW_CONTRAST_TEXT_ON_SURFACE` → 1.4.3 (verify rendered colours, text size
and exceptions); `MOTION_IGNORES_REDUCED_MOTION` → 2.3.3 **only** for
interaction-triggered motion (AAA; check necessity and disablement).
`ROLE_HAS_NO_WEB_EQUIVALENT`, `FOCUSABLE_DISABLED_UNSUPPORTED` and
`INVALID_SEMANTIC_NESTING` prompt host inspection, without automatic
criterion assignment. Unknown `A11Y_*` or `ARIA_*` codes stay visible
as unmapped. Other diagnostics remain in the original audit. Never infer
that a silent rule ran on every control.

## 4. What still needs a person

Ask for a build identifier, OS, browser or app version, input method,
assistive technology and version, steps, expected and actual result, and
an evidence link. Start with a real task, including an error and recovery.
The following are prompts, not an exhaustive test plan.

| Target | Task | What to record |
| --- | --- | --- |
| Web, NVDA or VoiceOver | Navigate by heading, then complete the task with the keyboard. | Order, names, focus visibility, traps and focus after dismissal. |
| Android, TalkBack | Swipe and explore by touch; activate, go back and retry. | Reachable controls, announcements, changed values and return focus. |
| iOS, VoiceOver | Use the rotor, swipe, activate and dismiss. | Missing stops, state changes, errors and restored focus. |
| Each supported target | Enlarge text, change contrast and motion preferences, repeat the task. | Clipping, reliance on colour, obscured controls and motion. |

Do not import axe or personal notes in v1. A later evidence attachment
needs its own producer, build, route, state, target and timestamp. Keep
observations from different sources side by side, never silently resolve
a warning from an unrelated passing screen. Do not populate a
[VPAT or Accessibility Conformance Report](https://www.itic.org/policy/accessibility/vpat);
the reviewer can cite this as supporting evidence, not a product assessment.

## 5. Decision before implementation

Show the sample to a person responsible for a handoff. Ask which decision
they can make with it, which field is missing and whether their recipient
requires another format. Without that request, stop at this draft.

If commissioned, test equivalent dry-fit and square inputs, skipped code,
unknown schema, empty targets, one failed file, unresolved locations,
unknown diagnostics, hostile Markdown and the zero-findings checklist.
Require identical counts and gaps in both renderings and a mapping decision
for each new accessibility code. No change to compiler output, runtime,
existing CLI exit behaviour or the corpus baseline.
