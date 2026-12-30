/**
 * Antigravity CLI one-shot subagent provider — Host half.
 *
 * Mirrors the official Claude Code and Codex providers: each delegation
 * starts one fresh `agy` process in the child's workspace, accepts one
 * self-contained text task, and returns only the final answer or a fixed,
 * safe failure diagnostic. The native process is owned through the shared
 * `ctx.subprocess` seam so cancellation and unload cover its whole range.
 *
 * Mounted as the package root; the shared `@deepseek-ai/dsh-tool-subagent`
 * package supplies the model-facing tool. When a web server is available it
 * also exposes a loopback-only model list for the Settings form.
 */
import { randomUUID } from 'node:crypto'
import { accessSync, constants, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute } from 'node:path'
import z from '@deepseek-ai/schemastery'
import {
  MAX_PROMPT_CHARS,
  buildAgyArgs,
  isSuccessStatus,
  parseAgyModelsOutput,
  resolveBinary,
  translateAgyLine,
} from './lib/agy.js'

export const name = 'subagent-antigravity'
export const inject = ['subagents', 'subprocess']

const DEFAULT_PROVIDER_NAME = 'antigravity'
const DEFAULT_DISPOSE_GRACE_MS = 3_000
const MAX_TIMER_DELAY_MS = 2_147_483_647
const MODELS_PATH = '/api/dsh-antigravity/models'
const MODELS_TIMEOUT_MS = 20_000
const MAX_MODELS_STDOUT_CHARS = 512 * 1024
const MAX_MODELS_STDERR_CHARS = 64 * 1024

/** Non-interactive permission choices fixed for every run of this provider. */
export const ANTIGRAVITY_PERMISSION_MODES = [
  'default',
  'plan',
  'auto',
  'accept-edits',
  'dangerously-skip-permissions',
]

/** Safe default: leave Antigravity CLI's own non-interactive policy in force. */
export const DEFAULT_ANTIGRAVITY_PERMISSION_MODE = 'default'

const NO_START_CAPABILITIES = Object.freeze({
  agentOptions: false,
  agentPreset: false,
  depthLimit: false,
})

/** Deployment-owned model, permission, environment, and process-release settings. */
export const Config = z.object({
  providerName: z.string().min(1).default(DEFAULT_PROVIDER_NAME),
  model: z.string().min(1).volatile(),
  env: z.dict(z.string()).default({}).volatile(),
  permissionMode: z.union([...ANTIGRAVITY_PERMISSION_MODES])
    .default(DEFAULT_ANTIGRAVITY_PERMISSION_MODE).volatile(),
  disposeGraceMs: z.number().default(DEFAULT_DISPOSE_GRACE_MS).volatile(),
})

function thrown(value) {
  return value instanceof Error ? value : new Error(String(value))
}

/** Read a Cordis volatile Config reference, or accept a plain value from tests. */
function configValue(value) {
  return value !== null && value !== undefined
    && typeof value === 'object'
    && typeof value.get === 'function'
    ? value.get()
    : value
}

function runtimeConfig(config) {
  return {
    providerName: configValue(config.providerName) ?? DEFAULT_PROVIDER_NAME,
    model: configValue(config.model),
    env: configValue(config.env) ?? {},
    permissionMode: configValue(config.permissionMode) ?? DEFAULT_ANTIGRAVITY_PERMISSION_MODE,
    disposeGraceMs: configValue(config.disposeGraceMs) ?? DEFAULT_DISPOSE_GRACE_MS,
  }
}

function failureDiagnostic(facts) {
  const fields = [
    'product: Antigravity',
    `stage: ${facts.stage}`,
    `category: ${facts.category}`,
  ]
  const exitCode = facts.outcome?.exitCode
  if (exitCode !== null && exitCode !== undefined) {
    fields.push(`exit code: ${exitCode}`)
  }
  const signal = facts.outcome?.signal
  if (signal !== null && signal !== undefined) {
    fields.push(`signal: ${signal}`)
  }
  return `Product subagent failure (${fields.join('; ')})`
}

class AntigravityFailure extends Error {
  constructor(facts, cause) {
    super(
      `subagent-antigravity: ${failureDiagnostic(facts)}`,
      cause === undefined ? undefined : { cause },
    )
    this.name = 'AntigravityFailure'
    this.facts = facts
  }
}

