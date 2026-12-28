/**
 * Shared Antigravity CLI helpers used by the subagent provider.
 *
 * Kept dependency-free so both the Host plugin and plain Node tests can
 * import it without loading any DSH runtime services.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** Maximum task length passed through `agy --print=...`. */
export const MAX_PROMPT_CHARS = 20_000

function isRecord(value) {
  return value !== null && typeof value === 'object' && Array.isArray(value) === false
}

function truncate(text, max) {
  const value = String(text)
  return value.length <= max ? value : value.slice(0, max - 1) + '…'
}

/** Whether an Antigravity result status reports success. */
export function isSuccessStatus(status) {
  return status === 'SUCCESS' || status === 'success'
}

/**
 * Resolve the Antigravity CLI executable.
 *
 * Order: `DSH_ANTIGRAVITY_BIN` → the installer's per-user location → `agy` on
 * PATH. The last fallback is intentionally the bare command so a normal PATH
 * install works without extra configuration.
 */
export function resolveBinary(env = process.env, platform = process.platform) {
  const override = typeof env.DSH_ANTIGRAVITY_BIN === 'string' ? env.DSH_ANTIGRAVITY_BIN.trim() : ''
  if (override !== '') return override

  if (platform === 'win32') {
    const local = typeof env.LOCALAPPDATA === 'string' ? env.LOCALAPPDATA.trim() : ''
    if (local !== '') {
      const exe = join(local, 'agy', 'bin', 'agy.exe')
      if (existsSync(exe)) return exe
    }
    const profile = typeof env.USERPROFILE === 'string' ? env.USERPROFILE.trim() : ''
    if (profile !== '') {
      const exe = join(profile, '.local', 'bin', 'agy.exe')
      if (existsSync(exe)) return exe
    }
  } else {
    const home = typeof env.HOME === 'string' ? env.HOME.trim() : ''
    if (home !== '') {
      const exe = join(home, '.local', 'bin', 'agy')
      if (existsSync(exe)) return exe
    }
  }
  return 'agy'
}

/**
 * Build the `agy` argument vector for one non-interactive turn.
 *
 * No shell is involved, and the prompt is attached to its flag with `=` so a
 * prompt that starts with a dash can never be read as another option.
 */
export function buildAgyArgs(params) {
  const args = [`--print=${params.prompt}`, '--output-format', 'stream-json']
  if (params.conversationId) args.push('--conversation', params.conversationId)
  if (params.mode) args.push('--mode', params.mode)
  if (params.model) args.push('--model', params.model)
  if (params.skipPermissions === true) args.push('--dangerously-skip-permissions')
  return args
}

function toolDetail(toolInfo) {
  if (!isRecord(toolInfo) || !isRecord(toolInfo.parameters)) return ''
  const params = toolInfo.parameters
  const keys = ['CommandLine', 'command', 'TargetFile', 'AbsolutePath', 'DirectoryPath', 'file_path', 'path']
  for (const key of keys) {
    const value = params[key]
    if (typeof value === 'string' && value.trim() !== '') {
      return truncate(value.trim().replace(/\s+/g, ' '), 200)
    }
  }
  return ''
}

/**
 * Translate one NDJSON line of `agy --output-format stream-json`.
 *
 * Unknown events and malformed lines are ignored so a CLI upgrade that adds
 * event kinds cannot break a turn.
 */
export function translateAgyLine(line) {
  const text = typeof line === 'string' ? line.trim() : ''
  if (text === '') return []
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    return []
  }
  if (!isRecord(parsed)) return []

  if (parsed.event === 'init') {
    return [{
      type: 'init',
      conversationId: typeof parsed.conversation_id === 'string' ? parsed.conversation_id : '',
    }]
  }

  if (parsed.event === 'step_update' && isRecord(parsed.step_update)) {
    const step = parsed.step_update
    const out = []
    if (typeof step.text_delta === 'string' && step.text_delta !== '') {
      out.push({ type: 'delta', text: step.text_delta })
    }
    if (step.step_type === 'tool') {
      if (step.state === 'ACTIVE') {
        out.push({
          type: 'activity',
          tool: typeof step.tool_name === 'string' ? step.tool_name : 'tool',
          detail: toolDetail(step.tool_info),
        })
      } else if (step.state === 'DONE') {
        out.push({ type: 'activity', tool: '', detail: '' })
      }
    }
    return out
  }

  if (parsed.event === 'result' && isRecord(parsed.result)) {
    const result = parsed.result
    const usage = isRecord(result.usage) ? result.usage : {}
    return [{
      type: 'result',
      status: typeof result.status === 'string' ? result.status : 'UNKNOWN',
      response: typeof result.response === 'string' ? result.response : '',
      conversationId: typeof result.conversation_id === 'string' ? result.conversation_id : '',
      durationSeconds: typeof result.duration_seconds === 'number' ? result.duration_seconds : null,
      totalTokens: typeof usage.total_tokens === 'number' ? usage.total_tokens : null,
      numTurns: typeof result.num_turns === 'number' ? result.num_turns : null,
    }]
  }

  return []
}

/**
 * Parse `agy models` output into `{ id, label }` pairs.
 *
 * The command may print progress lines without a tab; only tab-separated
 * model rows are accepted. Malformed or duplicate rows are ignored.
 */
export function parseAgyModelsOutput(text) {
  const models = []
  const seen = new Set()
  const lines = typeof text === 'string' ? text.split(/\r?\n/) : []
  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    if (line.trim() === '') continue
    const tab = line.indexOf('\t')
    if (tab <= 0) continue
    const id = line.slice(0, tab).trim()
    const label = line.slice(tab + 1).trim() || id
    if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(id)) continue
    if (seen.has(id)) continue
    seen.add(id)
    models.push({ id, label })
  }
  return models
}
