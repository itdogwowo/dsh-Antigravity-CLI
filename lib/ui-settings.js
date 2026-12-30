/**
 * Host-owned UI preferences for the Antigravity console.
 *
 * DSH's own sidebar pin state is memory-only, so the placement of the
 * Antigravity launcher (sidebar row or More menu) is persisted here and
 * survives plugin reloads and DSH restarts. The default keeps the launcher in
 * the sidebar's More menu so the sidebar stays uncluttered, and the entry
 * always remains reachable.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** Where the console may place its sidebar launcher. */
export const SIDEBAR_PLACEMENTS = Object.freeze(['more', 'sidebar'])

/** Defaults used when no preference has been stored yet. */
export const DEFAULT_UI_SETTINGS = Object.freeze({ sidebarPlacement: 'more' })

/**
 * Default persistence path for the console UI preferences.
 * @returns absolute path of the UI-settings JSON file.
 */
export function defaultUiSettingsPath(env = process.env) {
  const override = typeof env?.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  const home = override !== '' ? override : join(homedir(), '.dsh')
  return join(home, 'cache', 'dsh-antigravity-cli', 'ui-settings.json')
}

/**
 * Validate one sidebar placement value.
 * @param value - candidate placement.
 * @param fallback - placement used when the candidate is invalid.
 * @returns `'more'` or `'sidebar'`.
 */
export function normalizeSidebarPlacement(value, fallback = 'more') {
  if (SIDEBAR_PLACEMENTS.includes(value)) return value
  return SIDEBAR_PLACEMENTS.includes(fallback) ? fallback : 'more'
}

/**
 * Validate one UI-settings object, falling back per field.
 * @param raw - stored or posted settings.
 * @param fallback - current settings used for invalid or missing fields.
 * @param warn - receives one message per dropped value.
 * @returns validated settings.
 */
export function normalizeUiSettings(raw, fallback = DEFAULT_UI_SETTINGS, warn = () => {}) {
  const base = { sidebarPlacement: normalizeSidebarPlacement(fallback?.sidebarPlacement) }
  if (raw === undefined || raw === null) return base
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    warn('[dsh-antigravity-cli] UI settings must be an object; keeping the current values.')
    return base
  }
  if (raw.sidebarPlacement === undefined) return base
  if (SIDEBAR_PLACEMENTS.includes(raw.sidebarPlacement)) {
    return { sidebarPlacement: raw.sidebarPlacement }
  }
    warn('[dsh-antigravity-cli] sidebarPlacement must be "more" or "sidebar"; keeping the current value.')
  return base
}

/**
 * Own the persisted UI preferences.
 * @param options - storage and diagnostics.
 * @returns manager with load/snapshot/update.
 */
export function createUiSettings(options = {}) {
  const warn = typeof options.warn === 'function' ? options.warn : () => {}
  const settingsPath = options.settingsPath ?? defaultUiSettingsPath()
  const defaults = normalizeUiSettings(options.defaults ?? {}, DEFAULT_UI_SETTINGS, warn)

  let current = defaults
  let loading = null

  const snapshot = () => ({ ...current })

  /** Load persisted overrides once; the default stays in effect until then. */
  const load = async () => {
    if (loading === null) {
      loading = (async () => {
        try {
          const parsed = JSON.parse(await readFile(settingsPath, 'utf8'))
          current = normalizeUiSettings(parsed, current, warn)
        } catch {
          // First run or unreadable file: keep the safe default.
        }
      })()
    }
    await loading
    return snapshot()
  }

  /** Merge and persist one partial update; a failed write leaves the in-memory value unchanged. */
  const update = async (patch) => {
    const next = normalizeUiSettings(patch, current, warn)
    await mkdir(dirname(settingsPath), { recursive: true })
    await writeFile(settingsPath, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    current = next
    return snapshot()
  }

  return { load, snapshot, update, settingsPath }
}
