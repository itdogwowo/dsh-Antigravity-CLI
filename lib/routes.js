/**
 * Exact Host HTTP routes for the Antigravity console.
 *
 * Every route is registered with DSH's authenticated Peer admission
 * (`auth: 'required'`) and checks the same-origin / Sec-Fetch-Site fence itself
 * so a cross-site page cannot start or stop a VM. Responses are compact JSON
 * with `cache-control: no-store`; raw CLI output never crosses this boundary.
 */

import { errorOf } from './errors.js'
import { validateHybridPatch } from './hybrid.js'
import { SIDEBAR_PLACEMENTS } from './ui-settings.js'

export const ROUTE_PREFIX = '/api/colab-antigravity-console'
export const ROUTES = Object.freeze({
  snapshot: `${ROUTE_PREFIX}/snapshot`,
  probeT4: `${ROUTE_PREFIX}/probe-t4`,
  stop: `${ROUTE_PREFIX}/stop`,
  preferences: `${ROUTE_PREFIX}/preferences`,
  hybrid: `${ROUTE_PREFIX}/hybrid`,
})

const MAX_BODY_BYTES = 8 * 1024

/**
 * Reject cross-site browser requests. Missing Origin / Sec-Fetch-Site headers
 * are accepted because the Desktop shell forwards its own loopback requests
 * without them; the route's `auth: 'required'` still requires an authenticated
 * Peer.
 * @param {{ headers?: Record<string, unknown> }} request
 * @returns {string} empty when allowed, otherwise a short reason.
 */
export function originFenceFailure(request) {
  const headers = request?.headers ?? {}
  const site = String(headers['sec-fetch-site'] ?? '').trim().toLowerCase()
  if (site === 'cross-site' || site === 'same-site') return 'cross-site request'

  const origin = String(headers.origin ?? '').trim()
  if (origin === '') return ''
  if (origin === 'null') return 'opaque origin'
  let parsed
  try {
    parsed = new URL(origin)
  } catch {
    return 'invalid origin'
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return 'unsupported origin'
  const host = String(headers.host ?? '').trim()
  if (host === '' || parsed.host !== host) return 'origin does not match host'
  return ''
}

function sendJson(response, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload)
  if (typeof response.statusCode === 'number' && !response.headersSent) {
    response.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': Buffer.byteLength(body),
      'cache-control': 'no-store',
      ...extraHeaders,
    })
  }
  response.end(body)
}

function codedError(code) {
  return Object.assign(new Error(code), { code })
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    const fail = (error) => {
      if (settled) return
      settled = true
      reject(error)
    }
    request.on('data', (chunk) => {
      if (settled) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > MAX_BODY_BYTES) {
        fail(codedError('body-too-large'))
        return
      }
      chunks.push(buffer)
    })
    request.on('end', () => {
      if (settled) return
      settled = true
      resolve(Buffer.concat(chunks).toString('utf8'))
    })
    request.on('error', () => fail(codedError('bad-request')))
  })
}

async function readJsonObject(request) {
  const text = (await readBody(request)).trim()
  if (text === '') return {}
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw codedError('invalid-json')
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw codedError('bad-request')
  }
  return parsed
}

function guarded(method, work) {
  return async function handle(request, response) {
    try {
      if (originFenceFailure(request) !== '') {
        sendJson(response, 403, { ok: false, error: errorOf('forbidden') })
        return
      }
      if (request.method !== method) {
        sendJson(
          response,
          405,
          { ok: false, error: errorOf('method-not-allowed') },
          { allow: method },
        )
        return
      }
      await work(request, response)
    } catch (error) {
      const code = error !== null && typeof error === 'object' && typeof error.code === 'string'
        ? error.code
        : 'internal'
      if (code === 'body-too-large' || code === 'invalid-json' || code === 'bad-request') {
        const status = code === 'body-too-large' ? 413 : 400
        sendJson(response, status, { ok: false, error: errorOf(code) })
        return
      }
      const message = error instanceof Error ? error.message : String(error)
      console.warn(`[colab-antigravity-console] route failed: ${message.slice(0, 160)}`)
      sendJson(response, 500, { ok: false, error: errorOf('internal') })
    }
  }
}

/**
 * Build the console route handlers over one service, UI-settings store, and
 * optional hybrid-settings / metrics stores. Exported for direct tests.
 * @param {ReturnType<import('./service.js').createConsoleService>} service
 * @param {ReturnType<import('./ui-settings.js').createUiSettings>} uiSettings
 * @param {ReturnType<import('./hybrid.js').createHybridSettings>} [hybridSettings]
 * @param {ReturnType<import('./hybrid.js').createRunMetrics>} [runMetrics]
 */
