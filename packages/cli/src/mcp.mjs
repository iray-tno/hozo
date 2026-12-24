// `hozo mcp`: the read-only commands as Model Context Protocol tools, over
// stdio (#2530, RFC 011 §7).
//
// Thin on purpose. Each tool runs the command it names with `--format json`
// and returns that report unchanged, so the CLI stays the one implementation
// and a tool can never disagree with the command a person runs. The protocol
// is the small part of MCP a tool server needs (initialize, tools/list,
// tools/call, ping), written here rather than taken from the SDK so the CLI
// keeps no runtime dependency for it. Commands that write files (`init`,
// `add`, `manifest`, `links`, `dry-fit --fix`) are not exposed: an agent that
// may write runs them from a shell, where its permissions already apply.

import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { VALID_FAMILIES, VALID_SCAFFOLD_KINDS, VALID_TARGETS } from './widget.mjs'

const help = `Usage: hozo mcp

Runs a Model Context Protocol server on stdin and stdout, for an MCP client
that cannot run \`hozo\` from a shell. Its tools are the read-only commands,
each returning the same JSON as \`--format json\`:

  hozo_show     hozo show <file>
  hozo_explain  hozo explain [CODE]
  hozo_square   hozo square [project]
  hozo_spec     hozo spec [Component | tokens | types | a2ui] [name]
  hozo_widget   hozo widget <file> (read-only; never writes files)

Paths are relative to the directory the client starts the server in.

Options:
  --help  Show this help`

/** Protocol revisions this server speaks; the newest is offered by default. */
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']

const string = (description, extra = {}) => ({ type: 'string', description, ...extra })

/**
 * The tools, each as the argv it runs. `argv` receives arguments the schema
 * has already allowed; anything it does not read is ignored.
 */
