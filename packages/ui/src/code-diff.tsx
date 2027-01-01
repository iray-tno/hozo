/**
 * A reviewable diff viewer for Web and React Native (#3175).
 *
 * Accepts a unified git/GitHub `patch`, a pair of `oldText`/`newText` strings,
 * or pre-parsed `hunks`. Renders dual old/new line numbers, non-color `+`/`-`
 * sign prefixes, collapsible hunks, unified/split layout switching, and
 * hunk-to-hunk navigation using `@hozo/core` primitives and semantic tokens.
 */

import {
  cx,
  hozoCodeDiffMessages,
  Pressable,
  ScrollView,
  Section,
  Text,
  useHozoMessage,
  View,
} from '@hozo/core'
import { useMemo, useRef, useState } from 'react'
import { HozoButton } from './button.tsx'
import {
  type CodeDiffHunk,
  type CodeDiffLine,
  type CodeDiffView,
  diffTextLines,
  parseUnifiedDiff,
  splitHunkRows,
  summarizeDiff,
} from './code-diff-model.ts'
import { HozoBadge } from './status.tsx'

export type {
  CodeDiffHunk,
  CodeDiffLine,
  CodeDiffLineKind,
  CodeDiffSplitRow,
  CodeDiffSummary,
  CodeDiffView,
  DiffTextOptions,
} from './code-diff-model.ts'
export { diffTextLines, parseUnifiedDiff, splitHunkRows, summarizeDiff } from './code-diff-model.ts'

export interface HozoCodeDiffProps {
  /** Unified diff string (git/GitHub patch format). Takes precedence over `oldText`/`newText`. */
  patch?: string
  /** Original file content when comparing two strings directly. */
  oldText?: string
  /** Updated file content when comparing two strings directly. */
  newText?: string
  /** Pre-parsed hunks. Takes precedence over `patch` and `oldText`/`newText`. */
  hunks?: readonly CodeDiffHunk[]
  /** File path or heading shown in the diff header. */
  title?: string
  /** Controlled view mode (`unified` or `split`). */
  view?: CodeDiffView
  /** Initial view mode when uncontrolled. Defaults to `unified`. */
  defaultView?: CodeDiffView
  /** Called when the user switches between `unified` and `split` views. */
  onViewChange?: (view: CodeDiffView) => void
  /** Allow collapsing individual hunks. Defaults to `true`. */
  collapsible?: boolean
  /** Show old and new line numbers in the gutter. Defaults to `true`. */
  showLineNumbers?: boolean
  /** Context lines around each change when diffing `oldText` and `newText`. Defaults to 3. */
  contextLines?: number
  /** Accessible name for the diff region. Falls back to `title` or `"Code diff"`. */
  accessibilityLabel?: string
  /** Optional message shown when there are no differences. */
  emptyMessage?: string
  /** Extra classes applied to the outer surface frame. */
  className?: string
}

const FRAME =
  'flex w-full flex-col overflow-hidden rounded-hozo-surface border border-hozo-border bg-hozo-surface text-sm text-hozo-text-body shadow-hozo-surface'
const HEADER =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const HEADER_LEFT = 'flex min-w-0 max-w-full flex-row flex-wrap items-center gap-2'
const HEADER_TITLE = 'max-w-full web:wrap-anywhere font-mono text-xs font-semibold text-hozo-text'
const CONTROLS = 'flex max-w-full flex-row flex-wrap items-center gap-2'
const STATUS_LINE =
  'border-b border-hozo-border-subtle bg-hozo-surface px-3 py-1 text-xs text-hozo-text-muted'
const EMPTY = 'px-4 py-6 text-center text-sm text-hozo-text-muted'

const HUNK_CONTAINER = 'flex flex-col border-b border-hozo-border-subtle'
const HUNK_CONTAINER_ACTIVE =
  'flex flex-col border-b border-hozo-border-subtle border-s-2 border-s-hozo-accent'
const HUNK_HEADER_BTN =
  'flex min-h-8 w-full flex-row items-center justify-between gap-2 border-b border-hozo-border-subtle bg-hozo-surface-sunken px-3 py-2 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-hozo-focus'
