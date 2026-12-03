// Reads a getting-started guide as the project it describes.
//
// A guide's code blocks are what a newcomer copies, so they are what has to
// work. A block whose fence has `title="path"` is a file at that path; the
// docs site shows the title as the file's name. An `npm install` block says
// what to install. Everything else -- shell output, fragments, prose -- is
// left alone. The packed consumer (`check-packed-consumer.mjs`) writes the
// files over a stand-in for the framework's own starter, installs the
// packages from local tarballs, and builds.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const GUIDES = fileURLToPath(
  new URL('../apps/landing/src/content/docs/docs/getting-started/', import.meta.url),
)

/** The guides the packed consumer builds, and the starter each assumes. */
export const BUILT_GUIDES = ['vite', 'astro']

export function readGuide(name) {
  return parseGuide(readFileSync(`${GUIDES}${name}.md`, 'utf8'))
}

/** The project the tutorial starts from, and builds on step by step. */
export const TUTORIAL_STARTER = fileURLToPath(new URL('../templates/vite/', import.meta.url))

export function readTutorial() {
  return parseSteps(
    readFileSync(
      new URL('../apps/landing/src/content/docs/docs/tutorial.md', import.meta.url),
      'utf8',
    ),
  )
}

/** The Native tutorial tells the reader to copy these files verbatim.
 *  Build from the Web tutorial's actual code, not a second copy in the fixture.
 */
export function readNativeTutorial() {
  const web = new Map(readTutorial().flatMap((step) => step.files.map((file) => [file.path, file])))
  const native = parseSteps(
    readFileSync(
      new URL('../apps/landing/src/content/docs/docs/tutorial-native.md', import.meta.url),
      'utf8',
    ),
  )
  const shared = ['src/data.ts', 'src/RevenueChart.tsx']
  return native.map((step, index) => {
    const name = shared[index]
    if (!name) return step
    const file = web.get(name)
    if (!file || step.files.some(({ path }) => path === name))
      throw new Error(`${step.title}: expected ${name} only from the Web tutorial`)
    return { ...step, files: [file, ...step.files] }
  })
}

/**
 * A tutorial, as the steps a reader takes. Each `## ` section is one, and
 * its files replace the ones before them, the way a reader pastes over the
 * file they already have: a step's project is the starter plus every file
 * up to and including that step. Each is built, so no step leaves the reader
 * with a project that does not.
 */
export function parseSteps(markdown) {
  return markdown
    .split(/^(?=## )/m)
    .filter((section) => section.startsWith('## '))
    .map((section) => ({ title: section.slice(3, section.indexOf('\n')), ...parseGuide(section) }))
}

export function parseGuide(markdown) {
  const files = []
  const dependencies = []
  const devDependencies = []
  for (const [, info, body] of markdown.matchAll(/^```([^\n]*)\n([\s\S]*?)^```$/gm)) {
    const title = info.match(/\btitle="([^"]+)"/)?.[1]
    if (title) {
      if (files.some((file) => file.path === title)) throw new Error(`${title} appears twice`)
      files.push({ path: title, content: body })
      continue
    }
    if (!/^(?:sh|bash)\b/.test(info)) continue
    for (const line of body.split('\n')) {
      const words = line.trim().split(/\s+/)
      if (words[0] !== 'npm' || words[1] !== 'install') continue
      const dev = words.includes('--save-dev') || words.includes('-D')
      const names = words.slice(2).filter((word) => !word.startsWith('-'))
      ;(dev ? devDependencies : dependencies).push(...names)
    }
  }
  return { files, dependencies, devDependencies }
}
