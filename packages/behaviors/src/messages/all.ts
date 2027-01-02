// The whole catalogue, for a project that seeds its own from it. Nothing a
// component imports may reach this file: an object cannot be tree-shaken, so
// one import would put every component's words in every app.

import { hozoA2uiMessages } from './a2ui.ts'
import { hozoAudioWaveformMessages } from './audio-waveform.ts'
import { hozoBaseMessages } from './base.ts'
import { hozoCodeDiffMessages } from './code-diff.ts'
import { hozoCommitGraphMessages } from './commit-graph.ts'
import { hozoDataGridMessages } from './data-grid.ts'
import { hozoImageAnnotatorMessages } from './image-annotator.ts'
import { hozoResourceSchedulerMessages } from './resource-scheduler.ts'
import { hozoTraceWaterfallMessages } from './trace-waterfall.ts'

/**
 * Every string Hozo's components show or announce, in English, by key.
 *
 * Exported so a project can seed its catalogue from it, and so a test can
 * check none is missing. Parameters are named (`{remaining}`), because every
 * library this connects to interpolates by name.
 */
export const hozoMessages = {
  ...hozoBaseMessages,
  ...hozoAudioWaveformMessages,
  ...hozoCodeDiffMessages,
  ...hozoCommitGraphMessages,
  ...hozoDataGridMessages,
  ...hozoImageAnnotatorMessages,
  ...hozoResourceSchedulerMessages,
  ...hozoTraceWaterfallMessages,
  ...hozoA2uiMessages,
} as const

export type HozoMessageKey = keyof typeof hozoMessages

/**
 * Converts single-brace `{name}` placeholders (used by `hozoMessages` and ICU
 * MessageFormat) to i18next's double-brace `{{name}}` syntax so an i18next
 * project can seed its English catalogue directly from `hozoMessages`.
 */
export function toI18nextMessages<T extends Readonly<Record<string, string>> = typeof hozoMessages>(
  messages: T = hozoMessages as unknown as T,
): Record<keyof T, string> {
  const result: Record<string, string> = {}
  for (const [key, template] of Object.entries(messages)) {
    result[key] = template.replace(/(?<!\{)\{(\w+)\}(?!\})/g, '{{$1}}')
  }
  return result as Record<keyof T, string>
}
