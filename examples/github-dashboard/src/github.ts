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
  row: { number: number; title: string; owners: string[]; tags?: string[] },
  query: string,
) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const num = `#${row.number}`
  return (
    num.includes(needle) ||
    String(row.number).includes(needle) ||
    row.title.toLowerCase().includes(needle) ||
    row.owners.some((owner) => owner.toLowerCase().includes(needle)) ||
    (row.tags ?? []).some((tag) => tag.toLowerCase().includes(needle))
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
      tags: nonAgentLabels(pull.labels),
    }
  })
}

function agents(labels: Pull['labels']) {
  return labels
    .filter((l) => l.name.startsWith('taken:'))
    .map((l) => l.name.slice(6).trim())
    .filter(Boolean)
}

function nonAgentLabels(labels: Pull['labels']) {
  return labels
    .filter((l) => !l.name.startsWith('taken:'))
    .map((l) => l.name.trim())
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
        tags: nonAgentLabels(labels),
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

export type Job = {
  id: number
  name: string
  status: string
  conclusion: string | null
  started_at: string | null
  completed_at: string | null
}

export type JobTraceSpan = {
  id: string
  label: string
  startMs: number
  durationMs: number
  status: 'ok' | 'warn' | 'error' | 'running'
  detail: string
}

function jobSpanStatus(job: Job): JobTraceSpan['status'] {
  if (job.conclusion === null || job.status === 'in_progress' || job.status === 'queued') {
    return 'running'
  }
  if (
    job.conclusion === 'failure' ||
    job.conclusion === 'timed_out' ||
    job.conclusion === 'startup_failure' ||
    job.conclusion === 'action_required'
  ) {
    return 'error'
  }
  if (
    job.conclusion === 'cancelled' ||
    job.conclusion === 'skipped' ||
    job.conclusion === 'neutral'
  ) {
    return 'warn'
  }
  return 'ok'
}

export function jobsToTraceSpans(items: readonly Job[], nowMs = Date.now()): JobTraceSpan[] {
  const spans: JobTraceSpan[] = []
  for (const job of items) {
    if (!job.started_at) continue
    const startMs = Date.parse(job.started_at)
    if (!Number.isFinite(startMs)) continue
    const endMs = job.completed_at ? Date.parse(job.completed_at) : nowMs
    const durationMs = Number.isFinite(endMs) ? Math.max(0, endMs - startMs) : 0
    spans.push({
      id: String(job.id),
      label: job.name,
      startMs,
      durationMs,
      status: jobSpanStatus(job),
      detail: job.conclusion ?? job.status,
    })
  }
  return spans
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

export type PullReview = {
  id: number
  user: { login: string } | null
  state: string
  body: string
  submitted_at?: string | null
  html_url?: string
}

export type ReviewerDecision = {
  id: number
  author: string
  state: string
  body: string
  url?: string
}

export function reviewLabel(state: string) {
  switch (state) {
    case 'APPROVED':
      return 'Approved'
    case 'CHANGES_REQUESTED':
      return 'Changes requested'
    case 'COMMENTED':
      return 'Commented'
    case 'DISMISSED':
      return 'Dismissed'
    default:
      return state
  }
}

// Keep the latest substantive review per reviewer: a plain comment after an
// approval does not erase the approval, whereas a newer decision replaces it.
export function summarizeReviews(items: readonly PullReview[]): ReviewerDecision[] {
  const byAuthor = new Map<string, ReviewerDecision>()
  for (const item of items) {
    const author = item.user?.login ?? 'unknown'
    const body = item.body?.trim() ?? ''
    const existing = byAuthor.get(author)
    const isDecision =
      item.state === 'APPROVED' || item.state === 'CHANGES_REQUESTED' || item.state === 'DISMISSED'
    if (!existing) {
      byAuthor.set(author, { id: item.id, author, state: item.state, body, url: item.html_url })
    } else if (isDecision) {
      byAuthor.set(author, {
        id: item.id,
        author,
        state: item.state,
        body: body || existing.body,
        url: item.html_url ?? existing.url,
      })
    } else if (body) {
      byAuthor.set(author, { ...existing, body, url: item.html_url ?? existing.url })
    }
  }
  return [...byAuthor.values()]
}

export async function pullReviews(repo: string, number: number, signal: AbortSignal) {
  const items: PullReview[] = await read(repo, `pulls/${number}/reviews?per_page=100`, signal)
  return { items: summarizeReviews(items), total: items.length, truncated: items.length >= 100 }
}
