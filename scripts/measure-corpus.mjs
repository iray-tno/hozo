import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { summarizeA11y } from './a11y-corpus.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const compilerRoot = path.join(root, 'packages', 'compiler')

const corpora = {
  'bluesky-social-app': {
    name: 'Bluesky social-app',
    repository: 'https://github.com/bluesky-social/social-app',
    commit: '007c893de107c2ecbf2188d618196075f19c8f5a',
    source: 'src',
    checkout: 'social-app',
    // Retain the original lexical atoms-reference count for this pinned corpus,
    // not as evidence that an arbitrary application's identifier came from ALF.
    // A pattern, not a function: it travels to `hozo dry-fit --file-signal`.
    fileSignals: { filesUsingAlfAtoms: String.raw`\batoms(?:\.|\[)` },
  },
  expensify: {
    name: 'Expensify',
    repository: 'https://github.com/Expensify/App',
    commit: '164bc7ac4e2206def05f99439c919a10e5efdfcd',
    source: 'src',
    checkout: 'expensify',
  },
  mattermost: {
    name: 'Mattermost Mobile',
    repository: 'https://github.com/mattermost/mattermost-mobile',
    commit: 'f6a0141aa843653450ed83f7396d3999a6600eb9',
    source: 'app',
    checkout: 'mattermost-mobile',
  },
  'rocket-chat': {
    name: 'Rocket.Chat',
    repository: 'https://github.com/RocketChat/Rocket.Chat.ReactNative',
    commit: '69a5449809c7211b8b4aca1c471413484a28454e',
    source: 'app',
    checkout: 'rocket-chat',
  },
}

function run(command, args, options = {}) {
  execFileSync(command, args, { cwd: root, stdio: 'inherit', ...options })
}

function git(checkout, args) {
  return execFileSync('git', ['-C', checkout, ...args], {
    cwd: root,
    encoding: 'utf8',
  }).trim()
}

function acquire(spec) {
  const checkout = path.join(root, 'temp', spec.checkout)
  const gitDirectory = path.join(checkout, '.git')
  if (!existsSync(gitDirectory)) {
    if (existsSync(checkout)) {
      throw new Error(`${checkout} exists but is not a Git checkout; move it aside and retry`)
    }
    mkdirSync(path.dirname(checkout), { recursive: true })
    run('git', ['init', '--quiet', checkout])
    run('git', ['-C', checkout, 'remote', 'add', 'origin', spec.repository])
    run('git', ['-C', checkout, 'fetch', '--depth', '1', 'origin', spec.commit])
    run('git', ['-C', checkout, 'checkout', '--detach', 'FETCH_HEAD'])
  }

  const actual = git(checkout, ['rev-parse', 'HEAD'])
  if (actual !== spec.commit) {
    throw new Error(
      `${checkout} is at ${actual}, expected ${spec.commit}; the runner will not overwrite an existing checkout`,
    )
  }
  return checkout
}

const key = process.argv[2]
const accessibility = key === '--a11y'
if (!accessibility && key !== 'bluesky-social-app') {
  console.error('Choose bluesky-social-app or --a11y')
  process.exit(1)
}

const keys = accessibility ? Object.keys(corpora) : [key]
const checkouts = new Map(keys.map((id) => [id, acquire(corpora[id])]))
run(process.execPath, [path.join(compilerRoot, 'scripts', 'build-native.mjs')], {
  cwd: compilerRoot,
})
run(
  process.execPath,
  [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', compilerRoot],
  { cwd: compilerRoot },
)

const directory = path.join(root, 'artifacts', 'measurements', accessibility ? 'a11y' : '')
mkdirSync(directory, { recursive: true })

function measure(id, checkout) {
  const spec = corpora[id]
  const structuredArtifact = path.join(directory, `${id}.json`)
  // The audit runs as `hozo dry-fit`, the command a user runs on their own
  // checkout, so the corpus measures the CLI and not a private entry point.
  run(process.execPath, [
    path.join(root, 'packages', 'cli', 'src', 'cli.mjs'),
    'dry-fit',
    checkout,
    '--source',
    spec.source,
    '--name',
    spec.name,
    '--repository',
    spec.repository,
    '--expected-commit',
    spec.commit,
    '--reproduce-command',
    accessibility ? 'pnpm measure:a11y' : 'pnpm measure:bluesky',
    ...Object.entries(spec.fileSignals ?? {}).flatMap(([name, pattern]) => [
      '--file-signal',
      `${name}=${pattern}`,
    ]),
    '--format',
    'json',
    '--output',
    structuredArtifact,
  ])
  return JSON.parse(readFileSync(structuredArtifact, 'utf8'))
}

if (accessibility) {
  const summary = {}
  for (const [id, checkout] of checkouts) {
    const result = summarizeA11y(measure(id, checkout))
    summary[id] = result
    console.log(result.name)
    console.table({ web: result.web, native: result.native }, [
      'selected',
      'lowered',
      'withoutComponents',
      'failed',
      'findings',
      'affectedFiles',
    ])
  }
  const output = path.join(directory, 'summary.json')
  writeFileSync(output, `${JSON.stringify(summary, null, 2)}\n`)
  console.log(`Wrote ${output}`)
} else {
  const report = measure(key, checkouts.get(key))
  const artifact = path.join(directory, `${key}.md`)
  // The Markdown is rendered from that JSON, so both artifacts describe one run.
  const { renderRealAppMarkdown } = await import('../packages/migration-audit/src/index.mjs')
  writeFileSync(artifact, renderRealAppMarkdown(report))
  console.log(`Wrote ${artifact}`)

  const baseline = path.join(root, 'docs', 'measurements', `${key}.md`)
  if (existsSync(baseline) && readFileSync(artifact, 'utf8') === readFileSync(baseline, 'utf8')) {
    console.log(`Measurement matches the committed baseline: ${path.relative(root, baseline)}`)
  } else if (existsSync(baseline)) {
    console.warn(
      `Measurement differs from the committed baseline: ${path.relative(root, artifact)}`,
    )
  } else {
    console.log(`No committed baseline yet: ${path.relative(root, artifact)}`)
  }
}
