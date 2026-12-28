/**
 * Antigravity console state and operations.
 *
 * Read-only snapshot work uses the installed Colab CLI's authentication helper
 * for balance and accelerator eligibility, `colab sessions`, `agy --version`,
 * `agy login --status`, and the Antigravity usage/model reads. `colab usage`
 * is only a fallback when the account helper is unavailable. The only
 * VM-creating operation is the explicitly invoked `probeT4()` (which runs
 * `colab new --gpu T4`); nothing here starts a VM on module load, on a timer,
 * or while reading the snapshot. Stopping a session is likewise only
 * reachable through `stopSession()`.
 */

import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { resolveBinary, runProcess } from './cli.js'
import { errorOf } from './errors.js'
import {
  INITIAL_AGY_VERSION,
  INITIAL_BALANCE_CU,
  INITIAL_PROBE_HISTORY,
  initialProbeHistory,
} from './initial.js'
import {
  classifyProbeFailure,
  classifyStopFailure,
  parseAccountProbeOutput,
  parseAgyLogin,
  parseAgyVersion,
  parseGpuProbeOutput,
  parseSessionsOutput,
  parseStatusHardware,
  parseUsageOutput,
} from './parsers.js'

export const DATA_DIRECTORY = 'colab-antigravity-console'
export const STATE_FILENAME = 'state.json'
export const STATE_VERSION = 1

/** Timeouts are generous enough for Google's API, but always bounded. */
export const TIMEOUTS = Object.freeze({
  usage: 15000,
  account: 15000,
  sessions: 15000,
  agy: 10000,
  status: 20000,
  gpu: 60000,
  create: 120000,
  stop: 45000,
})

/** Fixed, non-user-controlled list of history rows preserved from the brief. */
const ACCELERATORS = Object.freeze(INITIAL_PROBE_HISTORY.map((entry) => entry.accelerator))
const PROBE_STATUSES = new Set(['available', 'http-error', 'timeout', 'refused', 'failed'])
const DETAIL_CODES = new Set([
  'backend-503',
  'waited-over-60s',
  'backend-http',
  'probe-timeout-check-sessions',
  'allocation-refused',
  'gpu-details-unavailable',
  'colab-missing',
  'probe-failed',
])

/**
 * Small Python program sent to `colab exec` only on a freshly created T4 VM.
 * It reads the GPU name and total VRAM without installing anything. If
 * nvidia-smi is unavailable, PyTorch's already-installed CUDA properties are
 * tried as a fallback.
 */
const GPU_PROBE_SCRIPT = [
  'import json',
  'import subprocess',
  '',
  'result = {}',
  'try:',
  '    output = subprocess.check_output(',
  '        ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],',
  '        text=True, timeout=15, stderr=subprocess.DEVNULL,',
  '    ).strip().splitlines()[0]',
  '    name, memory = [part.strip() for part in output.split(",", 1)]',
  '    result = {"name": name, "vramMiB": int(round(float(memory)))}',
  'except Exception:',
  '    try:',
  '        import torch',
  '        props = torch.cuda.get_device_properties(0)',
  '        result = {"name": str(props.name), "vramMiB": int(round(props.total_memory / 1048576))}',
  '    except Exception as exc:',
  '        result = {"error": str(exc)[:200]}',
  '',
  'print("COLAB_CONSOLE_GPU=" + json.dumps(result))',
].join('\n')

/** Read-only Python helper bundled with this plugin. */
const ACCOUNT_HELPER_PATH = fileURLToPath(new URL('./colab_account.py', import.meta.url))

function clonePlanData(plan) {
  const copyList = (value) => (Array.isArray(value) ? [...value] : null)
  return {
    eligibleGpus: copyList(plan?.eligibleGpus),
    ineligibleGpus: copyList(plan?.ineligibleGpus),
    eligibleTpus: copyList(plan?.eligibleTpus),
    ineligibleTpus: copyList(plan?.ineligibleTpus),
  }
}

function emptyPlan(source, error = null) {
  return {
    source,
    checkedAt: null,
    error,
    eligibleGpus: null,
    ineligibleGpus: null,
    eligibleTpus: null,
    ineligibleTpus: null,
  }
}

function messageOf(error) {
  if (error instanceof Error) return error.message
  return String(error)
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function textOf(value, max) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed === '') return null
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

function finiteTimeOf(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : null
}

