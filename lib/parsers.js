/**
 * Pure parsers for the small, stable subset of `colab` and `agy` output used by
 * this console. Unknown or malformed output raises so the service can surface
 * a localized read error instead of silently showing an empty state.
 */

import { errorOf } from './errors.js'

const ANSI_PATTERN = /\u001b\[[0-?]*[ -/]*[@-~]/g
const ACCELERATOR_CODE_PATTERN = /^[A-Z0-9][A-Z0-9._-]{0,23}$/
const ELIGIBILITY_KEYS = ['eligibleGpus', 'ineligibleGpus', 'eligibleTpus', 'ineligibleTpus']

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Remove terminal styling before parsing or classifying CLI output. */
export function stripAnsi(text) {
  return String(text ?? '').replace(ANSI_PATTERN, '')
}

function nonEmptyLines(text) {
  return stripAnsi(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

/**
 * Parse `colab usage`.
 * @param {string} text
 * @returns {{ balanceCU: number, usageRatePerHourCU: number, activeAssignments: number | null }}
 */
export function parseUsageOutput(text) {
  const clean = stripAnsi(text)
  const balance = /Current balance:\s*([0-9]+(?:\.[0-9]+)?)\s+compute units?/i.exec(clean)
  const rate = /Usage rate:\s*([0-9]+(?:\.[0-9]+)?)\s*\/hr/i.exec(clean)
  const active = /Active assignments:\s*(\d+)/i.exec(clean)
  if (balance === null || rate === null) {
    throw new Error('unrecognized colab usage output')
  }
  return {
    balanceCU: Number(balance[1]),
    usageRatePerHourCU: Number(rate[1]),
    activeAssignments: active === null ? null : Number(active[1]),
  }
}

function parseAcceleratorCodes(value) {
  if (value === undefined || value === null) return null
  if (!Array.isArray(value)) throw new Error('invalid accelerator eligibility list')
  const codes = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const code = item.trim().toUpperCase()
    if (!ACCELERATOR_CODE_PATTERN.test(code) || codes.includes(code)) continue
    codes.push(code)
    if (codes.length >= 32) break
  }
  return codes
}

/**
 * Parse the allowlisted JSON printed by `lib/colab_account.py`.
 *
 * The helper reads balance and accelerator eligibility from the same Colab
 * endpoint as `colab usage`. Extra fields are ignored so a helper or CLI
 * upgrade cannot accidentally forward account identifiers or credentials.
 * @param {string} text
 * @returns {{
 *   balanceCU: number,
 *   usageRatePerHourCU: number,
 *   activeAssignments: number | null,
 *   plan: {
 *     eligibleGpus: string[] | null,
 *     ineligibleGpus: string[] | null,
 *     eligibleTpus: string[] | null,
 *     ineligibleTpus: string[] | null,
 *   },
 * }}
 */
export function parseAccountProbeOutput(text) {
  let parsed
  try {
    parsed = JSON.parse(stripAnsi(String(text ?? '')))
  } catch {
    throw new Error('unrecognized account helper output')
  }
  if (!isRecord(parsed) || parsed.ok !== true) {
    throw new Error('account helper did not return live data')
  }

  const balance = parsed.currentBalance
  const rate = parsed.consumptionRateHourly
  if (typeof balance !== 'number' || !Number.isFinite(balance) || balance < 0) {
    throw new Error('account helper output did not include a valid balance')
  }
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0) {
    throw new Error('account helper output did not include a valid usage rate')
  }
  if (!ELIGIBILITY_KEYS.some((key) => Object.prototype.hasOwnProperty.call(parsed, key))) {
    throw new Error('account helper output did not include eligibility lists')
  }

  const assignments = parsed.assignmentsCount
  return {
    balanceCU: balance,
    usageRatePerHourCU: rate,
    activeAssignments: typeof assignments === 'number'
      && Number.isInteger(assignments)
      && assignments >= 0
      ? assignments
      : null,
    plan: {
      eligibleGpus: parseAcceleratorCodes(parsed.eligibleGpus),
      ineligibleGpus: parseAcceleratorCodes(parsed.ineligibleGpus),
      eligibleTpus: parseAcceleratorCodes(parsed.eligibleTpus),
      ineligibleTpus: parseAcceleratorCodes(parsed.ineligibleTpus),
    },
  }
}

const SESSION_LINE_PATTERN = /^\[(.+?)\]\s+(\S+)\s+\|\s+Hardware:\s*([^|]+?)\s*\|\s+Shape:\s*([^|]+?)\s*\|\s+Variant:\s*([^|]+?)(?:\s*\|\s*Status:\s*([^|]+?))?\s*$/

function parseSessionLine(line) {
  const match = SESSION_LINE_PATTERN.exec(line)
  if (match === null) return null
  const rawName = match[1].trim()
  const endpoint = match[2].trim()
  const hardware = match[3].trim()
  const shape = match[4].trim()
  const variant = match[5].trim()
  if (endpoint === '' || hardware === '' || shape === '' || variant === '') return null
  return {
    name: rawName === '' || rawName === '?' ? null : rawName,
    endpoint,
    hardware,
    shape,
    variant,
    status: match[6] === undefined ? null : match[6].trim(),
  }
}

/**
 * Parse `colab sessions`.
 *
 * Accepted lines look like:
 * `[name] endpoint | Hardware: T4 | Shape: Standard | Variant: GPU`.
 * The empty result is accepted only when the CLI explicitly reports no active
 * sessions; arbitrary unreadable output is an error.
 * @param {string} text
 * @returns {Array<{ name: string | null, endpoint: string, hardware: string, shape: string, variant: string, status: string | null }>}
 */
export function parseSessionsOutput(text) {
  const lines = nonEmptyLines(text)
  if (lines.length === 0) throw new Error('empty colab sessions output')

  const sessions = []
  const seen = new Set()
  let reportedEmpty = false

  for (const line of lines) {
    if (/no active sessions/i.test(line)) {
      reportedEmpty = true
      continue
    }
    if (/^\[colab\]/i.test(line)) continue
    const parsed = parseSessionLine(line)
    if (parsed === null) continue
    if (seen.has(parsed.endpoint)) continue
    seen.add(parsed.endpoint)
    sessions.push(parsed)
  }

  if (sessions.length === 0) {
    if (reportedEmpty) return []
    throw new Error('unrecognized colab sessions output')
  }
  return sessions
}

/**
 * Parse the hardware field from `colab status -s <name>`.
 * @param {string} text
 * @returns {string}
 */
export function parseStatusHardware(text) {
  for (const line of nonEmptyLines(text)) {
    const parsed = parseSessionLine(line)
    if (parsed !== null) return parsed.hardware
  }
  throw new Error('unrecognized colab status output')
}

/**
 * Read the CLI version from `agy --version`.
 * @param {string} text
 * @returns {string}
 */
export function parseAgyVersion(text) {
  const lines = nonEmptyLines(text)
  if (lines.length === 0) throw new Error('empty agy version output')
  const first = lines[0].slice(0, 120)
  const match = /(\d+\.\d+(?:\.\d+)?(?:[-+][0-9A-Za-z.-]+)?)/.exec(first)
  return match === null ? first : match[0]
}

/**
 * Interpret `agy login --status`.
 *
 * The CLI documents exit 0 when signed in and exit 1 otherwise. Account
 * identifiers printed by the command are deliberately never parsed or
 * returned; only the authenticated state leaves this function.
 * @param {{ ok: boolean, exitCode: number | null, stdout: string, stderr: string, reason: string | null }} result
 * @returns {{ state: 'signed-in' | 'signed-out' | 'unknown', error: object | null }}
 */
export function parseAgyLogin(result) {
  if (result.reason === 'missing') {
    return { state: 'unknown', error: errorOf('agy-missing') }
  }
  if (result.reason === 'timeout') {
    return { state: 'unknown', error: errorOf('agy-login-timeout') }
  }
  if (result.ok) {
    return { state: 'signed-in', error: null }
  }

  const text = stripAnsi(`${result.stdout ?? ''}\n${result.stderr ?? ''}`)
  if (/unknown (?:command|flag)|unrecognized|not supported|no such (?:command|flag)/i.test(text)) {
    return { state: 'unknown', error: errorOf('agy-login-unsupported') }
  }
  if (/not\s+(?:signed|logged)\s+in|not\s+authenticated|no (?:saved )?credentials|未登入|未登录/i.test(text)) {
    return { state: 'signed-out', error: null }
  }
  if (result.reason === 'exit' && result.exitCode === 1 && !/error|failed|unable|cannot|panic|timed?\s*out/i.test(text)) {
    return { state: 'signed-out', error: null }
  }
  if (result.exitCode === 1 && !/error|failed|unable|cannot|panic|timed?\s*out/i.test(text)) {
    return { state: 'signed-out', error: null }
  }
  return { state: 'unknown', error: errorOf('agy-login-failed') }
}

/**
 * Read the marker line printed by the GPU probe Python snippet.
 * @param {string} text
 * @returns {{ name: string, vramMiB: number | null, error: string | null }}
 */
export function parseGpuProbeOutput(text) {
  const lines = nonEmptyLines(text)
  let payload = null
  for (const line of lines) {
    const marker = 'COLAB_CONSOLE_GPU='
    const at = line.lastIndexOf(marker)
    if (at < 0) continue
    try {
      payload = JSON.parse(line.slice(at + marker.length))
    } catch {
      payload = null
    }
  }
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('GPU probe marker was not found in colab exec output')
  }
  if (typeof payload.error === 'string' && payload.error !== '') {
    return { name: '', vramMiB: null, error: payload.error.slice(0, 200) }
  }
  if (typeof payload.name !== 'string' || payload.name.trim() === '') {
    throw new Error('GPU probe output did not include a device name')
  }
  const name = payload.name.trim().slice(0, 80)
  let vramMiB = null
  if (typeof payload.vramMiB === 'number' && Number.isFinite(payload.vramMiB)) {
    const rounded = Math.round(payload.vramMiB)
    if (rounded > 0 && rounded <= 1_000_000) vramMiB = rounded
  }
  return { name, vramMiB, error: null }
}

