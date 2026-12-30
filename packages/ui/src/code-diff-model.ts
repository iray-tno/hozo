/**
 * Pure diff data model for `CodeDiff` (#3175).
 *
 * Platform-agnostic and dependency-free: parses git/GitHub unified patches,
 * computes line diffs from `oldText` / `newText` pairs via LCS with bounded
 * fallback, and pairs insertions/deletions into side-by-side split rows.
 */

export type CodeDiffLineKind = 'context' | 'add' | 'del'
export type CodeDiffView = 'unified' | 'split'

export interface CodeDiffLine {
  kind: CodeDiffLineKind
  text: string
  oldLine: number | null
  newLine: number | null
}

export interface CodeDiffHunk {
  id: string
  header: string
  oldStart: number
  oldCount: number
  newStart: number
  newCount: number
  lines: readonly CodeDiffLine[]
}

export interface CodeDiffSplitRow {
  left: CodeDiffLine | null
  right: CodeDiffLine | null
}

export interface CodeDiffSummary {
  additions: number
  deletions: number
  hunks: number
}

export interface DiffTextOptions {
  /** Number of unchanged context lines around each change. Defaults to 3. */
  contextLines?: number
}

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/
/** Maximum `old * new` DP cells before switching to a linear fallback diff. */
const MAX_LCS_CELLS = 250_000

function normalizeLines(text: string): string[] {
  if (text.length === 0) return []
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const parts = normalized.split('\n')
  if (parts.length > 1 && parts.at(-1) === '') parts.pop()
  return parts
}

/**
 * Parses a git/GitHub unified diff string into structured hunks with dual
 * old/new line numbers. Bare `+`/`-`/` ` patches without `@@` headers are
 * wrapped in a single synthetic hunk starting at line 1.
 */
export function parseUnifiedDiff(patch: string): CodeDiffHunk[] {
  const raw = patch.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (!raw.trim()) return []
  const lines = raw.split('\n')
  if (lines.length > 1 && lines.at(-1) === '') lines.pop()

  const hunks: CodeDiffHunk[] = []
  let current: {
    id: string
    header: string
    oldStart: number
    oldCount: number
    newStart: number
    newCount: number
    lines: CodeDiffLine[]
  } | null = null
  let oldLine = 1
  let newLine = 1
  // What the open hunk's header still promises. A hunk ends where its counts
  // do and not at the next `@@`: between two files of one patch are lines
  // such as `--- a/b.ts`, which would otherwise read as a deletion.
  let oldLeft = 0
  let newLeft = 0

  const ensureSyntheticHunk = () => {
    if (current) return current
    current = {
      id: `hunk-${hunks.length}`,
      header: '@@ -1 +1 @@',
      oldStart: 1,
      oldCount: 0,
      newStart: 1,
      newCount: 0,
      lines: [],
    }
    hunks.push(current)
    oldLine = 1
    newLine = 1
    // No header, so nothing says where it ends.
    oldLeft = Number.POSITIVE_INFINITY
    newLeft = Number.POSITIVE_INFINITY
    return current
  }

  for (const rawLine of lines) {
    const match = HUNK_HEADER.exec(rawLine)
    if (match) {
      const oldStart = Number(match[1])
      const oldCount = match[2] === undefined ? 1 : Number(match[2])
      const newStart = Number(match[3])
      const newCount = match[4] === undefined ? 1 : Number(match[4])
      current = {
        id: `hunk-${hunks.length}`,
        header: rawLine,
        oldStart,
        oldCount,
        newStart,
        newCount,
        lines: [],
      }
      hunks.push(current)
      oldLine = oldStart
      newLine = newStart
      oldLeft = oldCount
      newLeft = newCount
      continue
    }

    if (current && oldLeft <= 0 && newLeft <= 0) continue

    if (
      !current &&
      (rawLine.startsWith('diff --git ') ||
        rawLine.startsWith('index ') ||
        rawLine.startsWith('--- ') ||
        rawLine.startsWith('+++ ') ||
        rawLine.startsWith('new file mode') ||
        rawLine.startsWith('deleted file mode') ||
        rawLine.startsWith('old mode') ||
        rawLine.startsWith('new mode') ||
        rawLine.startsWith('rename from') ||
        rawLine.startsWith('rename to'))
    ) {
      continue
    }

    if (rawLine.startsWith('\\ No newline at end of file')) {
      continue
    }

    const prefix = rawLine[0]
    if (prefix === '+') {
      const hunk = ensureSyntheticHunk()
      hunk.lines.push({
        kind: 'add',
        text: rawLine.slice(1),
        oldLine: null,
        newLine,
      })
      newLine++
      newLeft--
    } else if (prefix === '-') {
      const hunk = ensureSyntheticHunk()
      hunk.lines.push({
        kind: 'del',
        text: rawLine.slice(1),
        oldLine,
        newLine: null,
      })
      oldLine++
      oldLeft--
    } else if (prefix === ' ' || rawLine === '') {
      if (!current && rawLine === '') continue
      const hunk = ensureSyntheticHunk()
      hunk.lines.push({
        kind: 'context',
        text: rawLine.startsWith(' ') ? rawLine.slice(1) : rawLine,
        oldLine,
        newLine,
      })
      oldLine++
      newLine++
      oldLeft--
      newLeft--
    } else if (current) {
      current.lines.push({
        kind: 'context',
        text: rawLine,
        oldLine,
        newLine,
      })
      oldLine++
      newLine++
      oldLeft--
      newLeft--
    }
  }

  // Recompute counts for synthetic hunks where header omitted them.
  for (const hunk of hunks) {
    if (hunk.oldCount === 0 && hunk.newCount === 0 && hunk.lines.length > 0) {
      let oc = 0
      let nc = 0
      for (const line of hunk.lines) {
        if (line.oldLine !== null) oc++
        if (line.newLine !== null) nc++
      }
      hunk.oldCount = oc
      hunk.newCount = nc
      hunk.header = `@@ -${hunk.oldStart},${oc} +${hunk.newStart},${nc} @@`
    }
  }

  return hunks
}

