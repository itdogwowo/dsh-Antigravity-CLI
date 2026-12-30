import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'

import { createRouteHandlers, ROUTES } from '../lib/routes.js'
import {
  createUiSettings,
  normalizeSidebarPlacement,
  normalizeUiSettings,
} from '../lib/ui-settings.js'

function requestOf(method, body) {
  const request = Readable.from(body === undefined ? [] : [JSON.stringify(body)])
  request.method = method
  request.headers = { host: 'localhost:61365' }
  return request
}

function responseOf() {
  return {
    statusCode: 0,
    headers: {},
    headersSent: false,
    body: '',
    writeHead(status, headers) {
      this.statusCode = status
      this.headers = headers
      this.headersSent = true
    },
    end(body) {
      this.body = body
    },
  }
}

test('sidebar placement accepts only more and sidebar', () => {
  assert.equal(normalizeSidebarPlacement('more'), 'more')
  assert.equal(normalizeSidebarPlacement('sidebar'), 'sidebar')
  assert.equal(normalizeSidebarPlacement('off'), 'more')
  assert.equal(normalizeSidebarPlacement('other'), 'more')
  assert.equal(normalizeSidebarPlacement('other', 'sidebar'), 'sidebar')
  assert.deepEqual(normalizeUiSettings({ sidebarPlacement: 'more' }), { sidebarPlacement: 'more' })
  assert.deepEqual(normalizeUiSettings({ sidebarPlacement: 'off' }, { sidebarPlacement: 'sidebar' }),
    { sidebarPlacement: 'sidebar' })
})

test('UI settings persist across instances and survive plugin reloads', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-antigravity-ui-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const settingsPath = join(directory, 'ui-settings.json')

  const first = createUiSettings({ settingsPath })
  assert.deepEqual(await first.load(), { sidebarPlacement: 'more' })
  assert.deepEqual(await first.update({ sidebarPlacement: 'sidebar' }), { sidebarPlacement: 'sidebar' })

  const second = createUiSettings({ settingsPath })
  assert.deepEqual(await second.load(), { sidebarPlacement: 'sidebar' })
  assert.deepEqual(await second.update({ sidebarPlacement: 'more' }), { sidebarPlacement: 'more' })

  const third = createUiSettings({ settingsPath })
  assert.deepEqual(await third.load(), { sidebarPlacement: 'more' })
  assert.deepEqual(await third.update({ sidebarPlacement: 'invalid' }), { sidebarPlacement: 'more' })
})

test('preferences route reads, validates, and persists sidebar placement', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-antigravity-ui-route-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const uiSettings = createUiSettings({ settingsPath: join(directory, 'ui-settings.json') })
  const handlers = createRouteHandlers({}, uiSettings)
  assert.equal(ROUTES.preferences, '/api/colab-antigravity-console/preferences')

  const getResponse = responseOf()
  await handlers.preferences(requestOf('GET'), getResponse)
  assert.equal(getResponse.statusCode, 200)
  assert.deepEqual(JSON.parse(getResponse.body), {
    ok: true,
    preferences: { sidebarPlacement: 'more' },
  })

  const setResponse = responseOf()
  await handlers.preferences(requestOf('POST', { sidebarPlacement: 'sidebar' }), setResponse)
  assert.equal(setResponse.statusCode, 200)
  assert.deepEqual(JSON.parse(setResponse.body), {
    ok: true,
    preferences: { sidebarPlacement: 'sidebar' },
  })

  const savedResponse = responseOf()
  await handlers.preferences(requestOf('GET'), savedResponse)
  assert.deepEqual(JSON.parse(savedResponse.body).preferences, { sidebarPlacement: 'sidebar' })

  const invalidResponse = responseOf()
  await handlers.preferences(requestOf('POST', { sidebarPlacement: 'elsewhere' }), invalidResponse)
  assert.equal(invalidResponse.statusCode, 400)
  assert.equal(JSON.parse(invalidResponse.body).error.code, 'bad-request')

  const methodResponse = responseOf()
  await handlers.preferences(requestOf('PUT', {}), methodResponse)
  assert.equal(methodResponse.statusCode, 405)
  assert.equal(methodResponse.headers.allow, 'GET, POST')
})
