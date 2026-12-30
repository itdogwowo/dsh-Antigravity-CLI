/**
 * Host-owned hybrid mode settings, prompt context builder, `/agy` command parser,
 * and bounded in-memory delegation metrics for `dsh-antigravity-cli`.
 *
 * Kept dependency-free so both the Host plugin and plain Node tests can
 * import it without loading any DSH runtime services.
 */
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** Valid hybrid routing modes, ordered from disabled to most cost-sensitive. */
export const HYBRID_MODES = Object.freeze(['off', 'auto', 'pro-first', 'fast'])

/** Model ID pattern matching `lib/agy.js` (`parseAgyModelsOutput`). */
const MODEL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/

/** Default hybrid settings when nothing has been persisted yet. */
export const DEFAULT_HYBRID_SETTINGS = Object.freeze({
  mode: 'off',
  proModel: null,
  flashModel: null,
})

/** Shared human-readable metadata for each mode (used by `/agy` output). */
export const HYBRID_MODE_META = Object.freeze({
  off: Object.freeze({
    short: 'Off',
    label: '關閉（僅手動委派）',
    enLabel: 'Off (manual only)',
    summary: '不注入自動分工指引；需要時仍可手動呼叫 Antigravity 子代理工具。',
  }),
  auto: Object.freeze({
    short: 'Auto',
    label: 'DSH 主模型 ＋ Antigravity 自動協作',
    enLabel: 'DSH + Antigravity Auto',
    summary: 'DSH 主模型負責日常實作；架構規劃、卡關 2 次除錯與最終 Review 才呼叫 subagent_antigravity_pro（可選 subagent_antigravity_flash 作平行幫手）。',
  }),
  'pro-first': Object.freeze({
    short: 'Pro+',
    label: 'Antigravity 規劃 → DSH 執行 → 審查',
    enLabel: 'Pro Plan → DSH Build → Review',
    summary: '中大型任務先交給 subagent_antigravity_pro 擬計畫，再由 DSH 主模型執行，收尾交回 Pro 審查 git diff。',
  }),
  fast: Object.freeze({
    short: 'Eco',
    label: '以 DSH 為主（省 Antigravity 額度）',
    enLabel: 'DSH First (Save AGY Quota)',
    summary: '盡量由 DSH 主模型（及可選的 Antigravity Flash 幫手）處理，僅在卡關 2 次或明確要求時才呼叫 subagent_antigravity_pro。',
  }),
})

/**
 * Default persistence path for hybrid-mode settings.
 * Honors `DSH_HOME` to match the console's state storage.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string}
 */
export function defaultHybridSettingsPath(env = process.env) {
  const override = typeof env?.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  const home = override !== '' ? override : join(homedir(), '.dsh')
  return join(home, 'cache', 'dsh-antigravity-cli', 'hybrid-settings.json')
}

/**
 * Normalize one hybrid mode string.
 * @param {unknown} value
 * @param {string} [fallback]
 * @returns {'off' | 'auto' | 'pro-first' | 'fast'}
 */
export function normalizeHybridMode(value, fallback = 'off') {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (HYBRID_MODES.includes(normalized)) return normalized
  }
  return HYBRID_MODES.includes(fallback) ? fallback : 'off'
}

/**
 * Normalize one optional model ID override.
 * Empty string or `null` clears the override (`null`).
 * @param {unknown} value
 * @returns {{ valid: boolean, value: string | null }}
 */
export function normalizeModelOverride(value) {
  if (value === null) return { valid: true, value: null }
  if (typeof value !== 'string') return { valid: false, value: null }
  const trimmed = value.trim()
  if (trimmed === '' || trimmed.toLowerCase() === 'clear' || trimmed.toLowerCase() === 'default') {
    return { valid: true, value: null }
  }
  if (!MODEL_ID_PATTERN.test(trimmed)) return { valid: false, value: null }
  return { valid: true, value: trimmed }
}

/**
 * Validate a hybrid-settings object or partial patch, falling back per field.
 * @param {unknown} raw
 * @param {Partial<typeof DEFAULT_HYBRID_SETTINGS>} [fallback]
 * @param {(message: string) => void} [warn]
 * @returns {{ mode: 'off' | 'auto' | 'pro-first' | 'fast', proModel: string | null, flashModel: string | null }}
 */