/**
 * Assert that the child workspace is an absolute, enterable directory.
 * @param {string} prefix - diagnostic prefix.
 * @param {string} label - name of the offending value.
 * @param {string} cwd - candidate workspace.
 * @returns {string} the validated workspace.
 */
export function assertUsableCwd(prefix, label, cwd) {
  if (typeof cwd !== 'string' || !isAbsolute(cwd)) {
    throw new Error(`${prefix}: ${label} must be an absolute path: ${String(cwd)}`)
  }
  try {
    if (!statSync(cwd).isDirectory()) throw new Error('not a directory')
    accessSync(cwd, constants.X_OK)
  } catch (error) {
    throw new Error(
      `${prefix}: ${label} is not an enterable directory: ${cwd}`,
      { cause: error },
    )
  }
  return cwd
}

/**
 * Validate and preserve the one-shot text task.
 * @param {ReadonlyArray<{type: string, text?: string}>} prompt - shared request blocks.
 * @returns {string} the exact concatenated text.
 */
export function textTask(prompt) {
  if (!Array.isArray(prompt) || prompt.length === 0) {
    throw new Error('subagent-antigravity: the one-shot task must contain only text blocks')
  }
  const texts = []
  for (const block of prompt) {
    if (
      block === null
      || typeof block !== 'object'
      || block.type !== 'text'
      || typeof block.text !== 'string'
    ) {
      throw new Error('subagent-antigravity: the one-shot task must contain only text blocks')
    }
    texts.push(block.text)
  }
  const text = texts.join('')
  if (text.trim().length === 0) {
    throw new Error('subagent-antigravity: the one-shot task must not be empty')
  }
  return text
}

/**
 * Translate the provider's single permission choice into `agy` flags.
 * @param {string} permissionMode - configured provider permission mode.
 * @returns {{mode: string | undefined, skipPermissions: boolean}} CLI flags.
 */
export function permissionModeFlags(permissionMode) {
  switch (permissionMode) {
    case 'default':
      return { mode: undefined, skipPermissions: false }
    case 'plan':
    case 'auto':
    case 'accept-edits':
      return { mode: permissionMode, skipPermissions: false }
    case 'dangerously-skip-permissions':
      return { mode: undefined, skipPermissions: true }
    default:
      throw new Error(`subagent-antigravity: unknown permissionMode: ${String(permissionMode)}`)
  }
}

function mapFailure(error, outcome) {
  if (error instanceof AntigravityFailure) {
    if (outcome === undefined || error.facts.outcome !== undefined) return error
    return new AntigravityFailure({ ...error.facts, outcome }, error.cause)
  }
  return new AntigravityFailure(
    { stage: 'run', category: 'unknown', outcome },
    thrown(error),
  )
}

/**
 * Start one managed Antigravity run.
 * @param {{prompt: Array<{type: string, text?: string}>, cwd: string, signal: AbortSignal}} request
 *   resolved shared subagent request.
 * @param {object} spec - workspace, settings, process owner, and diagnostic sink.
 * @returns {Promise<{id: string, result: Promise<object>, dispose: () => Promise<void>}>}
 *   the published one-shot run.
 */
