import { CommitGraph, type CommitGraphCommit } from '@hozo/commit-graph'
import { Text, View } from '@hozo/core'

interface Release extends CommitGraphCommit {
  checks: 'passed' | 'failed'
}

const releases: Release[] = [
  { id: 'd4', parents: ['c3', 'b2'], subject: 'Release 3.1', author: 'Mei', checks: 'passed' },
  { id: 'c3', parents: ['a1'], subject: 'Translate the menu', author: 'Jonas', checks: 'passed' },
  { id: 'b2', parents: ['a1'], subject: 'Try a new header', author: 'Amara', checks: 'failed' },
  { id: 'a1', parents: ['z0'], subject: 'Release 3.0', author: 'Mei', checks: 'passed' },
]

const avatar = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: 24,
  height: 24,
  borderRadius: 12,
  backgroundColor: '#1e293b',
} as const

export function Releases() {
  return (
    <CommitGraph
      commits={releases}
      accessibilityLabel="Releases"
      lineShape="elbow"
      laneWidth={32}
      lineWidth={3}
      laneColors={['#0d9488', '#ea580c']}
      renderNode={(commit) => (
        <View style={avatar}>
          <Text style={{ color: '#ffffff', fontSize: 12 }}>{commit.author?.[0]}</Text>
        </View>
      )}
      renderCommit={(commit) => (
        <Text>
          {commit.subject}: checks {commit.checks}
        </Text>
      )}
    />
  )
}