export const TOOLS = [
  {
    name: 'hozo_show',
    description:
      'What one source file compiles to on the Web and on React Native: the JSX, the CSS or StyleSheet, what became of each class, and each diagnostic with its line. The same report as `hozo show <file> --format json`.',
    inputSchema: {
      type: 'object',
      properties: {
        file: string('The file to compile, relative to the server directory'),
        platform: string('One platform, or both (default)', { enum: ['both', 'web', 'native'] }),
        css: string('The stylesheet to read the theme from, relative to the project'),
      },
      required: ['file'],
      additionalProperties: false,
    },
    argv: ({ file, platform, css }) => [
      'show',
      file,
      ...(platform === 'web' ? ['--web'] : platform === 'native' ? ['--native'] : []),
      ...(css ? ['--css', css] : []),
    ],
  },
  {
    name: 'hozo_explain',
    description:
      "What a Hozo diagnostic code means, a source that raises it and the compiler's message for it. Without a code, every code. The same report as `hozo explain [CODE] --format json`.",
    inputSchema: {
      type: 'object',
      properties: { code: string('A diagnostic code, such as ARIA_NAME_PROHIBITED') },
      additionalProperties: false,
    },
    argv: ({ code }) => ['explain', ...(code ? [code] : [])],
  },
  {
    name: 'hozo_square',
    description:
      'Whether a project is set up as Hozo needs (package versions, peers, bundler adapters, stylesheet), then what its code compiles to. The same report as `hozo square [project] --format json`. It reads the project and writes nothing.',
    inputSchema: {
      type: 'object',
      properties: {
        project: string('The directory with package.json, relative to the server directory'),
        setup: { type: 'boolean', description: 'Run only the setup checks, not the code half' },
      },
      additionalProperties: false,
    },
    // `--fail-on none`: a finding is the report's content, not a failed call.
    argv: ({ project, setup }) => [
      'square',
      ...(project ? [project] : []),
      ...(setup ? ['--setup'] : []),
      '--fail-on',
      'none',
    ],
  },
  {
    name: 'hozo_spec',
    description:
      '@hozo/ui components with their props and styling slots, @hozo/core layout primitives, supporting types, theme tokens, or the @hozo/a2ui catalog JSON Schema, from the installed packages. The same report as `hozo spec ... --format json`. Without arguments, the list of components.',
    inputSchema: {
      type: 'object',
      properties: {
        subject: string(
          'A component name (Button, date-picker), or tokens, types or a2ui. Omit for the list',
        ),
        name: string('With tokens: a group or token. With types: a type. With a2ui: a component'),
        project: string('The directory to resolve packages from (default: the server directory)'),
      },
      additionalProperties: false,
    },
    argv: ({ subject, name, project }) => [
      'spec',
      ...(subject ? [subject] : []),
      ...(subject && name ? [name] : []),
      ...(project ? ['--project', project] : []),
    ],
  },
  {
    name: 'hozo_widget',
    description:
      'Compile a purely declarative Hozo TSX widget into standalone Apple SwiftUI (WidgetKit / AppIntents / Live Activities) and/or Android Jetpack Glance 1.1 Kotlin source, with diagnostics and project @theme dark tokens. The same report as `hozo widget <file> --format json --fail-on none`. It reads the file and writes nothing.',
    inputSchema: {
      type: 'object',
      properties: {
        file: string('The widget TSX file to compile, relative to the server directory'),
        target: string('Target platform: swiftui, glance, or both (default)', {
          enum: VALID_TARGETS,
        }),
        packageName: string('Kotlin package header for Glance output (default: com.hozo.widgets)'),
        scaffold: {
          type: 'boolean',
          description: 'Append opt-in WidgetKit / Glance host wrappers alongside the pure view',
        },
        scaffoldKind: string(
          'Host wrapper shape: widget (default), app-intent (SwiftUI), or live-activity (iOS SwiftUI). Implies scaffold: true.',
          { enum: VALID_SCAFFOLD_KINDS },
        ),
        families: {
          type: 'array',
          items: { type: 'string', enum: VALID_FAMILIES },
          description:
            'Supported widget size families for the host wrapper (requires scaffold or scaffoldKind)',
        },
        css: string('Stylesheet to read @theme tokens from, relative to the project'),
      },
      required: ['file'],
      additionalProperties: false,
    },
    // Read-only: never passes `--out` or `--check`. `--fail-on none`: diagnostics
    // are returned as structured content rather than failing the MCP tool call.
    argv: ({ file, target, packageName, scaffold, scaffoldKind, families, css }) => [
      'widget',
      file,
      ...(target ? ['--target', target] : []),
      ...(packageName ? ['--package', packageName] : []),
      ...(scaffold ? ['--scaffold'] : []),
      ...(scaffoldKind ? ['--scaffold-kind', scaffoldKind] : []),
      ...(families && families.length > 0 ? ['--families', families.join(',')] : []),
      ...(css ? ['--css', css] : []),
      '--fail-on',
      'none',
    ],
  },
]

/** A writable that keeps what it is given, standing in for stdout or stderr. */
const capture = () => {
  let text = ''
  return {
    write(chunk) {
      text += chunk
      return true
    },
    text: () => text,
  }
}

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

/**
 * Validates `arguments` against a tool's `inputSchema` before constructing CLI
 * argv, returning an error message string when invalid or `null` when valid.
 */
export function validateToolArgs(tool, rawArgs) {
  const args = rawArgs === undefined ? {} : rawArgs
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    return 'Tool arguments must be a JSON object'
  }
  const { properties = {}, required = [] } = tool.inputSchema
  for (const key of required) {
    if (args[key] === undefined) return `Missing required argument: ${key}`
  }
  for (const [key, value] of Object.entries(args)) {
    if (value === undefined) continue
    const spec = properties[key]
    if (!spec) return `Unknown argument: ${key}`
    if (spec.type === 'string') {
      if (typeof value !== 'string') return `Argument "${key}" must be a string`
      if (spec.enum && !spec.enum.includes(value)) {
        return `Argument "${key}" must be one of: ${spec.enum.join(', ')}`
      }
      if (value.startsWith('-')) {
        return `Argument "${key}" must not start with "-"`
      }
    } else if (spec.type === 'boolean' && typeof value !== 'boolean') {
      return `Argument "${key}" must be a boolean`
    } else if (spec.type === 'array') {
      if (!Array.isArray(value)) return `Argument "${key}" must be an array`
      const itemSpec = spec.items
      for (const item of value) {
        if (itemSpec?.type === 'string') {
          if (typeof item !== 'string') return `Every item of "${key}" must be a string`
          if (itemSpec.enum && !itemSpec.enum.includes(item)) {
            return `Every item of "${key}" must be one of: ${itemSpec.enum.join(', ')}`
          }
          if (item.startsWith('-')) {
            return `Every item of "${key}" must not start with "-"`
          }
        }
      }
    }
  }
  return null
}