export function createRouteHandlers(service, uiSettings, hybridSettings, runMetrics) {
  const snapshot = guarded('GET', async (_request, response) => {
    const value = await service.snapshot()
    sendJson(response, 200, { ok: true, snapshot: value })
  })

  const probeT4 = guarded('POST', async (request, response) => {
    // No body fields are consumed, but reading and validating the bounded body
    // keeps the connection clean and rejects malformed JSON consistently.
    await readJsonObject(request)
    const result = await service.probeT4()
    const { status = 200, ...payload } = result
    sendJson(response, status, payload)
  })

  const stop = guarded('POST', async (request, response) => {
    const body = await readJsonObject(request)
    const result = await service.stopSession(body)
    const { status = 200, ...payload } = result
    sendJson(response, status, payload)
  })

  const preferencesGet = guarded('GET', async (_request, response) => {
    const value = await uiSettings.load()
    sendJson(response, 200, { ok: true, preferences: value })
  })

  const preferencesUpdate = guarded('POST', async (request, response) => {
    const body = await readJsonObject(request)
    if (body.sidebarPlacement !== undefined && !SIDEBAR_PLACEMENTS.includes(body.sidebarPlacement)) {
      sendJson(response, 400, { ok: false, error: errorOf('bad-request') })
      return
    }
    const value = await uiSettings.update({ sidebarPlacement: body.sidebarPlacement })
    sendJson(response, 200, { ok: true, preferences: value })
  })

  const preferences = async function handle(request, response) {
    if (request.method === 'GET') return preferencesGet(request, response)
    if (request.method === 'POST') return preferencesUpdate(request, response)
    if (originFenceFailure(request) !== '') {
      sendJson(response, 403, { ok: false, error: errorOf('forbidden') })
      return
    }
    sendJson(response, 405, { ok: false, error: errorOf('method-not-allowed') }, { allow: 'GET, POST' })
  }

  const metricsPayload = () => (
    runMetrics && typeof runMetrics.snapshot === 'function'
      ? runMetrics.snapshot()
      : { recent: [], summary: { totalRuns: 0, totalTokens: 0, proRuns: 0, flashRuns: 0 } }
  )

  const hybridGet = guarded('GET', async (_request, response) => {
    const value = hybridSettings && typeof hybridSettings.load === 'function'
      ? await hybridSettings.load()
      : { mode: 'off', proModel: null, flashModel: null }
    sendJson(response, 200, { ok: true, hybrid: value, metrics: metricsPayload() })
  })

  const hybridUpdate = guarded('POST', async (request, response) => {
    if (!hybridSettings || typeof hybridSettings.update !== 'function') {
      sendJson(response, 500, { ok: false, error: errorOf('internal') })
      return
    }
    const body = await readJsonObject(request)
    const validated = validateHybridPatch(body)
    if (!validated.ok) {
      sendJson(response, 400, { ok: false, error: errorOf(validated.error) })
      return
    }
    const value = await hybridSettings.update(validated.patch)
    sendJson(response, 200, { ok: true, hybrid: value, metrics: metricsPayload() })
  })

  const hybrid = async function handle(request, response) {
    if (request.method === 'GET') return hybridGet(request, response)
    if (request.method === 'POST') return hybridUpdate(request, response)
    if (originFenceFailure(request) !== '') {
      sendJson(response, 403, { ok: false, error: errorOf('forbidden') })
      return
    }
    sendJson(response, 405, { ok: false, error: errorOf('method-not-allowed') }, { allow: 'GET, POST' })
  }

  return { snapshot, probeT4, stop, preferences, hybrid }
}

/**
 * Register all console routes on the Host web server. Each registration is an
 * owned effect so plugin unload removes only these routes.
 * @param {any} ctx
 * @param {ReturnType<import('./service.js').createConsoleService>} service
 * @param {ReturnType<import('./ui-settings.js').createUiSettings>} uiSettings
 * @param {ReturnType<import('./hybrid.js').createHybridSettings>} [hybridSettings]
 * @param {ReturnType<import('./hybrid.js').createRunMetrics>} [runMetrics]
 */
export function registerRoutes(ctx, service, uiSettings, hybridSettings, runMetrics) {
  const handlers = createRouteHandlers(service, uiSettings, hybridSettings, runMetrics)
  const routes = [
    { label: 'snapshot', path: ROUTES.snapshot, handler: handlers.snapshot },
    { label: 'probe-t4', path: ROUTES.probeT4, handler: handlers.probeT4 },
    { label: 'stop', path: ROUTES.stop, handler: handlers.stop },
    { label: 'preferences', path: ROUTES.preferences, handler: handlers.preferences },
    { label: 'hybrid', path: ROUTES.hybrid, handler: handlers.hybrid },
  ]
  for (const route of routes) {
    ctx.effect(
      () => ctx.webServer.register({
        kind: 'exact',
        path: route.path,
        auth: 'required',
        handler: route.handler,
      }),
      `colab-antigravity-console: ${route.label} route`,
    )
  }
  return routes.map((route) => route.path)
}
