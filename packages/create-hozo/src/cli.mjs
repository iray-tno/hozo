#!/usr/bin/env node
import { runCreate } from './index.mjs'

process.exitCode = await runCreate(process.argv.slice(2))
