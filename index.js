/**
 * Package-root entry: compose the Antigravity subagent providers (`antigravity`,
 * `antigravity-pro`, `antigravity-flash`), hybrid mode settings, dynamic system
 * prompt routing context, `/agy` slash command, and the integrated Antigravity
 * console HTTP routes.
 */
export * from './subagent.js'

import { readFileSync } from 'node:fs'
import { apply as applySubagent, createAntigravityProvider } from './subagent.js'
import {
  HYBRID_MODE_META,
  buildHybridContext,
  createHybridSettings,
  createRunMetrics,
  formatHybridStatus,
  parseAgyCommandInput,
} from './lib/hybrid.js'
import { registerRoutes } from './lib/routes.js'
import { createConsoleService } from './lib/service.js'
import { createUiSettings } from './lib/ui-settings.js'

const BUNDLED_SKILL_PATH = new URL('./skills/antigravity-hybrid/SKILL.md', import.meta.url)
const BUNDLED_SKILL_NAME = 'antigravity-hybrid'
const BUNDLED_SKILL_FALLBACK_DESC = 'Coordinate DSH main model with Antigravity Pro/Flash subagents (planning, 2-try escalation, parallel summaries, diff review).'

function loadBundledSkill() {
  try {
    const raw = readFileSync(BUNDLED_SKILL_PATH, 'utf8')
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw)
    if (!match) {
      return {
        name: BUNDLED_SKILL_NAME,
        description: BUNDLED_SKILL_FALLBACK_DESC,
        content: raw.trim(),
      }
    }
    const frontmatter = match[1]
    const body = match[2].trim()
    const nameMatch = /^name:\s*(.+)$/m.exec(frontmatter)
    const descMatch = /^description:\s*(.+)$/m.exec(frontmatter)
    const stripQuotes = (s) => s.trim().replace(/^['"]|['"]$/g, '')
    return {
      name: nameMatch ? stripQuotes(nameMatch[1]) : BUNDLED_SKILL_NAME,
      description: descMatch ? stripQuotes(descMatch[1]) : BUNDLED_SKILL_FALLBACK_DESC,
      content: body,
    }
  } catch {
    return null
  }
}

function readProviderName(config) {
  const raw = config?.providerName
  const value = raw !== null && raw !== undefined
    && typeof raw === 'object'
    && typeof raw.get === 'function'
    ? raw.get()
    : raw
  return typeof value === 'string' && value.length > 0 ? value : 'antigravity'
}

export function apply(ctx, config = {}, options = {}) {
  const warn = (message) => {
    try {
      ctx.logger?.warn?.(message)
    } catch {
      // Logger is auxiliary.
    }
  }
  const safeConfig = config !== null && typeof config === 'object' ? config : {}
  const hybridSettings = options.hybridSettings ?? createHybridSettings({ warn })
  const runMetrics = options.runMetrics ?? createRunMetrics()

  // Warm persisted hybrid settings without blocking synchronous plugin startup.
  void hybridSettings.load().catch(() => {})

  const onMetrics = (entry) => {
    runMetrics.record(entry)
    try {
      const tokens = typeof entry.totalTokens === 'number' ? `${entry.totalTokens} tokens` : 'tokens n/a'
      const duration = typeof entry.durationSeconds === 'number' ? `${entry.durationSeconds}s` : 'time n/a'
      ctx.logger?.info?.(
        `subagent-antigravity (${entry.role}): ${entry.stopReason} [${entry.model ?? 'cli-default'}] ${duration}, ${tokens}`,
      )
    } catch {
      // Logger is auxiliary.
    }
  }

  applySubagent(ctx, safeConfig, { role: 'default', onMetrics })

  const baseName = readProviderName(safeConfig)
  if (ctx.subagents && typeof ctx.subagents.registerProvider === 'function') {
    const proProvider = createAntigravityProvider(`${baseName}-pro`, ctx, safeConfig, {
      role: 'pro',
      resolveModel: (fallback) => hybridSettings.snapshot().proModel ?? fallback,
      onMetrics,
    })
    const flashProvider = createAntigravityProvider(`${baseName}-flash`, ctx, safeConfig, {
      role: 'flash',
      resolveModel: (fallback) => hybridSettings.snapshot().flashModel ?? fallback,
      onMetrics,
    })
    if (typeof ctx.effect === 'function') {
      ctx.effect(() => ctx.subagents.registerProvider(proProvider), 'subagent-antigravity: pro provider')
      ctx.effect(() => ctx.subagents.registerProvider(flashProvider), 'subagent-antigravity: flash provider')
    } else {
      ctx.subagents.registerProvider(proProvider)
      ctx.subagents.registerProvider(flashProvider)
    }
  }

  if (typeof ctx.inject !== 'function') return

  ctx.inject(['webServer'], (child) => {
    const service = createConsoleService({ config: safeConfig })
    const uiSettings = createUiSettings({ warn })
    registerRoutes(child, service, uiSettings, hybridSettings, runMetrics)
  })

  ctx.inject(['commands'], (child) => {
    if (!child.commands || typeof child.commands.register !== 'function') return
    child.effect(() => child.commands.register({
      name: 'agy',
      description: 'Switch Antigravity hybrid mode (off / auto / pro-first / fast) or view status',
      input: { hint: '[off|auto|pro-first|fast|status|pro <model|clear>|flash <model|clear>]' },
      handler: async ({ rawInput, signal }) => {
        if (signal && signal.aborted) {
          return { kind: 'error', text: 'Command aborted.' }
        }
        await hybridSettings.load()
        const parsed = parseAgyCommandInput(rawInput)
        if (parsed.action === 'invalid') {
          return { kind: 'error', text: parsed.reason }
        }
        if (parsed.action === 'status') {
          return { kind: 'success', text: formatHybridStatus(hybridSettings.snapshot(), runMetrics.snapshot()) }
        }
        if (parsed.action === 'set-mode') {
          const next = await hybridSettings.update({ mode: parsed.mode })
          const meta = HYBRID_MODE_META[next.mode]
          return {
            kind: 'success',
            text: `已切換至「${meta.label} (${next.mode})」。\n${meta.summary}`,
          }
        }
        const key = parsed.role === 'pro' ? 'proModel' : 'flashModel'
        const next = await hybridSettings.update({ [key]: parsed.model })
        const label = parsed.role === 'pro' ? 'Pro' : 'Flash'
        const valueText = parsed.model ?? '（跟隨 Antigravity provider 預設）'
        return {
          kind: 'success',
          text: `已更新 Antigravity ${label} 模型：${valueText}\n${formatHybridStatus(next, runMetrics.snapshot())}`,
        }
      },
    }), 'dsh-antigravity-cli: /agy command')
  })

  ctx.inject(['systemPrompt'], (child) => {
    if (!child.systemPrompt || typeof child.systemPrompt.context !== 'function') return
    child.effect(() => child.systemPrompt.context({
      name: 'antigravity:hybrid-mode',
      order: 90,
      interpolate: false,
      text: () => buildHybridContext(hybridSettings.snapshot()),
    }), 'dsh-antigravity-cli: hybrid routing context')
  })

  ctx.inject(['skills'], (child) => {
    if (!child.skills || typeof child.skills.register !== 'function') return
    const skill = loadBundledSkill()
    if (skill === null) return
    child.effect(() => child.skills.register({
      name: skill.name,
      description: skill.description,
      source: 'dsh-antigravity-cli',
      content: skill.content,
      invocation: {
        modelInvocable: true,
        userInvocable: true,
      },
    }), 'dsh-antigravity-cli: bundled antigravity-hybrid skill')
  })
}