const HUNK_HEADER_STATIC =
  'flex min-h-8 w-full flex-row items-center justify-between gap-2 border-b border-hozo-border-subtle bg-hozo-surface-sunken px-3 py-2'
const HUNK_HEADER_TEXT = 'font-mono text-xs text-hozo-text-muted'
const HUNK_TOGGLE_TEXT = 'text-xs font-medium text-hozo-accent-text'

const LINES_WRAP = 'flex min-w-full flex-col'
const ROW_CONTEXT = 'flex flex-row items-stretch bg-hozo-surface'
const ROW_ADD = 'flex flex-row items-stretch bg-hozo-code-insert-bg'
const ROW_DEL = 'flex flex-row items-stretch bg-hozo-code-delete-bg'
const ROW_EMPTY = 'flex flex-row items-stretch bg-hozo-surface-sunken'

const LINE_NUM =
  'w-10 shrink-0 select-none border-e border-hozo-border-subtle px-2 py-1 text-end font-mono text-xs text-hozo-text-muted'
const SIGN_CONTEXT =
  'w-5 shrink-0 select-none py-1 text-center font-mono text-xs text-hozo-text-muted'
const SIGN_ADD =
  'w-5 shrink-0 select-none py-1 text-center font-mono text-xs font-semibold text-hozo-code-insert'
const SIGN_DEL =
  'w-5 shrink-0 select-none py-1 text-center font-mono text-xs font-semibold text-hozo-code-delete'

const CODE_CONTEXT = 'flex-1 px-2 py-1 font-mono text-xs text-hozo-text-body'
const CODE_ADD = 'flex-1 px-2 py-1 font-mono text-xs text-hozo-code-insert'
const CODE_DEL = 'flex-1 px-2 py-1 font-mono text-xs text-hozo-code-delete'

const SPLIT_ROW = 'flex min-w-full flex-row items-stretch border-b border-hozo-border-subtle'
const SPLIT_HALF_LEFT = 'flex min-w-64 flex-1 flex-row items-stretch border-e border-hozo-border'
const SPLIT_HALF_RIGHT = 'flex min-w-64 flex-1 flex-row items-stretch'

/** What both a DOM element and a React Native one have here. */
type Focusable = { focus?: () => void }

/** A collapsed hunk of one patch is not the same hunk of the next one. */
function hunkKey(hunk: CodeDiffHunk): string {
  return `${hunk.id} ${hunk.header}`
}

function formatLineNumber(num: number | null): string {
  return num === null ? '' : String(num)
}

function UnifiedLineRow({
  line,
  showLineNumbers,
}: {
  line: CodeDiffLine
  showLineNumbers: boolean
}) {
  const sign = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '

  return (
    <View className={line.kind === 'add' ? ROW_ADD : line.kind === 'del' ? ROW_DEL : ROW_CONTEXT}>
      {showLineNumbers ? (
        <>
          <Text className={LINE_NUM} aria-hidden={true}>
            {formatLineNumber(line.oldLine)}
          </Text>
          <Text className={LINE_NUM} aria-hidden={true}>
            {formatLineNumber(line.newLine)}
          </Text>
        </>
      ) : null}
      <Text
        className={line.kind === 'add' ? SIGN_ADD : line.kind === 'del' ? SIGN_DEL : SIGN_CONTEXT}
      >
        {sign}
      </Text>
      <Text
        className={line.kind === 'add' ? CODE_ADD : line.kind === 'del' ? CODE_DEL : CODE_CONTEXT}
        selectable
      >
        {line.text || ' '}
      </Text>
    </View>
  )
}

