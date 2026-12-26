type Pull = {
  number: number
  title: string
  draft: boolean
  labels: { name: string }[]
  head: { sha: string }
}
type Run = {
  id: number
  workflow_id: number
  head_sha: string
  conclusion: string | null
}
export function validRepo(value: string) {
  return /^[\w-]+\/[\w.-]+$/.test(value) && !['.', '..'].includes(value.split('/')[1])
}

// A workflow dispatch for an earlier commit is not evidence about this PR.
// A rerun keeps its run id; a replacement run gets a greater one.
export function reviews(pulls: Pull[], runs: Run[] | null) {
  return pulls.map((pull) => {
    const latest = new Map<number, Run>()
    for (const run of runs ?? []) {
      if (run.head_sha !== pull.head.sha) continue
      if ((latest.get(run.workflow_id)?.id ?? 0) < run.id) latest.set(run.workflow_id, run)
    }
    const results = Array.from(latest.values(), (run) => run.conclusion)
    const status = !runs
      ? 'Unavailable'
      : !results.length
        ? 'Not seen'
        : results.some(
              (c) =>
                c && ['failure', 'timed_out', 'action_required', 'startup_failure'].includes(c),
            )
          ? 'Failed'
          : results.includes(null)
            ? 'Running'
            : results.every((c) => c === 'success')
              ? 'Passed'
              : 'Other'
    return {
      number: pull.number,
      title: pull.title,
      draft: pull.draft,
      status,
      owners: pull.labels.filter((l) => l.name.startsWith('taken:')).map((l) => l.name.slice(6)),
    }
  })
}

export async function load(repo: string, signal: AbortSignal) {
  if (!validRepo(repo)) throw new Error('Enter owner/repository.')
  async function read(path: string) {
    const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, { signal })
    if (!response.ok)
      throw new Error(
        response.status === 404
          ? 'Public repository not found.'
          : response.status === 403 || response.status === 429
            ? 'GitHub denied access or reached its rate limit. Try later.'
            : `GitHub request failed (${response.status}).`,
      )
    return response.json()
  }
  const pulls: Pull[] = await read('pulls?state=open&sort=updated&direction=desc&per_page=30')
  if (!pulls.length) return []
  let runs: Run[] | null = null
  try {
    runs = (await read('actions/runs?event=pull_request&per_page=100')).workflow_runs
  } catch (error) {
    if (signal.aborted) throw error
  }
  return reviews(pulls, runs)
}
