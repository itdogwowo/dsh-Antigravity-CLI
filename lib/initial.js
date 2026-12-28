/**
 * Starting content accepted for this console.
 *
 * These are the existing values from the Antigravity / Colab toolchain checks:
 * 50.00 CU, a working T4 (Tesla T4, 15,360 MiB), L4 returning HTTP 503, and
 * A100 / G4 / TPU v5e1 timing out, with Antigravity CLI 1.6.4 installed.
 * They are the page's starting snapshot and the fallback when a live CLI read
 * is unavailable. No entry is invented for an accelerator that was not tested.
 */

export const INITIAL_BALANCE_CU = 50
export const INITIAL_AGY_VERSION = '1.6.4'
export const INITIAL_SESSION_NAME = 'dsh-t4'

export const INITIAL_PROBE_HISTORY = Object.freeze([
  Object.freeze({
    accelerator: 'T4',
    status: 'available',
    hardware: 'Tesla T4',
    vramMiB: 15360,
    httpStatus: null,
    detailCode: null,
    checkedAt: null,
  }),
  Object.freeze({
    accelerator: 'L4',
    status: 'http-error',
    hardware: null,
    vramMiB: null,
    httpStatus: 503,
    detailCode: 'backend-503',
    checkedAt: null,
  }),
  Object.freeze({
    accelerator: 'A100',
    status: 'timeout',
    hardware: null,
    vramMiB: null,
    httpStatus: null,
    detailCode: 'waited-over-60s',
    checkedAt: null,
  }),
  Object.freeze({
    accelerator: 'G4',
    status: 'timeout',
    hardware: null,
    vramMiB: null,
    httpStatus: null,
    detailCode: 'waited-over-60s',
    checkedAt: null,
  }),
  Object.freeze({
    accelerator: 'TPU v5e1',
    status: 'timeout',
    hardware: null,
    vramMiB: null,
    httpStatus: null,
    detailCode: 'waited-over-60s',
    checkedAt: null,
  }),
])

/** A fresh, JSON-safe copy of the accepted probe history. */
export function initialProbeHistory() {
  return INITIAL_PROBE_HISTORY.map((entry) => ({ ...entry }))
}

/** A fresh snapshot for the first paint before any live read completes. */
export function initialSnapshot() {
  return {
    generatedAt: 0,
    initial: true,
    colab: {
      balanceCU: INITIAL_BALANCE_CU,
      usageRatePerHourCU: null,
      balanceSource: 'initial',
      balanceError: null,
      sessions: [],
      sessionsSource: 'initial',
      sessionsError: null,
      cliAvailable: null,
      plan: {
        source: 'initial',
        checkedAt: null,
        error: null,
        eligibleGpus: null,
        ineligibleGpus: null,
        eligibleTpus: null,
        ineligibleTpus: null,
      },
    },
    probe: {
      inProgress: false,
      history: initialProbeHistory(),
      storageError: false,
    },
    antigravity: {
      installed: true,
      version: INITIAL_AGY_VERSION,
      versionSource: 'initial',
      versionError: null,
      login: 'unknown',
      loginError: null,
    },
  }
}