function SplitCell({
  line,
  side,
  showLineNumbers,
}: {
  line: CodeDiffLine | null
  side: 'left' | 'right'
  showLineNumbers: boolean
}) {
  if (!line) {
    return (
      <View className={side === 'left' ? SPLIT_HALF_LEFT : SPLIT_HALF_RIGHT}>
        <View className={cx(ROW_EMPTY, 'flex-1')}>
          {showLineNumbers ? <Text className={LINE_NUM}> </Text> : null}
          <Text className={SIGN_CONTEXT}> </Text>
          <Text className={CODE_CONTEXT}> </Text>
        </View>
      </View>
    )
  }

  const sign = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '
  const lineNumber = side === 'left' ? line.oldLine : line.newLine

  return (
    <View className={side === 'left' ? SPLIT_HALF_LEFT : SPLIT_HALF_RIGHT}>
      <View
        className={cx(
          line.kind === 'add' ? ROW_ADD : line.kind === 'del' ? ROW_DEL : ROW_CONTEXT,
          'flex-1',
        )}
      >
        {showLineNumbers ? (
          <Text className={LINE_NUM} aria-hidden={true}>
            {formatLineNumber(lineNumber)}
          </Text>
        ) : null}
        <Text
          className={line.kind === 'add' ? SIGN_ADD : line.kind === 'del' ? SIGN_DEL : SIGN_CONTEXT}
        >
          {sign}
        </Text>
        <Text
          className={line.kind === 'add' ? CODE_ADD : line.kind === 'del' ? CODE_DEL : CODE_CONTEXT}
          selectable
        >
          {line.text || ' '}
        </Text>
      </View>
    </View>
  )
}