export async function startAntigravityRun(request, spec) {
  const prompt = textTask(request.prompt)
  if (prompt.length > MAX_PROMPT_CHARS) {
    throw new Error(
      `subagent-antigravity: task is too long (${prompt.length} characters; the limit is ${MAX_PROMPT_CHARS})`,
    )
  }
  if (prompt.includes('\u0000')) {
    throw new Error('subagent-antigravity: task contains an unsupported NUL character')
  }
  if (request.signal.aborted) {
    throw new Error('subagent-antigravity: request was aborted before startup')
  }

  const flags = permissionModeFlags(spec.permissionMode)
  const reportStartupFailure = (failure) => {
    try {
      spec.onError?.(failure, 'error')
    } catch (_diagnosticSinkFailed) {
      // Logging cannot replace the startup failure.
    }
  }

  let executable
  try {
    const binary = spec.binary ?? resolveBinary()
    executable = typeof spec.resolveExecutable === 'function'
      ? await spec.resolveExecutable(binary, spec.env, request.signal)
      : binary
  } catch (error) {
    if (request.signal.aborted) {
      throw new Error('subagent-antigravity: request was aborted before startup')
    }
    const failure = new AntigravityFailure(
      { stage: 'startup', category: 'unknown' },
      thrown(error),
    )
    reportStartupFailure(failure)
    throw failure
  }
  if (request.signal.aborted) {
    throw new Error('subagent-antigravity: request was aborted before startup')
  }

  const argv = [
    executable,
    ...buildAgyArgs({
      prompt,
      cwd: spec.cwd,
      model: spec.model,
      mode: flags.mode,
      skipPermissions: flags.skipPermissions,
    }),
  ]
  let child
  try {
    child = spec.spawn({
      argv,
      cwd: spec.cwd,
      stdio: { stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' },
      graceMs: spec.disposeGraceMs,
      env: spec.env,
    })
  } catch (error) {
    const failure = new AntigravityFailure(
      { stage: 'startup', category: 'unknown' },
      thrown(error),
    )
    reportStartupFailure(failure)
    throw failure
  }

  const stdout = child.stdout
  if (stdout === undefined || stdout === null) {
    try {
      child.terminate()
      await child.waitForExit()
    } catch (_childAlreadyGone) {
      // Keep the missing-stream startup failure authoritative.
    }
    const failure = new AntigravityFailure(
      { stage: 'startup', category: 'unknown' },
      new Error('managed process omitted its piped stdout'),
    )
    reportStartupFailure(failure)
    throw failure
  }

  const controller = new AbortController()
  let terminateRequested = false
  const terminateChild = () => {
    if (terminateRequested) return
    terminateRequested = true
    try {
      child.terminate()
    } catch (_terminateFailed) {
      // The process owner still observes exit through waitForExit().
    }
  }
  const requestCancel = () => {
    if (!controller.signal.aborted) {
      controller.abort(new Error('subagent-antigravity: run cancelled locally'))
    }
    terminateChild()
  }
  const onAbort = () => { requestCancel() }
  request.signal.addEventListener('abort', onAbort, { once: true })
  if (request.signal.aborted) onAbort()

  let stdoutBuffer = ''
  let accumulated = ''
  let resultEvent
  let stdoutFailure
  let outcome
  let childFailure
  let diagnostic

  const processLine = (line) => {
    for (const event of translateAgyLine(line)) {
      if (event.type === 'delta') {
        accumulated += event.text
      } else if (event.type === 'result') {
        resultEvent = event
      }
    }
  }
  const flushLines = (final) => {
    let index
    while ((index = stdoutBuffer.indexOf('\n')) >= 0) {
      const line = stdoutBuffer.slice(0, index)
      stdoutBuffer = stdoutBuffer.slice(index + 1)
      processLine(line)
    }
    if (final && stdoutBuffer.trim() !== '') {
      processLine(stdoutBuffer)
      stdoutBuffer = ''
    }
  }

  stdout.setEncoding('utf8')
  const onStdoutData = (chunk) => {
    stdoutBuffer += chunk
    flushLines(false)
  }
  const onStdoutError = (error) => {
    stdoutFailure = thrown(error)
  }
  stdout.on('data', onStdoutData)
  stdout.on('error', onStdoutError)
  const stdoutEnd = new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      flushLines(true)
      resolve()
    }
    stdout.once('end', finish)
    stdout.once('close', finish)
  })
  const childDone = child.done.then(
    (value) => { outcome = value },
    (error) => { childFailure = thrown(error) },
  )

  const attempt = async () => {
    try {
      await Promise.all([stdoutEnd, childDone])
      if (controller.signal.aborted) {
        throw new Error('subagent-antigravity: run cancelled locally')
      }
      if (childFailure !== undefined) {
        throw new AntigravityFailure(
          { stage: 'process', category: 'unknown', outcome },
          childFailure,
        )
      }
      if (stdoutFailure !== undefined) {
        throw new AntigravityFailure(
          { stage: 'run', category: 'unknown', outcome },
          stdoutFailure,
        )
      }
      if (resultEvent !== undefined) {
        if (!isSuccessStatus(resultEvent.status)) {
          throw new AntigravityFailure(
            { stage: 'run', category: 'product-error', outcome },
            new Error(`Antigravity result status: ${resultEvent.status}`),
          )
        }
        const answer = resultEvent.response !== '' ? resultEvent.response : accumulated
        if (answer.trim().length === 0) {
          throw new AntigravityFailure({
            stage: 'run',
            category: 'invalid-result',
            outcome,
          })
        }
        return {
          output: [{ type: 'text', text: answer }],
          stopReason: 'completed',
        }
      }
      if (outcome !== undefined && outcome.exitCode === 0 && outcome.signal == null) {
        if (accumulated.trim().length === 0) {
          throw new AntigravityFailure({
            stage: 'run',
            category: 'invalid-result',
            outcome,
          })
        }
        return {
          output: [{ type: 'text', text: accumulated }],
          stopReason: 'completed',
        }
      }
      throw new AntigravityFailure({
        stage: 'process',
        category: 'process',
        outcome,
      })
    } catch (error) {
      const failure = mapFailure(error, outcome)
      diagnostic = failureDiagnostic(failure.facts)
      throw failure
    }
  }

  const reportMetrics = (stopReason) => {
    if (typeof spec.onMetrics !== 'function') return
    try {
      spec.onMetrics({
        role: spec.role ?? 'default',
        model: spec.model ?? null,
        durationSeconds: resultEvent?.durationSeconds ?? null,
        totalTokens: resultEvent?.totalTokens ?? null,
        numTurns: resultEvent?.numTurns ?? null,
        conversationId: resultEvent?.conversationId ?? null,
        stopReason,
      })
    } catch (_metricsSinkFailed) {
      // Metrics recording cannot affect the delegation result.
    }
  }

  const result = (async () => {
    try {
      const value = await attempt()
      if (controller.signal.aborted) {
        reportMetrics('aborted')
        return { output: [], stopReason: 'aborted' }
      }
      reportMetrics(value.stopReason)
      return value
    } catch (error) {
      if (controller.signal.aborted) {
        reportMetrics('aborted')
        return { output: [], stopReason: 'aborted' }
      }
      const failure = thrown(error)
      try {
        spec.onError?.(failure, 'error')
      } catch (_diagnosticSinkFailed) {
        // Host logging cannot replace the failure result.
      }
      reportMetrics('error')
      return {
        output: [],
        ...(diagnostic === undefined ? {} : { diagnostic }),
        stopReason: 'error',
      }
    } finally {
      request.signal.removeEventListener('abort', onAbort)
    }
  })()

  let disposal
  const teardown = async () => {
    try {
      terminateChild()
      await child.waitForExit()
      await child.done.catch(() => {})
    } catch (error) {
      const failure = new AntigravityFailure(
        { stage: 'teardown', category: 'unknown', outcome },
        thrown(error),
      )
      try {
        spec.onError?.(failure, 'error')
      } catch (_diagnosticSinkFailed) {
        // Keep the teardown failure authoritative.
      }
      throw failure
    } finally {
      stdout.off('data', onStdoutData)
      stdout.off('error', onStdoutError)
    }
  }

  return {
    id: randomUUID(),
    result,
    dispose() {
      if (disposal !== undefined) return disposal
      request.signal.removeEventListener('abort', onAbort)
      requestCancel()
      disposal = teardown()
      return disposal
    },
  }
}