interface RawEdit {
  kind: CodeDiffLineKind
  text: string
  oldLine: number | null
  newLine: number | null
}

function computeRawEdits(oldLines: readonly string[], newLines: readonly string[]): RawEdit[] {
  const n = oldLines.length
  const m = newLines.length

  // Strip common prefix and suffix to keep the DP table small for realistic edits.
  let prefix = 0
  while (prefix < n && prefix < m && oldLines[prefix] === newLines[prefix]) {
    prefix++
  }
  let suffix = 0
  while (
    suffix < n - prefix &&
    suffix < m - prefix &&
    oldLines[n - 1 - suffix] === newLines[m - 1 - suffix]
  ) {
    suffix++
  }

  const edits: RawEdit[] = []
  for (let i = 0; i < prefix; i++) {
    edits.push({ kind: 'context', text: oldLines[i] ?? '', oldLine: i + 1, newLine: i + 1 })
  }

  const midOld = oldLines.slice(prefix, n - suffix)
  const midNew = newLines.slice(prefix, m - suffix)
  const r = midOld.length
  const c = midNew.length

  if (r === 0 && c === 0) {
    // Identical inputs.
  } else if (r * c > MAX_LCS_CELLS) {
    // Bounded linear fallback when two huge unrelated files are compared.
    for (let i = 0; i < r; i++) {
      edits.push({ kind: 'del', text: midOld[i] ?? '', oldLine: prefix + i + 1, newLine: null })
    }
    for (let j = 0; j < c; j++) {
      edits.push({ kind: 'add', text: midNew[j] ?? '', oldLine: null, newLine: prefix + j + 1 })
    }
  } else {
    const stride = c + 1
    const dp = new Uint32Array((r + 1) * stride)
    for (let i = r - 1; i >= 0; i--) {
      for (let j = c - 1; j >= 0; j--) {
        if (midOld[i] === midNew[j]) {
          dp[i * stride + j] = (dp[(i + 1) * stride + (j + 1)] ?? 0) + 1
        } else {
          const down = dp[(i + 1) * stride + j] ?? 0
          const right = dp[i * stride + (j + 1)] ?? 0
          dp[i * stride + j] = down >= right ? down : right
        }
      }
    }

    let i = 0
    let j = 0
    while (i < r && j < c) {
      if (midOld[i] === midNew[j]) {
        edits.push({
          kind: 'context',
          text: midOld[i] ?? '',
          oldLine: prefix + i + 1,
          newLine: prefix + j + 1,
        })
        i++
        j++
      } else if ((dp[(i + 1) * stride + j] ?? 0) >= (dp[i * stride + (j + 1)] ?? 0)) {
        edits.push({
          kind: 'del',
          text: midOld[i] ?? '',
          oldLine: prefix + i + 1,
          newLine: null,
        })
        i++
      } else {
        edits.push({
          kind: 'add',
          text: midNew[j] ?? '',
          oldLine: null,
          newLine: prefix + j + 1,
        })
        j++
      }
    }
    while (i < r) {
      edits.push({ kind: 'del', text: midOld[i] ?? '', oldLine: prefix + i + 1, newLine: null })
      i++
    }
    while (j < c) {
      edits.push({ kind: 'add', text: midNew[j] ?? '', oldLine: null, newLine: prefix + j + 1 })
      j++
    }
  }

  for (let k = 0; k < suffix; k++) {
    const oi = n - suffix + k
    const ni = m - suffix + k
    edits.push({ kind: 'context', text: oldLines[oi] ?? '', oldLine: oi + 1, newLine: ni + 1 })
  }

  return edits
}

