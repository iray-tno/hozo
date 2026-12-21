import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { TOOLS } from './mcp.mjs'

const CLI = fileURLToPath(new URL('./cli.mjs', import.meta.url))

/**
 * Start `hozo mcp` as a client would, in `cwd`, and talk to it over its real
 * stdin and stdout: what a client sees is the bytes, so the test reads them.
 */
function server(t) {
  const cwd = project()
  const child = spawn(process.execPath, [CLI, 'mcp'], { cwd, stdio: ['pipe', 'pipe', 'pipe'] })
  // Ending stdin is how a client stops the server. Wait for it to exit
  // before removing its directory, which Windows refuses while it is the
  // process's working directory.
  t.after(async () => {
    child.stdin.end()
    if (child.exitCode === null) await once(child, 'exit')
    rmSync(cwd, { recursive: true, force: true })
  })
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  let id = 0
  return {
    async request(method, params) {
      id += 1
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
      const { value } = await lines.next()
      const response = JSON.parse(value)
      assert.equal(response.id, id, `the answer to ${method} carries its id`)
      return response
    },
    notify(method) {
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`)
    },
    raw(line) {
      child.stdin.write(`${line}\n`)
      return lines.next().then(({ value }) => JSON.parse(value))
    },
  }
}

function project() {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-mcp-'))
  // A dependency on @hozo/core makes it a Hozo project to `square`, whose
  // setup checks then report what is missing beside it.
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ dependencies: { '@hozo/core': '0.10.0' } }),
  )
  writeFileSync(
    path.join(root, 'Card.tsx'),
    `import { View } from '@hozo/core'\n\nexport function Card() {\n  return <View className="p-4" />\n}\n`,
  )
  return root
}

test('hozo mcp answers the handshake and lists the read-only commands as tools', async (t) => {
  const mcp = server(t)
  const init = await mcp.request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'test', version: '0' },
  })
  assert.equal(init.result.protocolVersion, '2025-06-18')
  assert.deepEqual(init.result.capabilities, { tools: {} })
  assert.equal(init.result.serverInfo.name, 'hozo')

  // A notification gets no answer: the next line read is the next request's.
  mcp.notify('notifications/initialized')
  assert.deepEqual((await mcp.request('ping')).result, {})

  const { tools } = (await mcp.request('tools/list')).result
  assert.deepEqual(
    tools.map((tool) => tool.name),
    ['hozo_show', 'hozo_explain', 'hozo_square', 'hozo_spec'],
  )
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, 'object', tool.name)
    assert.deepEqual(
      tool.annotations,
      {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      tool.name,
    )
  }
})

test('hozo mcp offers its newest protocol to a client that asks for one it does not know', async (t) => {
  const init = await server(t).request('initialize', { protocolVersion: '1999-01-01' })
  assert.equal(init.result.protocolVersion, '2025-06-18')
})

test("each tool returns the command's own JSON report", async (t) => {
  const mcp = server(t)

  const shown = (
    await mcp.request('tools/call', { name: 'hozo_show', arguments: { file: 'Card.tsx' } })
  ).result
  assert.equal(shown.isError, false)
  assert.deepEqual(JSON.parse(shown.content[0].text), shown.structuredContent)
  assert.ok(shown.structuredContent.web, 'the Web half is in the report')
  assert.ok(shown.structuredContent.native, 'the Native half is in the report')

  const web = (
    await mcp.request('tools/call', {
      name: 'hozo_show',
      arguments: { file: 'Card.tsx', platform: 'web' },
    })
  ).result.structuredContent
  assert.ok(web.web)
  assert.equal(web.native, undefined, 'platform: web leaves Native out')

  const explained = (
    await mcp.request('tools/call', {
      name: 'hozo_explain',
      arguments: { code: 'ARIA_NAME_PROHIBITED' },
    })
  ).result
  assert.equal(explained.isError, false)
  assert.ok(JSON.stringify(explained.structuredContent).includes('ARIA_NAME_PROHIBITED'))

  // A project with findings is a report, not a failed call.
  const squared = (
    await mcp.request('tools/call', { name: 'hozo_square', arguments: { setup: true } })
  ).result
  assert.equal(squared.isError, false)
  assert.ok(squared.structuredContent)
})

test('a command that cannot run is a tool error carrying its reason', async (t) => {
  const mcp = server(t)
  const missing = (
    await mcp.request('tools/call', { name: 'hozo_show', arguments: { file: 'Missing.tsx' } })
  ).result
  assert.equal(missing.isError, true)
  assert.ok(missing.structuredContent.error.code, 'the stable error code is in the result')
})

test('hozo mcp refuses an unknown tool, an unknown method and a line that is not JSON', async (t) => {
  const mcp = server(t)
  assert.equal((await mcp.request('tools/call', { name: 'hozo_init' })).error.code, -32602)
  assert.equal((await mcp.request('resources/list')).error.code, -32601)
  assert.equal((await mcp.raw('{not json')).error.code, -32700)
  // Still serving after all three.
  assert.deepEqual((await mcp.request('ping')).result, {})
})

test('no tool runs a command that writes files', () => {
  const commands = TOOLS.map((tool) => tool.argv({ file: 'x' })[0])
  for (const writes of ['init', 'add', 'manifest', 'links', 'dry-fit'])
    assert.ok(!commands.includes(writes), writes)
})

test('hozo_spec reads the components from the project it is pointed at', async (t) => {
  // Any workspace package that depends on @hozo/ui will do; this example does.
  const project = fileURLToPath(new URL('../../../examples/expo-router-demo', import.meta.url))
  const button = (
    await server(t).request('tools/call', {
      name: 'hozo_spec',
      arguments: { subject: 'Button', project },
    })
  ).result
  assert.equal(button.isError, false, button.content[0].text)
  assert.match(button.content[0].text, /"Button"/)
})

test('hozo mcp rejects missing, mistyped, unknown, or flag-like tool arguments with -32602', async (t) => {
  const mcp = server(t)
  const cases = [
    { name: 'hozo_show', arguments: {} },
    { name: 'hozo_show', arguments: { file: 42 } },
    { name: 'hozo_show', arguments: { file: 'Card.tsx', platform: 'ios' } },
    { name: 'hozo_show', arguments: { file: 'Card.tsx', write: true } },
    { name: 'hozo_show', arguments: { file: '--help' } },
    { name: 'hozo_square', arguments: { setup: 'yes' } },
    { name: 'hozo_explain', arguments: ['ARIA_NAME_PROHIBITED'] },
  ]
  for (const params of cases) {
    const res = await mcp.request('tools/call', params)
    assert.equal(res.error?.code, -32602, JSON.stringify(params))
  }
  assert.deepEqual((await mcp.request('ping')).result, {})
})
