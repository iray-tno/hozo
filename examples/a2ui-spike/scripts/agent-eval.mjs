// Asks real models to write screens from the exported catalog, loads what they
// answer into the built app, and uses each screen as a person would (#2251, #2600).
//
// Not part of `test`: it calls live models through installed CLIs (`claude`,
// `codex`, `agy`) and its result varies. Run `vite build` first, then:
//   node scripts/agent-eval.mjs <output directory> [--charts] [model ...]
//
// Model specifiers:
//   haiku | sonnet | claude:<model>   -> Claude CLI (`claude --print`)
//   codex | codex:<model>             -> Codex CLI (`codex exec`)
//   agy:<model>                       -> Antigravity CLI (`agy --input-format stream-json`)
//
// Answers already in the output directory are scored again, not asked for again.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { hozoChartsSchemaCatalog } from '@hozo/a2ui/charts/schemas'
import { exportCatalogJsonSchema, hozoUiSchemaCatalog } from '@hozo/a2ui/schemas'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { SURFACE_ID } from '../src/fixtures.ts'
import { chartTasks } from './agent-eval-charts.mjs'
import { tasks as uiTasks } from './agent-eval-tasks.mjs'

const [outDir, ...models] = process.argv.slice(2)
if (!outDir)
  throw new Error('usage: node scripts/agent-eval.mjs <output directory> [--charts] [model ...]')
const charts = models[0] === '--charts'
if (charts) models.shift()
const tasks = charts ? chartTasks : uiTasks
const catalog = charts ? hozoChartsSchemaCatalog : hozoUiSchemaCatalog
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
catalogId: ${catalog.id}
Catalog: ${JSON.stringify(exportCatalogJsonSchema(catalog))}`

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

function parseModelSpec(spec) {
  if (spec === 'codex') return { provider: 'codex', model: undefined }
  if (spec.startsWith('codex:')) return { provider: 'codex', model: spec.slice('codex:'.length) }
  if (spec.startsWith('agy:')) return { provider: 'agy', model: spec.slice('agy:'.length) }
  if (spec.startsWith('claude:')) return { provider: 'claude', model: spec.slice('claude:'.length) }
  return { provider: 'claude', model: spec }
}

function fileKey(spec) {
  return spec.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

/** No tools, settings or project files, so the model knows only the prompt. */
function askClaude(model, prompt) {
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

function askCodex(model, prompt) {
  return new Promise((resolve, reject) => {
    const outFile = path.join(
      tmpdir(),
      `a2ui-codex-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`,
    )
    const args = [
      'exec',
      '--ephemeral',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '--ignore-user-config',
      '--ignore-rules',
      '-o',
      outFile,
    ]
    if (model) args.push('-m', model)
    args.push('-')
    const child = spawn('codex', args, { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] })
    let err = ''
    child.stderr.setEncoding('utf8').on('data', (chunk) => {
      err += chunk
    })
    child.on('error', (error) => {
      rmSync(outFile, { force: true })
      reject(error)
    })
    child.on('close', (code) => {
      const text = existsSync(outFile) ? readFileSync(outFile, 'utf8') : ''
      rmSync(outFile, { force: true })
      if (code !== 0) return reject(new Error(`codex exited ${code}: ${err.slice(-1000)}`))
      const match = /^model:\s*(.+)$/m.exec(err)
      resolve({ text, models: match ? [match[1].trim()] : model ? [model] : ['codex'] })
    })
    const combined = `${system}\n\nDo not call any tools or inspect any files. Reply with ONLY the JSON array of A2UI v1.0 messages.\n\n${prompt}`
    child.stdin.end(combined)
  })
}

function askAgy(model, prompt) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'agy',
      [
        '--disable-slash-commands',
        '--input-format',
        'stream-json',
        '--output-format',
        'stream-json',
        '--model',
        model,
        '--print',
        '',
      ],
      { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] },
    )
    let out = ''
    let err = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      out += chunk
    })
    child.stderr.setEncoding('utf8').on('data', (chunk) => {
      err += chunk
    })
    child.on('error', reject)
    child.on('close', (code) => {
      let resolvedModel = model
      let resultEvent = null
      for (const line of out.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('{')) continue
        try {
          const parsed = JSON.parse(trimmed)
          if (parsed.event === 'init' && parsed.init?.model) resolvedModel = parsed.init.model
          if (parsed.event === 'result') resultEvent = parsed.result
        } catch {
          // Ignore non-JSON log lines.
        }
      }
      if (code !== 0 || !resultEvent || resultEvent.status !== 'SUCCESS') {
        return reject(
          new Error(
            `agy exited ${code}: ${resultEvent?.error ?? err.slice(-1000) ?? out.slice(-1000)}`,
          ),
        )
      }
      resolve({ text: resultEvent.response ?? '', models: [resolvedModel] })
    })
    const combined = `${system}\n\nDo not call any tools or inspect any files. Reply with ONLY the JSON array of A2UI v1.0 messages.\n\n${prompt}`
    child.stdin.end(`${JSON.stringify({ event: 'user', message: { content: combined } })}\n`)
  })
}

function ask(spec, prompt) {
  const { provider, model } = parseModelSpec(spec)
  if (provider === 'codex') return askCodex(model, prompt)
  if (provider === 'agy') return askAgy(model, prompt)
  return askClaude(model, prompt)
}

async function answerTo(spec, task) {
  const file = path.join(outDir, `${fileKey(spec)}-${task.id}.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const prompt = promptFor(task)
  const answer = await ask(spec, prompt)
  writeFileSync(file, JSON.stringify({ prompt, ...answer }, null, 2))
  return answer
}

