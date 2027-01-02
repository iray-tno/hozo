import { CommitGraph, type CommitGraphCommit } from '@hozo/commit-graph'
import { Text } from '@hozo/core'

const commits: CommitGraphCommit[] = [
  {
    id: 'f41c9e2',
    parents: ['b7d0a13', '9ac3e58'],
    subject: 'Merge branch feat/search',
    author: 'Mei',
    date: 'Today 14:20',
    refs: [{ name: 'main', kind: 'head' }],
  },
  {
    id: '2e8f6b0',
    parents: ['b7d0a13'],
    subject: 'Cache the product images',
    author: 'Jonas',
    date: 'Today 13:05',
    refs: [{ name: 'feat/cache', kind: 'branch' }],
  },
  {
    id: '9ac3e58',
    parents: ['51d7c4f'],
    subject: 'Show recent searches',
    author: 'Amara',
    date: 'Today 11:48',
  },
  {
    id: 'b7d0a13',
    parents: ['c036e9a', 'e85b2d7'],
    subject: 'Merge branch fix/cart-total',
    author: 'Mei',
    date: 'Yesterday 17:32',
    refs: [{ name: 'v2.4.0', kind: 'tag' }],
  },
  {
    id: '51d7c4f',
    parents: ['c036e9a'],
    subject: 'Add the search field',
    author: 'Amara',
    date: 'Yesterday 16:10',
  },
  {
    id: 'e85b2d7',
    parents: ['a92f01c'],
    subject: 'Round the cart total once',
    author: 'Jonas',
    date: 'Yesterday 15:27',
  },
  {
    id: 'c036e9a',
    parents: ['a92f01c'],
    subject: 'Update the shipping rates',
    author: 'Mei',
    date: 'Yesterday 10:02',
  },
  {
    id: 'a92f01c',
    parents: [],
    subject: 'Open the shop',
    author: 'Mei',
    date: 'Monday 09:15',
  },
]

export function ShopHistory() {
  return (
    <CommitGraph
      commits={commits}
      accessibilityLabel="Shop history"
      defaultSelectedId="b7d0a13"
      renderDetails={(commit) => (
        <Text style={{ fontFamily: 'monospace', fontSize: 12 }}>
          {commit.id} ← {commit.parents.join(', ') || 'no parent'}
        </Text>
      )}
    />
  )
}