/**
 * Computes structured unified diff hunks between `oldText` and `newText`.
 */
export function diffTextLines(
  oldText: string,
  newText: string,
  options: DiffTextOptions = {},
): CodeDiffHunk[] {
  const contextLines = Math.max(0, Math.floor(options.contextLines ?? 3))
  const edits = computeRawEdits(normalizeLines(oldText), normalizeLines(newText))
  const changeIndices: number[] = []
  for (let i = 0; i < edits.length; i++) {
    if (edits[i]?.kind !== 'context') changeIndices.push(i)
  }
  if (changeIndices.length === 0) return []

  const ranges: Array<{ start: number; end: number }> = []
  for (const idx of changeIndices) {
    const start = Math.max(0, idx - contextLines)
    const end = Math.min(edits.length - 1, idx + contextLines)
    const prev = ranges.at(-1)
    if (prev && start <= prev.end + 1) {
      prev.end = Math.max(prev.end, end)
    } else {
      ranges.push({ start, end })
    }
  }

  return ranges.map((range, hunkIndex) => {
    const slice = edits.slice(range.start, range.end + 1)
    let oldStart = 0
    let newStart = 0
    let oldCount = 0
    let newCount = 0
    for (const line of slice) {
      if (line.oldLine !== null) {
        if (oldStart === 0) oldStart = line.oldLine
        oldCount++
      }
      if (line.newLine !== null) {
        if (newStart === 0) newStart = line.newLine
        newCount++
      }
    }
    // With no lines on a side, a unified diff names the line before the change.
    for (let i = range.start - 1; i >= 0 && (oldStart === 0 || newStart === 0); i--) {
      if (oldStart === 0) oldStart = edits[i]?.oldLine ?? 0
      if (newStart === 0) newStart = edits[i]?.newLine ?? 0
    }
    const header = `@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`
    return {
      id: `hunk-${hunkIndex}`,
      header,
      oldStart,
      oldCount,
      newStart,
      newCount,
      lines: slice,
    }
  })
}

/**
 * Pairs lines of a hunk into side-by-side split rows: context lines appear on
 * both sides, and adjacent delete/add blocks pair row-by-row.
 */
export function splitHunkRows(hunk: CodeDiffHunk): CodeDiffSplitRow[] {
  const rows: CodeDiffSplitRow[] = []
  let i = 0
  const { lines } = hunk
  while (i < lines.length) {
    const line = lines[i]
    if (!line) break
    if (line.kind === 'context') {
      rows.push({ left: line, right: line })
      i++
      continue
    }
    const dels: CodeDiffLine[] = []
    const adds: CodeDiffLine[] = []
    while (i < lines.length && lines[i]?.kind !== 'context') {
      const current = lines[i]
      if (!current) break
      if (current.kind === 'del') dels.push(current)
      else adds.push(current)
      i++
    }
    const count = Math.max(dels.length, adds.length)
    for (let k = 0; k < count; k++) {
      rows.push({
        left: dels[k] ?? null,
        right: adds[k] ?? null,
      })
    }
  }
  return rows
}

/** Counts total additions, deletions, and hunks across a diff. */
export function summarizeDiff(hunks: readonly CodeDiffHunk[]): CodeDiffSummary {
  let additions = 0
  let deletions = 0
  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.kind === 'add') additions++
      else if (line.kind === 'del') deletions++
    }
  }
  return { additions, deletions, hunks: hunks.length }
}