/**
 * Run one tool through the CLI's own router and return an MCP tool result.
 * Exit 2 (the command could not run) is a tool error; exit 1 (findings) is
 * an ordinary report.
 */
export async function callTool(name, args, runCli) {
  const tool = TOOLS.find((candidate) => candidate.name === name)
  if (!tool) return null
  const invalid = validateToolArgs(tool, args)
  if (invalid) return { invalidParams: invalid }
  const stdout = capture()
  const stderr = capture()
  const exit = await runCli([...tool.argv(args ?? {}), '--format', 'json'], { stdout, stderr })
  const text = stdout.text().trim() || stderr.text().trim()
  let structured
  try {
    structured = JSON.parse(stdout.text())
  } catch {}
  return {
    content: [{ type: 'text', text }],
    ...(structured && typeof structured === 'object' && !Array.isArray(structured)
      ? { structuredContent: structured }
      : {}),
    isError: exit === 2,
  }
}

const version = () =>
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version

/**
 * Answer one JSON-RPC message. Returns the response object, or `undefined`
 * for a notification, which gets none.
 */
export async function handle(message, runCli) {
  const { id, method, params } = message ?? {}
  const notification = id === undefined || id === null
  const reply = (result) => (notification ? undefined : { jsonrpc: '2.0', id, result })
  const error = (code, text) =>
    notification ? undefined : { jsonrpc: '2.0', id, error: { code, message: text } }

  switch (method) {
    case 'initialize': {
      const asked = params?.protocolVersion
      return reply({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'hozo', version: version() },
      })
    }
    case 'ping':
      return reply({})
    case 'tools/list':
      return reply({
        tools: TOOLS.map(({ name, description, inputSchema }) => ({
          name,
          description,
          inputSchema,
          annotations: READ_ONLY_ANNOTATIONS,
        })),
      })
    case 'tools/call': {
      const result = await callTool(params?.name, params?.arguments, runCli)
      if (!result) return error(-32602, `Unknown tool: ${params?.name}`)
      if ('invalidParams' in result) return error(-32602, result.invalidParams)
      return reply(result)
    }
    default:
      // Notifications (`notifications/initialized`, cancellations) need no
      // answer; an unknown request does.
      return method?.startsWith('notifications/')
        ? undefined
        : error(-32601, `Method not found: ${method}`)
  }
}

/**
 * Serve until stdin ends. Requests are answered one at a time, in order:
 * the commands share the process's working directory and the compiler
 * addon, and an agent's calls are seconds apart anyway.
 */
export async function runMcp(argv, io, input = process.stdin) {
  if (argv.includes('--help') || argv.includes('-h')) {
    io.stdout.write(`${help}\n`)
    return { exit: 0 }
  }
  if (argv.length > 0)
    return { exit: 2, error: { message: `Unknown option ${argv[0]}`, code: 'unknown-option' } }

  const { run } = await import('./index.mjs')
  // stdout carries the protocol and nothing else. A library that logs while
  // a command runs would corrupt it, so console output goes to stderr.
  if (io.stdout === process.stdout)
    for (const level of ['log', 'info', 'debug']) console[level] = console.error

  const send = (response) => io.stdout.write(`${JSON.stringify(response)}\n`)
  for await (const line of createInterface({ input, crlfDelay: Number.POSITIVE_INFINITY })) {
    if (!line.trim()) continue
    let message
    try {
      message = JSON.parse(line)
    } catch {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
      continue
    }
    try {
      const response = await handle(message, run)
      if (response) send(response)
    } catch (error) {
      if (message?.id !== undefined && message?.id !== null)
        send({ jsonrpc: '2.0', id: message.id, error: { code: -32603, message: error.message } })
    }
  }
  return { exit: 0 }
}
