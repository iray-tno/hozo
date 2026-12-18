// The `tsconfig.json` edit `hozo init` makes for `@hozo/ui` (RFC 013 §7.6).
//
// `@hozo/ui` ships its source, which imports its own files with their
// extensions, and TypeScript refuses that unless `allowImportingTsExtensions`
// is on. Next.js type-checks as part of `next build`, so a project `init` had
// just finished with, and `square` had passed, did not build.

import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { configShape } from '@hozo/compiler/analysis'
import { apply, firstInObject, property, tree } from './init-config.mjs'

const OPTION = 'allowImportingTsExtensions'
/** TypeScript refuses `OPTION` in a project that has none of these on. */
const NEEDED_WITH = ['noEmit', 'emitDeclarationOnly', 'rewriteRelativeImportExtensions']

// A tsconfig is JSON with comments and trailing commas, which is an object
// literal to the parser that reads the other configs.
const PREFIX = 'export default '

function parse(file) {
  const text = PREFIX + readFileSync(file, 'utf8').replace(/^﻿/, '')
  const shape = configShape(text, 'tsconfig.ts')
  const nodes = tree(shape)
  const root = shape.exportNode === undefined ? undefined : nodes[shape.exportNode]
  if (root?.kind !== 'object') throw new Error(`${file} is not an object`)
  const source = (node) => node && text.slice(node.spanStart, node.spanEnd)
  return { text, root, source }
}

const unquoted = (source) => /^(['"])(.*)\1$/.exec(source ?? '')?.[2]

/** The file an `extends` entry names, or undefined when it is not installed. */
function extended(from, specifier) {
  const names = [specifier, `${specifier}.json`, `${specifier}/tsconfig.json`]
  if (/^\.{1,2}[\\/]/.test(specifier) || path.isAbsolute(specifier))
    return names
      .map((name) => path.resolve(path.dirname(from), name))
      .find((file) => file.endsWith('.json') && existsSync(file))
  const { resolve } = createRequire(from)
  for (const name of names)
    try {
      const file = resolve(name)
      if (file.endsWith('.json')) return file
    } catch {}
  return undefined
}

/** The options above as `file` ends up with them, what it extends included. */
function options(file, seen = []) {
  if (seen.includes(file)) return {}
  const { root, source } = parse(file)
  const merged = {}
  const extend = property(root, 'extends')
  for (const entry of extend?.kind === 'array' ? extend.children : extend ? [extend] : []) {
    const base = extended(file, unquoted(source(entry)) ?? '')
    Object.assign(merged, base ? options(base, [...seen, file]) : { unknown: true })
  }
  const own = property(root, 'compilerOptions')
  for (const name of [OPTION, ...NEEDED_WITH]) {
    const value = source(property(own, name))
    if (value !== undefined) merged[name] = value === 'true'
  }
  return merged
}

/** Whether a config that only lists others has one with the option on. */
function referenced(file) {
  const { root, source } = parse(file)
  return (property(root, 'references')?.children ?? []).some((reference) => {
    const target = unquoted(source(property(reference, 'path')))
    if (!target) return false
    const at = path.resolve(path.dirname(file), target)
    const config = at.endsWith('.json') ? at : path.join(at, 'tsconfig.json')
    return existsSync(config) && options(config)[OPTION] === true
  })
}

/**
 * What `@hozo/ui` needs of the project's `tsconfig.json`: `{ original,
 * updated }`, `{ note }` when it has to be set by hand, or undefined when
 * there is nothing to do. It is never a refusal: without it the project still
 * runs, and `init` has the rest to finish.
 */
export function tsconfigEdit(project) {
  const file = path.join(project, 'tsconfig.json')
  if (!existsSync(file)) return undefined
  const byHand = (why) => ({
    note: `Set compilerOptions.${OPTION} to true in tsconfig.json: @hozo/ui's source needs it to type-check. init did not, because ${why}`,
  })
  try {
    const current = options(file)
    if (current[OPTION] === true || referenced(file)) return undefined
    if (current[OPTION] === false) return byHand('it is set to false there')
    const { text, root } = parse(file)
    if (property(root, 'references') && property(root, 'files')?.children.length === 0)
      return byHand('that file only lists other configs; set it in the one that covers your code')
    if (!NEEDED_WITH.some((name) => current[name]))
      return byHand(
        current.unknown
          ? 'the config it extends is not installed yet'
          : 'TypeScript takes it only beside noEmit, which is not on',
      )
    const own = property(root, 'compilerOptions')
    if (own && own.kind !== 'object') return byHand('its compilerOptions are not an object')
    const edit = own
      ? firstInObject(text, own, `"${OPTION}"`, 'true')
      : firstInObject(text, root, '"compilerOptions"', `{ "${OPTION}": true }`)
    // The comma a config in JavaScript ends on is not JSON, which other tools
    // that read this file may insist on.
    if (!(own ?? root).children.length)
      edit.replacement = edit.replacement.replace(/,(?=\n[^\n]*$)/, '')
    return {
      original: readFileSync(file, 'utf8'),
      updated: apply(text, [edit]).slice(PREFIX.length),
    }
  } catch {
    return byHand('it could not read that file')
  }
}
