import { Link, Text, View } from '@hozo/core'
import { Alert, Badge, Button } from '@hozo/ui'
import { useEffect, useState } from 'react'
import { pullReviews, reviewLabel, safeGithubUrl } from './github'

function reviewTone(state: string): 'accent' | 'danger' | 'neutral' {
  if (state === 'APPROVED') return 'accent'
  if (state === 'CHANGES_REQUESTED') return 'danger'
  return 'neutral'
}

function ReviewList({ repo, number }: { repo: string; number: number }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof pullReviews>>>()
  const [error, setError] = useState('')
  useEffect(() => {
    const request = new AbortController()
    pullReviews(repo, number, request.signal)
      .then((data) => {
        if (!request.signal.aborted) setResult(data)
      })
      .catch((reason) => {
        if (!request.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Reviews unavailable.')
      })
    return () => request.abort()
  }, [repo, number])
  const prUrl = `https://github.com/${repo}/pull/${number}`
  return (
    <View className="gap-2 border-l-2 border-hozo-border pl-3">
      {error ? (
        <Alert tone="danger" live="polite">
          {error}
        </Alert>
      ) : !result ? (
        <Text className="text-hozo-text-muted">Loading reviews…</Text>
      ) : result.items.length === 0 ? (
        <Text className="text-sm text-hozo-text-muted">No reviews submitted yet.</Text>
      ) : (
        <>
          <Text className="text-sm text-hozo-text-muted">
            {result.items.length} {result.items.length === 1 ? 'reviewer' : 'reviewers'}
            {result.truncated ? ' (first 100 reviews)' : ''}
          </Text>
          {result.items.map((review) => (
            <View key={review.id} className="gap-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <Link
                  href={safeGithubUrl(review.url, prUrl)}
                  className="text-sm font-medium text-hozo-accent-text underline"
                >
                  {review.author}
                </Link>
                <Badge tone={reviewTone(review.state)}>{reviewLabel(review.state)}</Badge>
              </View>
              {review.body ? (
                <Text className="text-sm text-hozo-text-muted">{review.body}</Text>
              ) : null}
            </View>
          ))}
        </>
      )}
      <Link href={prUrl} className="text-hozo-accent-text underline">
        Open conversation on GitHub
      </Link>
    </View>
  )
}

export function Reviews({ repo, number }: { repo: string; number: number }) {
  const [open, setOpen] = useState(false)
  const title = open ? 'Hide reviews' : 'Show reviews'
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
      {open ? <ReviewList repo={repo} number={number} /> : null}
    </View>
  )
}