export function HozoCodeDiff({
  patch,
  oldText,
  newText,
  hunks: explicitHunks,
  title,
  view: controlledView,
  defaultView = 'unified',
  onViewChange,
  collapsible = true,
  showLineNumbers = true,
  contextLines = 3,
  accessibilityLabel,
  emptyMessage,
  className,
}: HozoCodeDiffProps) {
  const say = useHozoMessage(hozoCodeDiffMessages)
  const [uncontrolledView, setUncontrolledView] = useState<CodeDiffView>(defaultView)
  const activeView = controlledView ?? uncontrolledView

  const hunks = useMemo(() => {
    if (explicitHunks) return explicitHunks
    if (patch !== undefined) return parseUnifiedDiff(patch)
    if (oldText !== undefined || newText !== undefined) {
      return diffTextLines(oldText ?? '', newText ?? '', { contextLines })
    }
    return []
  }, [explicitHunks, patch, oldText, newText, contextLines])

  const summary = useMemo(() => summarizeDiff(hunks), [hunks])
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [activeHunk, setActiveHunk] = useState(0)
  const headers = useRef<(Focusable | null)[]>([])
  const [announcement, setAnnouncement] = useState('')
  const clampedActive = hunks.length > 0 ? Math.min(activeHunk, hunks.length - 1) : 0

  const setView = (next: CodeDiffView) => {
    if (controlledView === undefined) setUncontrolledView(next)
    onViewChange?.(next)
    setAnnouncement(
      say(next === 'split' ? 'hozo.codeDiff.switchedSplit' : 'hozo.codeDiff.switchedUnified'),
    )
  }

  const toggleHunk = (hunk: CodeDiffHunk, index: number) => {
    const nextCollapsed = !collapsed[hunkKey(hunk)]
    setCollapsed((prev) => ({ ...prev, [hunkKey(hunk)]: nextCollapsed }))
    setActiveHunk(index)
    setAnnouncement(
      say(nextCollapsed ? 'hozo.codeDiff.collapsed' : 'hozo.codeDiff.expanded', {
        index: index + 1,
        count: hunks.length,
      }),
    )
  }

  const stepHunk = (delta: -1 | 1) => {
    if (hunks.length === 0) return
    const next = (clampedActive + delta + hunks.length) % hunks.length
    setActiveHunk(next)
    const target = hunks[next]
    if (target && collapsed[hunkKey(target)]) {
      setCollapsed((prev) => ({ ...prev, [hunkKey(target)]: false }))
    }
    setAnnouncement(
      say('hozo.codeDiff.atHunk', {
        index: next + 1,
        count: hunks.length,
        header: target?.header ?? '',
      }),
    )
    // On the Web, focus brings the header into view and lets a keyboard go on from
    // there. React Native has no scroller to ask here: the app owns it.
    headers.current[next]?.focus?.()
  }

  const label =
    accessibilityLabel ??
    (title ? say('hozo.codeDiff.labelNamed', { title }) : say('hozo.codeDiff.label'))

  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={HEADER}>
        <View className={HEADER_LEFT}>
          {title ? <Text className={HEADER_TITLE}>{title}</Text> : null}
          <HozoBadge tone="accent">{`+${summary.additions}`}</HozoBadge>
          <HozoBadge tone="danger">{`-${summary.deletions}`}</HozoBadge>
          <HozoBadge tone="neutral">
            {say(summary.hunks === 1 ? 'hozo.codeDiff.oneHunk' : 'hozo.codeDiff.hunks', {
              count: summary.hunks,
            })}
          </HozoBadge>
        </View>
        <View className={CONTROLS}>
          {hunks.length > 1 ? (
            <>
              <HozoButton size="sm" tone="neutral" onPress={() => stepHunk(-1)}>
                {say('hozo.codeDiff.previousHunk')}
              </HozoButton>
              <HozoButton size="sm" tone="neutral" onPress={() => stepHunk(1)}>
                {say('hozo.codeDiff.nextHunk')}
              </HozoButton>
            </>
          ) : null}
          <HozoButton
            size="sm"
            tone={activeView === 'unified' ? 'accent' : 'neutral'}
            aria-pressed={activeView === 'unified'}
            onPress={() => setView('unified')}
          >
            {say('hozo.codeDiff.unified')}
          </HozoButton>
          <HozoButton
            size="sm"
            tone={activeView === 'split' ? 'accent' : 'neutral'}
            aria-pressed={activeView === 'split'}
            onPress={() => setView('split')}
          >
            {say('hozo.codeDiff.split')}
          </HozoButton>
        </View>
      </View>

      {/* Always here: a reader watches it for changes, and one that arrives with
          its first message in it may not be read. */}
      <View role="status" aria-live="polite">
        {announcement ? (
          <View className={STATUS_LINE}>
            <Text className={HUNK_HEADER_TEXT}>{announcement}</Text>
          </View>
        ) : null}
      </View>

      {hunks.length === 0 ? (
        <Text className={EMPTY}>{emptyMessage ?? say('hozo.codeDiff.empty')}</Text>
      ) : (
        hunks.map((hunk, index) => {
          const isCollapsed = Boolean(collapsed[hunkKey(hunk)])
          const isActive = hunks.length > 1 && index === clampedActive
          const splitRows = activeView === 'split' && !isCollapsed ? splitHunkRows(hunk) : null

          return (
            <View key={hunk.id} className={isActive ? HUNK_CONTAINER_ACTIVE : HUNK_CONTAINER}>
              {collapsible ? (
                <Pressable
                  ref={(node: Focusable | null) => {
                    headers.current[index] = node
                  }}
                  className={HUNK_HEADER_BTN}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !isCollapsed }}
                  onPress={() => toggleHunk(hunk, index)}
                >
                  <Text className={HUNK_HEADER_TEXT}>{hunk.header}</Text>
                  <Text className={HUNK_TOGGLE_TEXT}>
                    {say(isCollapsed ? 'hozo.codeDiff.expand' : 'hozo.codeDiff.collapse')}
                  </Text>
                </Pressable>
              ) : (
                <View
                  ref={(node: Focusable | null) => {
                    headers.current[index] = node
                  }}
                  tabIndex={-1}
                  className={HUNK_HEADER_STATIC}
                >
                  <Text className={HUNK_HEADER_TEXT}>{hunk.header}</Text>
                </View>
              )}

              {!isCollapsed ? (
                <ScrollView horizontal>
                  <View className={LINES_WRAP}>
                    {splitRows
                      ? splitRows.map((row) => (
                          <View
                            key={`${hunk.id}-s-${row.left?.oldLine ?? 'x'}-${row.right?.newLine ?? 'x'}`}
                            className={SPLIT_ROW}
                          >
                            <SplitCell
                              line={row.left}
                              side="left"
                              showLineNumbers={showLineNumbers}
                            />
                            <SplitCell
                              line={row.right}
                              side="right"
                              showLineNumbers={showLineNumbers}
                            />
                          </View>
                        ))
                      : hunk.lines.map((line) => (
                          <UnifiedLineRow
                            key={`${hunk.id}-u-${line.kind}-${line.oldLine ?? 'x'}-${line.newLine ?? 'x'}`}
                            line={line}
                            showLineNumbers={showLineNumbers}
                          />
                        ))}
                  </View>
                </ScrollView>
              ) : null}
            </View>
          )
        })
      )}
    </Section>
  )
}

export { HozoCodeDiff as CodeDiff, type HozoCodeDiffProps as CodeDiffProps }