/**
 * Absolute path of the plugin-owned probe-history file.
 * `config.dataFile` is an optional deployment/test override.
 */
export function resolveDataFile(config = {}, env = process.env) {
  const override = isRecord(config) ? textOf(config.dataFile, 4096) : null
  if (override !== null) return override
  const home = textOf(env.DSH_HOME, 4096) ?? join(homedir(), '.dsh')
  return join(home, DATA_DIRECTORY, STATE_FILENAME)
}

/** Normalize one stored probe-history row against its fixed initial row. */
function normalizeHistoryEntry(raw, fallback) {
  if (!isRecord(raw) || raw.accelerator !== fallback.accelerator) {
    return { ...fallback }
  }
  const status = typeof raw.status === 'string' && PROBE_STATUSES.has(raw.status)
    ? raw.status
    : fallback.status
  const hardware = textOf(raw.hardware, 80)
  const rawVram = raw.vramMiB
  const vramMiB = typeof rawVram === 'number' && Number.isFinite(rawVram)
    ? Math.round(rawVram)
    : null
  const httpStatus = typeof raw.httpStatus === 'number' && Number.isInteger(raw.httpStatus)
    && raw.httpStatus >= 100 && raw.httpStatus <= 599
    ? raw.httpStatus
    : null
  const detailCode = typeof raw.detailCode === 'string' && DETAIL_CODES.has(raw.detailCode)
    ? raw.detailCode
    : null
  const checkedAt = finiteTimeOf(raw.checkedAt)
  return {
    accelerator: fallback.accelerator,
    status,
    hardware,
    vramMiB: vramMiB !== null && vramMiB > 0 && vramMiB <= 1_000_000 ? vramMiB : null,
    httpStatus,
    detailCode,
    checkedAt,
  }
}

/** Merge stored rows over the fixed initial rows, keeping the accepted order. */
function mergeHistory(stored) {
  const byAccelerator = new Map()
  if (Array.isArray(stored)) {
    for (const row of stored) {
      if (isRecord(row) && ACCELERATORS.includes(row.accelerator) && !byAccelerator.has(row.accelerator)) {
        byAccelerator.set(row.accelerator, row)
      }
    }
  }
  return INITIAL_PROBE_HISTORY.map((fallback) => {
    const raw = byAccelerator.get(fallback.accelerator)
    return normalizeHistoryEntry(raw, fallback)
  })
}

/**
 * Build the tiny persistent store for probe history.
 *
 * Only probe-history data lives here. Live balance, active sessions, CLI
 * version, and login state are read on demand and never persisted. Writes are
 * atomic; a failed write keeps the previous file and returns `storageError`.
 */
export function createStore(file) {
  let cache = null
  let storageError = false

  function load() {
    if (cache !== null) return cache
    let stored = null
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'))
      if (isRecord(parsed) && parsed.version === STATE_VERSION && Array.isArray(parsed.probeHistory)) {
        stored = parsed.probeHistory
      }
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code !== 'ENOENT') {
        console.warn('[colab-antigravity-console] ignoring unreadable saved probe state.')
      }
    }
    cache = mergeHistory(stored)
    return cache
  }

  function history() {
    return load().map((entry) => ({ ...entry }))
  }

  function saveT4(entry) {
    const current = load()
    const next = mergeHistory(current.map((row) => (row.accelerator === 'T4' ? entry : row)))
    cache = next
    let temporary = null
    try {
      mkdirSync(dirname(file), { recursive: true })
      temporary = `${file}.tmp-${process.pid}-${Date.now().toString(36)}`
      writeFileSync(
        temporary,
        `${JSON.stringify({ version: STATE_VERSION, probeHistory: next }, null, 2)}\n`,
        'utf8',
      )
      renameSync(temporary, file)
      temporary = null
      storageError = false
    } catch (error) {
      storageError = true
      console.warn(`[colab-antigravity-console] could not persist probe state: ${messageOf(error).slice(0, 160)}`)
      if (temporary !== null) {
        try {
          unlinkSync(temporary)
        } catch {
          // The temporary file may not have been created.
        }
      }
    }
    return { history: history(), storageError }
  }

  return {
    history,
    saveT4,
    get storageError() {
      return storageError
    },
  }
}

function errorFromRead(result, kind) {
  if (result.reason === 'missing') return errorOf('colab-missing')
  if (result.reason === 'timeout') return errorOf(`${kind}-timeout`)
  return errorOf(`${kind}-failed`)
}

