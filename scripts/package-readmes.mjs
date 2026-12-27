// The stability level under the title of every published package's README, and
// its closing section, generated. The levels on the Packages page of the docs
// are checked against the same source.
//
//   node scripts/package-readmes.mjs          # write
//   node scripts/package-readmes.mjs --check  # verify, exit 1 on drift
//
// A README is what npm shows for a package, and it is baked into each
// published version: a wrong or missing pointer stays on that version's
// page until the next release. Someone who lands on `@hozo/primitives` from
// a search needs to learn two things the package's own text has no reason to
// say -- what Hozo is, and that an application normally installs
// `@hozo/core` -- and eighteen hand-kept copies of that paragraph would be
// eighteen chances to drift. So it is written here once, from the same
// constants `package.json` is generated from, and checked.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  PACKAGE_NAMES,
  packageNameFor,
  REPOSITORY,
  SITE,
  stabilityFor,
} from './package-metadata.mjs'
import { packagesPageProblems, stabilityNotice } from './package-stability.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const START = '<!-- generated: package-footer -->'
const END = '<!-- /generated: package-footer -->'
const STABILITY_START = '<!-- generated: package-stability -->'
const STABILITY_END = '<!-- /generated: package-stability -->'
const PACKAGES_PAGE = 'apps/landing/src/content/docs/docs/reference/packages.md'

const footer = [
  START,
  '',
  '---',
  '',
  `Part of [Hozo](${SITE}), a universal UI framework for React Native, compiled by Rust, with ` +
    'native semantics on every platform, first-class accessibility, and diagnostics for humans ' +
    'and AI agents alike. Most applications install ' +
    '[`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see ' +
    `[Getting started](${SITE}docs/getting-started/). Source and issues: ` +
    `[github.com/iray-tno/hozo](${REPOSITORY}).`,
  '',
  END,
].join('\n')

/** A README with the footer in place: replaced between markers, else appended. */
export function withFooter(text) {
  const from = text.indexOf(START)
  const to = text.indexOf(END)
  if (from === -1 || to === -1) return `${text.trimEnd()}\n\n${footer}\n`
  return text.slice(0, from) + footer + text.slice(to + END.length)
}

/** A README with its stability level in place: between markers, else under the title. */
export function withStability(text, notice) {
  const block = `${STABILITY_START}\n${notice}\n${STABILITY_END}`
  const from = text.indexOf(STABILITY_START)
  const to = text.indexOf(STABILITY_END)
  if (from !== -1 && to !== -1) {
    return text.slice(0, from) + block + text.slice(to + STABILITY_END.length)
  }
  const title = /^# .*\n/.exec(text)?.[0]
  if (!title) throw new Error('a README has to start with its title')
  return `${title}\n${block}\n${text.slice(title.length)}`
}

const check = process.argv.includes('--check')
const problems = packagesPageProblems(
  readFileSync(path.join(root, PACKAGES_PAGE), 'utf8'),
  PACKAGE_NAMES.map((dir) => ({ name: packageNameFor(dir), stability: stabilityFor(dir) })),
).map((problem) => `${problem} (edit ${PACKAGES_PAGE})`)
for (const name of PACKAGE_NAMES) {
  const file = path.join(root, 'packages', name, 'README.md')
  if (!existsSync(file)) {
    problems.push(`packages/${name} has no README.md`)
    continue
  }
  const current = readFileSync(file, 'utf8')
  const notice = stabilityNotice(
    stabilityFor(name),
    packageNameFor(name),
    `${SITE}docs/reference/packages/#stability`,
  )
  const expected = withFooter(withStability(current, notice))
  if (current === expected) continue
  if (check) problems.push(`packages/${name}/README.md is out of date`)
  else writeFileSync(file, expected)
}

if (problems.length > 0) {
  console.error('package READMEs drifted -- rerun node scripts/package-readmes.mjs:\n')
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}
console.log(
  `${check ? 'package READMEs and stability levels are current' : 'wrote package READMEs'} (${PACKAGE_NAMES.length} packages)`,
)