/**
 * Map a failed `colab new --gpu T4` call to a stable, sanitized error.
 * @param {{ stdout?: string, stderr?: string, reason?: string | null }} result
 * @returns {{ code: string, message: string, httpStatus?: number }}
 */
export function classifyProbeFailure(result) {
  if (result.reason === 'missing') return errorOf('colab-missing')
  if (result.reason === 'timeout') return errorOf('probe-timeout')

  const text = stripAnsi(`${result.stdout ?? ''}\n${result.stderr ?? ''}`)
  const http = /Backend returned HTTP\s+(\d{3})/i.exec(text)
  if (http !== null) {
    const httpStatus = Number(http[1])
    if (Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus <= 599) {
      return errorOf('probe-http', { httpStatus })
    }
  }
  if (/Allocation request for .* timed out|Allocation request.*timed out|timed out/i.test(text)) {
    return errorOf('probe-timeout')
  }
  if (/Allocation refused|too many active sessions/i.test(text)) {
    return errorOf('probe-refused')
  }
  return errorOf('probe-failed')
}

/**
 * Map a failed `colab stop -s <target>` call to a stable, sanitized error.
 * @param {{ stdout?: string, stderr?: string, reason?: string | null }} result
 * @returns {{ code: string, message: string }}
 */
export function classifyStopFailure(result) {
  if (result.reason === 'missing') return errorOf('colab-missing')
  if (result.reason === 'timeout') return errorOf('session-stop-timeout')
  const text = stripAnsi(`${result.stdout ?? ''}\n${result.stderr ?? ''}`)
  if (/not found/i.test(text)) return errorOf('session-not-found')
  return errorOf('session-stop-failed')
}
