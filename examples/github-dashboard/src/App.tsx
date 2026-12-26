import { Heading, Link, ScrollView, Text, View } from '@hozo/core'
import { Button, Field, Input } from '@hozo/ui'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Checks } from './Checks'
import { load, loadIssues, validRepo } from './github'
import { defaults, type Preferences, restore } from './preferences'

const storageKey = 'hozo:review-desk:v1'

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
  const owner = issues ? agent : preferences.owner
  const fetchRows = issues ? loadIssues : load
  const [rows, setRows] = useState<Awaited<ReturnType<typeof fetchRows>>>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(true)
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
      (!owner || row.owners.includes(owner)),
  )
  const owners = [
    ...new Set([...(rows ?? []).flatMap((row) => row.owners), ...(owner ? [owner] : [])]),
  ]
  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between gap-2">
        <Heading level={2} className="flex-1 text-lg font-bold text-slate-900">
          {repo}
        </Heading>
        <Button size="sm" tone="neutral" disabled={busy} onPress={() => setRefresh((v) => v + 1)}>
          {busy ? 'Loading…' : 'Refresh'}
        </Button>
      </View>
      {error ? (
        <Text className="text-red-800">
          {error}
          {rows ? ' Showing previous results.' : ''}
        </Text>
      ) : null}
      {rows ? (
        <>
          <View className="flex-row flex-wrap gap-2">
            {issues ? (
              ['Unclaimed', 'Taken'].map((status) => (
                <Button
                  key={status}
                  size="sm"
                  tone={claim === status ? 'accent' : 'neutral'}
                  onPress={() => {
                    setClaim(claim === status ? '' : status)
                    if (status === 'Unclaimed') setAgent('')
                  }}
                >
                  {claim === status ? '✓ ' : ''}
                  {status}
                </Button>
              ))
            ) : (
              <Button
                size="sm"
                tone={failed ? 'accent' : 'neutral'}
                onPress={() => change({ ...preferences, failed: !failed })}
              >
                {failed ? 'Show all statuses' : 'Failed only'}
              </Button>
            )}
            {owners.map((name) => (
              <Button
                key={name}
                size="sm"
                tone={owner === name ? 'accent' : 'neutral'}
                onPress={() => {
                  const next = owner === name ? '' : name
                  if (issues) {
                    setAgent(next)
                    if (claim === 'Unclaimed') setClaim('')
                  } else change({ ...preferences, owner: next })
                }}
              >
                {owner === name ? '✓ ' : ''}
                {name}
              </Button>
            ))}
          </View>
          <Text className="text-sm text-slate-600">
            {visible?.length} of {rows.length}{' '}
            {issues
              ? 'issues · latest 100 updated issues and PRs'
              : 'reviews · latest 100 PR workflow runs'}
          </Text>
          {visible?.length === 0 ? (
            <Text>
              {rows.length
                ? 'No matches for these filters.'
                : issues
                  ? 'No issues in this sample.'
                  : 'No open pull requests.'}
            </Text>
          ) : null}
          {visible?.map((row) => (
            <View
              key={row.number}
              className="rounded-xl border border-slate-200 bg-white p-4 gap-2"
            >
              <View className="flex-row justify-between">
                <Text className="text-slate-600">
                  #{row.number}
                  {row.kind === 'pull' && row.draft ? ' · Draft' : ''}
                </Text>
                <Text
                  className={
                    row.status === 'Failed'
                      ? 'font-bold text-red-700'
                      : row.status === 'Passed'
                        ? 'font-bold text-emerald-800'
                        : 'font-bold text-slate-600'
                  }
                >
                  {row.status}
                </Text>
              </View>
              <Link
                href={`https://github.com/${repo}/${row.kind}/${row.number}`}
                className="text-base font-semibold text-blue-800 underline"
              >
                {row.title}
              </Link>
              <Text className="text-sm text-slate-600">
                {row.owners.join(', ') || 'No agent label'}
              </Text>
              {row.kind === 'pull' && row.runs.length && !busy ? (
                <Checks repo={repo} runs={row.runs} />
              ) : null}
            </View>
          ))}
        </>
      ) : null}
    </View>
  )
}

export default function App() {
  const [issues, setIssues] = useState(false)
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
  if (!preferences) return <Text>Loading preferences…</Text>
  function open() {
    const next = draft.trim()
    setInvalid(!validRepo(next))
    if (validRepo(next) && next !== preferences?.repo) change({ ...defaults, repo: next })
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#f8fafc' }}>
        <ScrollView className="flex-1">
          <View className="mx-auto w-full max-w-2xl gap-6 px-5 py-8">
            <Heading level={1} className="text-3xl font-bold text-slate-900">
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
            {temporary ? <Text>Preferences are available for this session only.</Text> : null}
            <View className="flex-row gap-2">
              <Button tone={issues ? 'neutral' : 'accent'} onPress={() => setIssues(false)}>
                Pull requests
              </Button>
              <Button tone={issues ? 'accent' : 'neutral'} onPress={() => setIssues(true)}>
                Issues
              </Button>
            </View>
            <Inbox
              key={`${preferences.repo}:${issues}`}
              issues={issues}
              preferences={preferences}
              change={change}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