class AntigravityProvider {
  constructor(providerName, ctx, config, options = {}) {
    this.name = providerName
    this.ctx = ctx
    this.config = config
    this.role = options.role ?? 'default'
    this.resolveModel = typeof options.resolveModel === 'function' ? options.resolveModel : null
    this.onMetrics = typeof options.onMetrics === 'function' ? options.onMetrics : null
    this.capabilities = NO_START_CAPABILITIES
    this.inheritsParentContext = false
  }

  async start(request) {
    let cwd
    try {
      cwd = assertUsableCwd('subagent-antigravity', 'child cwd', request.cwd)
    } catch (error) {
      if (request.signal.aborted) {
        throw new Error('subagent-antigravity: request was aborted before startup')
      }
      const failure = new AntigravityFailure(
        { stage: 'startup', category: 'unknown' },
        error,
      )
      try {
        this.ctx.logger?.warn?.(
          `subagent-antigravity "${this.name}": child start failed: ${failure.message}`,
        )
      } catch (_loggerFailed) {
        // Logging cannot replace the startup failure.
      }
      throw failure
    }

    const current = runtimeConfig(this.config)
    const selectedModel = this.resolveModel !== null
      ? (this.resolveModel(current.model) ?? undefined)
      : current.model
    if (!ANTIGRAVITY_PERMISSION_MODES.includes(current.permissionMode)) {
      throw new Error(
        `subagent-antigravity: unknown permissionMode: ${String(current.permissionMode)}`,
      )
    }
    if (!Number.isFinite(current.disposeGraceMs) || current.disposeGraceMs <= 0) {
      throw new Error('subagent-antigravity: disposeGraceMs must be a positive finite number')
    }
    if (current.disposeGraceMs > MAX_TIMER_DELAY_MS) {
      throw new Error(
        `subagent-antigravity: disposeGraceMs must be no greater than ${MAX_TIMER_DELAY_MS}`,
      )
    }
    const subprocess = this.ctx.subprocess
    const spec = {
      cwd,
      role: this.role,
      ...(selectedModel === undefined ? {} : { model: selectedModel }),
      permissionMode: current.permissionMode,
      env: current.env,
      disposeGraceMs: current.disposeGraceMs,
      spawn: (spawnSpec) => subprocess.spawn(spawnSpec),
      ...(typeof subprocess.resolveExecutable === 'function'
        ? {
          resolveExecutable: (command, env, signal) => (
            subprocess.resolveExecutable(command, env, signal)
          ),
        }
        : {}),
      ...(this.onMetrics === null ? {} : { onMetrics: this.onMetrics }),
      onError: (error, stopReason) => {
        try {
          this.ctx.logger?.warn?.(
            `subagent-antigravity "${this.name}": child run failed (${stopReason}): ${error.message}`,
          )
        } catch (_loggerFailed) {
          // Diagnostic logging is auxiliary.
        }
      },
    }
    return startAntigravityRun(request, spec)
  }
}

