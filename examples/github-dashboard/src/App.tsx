import { Heading, Link, ScrollView, Text, View } from '@hozo/core'
import { Button, Field, Input } from '@hozo/ui'
import { useEffect, useState } from 'react'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Checks } from './Checks'
import { load, validRepo } from './github'

function Inbox({ repo }: { repo: string }) {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof load>>>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(true)
  const [failed, setFailed] = useState(false)
  const [owner, setOwner] = useState('')
  useEffect(() => {
    const request = new AbortController()
    setBusy(true)
    if (refresh > 0) setError('')
    load(repo, request.signal)
      .then((data) => {
        if (!request.signal.aborted) setRows(data)
      })
      .catch((reason) => {
        if (!request.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Could not load reviews.')
      })
      .finally(() => {
        if (!request.signal.aborted) setBusy(false)
      })
    return () => request.abort()
  }, [repo, refresh])
  const visible = rows?.filter(
    (row) => (!failed || row.status === 'Failed') && (!owner || row.owners.includes(owner)),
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
            <Button
              size="sm"
              tone={failed ? 'accent' : 'neutral'}
              onPress={() => setFailed(!failed)}
            >
              {failed ? 'Show all statuses' : 'Failed only'}
            </Button>
            {owners.map((name) => (
              <Button
                key={name}
                size="sm"
                tone={owner === name ? 'accent' : 'neutral'}
                onPress={() => setOwner(owner === name ? '' : name)}
              >
                {owner === name ? '✓ ' : ''}
                {name}
              </Button>
            ))}
          </View>
          <Text className="text-sm text-slate-600">
            {visible?.length} of {rows.length} reviews · latest 100 PR workflow runs
          </Text>
          {visible?.length === 0 ? (
            <Text>
              {rows.length ? 'No reviews match these filters.' : 'No open pull requests.'}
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
                  {row.draft ? ' · Draft' : ''}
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
                href={`https://github.com/${repo}/pull/${row.number}`}
                className="text-base font-semibold text-blue-800 underline"
              >
                {row.title}
              </Link>
              <Text className="text-sm text-slate-600">
                {row.owners.join(', ') || 'No agent label'}
              </Text>
              {row.runs.length && !busy ? <Checks repo={repo} runs={row.runs} /> : null}
            </View>
          ))}
        </>
      ) : null}
    </View>
  )
}

export default function App() {
  const [repo, setRepo] = useState('iray-tno/hozo')
  const [draft, setDraft] = useState(repo)
  const [invalid, setInvalid] = useState(false)
  function open() {
    const next = draft.trim()
    setInvalid(!validRepo(next))
    if (validRepo(next)) setRepo(next)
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
            <Inbox key={repo} repo={repo} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
