import { View } from '@hozo/core'
import { type TraceSpan, TraceWaterfall } from '@hozo/ui'

const spans: TraceSpan[] = [
  { id: 'ci', label: 'PR checks', startMs: 0, durationMs: 4200, group: 'workflow' },
  { id: 'lint', parentId: 'ci', label: 'lint', startMs: 0, durationMs: 650, group: 'check' },
  {
    id: 'build',
    parentId: 'ci',
    label: 'build native',
    startMs: 400,
    durationMs: 2100,
    group: 'rust',
  },
  {
    id: 'test',
    parentId: 'ci',
    label: 'integration tests',
    startMs: 2500,
    durationMs: 1700,
    status: 'error',
    group: 'playwright',
    detail: 'Assertion failed in check-components.mjs (exit code 1).',
  },
  {
    id: 'retry',
    parentId: 'test',
    label: 'retry shard 2',
    startMs: 3200,
    durationMs: 1000,
    status: 'warn',
    group: 'playwright',
  },
]

export function TraceWaterfallDemo() {
  return (
    <View className="w-full max-w-2xl">
      <TraceWaterfall title="CI workflow #3176" spans={spans} defaultSelectedId="test" />
    </View>
  )
}
