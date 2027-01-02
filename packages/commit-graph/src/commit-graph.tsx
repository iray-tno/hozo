// The list around the lanes: each commit's words, selection and details. Each
// platform's entry passes in its own parts, as `@hozo/charts` does its box.

import { hozoCommitGraphMessages, useHozoMessage } from '@hozo/behaviors'
import { Text, View } from '@hozo/primitives'
import { List, ListItem } from '@hozo/semantics'
import { type ComponentType, type ReactNode, useMemo, useState } from 'react'
import { type CommitGraphLanesProps, type CommitGraphLook, DEFAULT_LANE_COLORS } from './lanes.tsx'
import { type CommitGraphNode, type CommitGraphRow, layoutCommitGraph } from './layout.ts'

export interface CommitGraphRef {
  name: string
  /** `head` is the branch that is checked out, and its commit is drawn as a ring. */
  kind: 'head' | 'branch' | 'remote' | 'tag'
}

export interface CommitGraphCommit extends CommitGraphNode {
  /** The first line of the message. */
  subject: string
  author?: string
  /** As it is to be shown: the application knows the reader's language and time zone. */
  date?: string
  /** The branches and tags at this commit. */
  refs?: readonly CommitGraphRef[]
}

export interface CommitGraphProps<Commit extends CommitGraphCommit = CommitGraphCommit>
  extends CommitGraphLook {
  /** Children before their parents, as `git log --topo-order` prints them. */
  commits: readonly Commit[]
  /** Controlled id of the selected commit. */
  selectedId?: string | null
  /** The commit selected at first, when uncontrolled. */
  defaultSelectedId?: string | null
  /** Called when a commit is selected, or with `null` when it is pressed again. */
  onSelectCommit?: (commit: Commit | null) => void
  /** Draws the words of a row. Not for a control: a row that can be selected is a button. */
  renderCommit?: (commit: Commit, row: CommitGraphRow<Commit>) => ReactNode
  /** Draws a commit in place of its dot, such as an avatar. Return `undefined` to keep the dot. */
  renderNode?: (commit: Commit, row: CommitGraphRow<Commit>) => ReactNode
  /** Draws what is shown under the selected row. Controls can be in it. */
  renderDetails?: (commit: Commit) => ReactNode
  /** What a reader says for a row that can be selected, in place of its subject, refs, author and date. */
  getCommitLabel?: (commit: Commit) => string
  /** Of the words the graph draws itself. On React Native text is black unless this, or a Hozo `text-*` class around it, says otherwise. */
  textColor?: string
  /** Behind the selected row. A see-through grey when not given, for light and dark pages. */
  selectedColor?: string
  /** Accessible name of the list. Defaults to `"Commit graph"`. */
  accessibilityLabel?: string
  /** Message shown when `commits` is empty. */
  emptyMessage?: string
}

export interface RowButtonProps {
  label: string
  selected: boolean
  /** Whether selecting it opens details under it. */
  expands: boolean
  background: string
  padding: number
  onPress: () => void
  children: ReactNode
}

const PADDING = 12
const GREY = 'rgba(127, 127, 127, 0.14)'
const ROW = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'stretch',
  paddingLeft: PADDING,
  paddingRight: PADDING,
} as const
const WORDS = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: 0,
  minWidth: 0,
  paddingLeft: 8,
  paddingRight: 8,
} as const
const TITLE_LINE = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  minWidth: 0,
} as const

function CommitWords({
  commit,
  selected,
  color,
}: {
  commit: CommitGraphCommit
  selected: boolean
  color?: string
}) {
  const say = useHozoMessage(hozoCommitGraphMessages)
  const meta = [commit.author, commit.date].filter(Boolean).join(' · ')
  return (
    <>
      <View style={TITLE_LINE}>
        {commit.refs?.map(({ kind, name }) => (
          <View
            key={`${kind}-${name}`}
            style={{
              flexShrink: 0,
              borderRadius: 4,
              paddingLeft: 6,
              paddingRight: 6,
              backgroundColor: GREY,
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12,
                fontWeight: kind === 'head' ? '700' : '400',
                ...(color ? { color } : undefined),
              }}
            >
              {kind === 'tag' ? say('hozo.commitGraph.tag', { name }) : name}
            </Text>
          </View>
        ))}
        <Text
          numberOfLines={1}
          style={{
            flexShrink: 1,
            minWidth: 0,
            fontSize: 14,
            fontWeight: selected ? '600' : '400',
            ...(color ? { color } : undefined),
          }}
        >
          {commit.subject}
        </Text>
      </View>
      {meta ? (
        <Text numberOfLines={1} style={{ fontSize: 12, ...(color ? { color } : undefined) }}>
          {meta}
        </Text>
      ) : null}
    </>
  )
}