/**
 * Construct an Antigravity subagent provider instance with optional role/model hooks.
 * @param {string} providerName
 * @param {object} ctx
 * @param {object} config
 * @param {{ role?: string, resolveModel?: (fallback?: string) => string | undefined, onMetrics?: (entry: object) => void }} [options]
 */
export function createAntigravityProvider(providerName, ctx, config = {}, options = {}) {
  return new AntigravityProvider(providerName, ctx, config, options)
}

function originFenceFailure(req) {
  const headers = (req && req.headers) || {}
  const site = String(headers['sec-fetch-site'] ?? '').trim().toLowerCase()
  if (site === 'cross-site') return 'Cross-site request blocked.'
  const remote = String(
    (req && req.socket && req.socket.remoteAddress)
    || (req && req.connection && req.connection.remoteAddress)
    || '',
  ).trim()
  if (remote !== '') {
    const loopback = remote === '127.0.0.1'
      || remote === '::1'
      || remote === '::ffff:127.0.0.1'
      || remote.startsWith('127.')
    if (!loopback) return 'Only local connections are accepted.'
  }
  const origin = String(headers.origin ?? '').trim()
  if (origin !== '') {
    let parsed
    try {
      parsed = new URL(origin)
    } catch {
      return 'Invalid Origin header.'
    }
    const host = String(headers.host ?? '').trim()
    if (host === '' || parsed.host !== host) return 'Origin does not match Host.'
    const hostname = parsed.hostname
    const loopback = hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1' || hostname === '[::1]'
    if (!loopback) return 'Only local origins are accepted.'
  }
  return ''
}

function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

