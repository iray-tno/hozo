import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  AddError,
  destination,
  installCommand,
  missingPackages,
  posix,
  SCHEMA_VERSION,
} from './add.mjs'

// Screen files are app source from the CLI, independent of the installed UI's
// component graph. Never interpolate an unrecognized name into a path.
const screens = new Map([
  [
    'screen/sign-in',
    {
      slug: 'sign-in',
      component: 'SignInScreen',
      files: ['index.tsx', 'page.tsx', 'page.native.tsx'],
      packages: ['@hozo/core', '@hozo/form', '@hozo/ui', 'react'],
    },
  ],
  [
    'screen/settings',
    {
      slug: 'settings',
      component: 'SettingsScreen',
      files: ['index.tsx'],
      packages: ['@hozo/core', '@hozo/ui', 'react'],
    },
  ],
  [
    'screen/search-list',
    {
      slug: 'search-list',
      component: 'SearchListScreen',
      files: ['index.tsx', 'page.tsx', 'page.native.tsx'],
      packages: ['@hozo/core', '@hozo/ui', 'react'],
    },
  ],
])

function directory(project, screen) {
  const { dir, from } = destination(project, 'screens')
  if (/^(?:\.\.(?:\/|$)|[A-Za-z]:|\\)/.test(dir))
    throw new AddError('Choose a screens directory inside the project', 'invalid-config')
  return { dir: posix(path.join(dir, screen.slug)), from }
}

export function screenList(project) {
  return [...screens].map(([name, screen]) => ({
    name,
    file: `${directory(project, screen).dir}/index.tsx`,
  }))
}

function inspect(project, dir) {
  // lstat catches dangling links as well as Windows junctions. Inspect every
  // parent before reading any entries through it.
  let current = project
  for (const part of dir.split('/')) {
    current = path.join(current, part)
    const stat = lstatSync(current, { throwIfNoEntry: false })
    if (!stat) return false
    if (!stat.isDirectory() || stat.isSymbolicLink())
      throw new AddError(`Expected a real directory at ${current}`, 'invalid-config')
  }
  return readdirSync(current).length > 0
}

export function addScreen(project, options, io) {
  const screen = screens.get(options.names[0])
  if (!screen || options.names.length !== 1)
    throw new AddError(`Choose one screen: ${[...screens.keys()].join(', ')}`, 'invalid-screen')
  for (const flag of ['force', 'update', 'diff', 'imports']) {
    if (options[flag]) throw new AddError(`Screens do not support --${flag}`, 'unexpected-argument')
  }
  const dest = directory(project, screen)
  const missing = missingPackages(project, screen.packages)
  const created = []
  try {
    const occupied = inspect(project, dest.dir)
    const entries = screen.files.map((name) => {
      const file = `${dest.dir}/${name}`
      const upstream = `screens/${screen.slug}/${name}`
      const bytes = readFileSync(new URL(`../${upstream}`, import.meta.url))
      const target = path.join(project, file)
      const stat = lstatSync(target, { throwIfNoEntry: false })
      const same = stat?.isFile() && bytes.equals(readFileSync(target))
      return { file, upstream, bytes, action: occupied ? (same ? 'same' : 'conflict') : 'create' }
    })
    const conflicts = entries.filter((entry) => entry.action === 'conflict')
    if (conflicts.length)
      throw new AddError(
        `Screen directory is occupied. Missing or changed: ${conflicts.map((entry) => entry.file).join(', ')}`,
        'destination-exists',
      )
    const { version } = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    )
    const plan = {
      schemaVersion: SCHEMA_VERSION,
      upstream: { package: '@hozo/cli', version },
      destination: dest,
      written: options.write,
      files: entries.map(({ bytes, ...entry }) => entry),
      missingPackages: missing,
      ...(missing.length ? { install: installCommand(project, missing) } : {}),
      callers: [],
    }
    if (options.write && !occupied) {
      mkdirSync(path.join(project, dest.dir), { recursive: true })
      for (const { file, bytes } of entries) {
        writeFileSync(path.join(project, file), bytes, { flag: 'wx' })
        created.push(file)
      }
    }
    if (options.format === 'json') io.stdout.write(`${JSON.stringify(plan, null, 2)}\n`)
    else {
      const lines = [`@hozo/cli@${version} → ${dest.dir}`]
      for (const { action, file } of entries) lines.push(`  ${action}  ${file}`)
      if (plan.install) lines.push(`Install missing packages: ${plan.install}`)
      lines.push(`From the project root: import { ${screen.component} } from './${dest.dir}'`)
      if (!occupied && !options.write)
        lines.push('Nothing was written. Run again with --write to apply.')
      io.stdout.write(`${lines.join('\n')}\n`)
    }
    return { exit: 0 }
  } catch (error) {
    if (error instanceof AddError) throw error
    const detail = created.length ? ` Already created: ${created.join(', ')}` : ''
    throw new AddError(error.message + detail, 'screen-io')
  }
}
