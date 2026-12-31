import { Link, Text, View } from '@hozo/core'
import { Alert, Button, TraceWaterfall } from '@hozo/ui'
import { useEffect, useState } from 'react'
import { duration, jobs, jobsToTraceSpans, type reviews } from './github'

function Jobs({ repo, id }: { repo: string; id: number }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof jobs>>>()
  const [error, setError] = useState('')
  useEffect(() => {
    const request = new AbortController()
    jobs(repo, id, request.signal)
      .then((data) => {
        if (!request.signal.aborted) setResult(data)
      })
      .catch((reason) => {
        if (!request.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Jobs unavailable.')
      })
    return () => request.abort()
  }, [repo, id])
  const url = `https://github.com/${repo}/actions/runs/${id}`
  return (
    <View className="gap-2 border-l-2 border-hozo-border pl-3">
      {error ? (
        <Alert tone="danger" live="polite">
          {error}
        </Alert>
      ) : !result ? (
        <Text className="text-hozo-text-muted">Loading jobs…</Text>
      ) : (
        <>
          <Text className="text-sm text-hozo-text-muted">
            {result.total
              ? `${result.items.length} of ${result.total} jobs`
              : 'No jobs have started.'}
          </Text>
          {(() => {
            const spans = jobsToTraceSpans(result.items)
            return spans.length > 0 ? <TraceWaterfall title="Job timeline" spans={spans} /> : null
          })()}
          {result.items.map((job) => (
            <Link
              key={job.id}
              href={`${url}/job/${job.id}`}
              className={
                job.conclusion === 'failure'
                  ? 'text-hozo-danger-text underline'
                  : 'text-hozo-accent-text underline'
              }
            >
              {job.name} · {job.conclusion ?? job.status} {duration(job)}
            </Link>
          ))}
        </>
      )}
      <Link href={url} className="text-hozo-accent-text underline">
        Open workflow on GitHub
      </Link>
    </View>
  )
}

export function Checks({
  repo,
  number,
  runs,
}: {
  repo: string
  number: number
  runs: ReturnType<typeof reviews>[number]['runs']
}) {
  const [selected, setSelected] = useState<number>()
  return (
    <View className="gap-2">
      {runs.map((run) => {
        const title = `${selected === run.id ? 'Hide' : 'Show'} jobs · ${run.name} · ${(run.conclusion ?? 'running').replaceAll('_', ' ')}`
        return (
          <View key={run.id} className="gap-2">
            <Button
              accessibilityLabel={`${title}, #${number}`}
              size="sm"
              tone="neutral"
              onPress={() => setSelected(selected === run.id ? undefined : run.id)}
            >
              {title}
            </Button>
            {selected === run.id ? <Jobs repo={repo} id={run.id} /> : null}
          </View>
        )
      })}
    </View>
  )
}
