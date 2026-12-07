// PreToolUse (Edit/Write): áp luật chung trong scripts/agent-guards/rules.mjs.
import { checkFile } from '../../scripts/agent-guards/rules.mjs'
import { decide, existsInHead, readInput, relPath } from './lib.mjs'

const input = readInput()
const rel = relPath(input.tool_input?.file_path ?? input.tool_input?.notebook_path)
const result = checkFile(rel, rel ? existsInHead(rel) : false)
if (result.decision !== 'allow') decide(result.decision, result.reason)
process.exit(0)
