// How far each published package can be relied on (RFC 027), in words.
//
// The level itself is declared in `package-metadata.mjs`. It is shown in two
// places, each package's README and the Packages page of the docs, and a level
// kept by hand in both would sooner or later say two different things.
// `package-readmes.mjs` writes the first and checks the second with this.

const LEVELS = {
  stable: {
    label: 'Stable',
    promise:
      'A breaking change comes only in a minor release, and the changelog says what to do about it.',
  },
  experimental: {
    label: 'Experimental',
    promise: 'Anything may change in any release.',
  },
  internal: {
    label: 'Internal',
    promise:
      "Published because Hozo's own packages need it. Nothing is promised to an app that imports it directly.",
  },
}

/**
 * Why a declaration cannot be shown, or `undefined` when it can.
 *
 * A missing level is an error rather than "stable": a new package would
 * otherwise make a promise nobody decided on.
 */
export function stabilityProblem({ level, missing, experimentalEntries } = {}, entries = []) {
  if (!Object.hasOwn(LEVELS, level ?? '')) {
    return `needs a stability level: ${Object.keys(LEVELS).join(', ')}`
  }
  if (level === 'experimental' && !missing) {
    return 'is experimental, so `missing` has to say what is missing'
  }
  if (level !== 'experimental' && missing) return `says what is missing, but is ${level}`
  for (const entry of Object.keys(experimentalEntries ?? {})) {
    if (!entries.includes(entry)) return `calls ${entry} experimental, but does not export it`
  }
  return undefined
}

const experimentalPaths = (stability, name) =>
  Object.keys(stability.experimentalEntries ?? {}).map(
    (entry) => `\`${name}${entry.replace(/^\./, '')}\``,
  )

/** The paragraph under a README's title. */
export function stabilityNotice(stability, name, url) {
  const { label, promise } = LEVELS[stability.level]
  const sentences = [`**${label}.**`]
  if (stability.missing) sentences.push(stability.missing)
  sentences.push(promise)
  for (const [entry, why] of Object.entries(stability.experimentalEntries ?? {})) {
    sentences.push(`\`${name}${entry.replace(/^\./, '')}\` is experimental: ${why}`)
  }
  sentences.push(`[What the levels mean](${url})`)
  return `> ${sentences.join(' ')}`
}

/** The cell in the Packages page's Stability column. */
export function stabilityCell(stability, name) {
  const { label } = LEVELS[stability.level]
  const paths = experimentalPaths(stability, name)
  return paths.length === 0 ? label : `${label}, except ${paths.join(', ')}`
}

/**
 * Where the Packages page disagrees with the declared levels.
 *
 * @param {string} page the page's Markdown
 * @param {{ name: string, stability: object }[]} packages every published one
 */
export function packagesPageProblems(page, packages) {
  const cells = new Map()
  let column = -1
  for (const line of page.split(/\r?\n/)) {
    if (!line.startsWith('|')) {
      column = -1
      continue
    }
    const row = line.split('|').map((cell) => cell.trim())
    if (row[1] === 'Package') column = row.indexOf('Stability')
    const name = /^`([^`]+)`$/.exec(row[1])?.[1]
    if (name) cells.set(name, column === -1 ? undefined : row[column])
  }

  const problems = []
  for (const { name, stability } of packages) {
    const expected = stabilityCell(stability, name)
    if (!cells.has(name)) problems.push(`${name} is not on the Packages page`)
    else if (cells.get(name) !== expected) {
      problems.push(
        `${name}'s Stability on the Packages page is "${cells.get(name) ?? ''}", not "${expected}"`,
      )
    }
  }
  return problems
}
