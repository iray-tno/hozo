import { Link, Text, View } from '@hozo/core'
import { Alert, Badge, Button, CodeDiff } from '@hozo/ui'
import { useEffect, useState } from 'react'
import { pullFiles, safeGithubUrl, summarizeFiles } from './github'

function fileStatusTone(status: string): 'accent' | 'danger' | 'neutral' {
  if (status === 'added') return 'accent'
  if (status === 'removed') return 'danger'
  return 'neutral'
}

function FileList({ repo, number }: { repo: string; number: number }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof pullFiles>>>()
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState<string>()
  useEffect(() => {
    const request = new AbortController()
    pullFiles(repo, number, request.signal)
      .then((data) => {
        if (!request.signal.aborted) setResult(data)
      })
      .catch((reason) => {
        if (!request.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Files unavailable.')
      })
    return () => request.abort()
  }, [repo, number])
  const filesUrl = `https://github.com/${repo}/pull/${number}/files`
  const summary = result ? summarizeFiles(result.items) : null
  return (
    <View className="gap-3 border-l-2 border-hozo-border pl-3">
      {error ? (
        <Alert tone="danger" live="polite">
          {error}
        </Alert>
      ) : !result || !summary ? (
        <Text className="text-hozo-text-muted">Loading files…</Text>
      ) : (
        <>
          <Text className="text-sm text-hozo-text-muted">
            {result.truncated
              ? `Showing first ${summary.count} files`
              : `${summary.count} ${summary.count === 1 ? 'file' : 'files'}`}{' '}
            · +{summary.additions} -{summary.deletions}
          </Text>
          {result.items.map((file) => {
            const isOpen = expanded === file.filename
            return (
              <View key={file.filename} className="gap-2">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <Link
                    href={safeGithubUrl(file.blob_url, filesUrl)}
                    className="flex-1 text-sm font-medium text-hozo-accent-text underline"
                  >
                    {file.filename}
                  </Link>
                  <View className="flex-row items-center gap-2">
                    <Text className="text-xs text-hozo-text-muted">
                      +{file.additions} -{file.deletions}
                    </Text>
                    <Badge tone={fileStatusTone(file.status)}>{file.status}</Badge>
                    {file.patch ? (
                      <Button
                        size="sm"
                        tone="neutral"
                        accessibilityLabel={`${isOpen ? 'Hide diff' : 'Show diff'}, ${file.filename}`}
                        onPress={() => setExpanded(isOpen ? undefined : file.filename)}
                      >
                        {isOpen ? 'Hide diff' : 'Show diff'}
                      </Button>
                    ) : null}
                  </View>
                </View>
                {!file.patch ? (
                  <Text className="text-xs text-hozo-text-muted">
                    Diff omitted by GitHub (binary or large file).
                  </Text>
                ) : null}
                {isOpen && file.patch ? (
                  <CodeDiff title={file.filename} patch={file.patch} />
                ) : null}
              </View>
            )
          })}
        </>
      )}
      <Link href={filesUrl} className="text-hozo-accent-text underline">
        Open files on GitHub
      </Link>
    </View>
  )
}

export function Files({ repo, number }: { repo: string; number: number }) {
  const [open, setOpen] = useState(false)
  const title = open ? 'Hide files' : 'Show files'
  return (
    <View className="gap-2">
      <View className="flex-row">
        <Button
          size="sm"
          tone="neutral"
          accessibilityLabel={`${title}, #${number}`}
          onPress={() => setOpen((value) => !value)}
        >
          {title}
        </Button>
      </View>
      {open ? <FileList repo={repo} number={number} /> : null}
    </View>
  )
}
