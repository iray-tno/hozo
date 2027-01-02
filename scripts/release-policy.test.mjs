import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const release = readFileSync(new URL('../.github/workflows/release.yml', import.meta.url), 'utf8')
const bootstrap = readFileSync(
  new URL('../.github/workflows/bootstrap-publish.yml', import.meta.url),
  'utf8',
)

test('the fresh NDK compiler check cannot hide a failing producer behind tee', () => {
  const workflow = readFileSync(
    new URL('../.github/workflows/android-ndk.yml', import.meta.url),
    'utf8',
  )
  const step = (name) => workflow.split(`- name: ${name}`)[1]?.split(/\n {6}-/)[0] ?? ''
  const check = step('Verify a fresh install and execute its compiler')
  assert.match(check, /shell: bash/)
  assert.match(check, /clang" --version \| tee/)
  const guard = step('Check pipeline failure detection')
  assert.match(guard, /shell: bash/)
  assert.match(guard, /if node -e 'process.exit\(17\)' \| tee/)
  assert.match(guard, /exit 1/)
  assert.doesNotMatch(check + guard, /continue-on-error|\|\| true/)
})

// A tag or a branch can be moved to other code, which then runs with the job's
// rights. Three of these workflows can publish without a stored secret.
test('every action from outside is named by a commit, with its version beside it', () => {
  const github = new URL('../.github/', import.meta.url)
  const files = globSync(['workflows/*.yml', 'actions/*/action.yml'], {
    cwd: fileURLToPath(github),
  }).map((file) => file.replaceAll('\\', '/'))
  assert.ok(files.some((file) => file.startsWith('actions/')))
  const uses = files.flatMap((file) =>
    [...readFileSync(new URL(file, github), 'utf8').matchAll(/^\s*(?:- )?uses: *(.*?)\r?$/gm)]
      .map(([, action]) => `${file}: ${action}`)
      .filter((line) => !line.includes(': ./')),
  )
  assert.ok(uses.length > 0)
  const commit = /^\S+: [\w.-]+(?:\/[\w.-]+)+@[0-9a-f]{40} # \S+$/
  assert.deepEqual(
    uses.filter((line) => !commit.test(line)),
    [],
    'write `uses: owner/action@<full commit> # v1.2.3`',
  )
})

// `main` requires these checks by name, in a setting no file here can see. A job
// outside them, and outside what `test` waits for, can fail without stopping a
// merge.
test('no job of the pull-request gate can fail unnoticed', () => {
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
  const jobs = [...ci.split(/^jobs:\r?$/m)[1].matchAll(/^ {2}([\w-]+):\r?$/gm)].map(
    ([, name]) => name,
  )
  const gate = ci.split(/^ {2}test:\r?$/m)[1].split(/^ {2}[\w-]+:\r?$/m)[0]
  const needs = gate.match(/^ {4}needs: \[(.*)\]\r?$/m)[1].split(', ')
  assert.match(gate, /^ {4}if: always\(\)\r?$/m)
  assert.deepEqual([...needs, 'lint', 'platform-compat', 'test'].sort(), jobs.sort())
})

test('the normal release contains no long-lived registry secret', () => {
  assert.doesNotMatch(release, /secrets\.(?:NPM_TOKEN|CARGO_REGISTRY_TOKEN)/)
  assert.match(release, /permissions:\s+id-token: write/)
  assert.match(release, /rust-lang\/crates-io-auth-action@/)
  assert.match(release, /npm publish "\$tarball"/)
  // A package bootstrapped for this release is on npm already.
  assert.match(release, /scripts\/skip-published\.mjs[\s\S]*npm publish "\$tarball"/)
})

test('native showcase evidence and binaries are a pre-publication release gate', () => {
  const jobs = new Map(
    [...release.matchAll(/^ {2}([\w-]+):\r?\n([\s\S]*?)(?=^ {2}[\w-]+:\r?$|$(?![\s\S]))/gm)].map(
      ([, name, body]) => [name, body],
    ),
  )
  assert.match(jobs.get('release-preflight'), /node scripts\/showcase-release.mjs check-notes/)
  assert.doesNotMatch(jobs.get('release-preflight'), /if:|continue-on-error/)
  for (const name of ['build', 'build-wasi', 'showcase', 'native-integration', 'crates-dry-run']) {
    assert.match(jobs.get(name), /^ {4}needs: release-preflight\r?$/m)
    assert.doesNotMatch(jobs.get(name), /^ {4}(?:if:.*always\(\)|continue-on-error:)/m)
  }
  assert.match(jobs.get('showcase'), /uses: \.\/\.github\/workflows\/native-showcase.yml/)
  assert.match(jobs.get('showcase'), /release-assets: true/)
  assert.match(jobs.get('showcase'), /release-signing: .*startsWith\(github.ref, 'refs\/tags\/v'\)/)
  assert.match(jobs.get('showcase-assets'), /needs: showcase/)
  assert.match(jobs.get('showcase-assets'), /showcase-release.mjs prepare/)
  assert.match(jobs.get('native-integration'), /pnpm --filter @hozo\/example-native-demo test/)
  assert.match(jobs.get('native-integration'), /pnpm --filter @hozo\/compiler build:native/)
  assert.match(jobs.get('native-integration'), /hozo-native-integration-bundles/)
  assert.doesNotMatch(jobs.get('native-integration'), /continue-on-error|\|\| true/)
  for (const name of ['publish', 'artifacts-dry-run']) {
    assert.match(
      jobs.get(name),
      /needs: \[build, build-wasi, showcase-assets, native-integration\]/,
    )
    assert.match(jobs.get(name), /pattern: '\{x86_64,aarch64,wasm32\}-\*'/)
    assert.match(jobs.get(name), /node scripts\/check-artifacts.mjs/)
    assert.doesNotMatch(jobs.get(name), /always\(\)|continue-on-error/)
  }
  assert.match(jobs.get('crates'), /needs: publish/)
  assert.match(jobs.get('github-release'), /needs: \[crates, showcase-assets\]/)
  assert.match(jobs.get('github-release'), /contents: write/)
  assert.match(jobs.get('github-release'), /showcase-release.mjs publish/)
  assert.doesNotMatch(release, /continue-on-error/)
})

test('bootstrap is manual, explicit, and uses only bootstrap credentials', () => {
  assert.match(bootstrap, /workflow_dispatch:/)
  assert.doesNotMatch(bootstrap, /\b(?:push|schedule):/)
  assert.match(bootstrap, /target:\s+description: Exact package or crate name/)
  assert.match(bootstrap, /secrets\.NPM_BOOTSTRAP_TOKEN/)
  assert.match(bootstrap, /secrets\.CARGO_BOOTSTRAP_TOKEN/)
  assert.doesNotMatch(bootstrap, /secrets\.(?:NPM_TOKEN|CARGO_REGISTRY_TOKEN)/)
})

test('manual signing verification never enables registry or release writes', () => {
  const jobs = new Map(
    [...release.matchAll(/^ {2}([\w-]+):\r?\n([\s\S]*?)(?=^ {2}[\w-]+:\r?$|$(?![\s\S]))/gm)].map(
      ([, name, body]) => [name, body],
    ),
  )
  assert.match(release.split('jobs:')[0], /release-signing:[\s\S]*type: boolean\s+default: false/)
  assert.match(
    jobs.get('showcase'),
    /release-signing: \$\{\{ startsWith\(github.ref, 'refs\/tags\/v'\) \|\| inputs.release-signing \}\}/,
  )
  assert.match(
    jobs.get('showcase-assets'),
    /HOZO_RELEASE_SIGNING: \$\{\{ \(startsWith\(github.ref, 'refs\/tags\/v'\) \|\| inputs.release-signing\) && '1' \|\| '' \}\}/,
  )
  for (const name of ['publish', 'crates', 'github-release']) {
    assert.match(jobs.get(name), /^ {4}if: startsWith\(github.ref, 'refs\/tags\/v'\)\r?$/m)
    assert.doesNotMatch(jobs.get(name), /inputs\.release-signing/)
  }
})

test('only npm bootstrap jobs can attest provenance with OIDC', () => {
  const jobs = new Map(
    [...bootstrap.matchAll(/^ {2}([\w-]+):\r?\n([\s\S]*?)(?=^ {2}[\w-]+:\r?$|$(?![\s\S]))/gm)].map(
      ([, name, body]) => [name, body],
    ),
  )
  for (const name of ['npm-workspace', 'npm-native', 'npm-wasi']) {
    const job = jobs.get(name)
    assert.ok(job, `${name} exists`)
    assert.match(job, /permissions:\s+contents: read\s+id-token: write/)
    assert.match(job, /npm publish .*--provenance/)
  }
  for (const name of ['validate', 'crate']) {
    const job = jobs.get(name)
    assert.ok(job, `${name} exists`)
    assert.doesNotMatch(job, /id-token: write/)
  }
  assert.doesNotMatch(bootstrap.split('jobs:')[0], /id-token: write/)
})

test('every directory npm publishes is named as a path, not a GitHub repository', () => {
  // `npm publish artifacts/x` reads `artifacts/x` as GitHub's user/repo
  // shorthand and tries to clone it; the first WASI bootstrap failed that way.
  for (const [, target] of `${release}\n${bootstrap}`.matchAll(/npm publish "?([^\s"]+)/g)) {
    assert.match(target, /^(?:\.\/|\/|\$)/, `npm publish ${target} is not a path`)
  }
})
