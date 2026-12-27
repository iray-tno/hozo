// A pull request titled as breaking has to say so in the changelog too.
//
//   node scripts/check-breaking-changeset.mjs '<title>' <base commit>
//
// The `!` in a title is read by whoever looks through `main`. Somebody
// upgrading reads the changelog, which is written from changesets, and two of
// the four breaking changes in 0.10.0 and 0.11.0 never said "breaking" there
// (RFC 027).

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BREAKING_TITLE = /^[a-z]+(?:\([^()]+\))?!: /

/** What is wrong, or `undefined`. `changesets` are the texts the PR adds or edits. */
export function breakingProblem(title, changesets) {
  if (!BREAKING_TITLE.test(title.trim())) return undefined
  if (changesets.some((text) => text.includes('**Breaking:**'))) return undefined
  return changesets.length === 0
    ? 'the title has a `!`, but the pull request adds no changeset'
    : 'the title has a `!`, but no changeset in the pull request contains `**Breaking:**`'
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [title, base] = process.argv.slice(2)
  if (!title || !base) {
    console.error('pass the title and the commit to compare with')
    process.exit(2)
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const changesets = execFileSync(
    'git',
    ['diff', '--name-only', '--diff-filter=AMR', base, '--', '.changeset/*.md'],
    { cwd: root, encoding: 'utf8' },
  )
    .split('\n')
    .filter((file) => file && path.basename(file) !== 'README.md')
    .map((file) => path.join(root, file))
    .filter((file) => existsSync(file))
    .map((file) => readFileSync(file, 'utf8'))
  const problem = breakingProblem(title, changesets)
  if (problem) {
    console.error(`${problem}.\n`)
    console.error(
      'Start the changeset with `**Breaking:**` and say what the reader has to do. If nothing\n' +
        'breaks for them, take the `!` out of the title. See .changeset/README.md.',
    )
    process.exit(1)
  }
  console.log('the title and the changesets agree on whether this is breaking')
}
