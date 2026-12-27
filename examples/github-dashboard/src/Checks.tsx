import { Link, Text, View } from '@hozo/core'
import { Button } from '@hozo/ui'
import { useEffect, useState } from 'react'
import { duration, jobs, type reviews } from './github'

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
    <View className="gap-2 border-l-2 border-slate-200 pl-3">
      {error ? (
        <Text className="text-red-800">{error}</Text>
      ) : !result ? (
        <Text>Loading jobs…</Text>
      ) : (
        <>
          <Text className="text-sm text-slate-600">
            {result.items.length} of {result.total} jobs
          </Text>
          {result.items.map((job) => (
            <Link
              key={job.id}
              href={`${url}/job/${job.id}`}
              className={
                job.conclusion === 'failure' ? 'text-red-800 underline' : 'text-blue-800 underline'
              }
            >
              {job.name} · {job.conclusion ?? job.status} {duration(job)}
            </Link>
          ))}
        </>
      )}
      <Link href={url} className="text-blue-800 underline">
        Open workflow on GitHub
      </Link>
    </View>
  )
}

export function Checks({
  repo,
  runs,
}: {
  repo: string
  runs: ReturnType<typeof reviews>[number]['runs']
}) {
  const [selected, setSelected] = useState<number>()
  return (
    <View className="gap-2">
      {runs.map((run) => (
        <View key={run.id} className="gap-2">
          <Button
            size="sm"
            tone="neutral"
            onPress={() => setSelected(selected === run.id ? undefined : run.id)}
          >
            {`${selected === run.id ? 'Hide' : 'Show'} jobs · ${run.name} · ${run.conclusion ?? 'running'}`}
          </Button>
          {selected === run.id ? <Jobs repo={repo} id={run.id} /> : null}
        </View>
      ))}
    </View>
  )
}
