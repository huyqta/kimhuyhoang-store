// PreToolUse (Bash): áp luật chung trong scripts/agent-guards/rules.mjs.
import { checkCommand } from '../../scripts/agent-guards/rules.mjs'
import { decide, readInput } from './lib.mjs'

const result = checkCommand(String(readInput().tool_input?.command ?? ''))
if (result.decision !== 'allow') decide(result.decision, result.reason)
process.exit(0)
