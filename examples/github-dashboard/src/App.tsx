import { Heading, Link, Main, ScrollView, Text, View } from '@hozo/core'
import { Alert, Badge, Button, Card, Chip, Field, Input, SearchInput, Tabs } from '@hozo/ui'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Checks } from './Checks'
import { Files } from './Files'
import { load, loadIssues, matchesQuery, validRepo } from './github'
import { defaults, type Preferences, restore } from './preferences'
import { Reviews } from './Reviews'

const storageKey = 'hozo:review-desk:v1'

type Focusable = { focus?: () => void }
type DomContainer = Focusable & {
  contains?: (other: unknown) => boolean
  querySelector?: (selector: string) => Focusable | null
}
const web = globalThis as unknown as {
  document?: { activeElement?: unknown; body?: unknown; documentElement?: unknown }
}
const useFocusEffect = 'document' in globalThis ? useLayoutEffect : useEffect

function statusTone(status: string): 'danger' | 'accent' | 'neutral' {
  if (status === 'Failed') return 'danger'
  if (status === 'Passed' || status === 'Taken') return 'accent'
  return 'neutral'
}

function Inbox({
  issues,
  preferences,
  change,
}: {
  issues: boolean
  preferences: Preferences
  change: (next: Preferences) => void
}) {
  const { repo, failed } = preferences
  const [claim, setClaim] = useState('')
  const [agent, setAgent] = useState('')
  const [readyOnly, setReadyOnly] = useState(false)
  const [query, setQuery] = useState('')
  const owner = issues ? agent : preferences.owner
  const fetchRows = issues ? loadIssues : load
  const [rows, setRows] = useState<Awaited<ReturnType<typeof fetchRows>>>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(true)
  // Keep focus predictable across async refreshes and filter updates: track the
  // focused card by stable issue/PR number and restore deterministically only
  // when browser focus actually dropped to <body> (never steal focus elsewhere).
  const refreshButton = useRef<Focusable | null>(null)
  const listContainer = useRef<DomContainer | null>(null)
  const cardContainers = useRef<Map<number, DomContainer>>(new Map())
  const focusedCard = useRef<{ number: number; index: number } | null>(null)
  useEffect(() => {
    const request = new AbortController()
    setBusy(true)
    if (refresh > 0) setError('')
    fetchRows(repo, request.signal)
      .then((data) => {
        if (!request.signal.aborted) setRows(data)
      })
      .catch((reason) => {
        if (!request.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Could not load this list.')
      })
      .finally(() => {
        if (!request.signal.aborted) setBusy(false)
      })
    return () => request.abort()
  }, [repo, refresh, fetchRows])
  const visible = rows?.filter(
    (row) =>
      (issues ? !claim || row.status === claim : !failed || row.status === 'Failed') &&
      (!readyOnly || row.kind !== 'pull' || !row.draft) &&
      (!owner || row.owners.includes(owner)) &&
      matchesQuery(row, query),
  )
  const owners = [
    ...new Set([...(rows ?? []).flatMap((row) => row.owners), ...(owner ? [owner] : [])]),
  ]
  const summary = busy
    ? 'Loading…'
    : !rows
      ? ''
      : issues
        ? `${visible?.length} of ${rows.length} issues · latest 100 updated issues and PRs`
        : `${visible?.length} of ${rows.length} pull requests · latest 100 PR workflow runs`
  useFocusEffect(() => {
    const tracked = focusedCard.current
    if (!tracked || !visible || !('document' in globalThis)) return
    const doc = web.document
    const active = doc?.activeElement
    if (active && listContainer.current?.contains?.(active)) {
      const nextIndex = visible.findIndex((row) => row.number === tracked.number)
      if (nextIndex !== -1) focusedCard.current = { number: tracked.number, index: nextIndex }
      return
    }
    if (active && active !== doc?.body && active !== doc?.documentElement) {
      focusedCard.current = null
      return
    }
    const sameIndex = visible.findIndex((row) => row.number === tracked.number)
    if (sameIndex !== -1) {
      focusedCard.current = { number: tracked.number, index: sameIndex }
      cardContainers.current.get(tracked.number)?.querySelector?.('a, button')?.focus?.()
      return
    }
    if (visible.length > 0) {
      const fallbackIndex = Math.min(tracked.index, visible.length - 1)
      const fallback = visible[fallbackIndex]
      if (fallback) {
        focusedCard.current = { number: fallback.number, index: fallbackIndex }
        cardContainers.current.get(fallback.number)?.querySelector?.('a, button')?.focus?.()
        return
      }
    }
    focusedCard.current = null
    refreshButton.current?.focus?.()
  })
  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between gap-2">
        <Heading level={2} className="flex-1 text-lg font-bold text-hozo-text">
          {repo}
        </Heading>
        {/* Not `disabled` while it loads: a browser takes focus off a disabled button. */}
        <Button
          ref={(node) => {
            refreshButton.current = node
          }}
          size="sm"
          tone="neutral"
          onPress={() => {
            if (!busy) setRefresh((v) => v + 1)
          }}
        >
          Refresh
        </Button>
      </View>
      {error ? (
        <Alert tone="danger" live="polite">
          {error}
          {rows ? ' Showing previous results.' : ''}
        </Alert>
      ) : null}
      {rows ? (
        <>
          <SearchInput
            accessibilityLabel={issues ? 'Filter issues' : 'Filter pull requests'}
            placeholder="Filter by title, #number, label, or agent…"
            value={query}
            onValueChange={setQuery}
          />
          <View className="flex-row flex-wrap gap-2">
            {issues ? (
              ['Unclaimed', 'Taken'].map((status) => (
                <Chip
                  key={status}
                  selected={claim === status}
                  onSelectedChange={(on) => {
                    setClaim(on ? status : '')
                    if (status === 'Unclaimed') setAgent('')
                  }}
                >
                  {status}
                </Chip>
              ))
            ) : (
              <>
                <Chip
                  selected={failed}
                  onSelectedChange={(on) => change({ ...preferences, failed: on })}
                >
                  Failed only
                </Chip>
                <Chip selected={readyOnly} onSelectedChange={setReadyOnly}>
                  Ready only
                </Chip>
              </>
            )}
            {owners.map((name) => (
              <Chip
                key={name}
                selected={owner === name}
                onSelectedChange={(on) => {
                  const next = on ? name : ''
                  if (issues) {
                    setAgent(next)
                    if (claim === 'Unclaimed') setClaim('')
                  } else change({ ...preferences, owner: next })
                }}
              >
                {name}
              </Chip>
            ))}
          </View>
        </>
      ) : null}
      {/* Always here, so that a reader hears it change. */}
      <View role="status" aria-live="polite">
        <Text className="text-sm text-hozo-text-muted">{summary}</Text>
      </View>
      {rows ? (
        <>
          {visible?.length === 0 ? (
            <Text className="text-hozo-text-muted">
              {rows.length
                ? 'No matches for these filters.'
                : issues
                  ? 'No issues in this sample.'
                  : 'No open pull requests.'}
            </Text>
          ) : null}
          <View
            ref={(node) => {
              listContainer.current = node as DomContainer | null
            }}
            onBlur={(event) => {
              const related = (event as { relatedTarget?: unknown }).relatedTarget
              if (related && !listContainer.current?.contains?.(related)) {
                focusedCard.current = null
              }
            }}
            className="gap-4"
          >
            {visible?.map((row, index) => (
              <View
                key={row.number}
                ref={(node) => {
                  if (node) cardContainers.current.set(row.number, node as DomContainer)
                  else cardContainers.current.delete(row.number)
                }}
                onFocus={() => {
                  focusedCard.current = { number: row.number, index }
                }}
              >
                <Card className="p-4 gap-2">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-sm text-hozo-text-muted">
                      #{row.number}
                      {row.kind === 'pull' && row.draft ? ' · Draft' : ''}
                    </Text>
                    <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                  </View>
                  <Link
                    href={`https://github.com/${repo}/${row.kind}/${row.number}`}
                    className="text-base font-semibold text-hozo-accent-text underline"
                  >
                    {row.title}
                  </Link>
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Text className="text-sm text-hozo-text-muted">
                      {row.owners.join(', ') || 'No agent label'}
                    </Text>
                    {row.tags.map((tag) => (
                      <Badge key={tag} tone="neutral">
                        {tag}
                      </Badge>
                    ))}
                  </View>
                  {row.kind === 'pull' && row.runs.length && !busy ? (
                    <Checks repo={repo} number={row.number} runs={row.runs} />
                  ) : null}
                  {row.kind === 'pull' && !busy ? <Files repo={repo} number={row.number} /> : null}
                  {row.kind === 'pull' && !busy ? (
                    <Reviews repo={repo} number={row.number} />
                  ) : null}
                </Card>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  )
}

export default function App() {
  const [preferences, setPreferences] = useState<Preferences>()
  const [draft, setDraft] = useState('')
  const [temporary, setTemporary] = useState(false)
  useEffect(() => {
    let active = true
    async function start() {
      let initial = defaults
      try {
        initial = restore(await AsyncStorage.getItem(storageKey))
      } catch {
        if (active) setTemporary(true)
      }
      if (active) {
        setDraft(initial.repo)
        setPreferences(initial)
      }
    }
    void start()
    return () => {
      active = false
    }
  }, [])
  function change(next: Preferences) {
    setPreferences(next)
    if (!temporary)
      void AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => setTemporary(true))
  }
  const [invalid, setInvalid] = useState(false)
  if (!preferences) {
    return (
      <View className="flex-1 bg-hozo-surface-sunken p-6">
        <Text className="text-hozo-text-muted">Loading preferences…</Text>
      </View>
    )
  }
  function open() {
    const next = draft.trim()
    setInvalid(!validRepo(next))
    if (validRepo(next) && next !== preferences?.repo) change({ ...defaults, repo: next })
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <View className="flex-1 bg-hozo-surface-sunken">
          {/* Without this, iOS spends the first tap after typing on closing the
              keyboard, and the button needs a second one. */}
          <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
            <Main className="mx-auto w-full max-w-2xl gap-6 px-5 py-8">
              <Heading level={1} className="text-3xl font-bold text-hozo-text">
                Review desk
              </Heading>
              <View className="gap-2">
                <Field
                  label="Public repository"
                  error={invalid ? 'Enter owner/repository.' : undefined}
                >
                  {(control) => (
                    <Input
                      {...control}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={draft}
                      onChangeText={(value) => {
                        setDraft(value)
                        setInvalid(false)
                      }}
                      onSubmitEditing={open}
                    />
                  )}
                </Field>
                <Button onPress={open}>Open repository</Button>
              </View>
              {temporary ? (
                <Alert tone="neutral">Preferences are available for this session only.</Alert>
              ) : null}
              <Tabs
                accessibilityLabel="Lists"
                tabs={[
                  { label: 'Pull requests', issues: false },
                  { label: 'Issues', issues: true },
                ].map(({ label, issues }) => ({
                  label,
                  content: (
                    <Inbox
                      key={preferences.repo}
                      issues={issues}
                      preferences={preferences}
                      change={change}
                    />
                  ),
                }))}
              />
            </Main>
          </ScrollView>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
