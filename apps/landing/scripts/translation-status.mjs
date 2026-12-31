import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { defaultLocale, languages } from '../src/lib/locale.ts'

const root = fileURLToPath(new URL('../src/content/docs/', import.meta.url))
const manifest = new URL('../translations.json', import.meta.url)

function pages(dir) {
  if (!existsSync(dir)) return new Map()
  return new Map(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.mdx?$/.test(entry.name))
      .map((entry) => {
        const file = relative(dir, join(entry.parentPath, entry.name)).replaceAll('\\', '/')
        return [file.replace(/\.mdx?$/, ''), file]
      })
      .sort(([a], [b]) => a.localeCompare(b, 'en')),
  )
}

// A reviewed source digest works in shallow checkouts. Merely editing a
// translation (or changing line endings) must not clear a pending review.
export function translationStatus(dir, locales, reviewed) {
  const sources = pages(join(dir, 'docs'))
  const digests = new Map()
  for (const [id, file] of sources) {
    const source = readFileSync(join(dir, 'docs', file), 'utf8').replace(/\r\n/g, '\n')
    digests.set(id, createHash('sha256').update(source).digest('hex'))
  }
  return locales.flatMap((locale) => {
    const translations = pages(join(dir, locale, 'docs'))
    const ids = new Set([...sources.keys(), ...translations.keys()])
    return Array.from(ids, (id) => {
      const file = [locale, 'docs', translations.get(id) ?? sources.get(id)].join('/')
      const digest = digests.get(id)
      let status = 'current'
      if (!digest) status = 'source removed'
      else if (!translations.has(id)) status = 'missing'
      else if (!Object.hasOwn(reviewed, file)) status = 'untracked'
      else if (reviewed[file] !== digest) status = 'stale'
      return { locale, file, digest, status }
    })
  })
}

export function recordReviews(rows, reviewed, files) {
  const next = { ...reviewed }
  for (const file of files) {
    const row = rows.find((item) => item.file === file)
    if (!row?.digest || row.status === 'missing') {
      throw new Error(`Expected an existing translation and English source for ${file}`)
    }
    next[file] = row.digest
  }
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b, 'en')))
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { review: { type: 'boolean' }, missing: { type: 'boolean' } },
  })
  const locales = languages.map(({ lang }) => lang).filter((lang) => lang !== defaultLocale)
  const reviewed = JSON.parse(readFileSync(manifest, 'utf8'))
  const rows = translationStatus(root, locales, reviewed)
  if (values.review) {
    if (!positionals.length || values.missing)
      throw new Error('Use --review <locale>/docs/<file.md[x]> ...')
    const next = recordReviews(rows, reviewed, positionals)
    writeFileSync(manifest, `${JSON.stringify(next, null, 2)}\n`)
    return
  }
  if (positionals.length) throw new Error('Use --review to record reviewed files')
  const { lines, summary } = report(rows, locales, values.missing, process.env.GITHUB_ACTIONS)
  for (const line of lines) console.log(line)
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
  }
}

export function report(rows, locales, includeMissing, github) {
  const lines = []
  const summary = ['## Documentation translations', '']
  for (const locale of locales) {
    const local = rows.filter((row) => row.locale === locale)
    const count = (status) => local.filter((row) => row.status === status).length
    const line = `${locale} — ${count('current')} current, ${count('missing')} missing, ${local.length - count('current') - count('missing')} need review`
    lines.push(line)
    summary.push(`- ${line}`)
  }
  summary.push('')
  for (const { file, status } of rows) {
    if (status === 'current') continue
    const safe = file.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')
    if (status === 'missing') {
      if (includeMissing) lines.push(`missing: ${safe}`)
      continue
    }
    if (github) {
      const path = safe.replaceAll(',', '%2C').replaceAll(':', '%3A')
      lines.push(
        `::warning file=apps/landing/src/content/docs/${path}::Translation ${status} — ${safe}`,
      )
    } else lines.push(`${status}: ${safe}`)
    summary.push(`- ${status} — \`${safe.replaceAll('`', '%60')}\``)
  }
  return { lines, summary: `${summary.join('\n')}\n` }
}

if (import.meta.main) main()
