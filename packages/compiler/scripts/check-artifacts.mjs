// Refuses to publish an incomplete set.
//
// The failure this prevents is quiet on the machine doing the publishing
// and loud on someone else's: `@hozo/compiler` lists all eight platform
// packages and the WASI one as *optional* dependencies, so npm skipping one
// it cannot find is indistinguishable from npm skipping the ones it cannot
// use. The
// install succeeds either way, and the first thing that happens on the
// platform whose build failed is "no native addon could be loaded".
//
// Run in the release workflow between downloading the build artifacts and
// publishing them.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { NATIVE_TARGETS, npmPlatformConstraints, WASI_TARGET } from '../src/native-targets.ts'

const here = path.dirname(fileURLToPath(import.meta.url))
const packageDir = path.resolve(here, '..')
const repoRoot = path.resolve(packageDir, '..', '..')

function argument(name) {
  const index = process.argv.indexOf(name)
  return index === -1 ? undefined : process.argv[index + 1]
}

const artifacts = path.resolve(argument('--artifacts') ?? path.join(repoRoot, 'artifacts'))
const { version, repository } = JSON.parse(
  readFileSync(path.join(packageDir, 'package.json'), 'utf8'),
)

/**
 * The repository every platform package has to name.
 *
 * npm's provenance attestation is refused (422) unless a package's
 * `repository.url` matches the GitHub repository the workflow publishes
 * from. The first `v0.1.0` found that out on its first upload: the platform
 * manifests had no `repository` at all, and this check, which only asked
 * whether the eight packages existed, had passed them. In Actions the
 * expected value is the workflow's own repository, which is exactly what
 * npm compares against; elsewhere it is `@hozo/compiler`'s.
 */
const expectedRepository = process.env.GITHUB_REPOSITORY
  ? `git+https://github.com/${process.env.GITHUB_REPOSITORY}.git`
  : repository?.url

if (!existsSync(artifacts)) {
  throw new Error(`no artifacts directory at ${artifacts}`)
}

// Every package `@hozo/compiler` will list, with what selects it. The WASI
// one is chosen by `cpu: wasm32` alone and carries its module beside the
// loader, so a package missing the module would install and fail to load.
const expected = [
  ...NATIVE_TARGETS.map((target) => ({
    packageName: target.packageName,
    triple: target.triple,
    constraints: npmPlatformConstraints(target),
    carries: [],
  })),
  {
    packageName: WASI_TARGET.packageName,
    triple: WASI_TARGET.triple,
    constraints: { cpu: ['wasm32'] },
    carries: [WASI_TARGET.wasm],
  },
]

const problems = []
for (const target of expected) {
  const dir = path.join(artifacts, target.packageName.replace('@hozo/', ''))
  if (!existsSync(dir)) {
    problems.push(`${target.packageName}: nothing was built for ${target.triple}`)
    continue
  }
  const manifestPath = path.join(dir, 'package.json')
  if (!existsSync(manifestPath)) {
    problems.push(`${target.packageName}: no package.json in ${dir}`)
    continue
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (manifest.name !== target.packageName) {
    problems.push(`${dir}: names itself ${manifest.name}, expected ${target.packageName}`)
  }
  // Every package in one release has to carry the same version, or a
  // machine installs a binding built from different source than the
  // JavaScript that calls it.
  if (manifest.version !== version) {
    problems.push(`${target.packageName}: version ${manifest.version}, expected ${version}`)
  }
  const { constraints } = target
  for (const field of ['os', 'cpu', 'libc']) {
    if (JSON.stringify(manifest[field]) !== JSON.stringify(constraints[field])) {
      problems.push(
        `${target.packageName}: ${field} is ${JSON.stringify(manifest[field])}, expected ${JSON.stringify(constraints[field])} -- the package manager may silently skip this optional binding`,
      )
    }
  }
  for (const file of [manifest.main, ...target.carries]) {
    if (!existsSync(path.join(dir, file)))
      problems.push(`${target.packageName}: ${file} is missing`)
  }
  if (manifest.repository?.url !== expectedRepository) {
    problems.push(
      `${target.packageName}: repository.url is ${JSON.stringify(manifest.repository?.url)}, expected "${expectedRepository}" -- npm refuses a provenance publish whose repository does not match`,
    )
  }
}
// The same comparison for the package that lists them, so the check
// cannot pass by agreeing with a wrong `@hozo/compiler`.
if (repository?.url !== expectedRepository) {
  problems.push(
    `@hozo/compiler: repository.url is ${JSON.stringify(repository?.url)}, expected "${expectedRepository}"`,
  )
}

const extra = existsSync(artifacts)
  ? readdirSync(artifacts, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `@hozo/${entry.name}`)
      .filter((name) => !expected.some((target) => target.packageName === name))
  : []
for (const name of extra) {
  // Not fatal on its own, but it means the target table and whatever
  // produced this disagree, and the next thing to check is which.
  problems.push(`${name}: built, but not in the target table`)
}

if (problems.length > 0) {
  throw new Error(`release artifacts are incomplete:\n${problems.map((p) => `  ${p}`).join('\n')}`)
}

console.log(`all ${expected.length} platform packages present at ${version}`)