async function listAgyModels(ctx, config) {
  const current = runtimeConfig(config)
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new Error('Antigravity CLI models command timed out')),
    MODELS_TIMEOUT_MS,
  )
  if (typeof timer.unref === 'function') timer.unref()

  try {
    const subprocess = ctx.subprocess
    const binary = resolveBinary()
    const executable = typeof subprocess.resolveExecutable === 'function'
      ? await subprocess.resolveExecutable(binary, current.env, controller.signal)
      : binary
    let child
    try {
      child = subprocess.spawn({
        argv: [executable, 'models'],
        cwd: homedir(),
        stdio: { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' },
        graceMs: current.disposeGraceMs,
        env: current.env,
        signal: controller.signal,
      })
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error('Antigravity CLI models command timed out.')
      }
      throw thrown(error)
    }

    const stdout = child.stdout
    const stderr = child.stderr
    if (stdout === undefined || stdout === null) {
      try {
        child.terminate()
        await child.waitForExit()
      } catch (_childAlreadyGone) {
        // Keep the missing-stream failure authoritative.
      }
      throw new Error('Antigravity CLI models command omitted its stdout stream.')
    }

    let out = ''
    let err = ''
    stdout.setEncoding('utf8')
    stdout.on('data', (chunk) => {
      if (out.length < MAX_MODELS_STDOUT_CHARS) out += String(chunk)
    })
    if (stderr !== undefined && stderr !== null) {
      stderr.setEncoding('utf8')
      stderr.on('data', (chunk) => {
        if (err.length < MAX_MODELS_STDERR_CHARS) err += String(chunk)
      })
    }
    const stdoutEnd = new Promise((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        resolve()
      }
      stdout.once('end', finish)
      stdout.once('close', finish)
    })

    let outcome
    try {
      outcome = await child.done
      await stdoutEnd
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error('Antigravity CLI models command timed out.')
      }
      throw thrown(error)
    }
    if (controller.signal.aborted) {
      throw new Error('Antigravity CLI models command timed out.')
    }
    if (outcome === undefined || outcome.exitCode !== 0 || outcome.signal != null) {
      const tail = err.trim()
      const code = outcome !== undefined && outcome.exitCode != null
        ? ` with code ${outcome.exitCode}`
        : ''
      throw new Error(
        `Antigravity CLI models failed${code}${tail === '' ? '.' : `: ${tail.slice(-2000)}`}`,
      )
    }
    const models = parseAgyModelsOutput(out)
    if (models.length === 0) {
      throw new Error('Antigravity CLI returned no models.')
    }
    return models
  } finally {
    clearTimeout(timer)
  }
}

function createModelsHandler(ctx, config) {
  return async function handleModelsRequest(req, res) {
    const fenced = originFenceFailure(req)
    if (fenced !== '') {
      sendJson(res, 403, { ok: false, error: fenced })
      return
    }
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, error: 'GET required.' })
      return
    }
    try {
      const models = await listAgyModels(ctx, config)
      sendJson(res, 200, { ok: true, models })
    } catch (error) {
      sendJson(res, 502, {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

/**
 * Register one Profile-named Antigravity provider.
 * @param {object} ctx - context carrying shared subagent and subprocess services.
 * @param {object} config - registry name, model, permission mode, env, and disposal grace.
 */
export function apply(ctx, config = {}, options = {}) {
  const resolved = runtimeConfig(config)
  if (typeof resolved.providerName !== 'string' || resolved.providerName.length === 0) {
    throw new Error('subagent-antigravity: providerName must be a non-empty string')
  }
  if (!ANTIGRAVITY_PERMISSION_MODES.includes(resolved.permissionMode)) {
    throw new Error(
      `subagent-antigravity: unknown permissionMode: ${String(resolved.permissionMode)}`,
    )
  }
  if (!Number.isFinite(resolved.disposeGraceMs) || resolved.disposeGraceMs <= 0) {
    throw new Error('subagent-antigravity: disposeGraceMs must be a positive finite number')
  }
  if (resolved.disposeGraceMs > MAX_TIMER_DELAY_MS) {
    throw new Error(
      `subagent-antigravity: disposeGraceMs must be no greater than ${MAX_TIMER_DELAY_MS}`,
    )
  }
  ctx.subagents.registerProvider(createAntigravityProvider(
    resolved.providerName,
    ctx,
    config,
    options,
  ))
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (child) => {
      child.effect(() => child.webServer.register({
        kind: 'exact',
        path: MODELS_PATH,
        auth: 'required',
        handler: createModelsHandler(ctx, config),
      }), 'subagent-antigravity: model list route')
    })
  }
}