export function createCommitGraph(
  RowButton: ComponentType<RowButtonProps>,
  CommitGraphLanes: ComponentType<CommitGraphLanesProps>,
) {
  function CommitGraph<Commit extends CommitGraphCommit = CommitGraphCommit>({
    commits,
    selectedId: controlledSelectedId,
    defaultSelectedId = null,
    onSelectCommit,
    renderCommit,
    renderNode,
    renderDetails,
    getCommitLabel,
    textColor,
    selectedColor = GREY,
    accessibilityLabel,
    emptyMessage,
    ...look
  }: CommitGraphProps<Commit>) {
    const say = useHozoMessage(hozoCommitGraphMessages)
    const [ownSelectedId, setOwnSelectedId] = useState<string | null>(defaultSelectedId)
    const selectedId = controlledSelectedId !== undefined ? controlledSelectedId : ownSelectedId
    const colorCount = look.laneColors?.length || DEFAULT_LANE_COLORS.length
    const { rows, laneCount } = useMemo(
      () => layoutCommitGraph(commits, { colorCount }),
      [commits, colorCount],
    )
    const selectable = onSelectCommit !== undefined || renderDetails !== undefined

    const select = (commit: Commit) => {
      const next = selectedId === commit.id ? null : commit
      if (controlledSelectedId === undefined) setOwnSelectedId(next?.id ?? null)
      onSelectCommit?.(next)
    }
    const labelOf = (commit: Commit) =>
      getCommitLabel?.(commit) ??
      [
        commit.subject,
        commit.parents.length > 1 ? say('hozo.commitGraph.merge') : undefined,
        ...(commit.refs ?? []).map(({ kind, name }) => say(`hozo.commitGraph.${kind}`, { name })),
        commit.author,
        commit.date,
      ]
        .filter(Boolean)
        .join(', ')

    if (rows.length === 0)
      return (
        <Text style={textColor ? { color: textColor } : undefined}>
          {emptyMessage ?? say('hozo.commitGraph.empty')}
        </Text>
      )
    return (
      <List
        accessibilityLabel={accessibilityLabel ?? say('hozo.commitGraph.label')}
        style={{ listStyle: 'none', margin: 0, padding: 0 }}
      >
        {rows.map((row) => {
          const { commit } = row
          const selected = commit.id === selectedId
          const background = selected ? selectedColor : 'transparent'
          const content = (
            <>
              <CommitGraphLanes
                {...look}
                row={row}
                laneCount={laneCount}
                head={commit.refs?.some((ref) => ref.kind === 'head')}
                node={renderNode?.(commit, row)}
              />
              <View style={WORDS}>
                {renderCommit ? (
                  renderCommit(commit, row)
                ) : (
                  <CommitWords commit={commit} selected={selected} color={textColor} />
                )}
              </View>
            </>
          )
          return (
            <ListItem key={commit.id} style={{ margin: 0, padding: 0 }}>
              {selectable ? (
                <RowButton
                  label={labelOf(commit)}
                  selected={selected}
                  expands={renderDetails !== undefined}
                  background={background}
                  padding={PADDING}
                  onPress={() => select(commit)}
                >
                  {content}
                </RowButton>
              ) : (
                <View style={{ ...ROW, backgroundColor: background }}>{content}</View>
              )}
              {selected && renderDetails ? (
                <View style={ROW}>
                  <CommitGraphLanes {...look} row={row} laneCount={laneCount} below />
                  <View style={{ ...WORDS, paddingTop: 8, paddingBottom: 12 }}>
                    {renderDetails(commit)}
                  </View>
                </View>
              ) : null}
            </ListItem>
          )
        })}
      </List>
    )
  }
  return CommitGraph
}