const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))

const server = await preview({ preview: { port: 0 }, logLevel: 'error' })
const browser = await chromium.launch(
  executablePath
    ? { executablePath, headless: true, args: ['--no-sandbox'] }
    : { channel: 'chrome' },
)

/** The requests do not say how to capitalise a value. */
const folded = (value) => JSON.parse(JSON.stringify(value ?? null).toLowerCase())

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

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
    toggle: (name) =>
      page
        .getByRole('checkbox', byName(name))
        .or(page.getByRole('switch', byName(name)))
        .click(),
    fill: (name, text) => page.getByRole('textbox', { name }).fill(text),
    choose: async (optionLabel) => {
      const radio = page.getByRole('radio', byName(optionLabel))
      if ((await radio.count()) > 0) {
        await radio.first().click()
        return
      }
      const combo = page.getByRole('combobox').first()
      await combo.selectOption({ label: optionLabel })
    },
    select: async (label, valueOrLabel) => {
      const combo = page.getByRole('combobox', { name: label })
      const byValue = await combo.evaluate(
        (el, target) => Array.from(el.options).some((opt) => opt.value === target),
        valueOrLabel,
      )
      if (byValue) {
        await combo.selectOption(valueOrLabel)
      } else {
        await combo.selectOption({ label: valueOrLabel })
      }
    },
    pickMulti: async (label, items) => {
      const listbox = page.getByRole('listbox', { name: label })
      const scope = (await listbox.count()) > 0 ? listbox : page
      for (const item of items) {
        await scope.getByRole('option', byName(item)).click()
      }
    },
    setSlider: async (label, target) => {
      const slider = page.getByRole('slider', { name: label })
      await slider.focus()
      for (let i = 0; i < 100; i += 1) {
        const current = Number(await slider.getAttribute('aria-valuenow'))
        if (current === target) return
        await page.keyboard.press(current < target ? 'ArrowRight' : 'ArrowLeft')
      }
      throw new Error(
        `slider "${label}" ended at ${await slider.getAttribute('aria-valuenow')}, not ${target}`,
      )
    },
    fillDate: async (label, isoDate) => {
      const textbox = page.getByRole('textbox', { name: label })
      if ((await textbox.count()) > 0) {
        await textbox.first().fill(isoDate)
        return
      }
      const trigger = page.getByRole('button', { name: label })
      await trigger.click()
      const [yearStr, monthStr, dayStr] = isoDate.split('-')
      const targetYear = Number(yearStr)
      const targetMonth = Number(monthStr)
      const targetDay = Number(dayStr)
      const dialog = page.getByRole('dialog').last()
      await dialog.waitFor()
      const targetHeader = `${MONTHS_EN[targetMonth - 1]} ${targetYear}`
      for (let step = 0; step < 24; step += 1) {
        const headingText = (
          await dialog.locator('[aria-live="polite"]').first().textContent()
        )?.trim()
        if (headingText === targetHeader) break
        const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(headingText ?? '')
        if (!match) break
        const currentTotal = Number(match[2]) * 12 + MONTHS_EN.indexOf(match[1])
        const wantedTotal = targetYear * 12 + (targetMonth - 1)
        const navLabel = currentTotal < wantedTotal ? /next month/i : /previous month/i
        await dialog.getByRole('button', { name: navLabel }).click()
      }
      await dialog
        .locator('td[role="gridcell"]:not([data-hozo-outside])')
        .filter({ hasText: new RegExp(`^${targetDay}$`) })
        .first()
        .click()
    },
    stepTimeHour: async (delta) => {
      const hourSpin = page.getByRole('spinbutton', { name: /hour/i }).first()
      await hourSpin.focus()
      const key = delta >= 0 ? 'ArrowUp' : 'ArrowDown'
      for (let i = 0; i < Math.abs(delta); i += 1) {
        await page.keyboard.press(key)
      }
    },
    sent: async (name, context) => {
      const last = (await page.evaluate(() => window.__a2uiSpike.getActions())).at(-1)?.action
      if (last?.name !== name || !isDeepStrictEqual(folded(last.context), folded(context))) {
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
    messages = JSON.parse(
      text
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, ''),
    )
  } catch (error) {
    return `not JSON: ${error.message}`
  }
  const context = await browser.newContext({
    viewport: { width: 480, height: 640 },
    locale: 'en-US',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(2500)
  try {
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForFunction(() => Boolean(window.__a2uiSpike))
    await page.evaluate((before) => window.__a2uiSpike.load(before), task.before ?? [])
    const user = driver(page)
    await task.prepare?.(user)
    const errors = await page.evaluate((sent) => window.__a2uiSpike.send(sent), [messages].flat())
    await page.screenshot({ path: screenshot })
    if (errors.length > 0) return `rejected: ${JSON.stringify(errors.map(({ error }) => error))}`
    await task.check(user, messages)
  } catch (error) {
    return error.message.split('\n')[0]
  } finally {
    await context.close()
  }
}

try {
  for (const model of models) {
    const results = []
    for (const task of tasks) {
      let text
      try {
        text = (await answerTo(model, task)).text
      } catch (error) {
        // A missing answer (e.g. expired CLI login) is not a failed screen.
        console.error(`  [${model}] unavailable ${task.id}: ${error.message.split('\n')[0]}`)
        process.exitCode = 1
        break
      }
      const why = await failure(task, text, path.join(outDir, `${fileKey(model)}-${task.id}.png`))
      results.push({ task, why })
      console.log(`  [${model}] ${why ? 'FAIL' : 'ok  '} ${task.id}${why ? `: ${why}` : ''}`)
    }
    const worked = results.filter(({ why }) => !why).length
    console.log(
      `${model}: ${worked}/${results.length} worked; ${tasks.length - results.length} not assessed`,
    )
    if (charts) {
      for (const arm of ['chart', 'text']) {
        const group = results.filter(({ task }) => task.arm === arm)
        console.log(`  ${arm}: ${group.filter(({ why }) => !why).length}/${group.length}`)
      }
    }
  }
} finally {
  await browser.close()
  await server.close()
}
