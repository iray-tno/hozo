type Pull = {
  number: number
  title: string
  draft: boolean
  labels: { name: string }[]
  head: { sha: string }
}
type Run = {
  id: number
  name: string
  workflow_id: number
  head_sha: string
  conclusion: string | null
}
export function validRepo(value: string) {
  return /^[\w-]+\/[\w.-]+$/.test(value) && !['.', '..'].includes(value.split('/')[1])
}

export function matchesQuery(
  row: { number: number; title: string; owners: string[] },
  query: string,
) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const num = `#${row.number}`
  return (
    num.includes(needle) ||
    String(row.number).includes(needle) ||
    row.title.toLowerCase().includes(needle) ||
    row.owners.some((owner) => owner.toLowerCase().includes(needle))
  )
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
      kind: 'pull' as const,
      number: pull.number,
      title: pull.title,
      draft: pull.draft,
      status,
      runs: [...latest.values()],
      owners: agents(pull.labels),
    }
  })
}

function agents(labels: Pull['labels']) {
  return labels
    .filter((l) => l.name.startsWith('taken:'))
    .map((l) => l.name.slice(6).trim())
    .filter(Boolean)
}

export async function loadIssues(repo: string, signal: AbortSignal) {
  // GitHub's issues endpoint also includes pull requests.
  const items: (Pick<Pull, 'number' | 'title' | 'labels'> & { pull_request?: unknown })[] =
    await read(repo, 'issues?state=open&sort=updated&direction=desc&per_page=100', signal)
  return items
    .filter((item) => !item.pull_request)
    .map(({ number, title, labels }) => {
      const owners = agents(labels)
      return {
        kind: 'issues' as const,
        number,
        title,
        owners,
        status: owners.length ? 'Taken' : 'Unclaimed',
      }
    })
}

async function read(repo: string, path: string, signal: AbortSignal) {
  if (!validRepo(repo)) throw new Error('Enter owner/repository.')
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

export async function load(repo: string, signal: AbortSignal) {
  const pulls: Pull[] = await read(
    repo,
    'pulls?state=open&sort=updated&direction=desc&per_page=30',
    signal,
  )
  if (!pulls.length) return []
  let runs: Run[] | null = null
  try {
    runs = (await read(repo, 'actions/runs?event=pull_request&per_page=100', signal)).workflow_runs
  } catch (error) {
    if (signal.aborted) throw error
  }
  return reviews(pulls, runs)
}

type Job = {
  id: number
  name: string
  status: string
  conclusion: string | null
  started_at: string | null
  completed_at: string | null
}

export function duration(job: Job) {
  if (!job.started_at || !job.completed_at) return ''
  const seconds = Math.round((Date.parse(job.completed_at) - Date.parse(job.started_at)) / 1000)
  if (!Number.isFinite(seconds) || seconds < 0) return ''
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

export async function jobs(repo: string, id: number, signal: AbortSignal) {
  const data: { jobs: Job[]; total_count: number } = await read(
    repo,
    `actions/runs/${id}/jobs?filter=latest&per_page=100`,
    signal,
  )
  return { items: data.jobs, total: data.total_count }
}

export type PullFile = {
  filename: string
  status: string
  additions: number
  deletions: number
  changes: number
  patch?: string
  blob_url?: string
}

export type DiffLine = {
  tokens: string
  mark?: 'ins' | 'del' | 'mark'
}

export function parsePatch(patch: string): DiffLine[] {
  if (!patch) return []
  return patch
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => {
      if (line.startsWith('@@')) return { tokens: line, mark: 'mark' as const }
      if (line.startsWith('+') && !line.startsWith('+++'))
        return { tokens: line.slice(1), mark: 'ins' as const }
      if (line.startsWith('-') && !line.startsWith('---'))
        return { tokens: line.slice(1), mark: 'del' as const }
      if (line.startsWith(' ')) return { tokens: line.slice(1) }
      return { tokens: line }
    })
}

export function summarizeFiles(files: readonly PullFile[]) {
  let additions = 0
  let deletions = 0
  for (const file of files) {
    additions += file.additions
    deletions += file.deletions
  }
  return { count: files.length, additions, deletions }
}

export function safeGithubUrl(url: string | undefined, fallback: string) {
  if (url && /^https:\/\/github\.com\//.test(url)) return url
  return fallback
}

export async function pullFiles(repo: string, number: number, signal: AbortSignal) {
  const items: PullFile[] = await read(repo, `pulls/${number}/files?per_page=100`, signal)
  return { items, truncated: items.length >= 100 }
}