export function normalizeHybridSettings(raw, fallback = DEFAULT_HYBRID_SETTINGS, warn = () => {}) {
  const baseMode = normalizeHybridMode(fallback?.mode, 'off')
  const basePro = fallback?.proModel !== undefined && fallback?.proModel !== null
    ? normalizeModelOverride(fallback.proModel)
    : { valid: true, value: null }
  const baseFlash = fallback?.flashModel !== undefined && fallback?.flashModel !== null
    ? normalizeModelOverride(fallback.flashModel)
    : { valid: true, value: null }
  const base = {
    mode: baseMode,
    proModel: basePro.valid ? basePro.value : null,
    flashModel: baseFlash.valid ? baseFlash.value : null,
  }
  if (raw === undefined || raw === null) return base
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    warn('[dsh-antigravity-cli] hybrid settings must be an object; keeping current values.')
    return base
  }
  const next = { ...base }
  if (raw.mode !== undefined) {
    if (typeof raw.mode === 'string' && HYBRID_MODES.includes(raw.mode.trim().toLowerCase())) {
      next.mode = raw.mode.trim().toLowerCase()
    } else {
      warn('[dsh-antigravity-cli] invalid hybrid mode; keeping current value.')
    }
  }
  if (raw.proModel !== undefined) {
    const parsed = normalizeModelOverride(raw.proModel)
    if (parsed.valid) {
      next.proModel = parsed.value
    } else {
      warn('[dsh-antigravity-cli] invalid proModel override; keeping current value.')
    }
  }
  if (raw.flashModel !== undefined) {
    const parsed = normalizeModelOverride(raw.flashModel)
    if (parsed.valid) {
      next.flashModel = parsed.value
    } else {
      warn('[dsh-antigravity-cli] invalid flashModel override; keeping current value.')
    }
  }
  return next
}

/**
 * Validate a strict API patch payload (rejects malformed fields with an error code).
 * @param {unknown} raw
 * @returns {{ ok: true, patch: { mode?: string, proModel?: string | null, flashModel?: string | null } } | { ok: false, error: string }}
 */
export function validateHybridPatch(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'bad-request' }
  }
  const patch = {}
  if (raw.mode !== undefined) {
    if (typeof raw.mode !== 'string' || !HYBRID_MODES.includes(raw.mode.trim().toLowerCase())) {
      return { ok: false, error: 'bad-request' }
    }
    patch.mode = raw.mode.trim().toLowerCase()
  }
  if (raw.proModel !== undefined) {
    const parsed = normalizeModelOverride(raw.proModel)
    if (!parsed.valid) return { ok: false, error: 'bad-request' }
    patch.proModel = parsed.value
  }
  if (raw.flashModel !== undefined) {
    const parsed = normalizeModelOverride(raw.flashModel)
    if (!parsed.valid) return { ok: false, error: 'bad-request' }
    patch.flashModel = parsed.value
  }
  return { ok: true, patch }
}

/**
 * Own the persisted hybrid-mode settings with atomic writes and live listeners.
 * @param {{ settingsPath?: string, defaults?: object, warn?: (msg: string) => void }} [options]
 */
