// The templates are the guides, ready to open in StackBlitz. These checks
// keep a template from drifting away from the guide it claims to be, which
// would leave the "Open in StackBlitz" link showing a project the guide no
// longer describes. Whether the guide's project builds is
// `check-packed-consumer.mjs`'s job, against packed packages, with and
// without WASI.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { GUIDE_STARTERS } from './check-packed-consumer.mjs'
import { readGuide } from './guide-snippets.mjs'
import {
  applyTemplateMetadata,
  stackblitzStartCommand,
  TEMPLATES_DIR,
  templateNames,
  withHozoVersions,
} from './template-metadata.mjs'

for (const name of templateNames()) {
  const dir = path.join(TEMPLATES_DIR, name)
  const manifest = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))

  test(`templates/${name} carries the ${name} guide's files as written`, () => {
    const guide = readGuide(name)
    for (const file of guide.files) {
      const at = path.join(dir, file.path)
      assert.ok(existsSync(at), `${file.path} is in the guide but not the template`)
      assert.equal(readFileSync(at, 'utf8'), file.content, `${file.path} differs from the guide`)
    }
  })

  test(`templates/${name} installs what the guide and its starter install`, () => {
    const guide = readGuide(name)
    const starter = GUIDE_STARTERS[name]
    const declared = { ...manifest.dependencies, ...manifest.devDependencies }
    for (const dep of [...starter.packages, ...guide.dependencies, ...guide.devDependencies]) {
      assert.ok(declared[dep], `${dep} is installed by the guide but not declared by the template`)
    }
    for (const dep of guide.devDependencies) {
      assert.ok(manifest.devDependencies?.[dep], `${dep} is a dev dependency in the guide`)
    }
  })

  test(`the ${name} guide and the template's README open templates/${name} in StackBlitz`, () => {
    // The link is to `main`, so it works once this directory is merged and
    // breaks if it is renamed; this keeps the two in step.
    const link = `https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/${name}`
    const guide = readFileSync(
      new URL(`../apps/landing/src/content/docs/docs/getting-started/${name}.md`, import.meta.url),
      'utf8',
    )
    assert.ok(guide.includes(link), `the ${name} guide does not link ${link}`)
    assert.ok(
      readFileSync(path.join(dir, 'README.md'), 'utf8').includes(link),
      `templates/${name}/README.md does not link ${link}`,
    )
  })

  test(`templates/${name} names published versions`, () => {
    const { current, text } = applyTemplateMetadata(name)
    assert.equal(current, text, 'run node scripts/template-metadata.mjs')
    for (const [dep, range] of Object.entries({
      ...manifest.dependencies,
      ...manifest.devDependencies,
    })) {
      assert.doesNotMatch(range, /^(?:workspace|file|link):/, `${dep} is not from npm`)
    }
  })
}

test('templates/vite installs the WASI compiler when StackBlitz starts it', () => {
  const manifest = JSON.parse(
    readFileSync(path.join(TEMPLATES_DIR, 'vite', 'package.json'), 'utf8'),
  )
  assert.match(
    manifest.stackblitz?.startCommand ?? '',
    /@hozo\/compiler-wasm32-wasi@\d+\.\d+\.\d+ && npm run dev$/,
  )
})

test('templates are outside the pnpm workspace, so they install from npm', () => {
  const workspace = readFileSync(new URL('../pnpm-workspace.yaml', import.meta.url), 'utf8')
  assert.doesNotMatch(workspace, /^\s*-\s*["']?templates\b/m)
})

test('every @hozo dependency moves to the release version and nothing else does', () => {
  assert.deepEqual(
    withHozoVersions(
      {
        stackblitz: { startCommand: '' },
        dependencies: { '@hozo/core': '^0.1.0', react: '^19.0.0' },
        devDependencies: { '@hozo/vite': '0.1.0' },
      },
      '2.3.4',
    ),
    {
      stackblitz: { startCommand: stackblitzStartCommand('2.3.4') },
      dependencies: { '@hozo/core': '^2.3.4', react: '^19.0.0' },
      devDependencies: { '@hozo/vite': '^2.3.4' },
    },
  )
})