function probeHistoryEntryForError(error, checkedAt) {
  let status = 'failed'
  let detailCode = 'probe-failed'
  if (error.code === 'probe-http') {
    status = 'http-error'
    detailCode = error.httpStatus === 503 ? 'backend-503' : 'backend-http'
  } else if (error.code === 'probe-timeout') {
    status = 'timeout'
    detailCode = 'probe-timeout-check-sessions'
  } else if (error.code === 'probe-refused') {
    status = 'refused'
    detailCode = 'allocation-refused'
  } else if (error.code === 'colab-missing') {
    detailCode = 'colab-missing'
  }
  return {
    accelerator: 'T4',
    status,
    hardware: null,
    vramMiB: null,
    httpStatus: typeof error.httpStatus === 'number' ? error.httpStatus : null,
    detailCode,
    checkedAt,
  }
}

/**
 * Create the Host-side console service.
 *
 * @param {{
 *   config?: { dataFile?: string },
 *   dataFile?: string,
 *   env?: NodeJS.ProcessEnv,
 *   platform?: NodeJS.Platform,
 *   exists?: (path: string) => boolean,
 *   exec?: (command: string, args: string[], options: object) => Promise<any>,
 *   pythonBin?: string,
 *   now?: () => number,
 *   makeSessionName?: () => string,
 * }} [options]
 */