export function createHybridSettings(options = {}) {
  const warn = typeof options.warn === 'function' ? options.warn : () => {}
  const settingsPath = options.settingsPath ?? defaultHybridSettingsPath()
  const defaults = normalizeHybridSettings(options.defaults ?? {}, DEFAULT_HYBRID_SETTINGS, warn)

  let current = defaults
  let loading = null
  const listeners = new Set()

  const snapshot = () => ({ ...current })

  const notify = () => {
    const snap = snapshot()
    for (const listener of listeners) {
      try {
        listener(snap)
      } catch {
        // Listeners cannot break settings updates.
      }
    }
  }

  const load = async () => {
    if (loading === null) {
      loading = (async () => {
        try {
          const parsed = JSON.parse(await readFile(settingsPath, 'utf8'))
          current = normalizeHybridSettings(parsed, current, warn)
        } catch {
          // First run or unreadable file: keep safe default.
        }
      })()
    }
    await loading
    return snapshot()
  }

  const update = async (patch) => {
    const next = normalizeHybridSettings(patch, current, warn)
    await mkdir(dirname(settingsPath), { recursive: true })
    const temporary = `${settingsPath}.tmp-${process.pid}-${Date.now().toString(36)}`
    try {
      await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
      await rename(temporary, settingsPath)
    } catch (error) {
      try {
        await unlink(temporary)
      } catch {
        // Temporary file may not have been created.
      }
      throw error
    }
    current = next
    notify()
    return snapshot()
  }

  const subscribe = (listener) => {
    if (typeof listener !== 'function') return () => {}
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return {
    settingsPath,
    load,
    snapshot,
    update,
    subscribe,
  }
}

/**
 * Bounded in-memory ring buffer recording recent Antigravity delegation metrics.
 * Prompts, answers, and stderr are intentionally never stored here.
 * @param {{ maxEntries?: number }} [options]
 */
export function createRunMetrics(options = {}) {
  const maxEntries = Number.isInteger(options.maxEntries) && options.maxEntries > 0
    ? Math.min(options.maxEntries, 100)
    : 20
  const entries = []

  const record = (sample) => {
    if (sample === null || typeof sample !== 'object') return
    const entry = {
      role: typeof sample.role === 'string' && sample.role.trim() !== '' ? sample.role.trim() : 'default',
      model: typeof sample.model === 'string' && sample.model.trim() !== '' ? sample.model.trim() : null,
      durationSeconds: typeof sample.durationSeconds === 'number' && Number.isFinite(sample.durationSeconds)
        ? Math.round(sample.durationSeconds * 100) / 100
        : null,
      totalTokens: typeof sample.totalTokens === 'number' && Number.isFinite(sample.totalTokens) && sample.totalTokens >= 0
        ? Math.round(sample.totalTokens)
        : null,
      numTurns: typeof sample.numTurns === 'number' && Number.isInteger(sample.numTurns) && sample.numTurns >= 0
        ? sample.numTurns
        : null,
      stopReason: typeof sample.stopReason === 'string' ? sample.stopReason : 'unknown',
      at: typeof sample.at === 'number' && Number.isFinite(sample.at) ? Math.floor(sample.at) : Date.now(),
    }
    entries.unshift(entry)
    if (entries.length > maxEntries) entries.length = maxEntries
  }

  const snapshot = () => {
    let totalRuns = 0
    let totalTokens = 0
    let proRuns = 0
    let flashRuns = 0
    for (const entry of entries) {
      totalRuns += 1
      if (typeof entry.totalTokens === 'number') totalTokens += entry.totalTokens
      if (entry.role === 'pro') proRuns += 1
      if (entry.role === 'flash') flashRuns += 1
    }
    return {
      recent: entries.map((entry) => ({ ...entry })),
      summary: { totalRuns, totalTokens, proRuns, flashRuns },
    }
  }

  return { record, snapshot }
}

/**
 * Build the dynamic runtime-context instructions injected on each DSH request.
 * Returns `''` when hybrid mode is `'off'` so it adds zero tokens when unused.
 * @param {{ mode: string, proModel?: string | null, flashModel?: string | null }} settings
 * @returns {string}
 */
export function buildHybridContext(settings) {
  const mode = normalizeHybridMode(settings?.mode, 'off')
  if (mode === 'off') return ''

  const proLabel = settings?.proModel ? ` (\`${settings.proModel}\`)` : ''
  const flashLabel = settings?.flashModel ? ` (\`${settings.flashModel}\`)` : ''
  const header = [
    `[Antigravity Hybrid Mode: ${mode}]`,
    'Available specialized delegation tools:',
    `- \`subagent_antigravity_pro\`${proLabel}: high-intelligence Antigravity model for architecture planning, hard root-cause debugging, and final diff review.`,
    `- \`subagent_antigravity_flash\`${flashLabel}: cost-effective Antigravity model for independent summarization, exploration, boilerplate, and parallel batch subtasks.`,
    'Keep each delegated prompt self-contained and under 20,000 characters; pass file paths instead of pasting large logs.',
  ]

  if (mode === 'auto') {
    return [
      ...header,
      'Routing policy (Auto Hybrid):',
      '1. Handle routine reading, searching, straightforward edits, tests, and formatting directly in this main session.',
      '2. Delegate to `subagent_antigravity_pro` when starting complex multi-file architecture work, when stuck after 2 failed fix attempts (2-Try Escalation Rule), or for final `git diff` review.',
      '3. Delegate parallel independent exploration, log compression, or mechanical batch tasks to `subagent_antigravity_flash` when helpful.',
      '4. Do not delegate trivial single-file edits that finish in one step.',
    ].join('\n')
  }

  if (mode === 'pro-first') {
    return [
      ...header,
      'Routing policy (Pro-First Plan & Review):',
      '1. For any non-trivial task, first call `subagent_antigravity_pro` to inspect key files and produce a concrete step-by-step plan with file paths and verification commands.',
      '2. Execute the plan step-by-step directly in this main session (or parallelize independent subtasks with `subagent_antigravity_flash`).',
      '3. Escalate back to `subagent_antigravity_pro` if a bug/test fails twice.',
      '4. Before giving the final answer on significant code changes, ask `subagent_antigravity_pro` to review the `git diff`.',
    ].join('\n')
  }

  // mode === 'fast'
  return [
    ...header,
    'Routing policy (Fast / Cost-Saving):',
    '1. Minimize high-cost model calls: complete work directly here or delegate parallel read/summary/batch tasks to `subagent_antigravity_flash`.',
    '2. Only escalate to `subagent_antigravity_pro` when stuck after 2 failed attempts or when the user explicitly asks for deep review/planning.',
  ].join('\n')
}

/**
 * Parse raw arguments passed to the `/agy` slash command.
 * @param {string} rawInput
 * @returns {{ action: 'status' | 'set-mode' | 'set-model' | 'invalid', mode?: string, role?: 'pro' | 'flash', model?: string | null, reason?: string }}
 */
export function parseAgyCommandInput(rawInput) {
  const text = typeof rawInput === 'string' ? rawInput.trim() : ''
  if (text === '' || text.toLowerCase() === 'status') {
    return { action: 'status' }
  }
  const tokens = text.split(/\s+/)
  const head = tokens[0].toLowerCase()
  if (HYBRID_MODES.includes(head) && tokens.length === 1) {
    return { action: 'set-mode', mode: head }
  }
  if ((head === 'pro' || head === 'flash') && tokens.length === 2) {
    const parsed = normalizeModelOverride(tokens[1])
    if (!parsed.valid) {
      return { action: 'invalid', reason: `Invalid model ID: ${tokens[1]}` }
    }
    return { action: 'set-model', role: head, model: parsed.value }
  }
  return {
    action: 'invalid',
    reason: 'Usage: /agy [off|auto|pro-first|fast|status|pro <model|clear>|flash <model|clear>]',
  }
}

/**
 * Render concise status text for the `/agy` slash command.
 * @param {{ mode: string, proModel: string | null, flashModel: string | null }} settings
 * @param {{ summary?: { totalRuns: number, totalTokens: number, proRuns: number, flashRuns: number } }} [metrics]
 * @returns {string}
 */
export function formatHybridStatus(settings, metrics) {
  const mode = normalizeHybridMode(settings?.mode, 'off')
  const meta = HYBRID_MODE_META[mode]
  const lines = [
    `DSH × Antigravity 協作模式：${meta.label} (${mode})`,
    '主執行：目前 DSH 主模型（不會被下方設定更動）',
    meta.summary,
    `Antigravity 主顧問 (Pro)：${settings?.proModel ?? '（跟隨 Antigravity provider 預設）'}`,
    `Antigravity 可選幫手 (Flash，非 DSH 模型)：${settings?.flashModel ?? '（跟隨 Antigravity provider 預設）'}`,
  ]
  const summary = metrics?.summary
  if (summary && summary.totalRuns > 0) {
    lines.push(
      `近期委派統計：共 ${summary.totalRuns} 次（Pro ${summary.proRuns} / Flash ${summary.flashRuns}），累計 ${summary.totalTokens} tokens`,
    )
  }
  lines.push('指令：/agy off | auto | pro-first | fast | pro <model|clear> | flash <model|clear>')
  return lines.join('\n')
}
