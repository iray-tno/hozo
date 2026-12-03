// Asks real models to write screens from the exported catalog, loads what they
// answer into the built app, and uses each screen as a person would (#2251).
//
// Not part of `test`: it calls a model through the `claude` CLI and its result
// varies. Run `vite build` first, then
//   node scripts/agent-eval.mjs <output directory> [model ...]
// Answers already in the output directory are scored again, not asked for again.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { SURFACE_ID } from '../src/fixtures.ts'
import { HOZO_A2UI_CATALOG_ID, hozoUiSchemaCatalog } from '../src/hozo-catalog-schemas.ts'
import { exportCatalogJsonSchema } from '../src/protocol.ts'
import { tasks } from './agent-eval-tasks.mjs'

const [outDir, ...models] = process.argv.slice(2)
if (!outDir) throw new Error('usage: node scripts/agent-eval.mjs <output directory> [model ...]')
if (models.length === 0) models.push('haiku', 'sonnet')

const system = `You drive a user interface by sending A2UI v1.0 messages. Answer with a JSON array of messages and nothing else.

Messages (each also has "version": "1.0"):
- {"createSurface": {"surfaceId", "catalogId", "components": [...], "dataModel": {...}}} shows a new screen.
- {"updateComponents": {"surfaceId", "components": [...]}} adds components, or replaces those with the same id.
- {"updateDataModel": {"surfaceId", "path", "value"}} sets one value; null deletes it.
- {"deleteSurface": {"surfaceId"}} removes the screen. A surfaceId cannot be created twice without this.

Components are a flat list that refers to children by id. The one with id "root" is shown.
A value can be bound to the data model with {"@path": "/a/b"}.
A boolean can be computed with {"@call": "name", "args": {...}} from the catalog's functions.
"children": {"componentId": "row", "path": "/rows"} repeats a component for each item; inside it, a path without a leading slash is relative to the item.

surfaceId: ${SURFACE_ID}
catalogId: ${HOZO_A2UI_CATALOG_ID}
Catalog: ${JSON.stringify(exportCatalogJsonSchema(hozoUiSchemaCatalog))}`

mkdirSync(outDir, { recursive: true })
const systemFile = path.resolve(outDir, 'system-prompt.txt')
writeFileSync(systemFile, system)

function promptFor(task) {
  return [
    task.before && `On screen now:\n${JSON.stringify(task.before)}`,
    task.event && `The user just sent:\n${JSON.stringify(task.event)}`,
    `Events the backend accepts: ${task.events}`,
    task.ask,
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** No tools, settings or project files, so the model knows only the prompt. */
function ask(model, prompt) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'claude',
      [
        ...['--print', '--safe-mode', '--no-session-persistence', '--strict-mcp-config'],
        ...['--model', model, '--tools', '', '--output-format', 'json'],
        ...['--system-prompt-file', systemFile],
      ],
      { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'inherit'] },
    )
    let out = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      out += chunk
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`claude exited ${code}: ${out}`))
      const answer = JSON.parse(out)
      if (answer.is_error) return reject(new Error(answer.result))
      resolve({ text: answer.result, models: Object.keys(answer.modelUsage ?? {}) })
    })
    child.stdin.end(prompt)
  })
}

async function answerTo(model, task) {
  const file = path.join(outDir, `${model}-${task.id}.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const prompt = promptFor(task)
  const answer = await ask(model, prompt)
  writeFileSync(file, JSON.stringify({ prompt, ...answer }, null, 2))
  return answer
}

const server = await preview({ preview: { port: 0 }, logLevel: 'error' })
const browser = await chromium.launch({ channel: 'chrome' })

function driver(page) {
  const byName = (name) => (typeof name === 'string' ? { name, exact: true } : { name })
  return {
    page,
    seeText: (text) => page.getByText(text).first().waitFor(),
    // By what is written on it: a model may give it a longer accessible name.
    press: (text) =>
      page
        .getByRole('button')
        .filter({ has: page.getByText(text, { exact: true }) })
        .click(),
    toggle: (name) => page.getByRole('checkbox', byName(name)).click(),
    // A date field has no type of its own here, so every field is a textbox.
    fill: (name, text) => page.getByRole('textbox', { name }).fill(text),
    sent: async (name, context) => {
      const last = (await page.evaluate(() => window.__a2uiSpike.getActions())).at(-1)?.action
      if (last?.name !== name || !isDeepStrictEqual(last.context, context)) {
        throw new Error(
          `sent ${last?.name} ${JSON.stringify(last?.context)}, not ${JSON.stringify(context)}`,
        )
      }
    },
  }
}

/** Undefined when the screen works; otherwise why it does not. */
async function failure(task, text, screenshot) {
  let messages
  try {
    messages = JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ''))
  } catch (error) {
    return `not JSON: ${error.message}`
  }
  const page = await browser.newPage({ viewport: { width: 480, height: 640 } })
  page.setDefaultTimeout(2000)
  try {
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForFunction(() => Boolean(window.__a2uiSpike))
    await page.evaluate((before) => window.__a2uiSpike.load(before), task.before ?? [])
    const user = driver(page)
    await task.prepare?.(user)
    const errors = await page.evaluate((sent) => window.__a2uiSpike.send(sent), [messages].flat())
    await page.screenshot({ path: screenshot })
    if (errors.length > 0) return `rejected: ${JSON.stringify(errors.map(({ error }) => error))}`
    await task.check(user)
  } catch (error) {
    return error.message.split('\n')[0]
  } finally {
    await page.close()
  }
}

try {
  for (const model of models) {
    const results = await Promise.all(
      tasks.map(async (task) => {
        const { text } = await answerTo(model, task)
        return {
          task,
          why: await failure(task, text, path.join(outDir, `${model}-${task.id}.png`)),
        }
      }),
    )
    const scored = results.filter(({ task }) => task.expressible !== false)
    const worked = scored.filter(({ why }) => !why).length
    console.log(`
${model}: ${worked}/${scored.length}`)
    for (const { task, why } of results) {
      const note = task.expressible === false ? ' (the catalog cannot express this)' : ''
      console.log(`  ${why ? 'FAIL' : 'ok  '} ${task.id}${note}${why ? `: ${why}` : ''}`)
    }
  }
} finally {
  await browser.close()
  await server.close()
}