export function createConsoleService(options = {}) {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const exists = options.exists ?? existsSync
  const exec = options.exec ?? runProcess
  const now = options.now ?? (() => Date.now())
  const dataFile = options.dataFile ?? resolveDataFile(options.config ?? {}, env)
  const store = createStore(dataFile)
  const makeSessionName = options.makeSessionName ?? (() => `dsh-t4-${randomUUID().slice(0, 8)}`)
  const colabBin = resolveBinary('colab', { env, platform, exists })
  const pythonBin = options.pythonBin ?? resolveBinary('python', { env, platform, exists })
  const agyBin = resolveBinary('agy', { env, platform, exists })
  let probeInFlight = false
  // Last successful live readings in this Host process. They let a later read
  // failure show a truthful "last known" value (and a still-visible session
  // list) instead of pretending the account suddenly has zero sessions.
  // Nothing here is persisted; login is never cached because it can change.
  const lastGood = {
    usage: null,
    sessions: null,
    version: null,
    plan: null,
  }

  async function safeExec(command, args, execOptions) {
    try {
      const result = await exec(command, args, { env, ...execOptions })
      if (!isRecord(result)) {
        return { ok: false, exitCode: null, stdout: '', stderr: '', reason: 'spawn' }
      }
      return result
    } catch {
      return { ok: false, exitCode: null, stdout: '', stderr: '', reason: 'spawn' }
    }
  }

  function fallbackSnapshot() {
    const plan = lastGood.plan !== null
      ? {
          source: 'stale',
          checkedAt: lastGood.plan.checkedAt,
          error: errorOf('plan-unavailable'),
          ...clonePlanData(lastGood.plan),
        }
      : emptyPlan('unavailable', errorOf('plan-unavailable'))
    return {
      generatedAt: now(),
      initial: false,
      colab: {
        balanceCU: INITIAL_BALANCE_CU,
        usageRatePerHourCU: null,
        balanceSource: 'initial',
        balanceError: errorOf('usage-failed'),
        sessions: [],
        sessionsSource: 'initial',
        sessionsError: errorOf('sessions-failed'),
        cliAvailable: null,
        plan,
      },
      probe: {
        inProgress: probeInFlight,
        history: store.history(),
        storageError: store.storageError,
      },
      antigravity: {
        installed: true,
        version: INITIAL_AGY_VERSION,
        versionSource: 'initial',
        versionError: errorOf('agy-version-failed'),
        login: 'unknown',
        loginError: errorOf('agy-login-failed'),
        quota: { groups: [] },
        quotaSource: 'initial',
        quotaError: errorOf('agy-usage-failed'),
        models: [],
        modelsSource: 'initial',
        modelsError: errorOf('agy-models-failed'),
      },
    }
  }

  /**
   * Read the current state. This method is strictly read-only with respect to
   * Colab and Antigravity; it never invokes `new`, `run`, `exec`, or `stop`.
   */
  async function snapshot() {
    try {
      const [accountResult, sessionsResult, versionResult, loginResult, agyUsageResult, agyModelsResult] = await Promise.all([
        safeExec(pythonBin, ['-B', ACCOUNT_HELPER_PATH], { timeoutMs: TIMEOUTS.account }),
        safeExec(colabBin, ['sessions'], { timeoutMs: TIMEOUTS.sessions }),
        safeExec(agyBin, ['--version'], { timeoutMs: TIMEOUTS.agy }),
        safeExec(agyBin, ['login', '--status'], { timeoutMs: TIMEOUTS.agy }),
        safeExec(agyBin, ['usage', '--json'], { timeoutMs: TIMEOUTS.agy }),
        safeExec(agyBin, ['models'], { timeoutMs: TIMEOUTS.agy }),
      ])

      let account = null
      if (accountResult.ok) {
        try {
          account = parseAccountProbeOutput(accountResult.stdout)
        } catch {
          account = null
        }
      }

      let balanceCU = INITIAL_BALANCE_CU
      let usageRatePerHourCU = null
      let balanceSource = 'initial'
      let balanceError = null
      let plan = emptyPlan('initial')
      let usageResult = null

      if (account !== null) {
        balanceCU = account.balanceCU
        usageRatePerHourCU = account.usageRatePerHourCU
        balanceSource = 'live'
        lastGood.usage = { balanceCU, usageRatePerHourCU }
        const checkedAt = now()
        const planData = clonePlanData(account.plan)
        lastGood.plan = { ...planData, checkedAt }
        plan = { source: 'live', checkedAt, error: null, ...planData }
      } else {
        // The CLI's documented `usage` output remains the balance fallback.
        usageResult = await safeExec(colabBin, ['usage'], { timeoutMs: TIMEOUTS.usage })
        if (usageResult.ok) {
          try {
            const usage = parseUsageOutput(usageResult.stdout)
            balanceCU = usage.balanceCU
            usageRatePerHourCU = usage.usageRatePerHourCU
            balanceSource = 'live'
            lastGood.usage = { balanceCU, usageRatePerHourCU }
          } catch {
            balanceError = errorOf('usage-failed')
          }
        } else {
          balanceError = errorFromRead(usageResult, 'usage')
        }
      }
      if (balanceSource !== 'live' && lastGood.usage !== null) {
        balanceCU = lastGood.usage.balanceCU
        usageRatePerHourCU = lastGood.usage.usageRatePerHourCU
        balanceSource = 'stale'
      }
      if (plan.source !== 'live') {
        const planError = errorOf('plan-unavailable')
        plan = lastGood.plan !== null
          ? {
              source: 'stale',
              checkedAt: lastGood.plan.checkedAt,
              error: planError,
              ...clonePlanData(lastGood.plan),
            }
          : emptyPlan('unavailable', planError)
      }

      let sessions = []
      let sessionsSource = 'initial'
      let sessionsError = null
      if (sessionsResult.ok) {
        try {
          sessions = parseSessionsOutput(sessionsResult.stdout).slice(0, 50)
          sessionsSource = 'live'
          lastGood.sessions = sessions.map((session) => ({ ...session }))
        } catch {
          sessionsError = errorOf('sessions-failed')
        }
      } else {
        sessionsError = errorFromRead(sessionsResult, 'sessions')
      }
      if (sessionsSource !== 'live' && lastGood.sessions !== null) {
        sessions = lastGood.sessions.map((session) => ({ ...session }))
        sessionsSource = 'stale'
      }

      const usageMissing = usageResult === null || usageResult.reason === 'missing'
      const cliAvailable = !(usageMissing && sessionsResult.reason === 'missing')

      let installed = true
      let version = INITIAL_AGY_VERSION
      let versionSource = 'initial'
      let versionError = null
      if (versionResult.ok) {
        try {
          version = parseAgyVersion(versionResult.stdout)
          versionSource = 'live'
          lastGood.version = version
        } catch {
          versionError = errorOf('agy-version-failed')
        }
      } else if (versionResult.reason === 'missing') {
        installed = false
        versionError = errorOf('agy-missing')
      } else if (versionResult.reason === 'timeout') {
        versionError = errorOf('agy-version-timeout')
      } else {
        versionError = errorOf('agy-version-failed')
      }
      if (versionSource !== 'live' && lastGood.version !== null) {
        version = lastGood.version
        versionSource = 'stale'
      }

      const login = parseAgyLogin(loginResult)

      let quota = { groups: [] }
      let quotaSource = 'initial'
      let quotaError = null
      if (agyUsageResult.ok) {
        try {
          const parsed = JSON.parse(agyUsageResult.stdout)
          if (!isRecord(parsed) || parsed.status !== 'SUCCESS') throw new Error('bad usage shape')
          const rawGroups = parsed.command && parsed.command.data && parsed.command.data.groups
          const groups = Array.isArray(rawGroups)
            ? rawGroups.map((group) => ({
                name: textOf(group && group.name, 120) || '',
                description: textOf(group && group.description, 500),
                buckets: Array.isArray(group && group.buckets)
                  ? group.buckets.map((bucket) => ({
                      id: textOf(bucket && bucket.id, 120) || '',
                      label: textOf(bucket && bucket.name, 120) || '',
                      window: textOf(bucket && bucket.window, 40) || '',
                      remainingFraction: typeof (bucket && bucket.remaining_fraction) === 'number'
                        ? bucket.remaining_fraction
                        : null,
                      resetAt: textOf(bucket && bucket.reset_time, 80),
                      description: textOf(bucket && bucket.description, 500),
                    }))
                  : [],
              }))
            : []
          quota = { groups }
          quotaSource = 'live'
        } catch {
          quotaError = errorOf('agy-usage-failed')
        }
      } else {
        quotaError = errorOf(agyUsageResult.reason === 'timeout' ? 'agy-usage-timeout' : 'agy-usage-failed')
      }

      let models = []
      let modelsSource = 'initial'
      let modelsError = null
      if (agyModelsResult.ok) {
        try {
          models = agyModelsResult.stdout
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
              const tab = line.indexOf('\t')
              return tab < 0
                ? { id: line, label: line }
                : { id: line.slice(0, tab), label: line.slice(tab + 1) }
            })
            .filter((model) => model.id.length > 0)
            .slice(0, 50)
          modelsSource = 'live'
        } catch {
          modelsError = errorOf('agy-models-failed')
        }
      } else {
        modelsError = errorOf(agyModelsResult.reason === 'timeout' ? 'agy-models-timeout' : 'agy-models-failed')
      }

      return {
        generatedAt: now(),
        initial: false,
        colab: {
          balanceCU,
          usageRatePerHourCU,
          balanceSource,
          balanceError,
          sessions,
          sessionsSource,
          sessionsError,
          cliAvailable,
          plan,
        },
        probe: {
          inProgress: probeInFlight,
          history: store.history(),
          storageError: store.storageError,
        },
        antigravity: {
          installed,
          version,
          versionSource,
          versionError,
          login: login.state,
          loginError: login.error,
          quota,
          quotaSource,
          quotaError,
          models,
          modelsSource,
          modelsError,
        },
      }
    } catch (error) {
      console.warn(`[colab-antigravity-console] snapshot failed: ${messageOf(error).slice(0, 160)}`)
      return fallbackSnapshot()
    }
  }

  async function performProbe() {
    let sessionName = ''
    try {
      sessionName = String(makeSessionName() ?? '').trim()
    } catch {
      sessionName = ''
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/.test(sessionName)) {
      const error = errorOf('probe-failed')
      const entry = probeHistoryEntryForError(error, now())
      store.saveT4(entry)
      return { ok: false, error, probe: { status: 'failed', sessionName: null, entry } }
    }

    const created = await safeExec(
      colabBin,
      ['new', '-s', sessionName, '--gpu', 'T4'],
      { timeoutMs: TIMEOUTS.create },
    )

    if (!created.ok) {
      const error = classifyProbeFailure(created)
      const entry = probeHistoryEntryForError(error, now())
      store.saveT4(entry)
      return {
        ok: false,
        error,
        probe: { status: 'failed', sessionName, entry, inferredRunning: created.reason === 'timeout' },
      }
    }

    // From here on the VM exists. Never stop or retry it automatically; only
    // enrich the result and leave lifecycle control with the user.
    let hardware = null
    const statusResult = await safeExec(
      colabBin,
      ['status', '-s', sessionName],
      { timeoutMs: TIMEOUTS.status },
    )
    if (statusResult.ok) {
      try {
        hardware = parseStatusHardware(statusResult.stdout)
      } catch {
        hardware = null
      }
    }

    let gpu = null
    const gpuResult = await safeExec(
      colabBin,
      ['exec', '-s', sessionName, '--timeout', '40'],
      { timeoutMs: TIMEOUTS.gpu, input: GPU_PROBE_SCRIPT },
    )
    if (gpuResult.ok) {
      try {
        const parsed = parseGpuProbeOutput(gpuResult.stdout)
        if (parsed.error === null && parsed.name !== '') gpu = parsed
      } catch {
        gpu = null
      }
    }

    const entry = {
      accelerator: 'T4',
      status: 'available',
      hardware: gpu !== null ? gpu.name : hardware,
      vramMiB: gpu !== null ? gpu.vramMiB : null,
      httpStatus: null,
      detailCode: gpu !== null ? null : 'gpu-details-unavailable',
      checkedAt: now(),
    }
    store.saveT4(entry)
    return {
      ok: true,
      probe: { status: 'available', sessionName, entry },
    }
  }

  /**
   * The console's only VM-starting operation. Only an explicit POST from the
   * confirmation dialog reaches this method; it is guarded against overlap.
   */
  async function probeT4() {
    if (probeInFlight) {
      return { ok: false, status: 409, error: errorOf('probe-busy') }
    }
    probeInFlight = true
    let outcome
    try {
      outcome = await performProbe()
    } catch (error) {
      console.warn(`[colab-antigravity-console] T4 probe failed unexpectedly: ${messageOf(error).slice(0, 160)}`)
      const failure = errorOf('probe-failed')
      const entry = probeHistoryEntryForError(failure, now())
      store.saveT4(entry)
      outcome = { ok: false, error: failure, probe: { status: 'failed', sessionName: null, entry } }
    } finally {
      probeInFlight = false
    }

    const nextSnapshot = await snapshot()
    if (outcome.ok) {
      return { ok: true, status: 200, probe: outcome.probe, snapshot: nextSnapshot }
    }
    return {
      ok: false,
      status: 200,
      error: outcome.error,
      probe: outcome.probe,
      snapshot: nextSnapshot,
    }
  }

  /**
   * Stop exactly one session that is present in a fresh `colab sessions` read.
   * The browser sends the endpoint identifier; the CLI name is resolved here
   * from the fresh list, so arbitrary names can never be passed to the CLI.
   */
  async function stopSession(input = {}) {
    const endpoint = isRecord(input) ? textOf(input.endpoint, 4096) : null
    if (endpoint === null) {
      return { ok: false, status: 400, error: errorOf('session-invalid') }
    }

    const before = await safeExec(colabBin, ['sessions'], { timeoutMs: TIMEOUTS.sessions })
    if (!before.ok) {
      const error = before.reason === 'missing'
        ? errorOf('colab-missing')
        : before.reason === 'timeout'
          ? errorOf('sessions-timeout')
          : errorOf('sessions-failed')
      return { ok: false, status: 200, error, snapshot: await snapshot() }
    }

    let sessions
    try {
      sessions = parseSessionsOutput(before.stdout)
    } catch {
      return {
        ok: false,
        status: 200,
        error: errorOf('sessions-failed'),
        snapshot: await snapshot(),
      }
    }

    const match = sessions.find((session) => session.endpoint === endpoint)
    if (match === undefined) {
      return {
        ok: false,
        status: 200,
        error: errorOf('session-not-found'),
        snapshot: await snapshot(),
      }
    }

    // The CLI's `sessions` output identifies locally named sessions by name and
    // orphaned server assignments by endpoint. Both are accepted by `stop -s`.
    const target = match.name !== null ? match.name : match.endpoint
    const stopped = await safeExec(colabBin, ['stop', '-s', target], { timeoutMs: TIMEOUTS.stop })

    let error = null
    if (!stopped.ok) error = classifyStopFailure(stopped)

    const nextSnapshot = await snapshot()
    if (error !== null) {
      return { ok: false, status: 200, error, snapshot: nextSnapshot }
    }
    return {
      ok: true,
      status: 200,
      stopped: {
        endpoint: match.endpoint,
        name: match.name,
        hardware: match.hardware,
      },
      snapshot: nextSnapshot,
    }
  }

  return {
    dataFile,
    snapshot,
    probeT4,
    stopSession,
    get probeInProgress() {
      return probeInFlight
    },
  }
}
