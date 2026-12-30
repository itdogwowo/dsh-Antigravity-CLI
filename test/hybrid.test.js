import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough, Readable } from 'node:stream'
import vm from 'node:vm'

import { apply as applyRoot } from '../index.js'
import { apply as applySubagent, startAntigravityRun } from '../subagent.js'
import {
  HYBRID_MODES,
  buildHybridContext,
  createHybridSettings,
  createRunMetrics,
  formatHybridStatus,
  normalizeHybridMode,
  normalizeHybridSettings,
  normalizeModelOverride,
  parseAgyCommandInput,
  validateHybridPatch,
} from '../lib/hybrid.js'
import { ROUTES, createRouteHandlers } from '../lib/routes.js'
import { createUiSettings } from '../lib/ui-settings.js'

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

test('hybrid mode helpers validate modes, model overrides, and patches', () => {
  assert.deepEqual(HYBRID_MODES, ['off', 'auto', 'pro-first', 'fast'])
  assert.equal(normalizeHybridMode('AUTO'), 'auto')
  assert.equal(normalizeHybridMode('pro-first'), 'pro-first')
  assert.equal(normalizeHybridMode('unknown'), 'off')
  assert.equal(normalizeHybridMode('unknown', 'fast'), 'fast')

  assert.deepEqual(normalizeModelOverride('gemini-4-hydrogen-high'), {
    valid: true,
    value: 'gemini-4-hydrogen-high',
  })
  assert.deepEqual(normalizeModelOverride(''), { valid: true, value: null })
  assert.deepEqual(normalizeModelOverride('clear'), { valid: true, value: null })
  assert.deepEqual(normalizeModelOverride(null), { valid: true, value: null })
  assert.equal(normalizeModelOverride('bad model id!').valid, false)
  assert.equal(normalizeModelOverride(123).valid, false)

  assert.deepEqual(
    normalizeHybridSettings({ mode: 'pro-first', proModel: 'gemini-4-hydrogen-high', flashModel: 'invalid id' }),
    { mode: 'pro-first', proModel: 'gemini-4-hydrogen-high', flashModel: null },
  )

  assert.deepEqual(validateHybridPatch({ mode: 'auto', proModel: 'gemini-4-hydrogen-high' }), {
    ok: true,
    patch: { mode: 'auto', proModel: 'gemini-4-hydrogen-high' },
  })
  assert.equal(validateHybridPatch({ mode: 'turbo' }).ok, false)
  assert.equal(validateHybridPatch({ flashModel: 'bad id' }).ok, false)
})

test('hybrid settings persist atomically and notify listeners', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-antigravity-hybrid-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const settingsPath = join(dir, 'hybrid-settings.json')

  const first = createHybridSettings({ settingsPath })
  const seen = []
  const unsub = first.subscribe((snap) => seen.push(snap))
  assert.deepEqual(await first.load(), { mode: 'off', proModel: null, flashModel: null })

  await first.update({ mode: 'auto', proModel: 'gemini-4-hydrogen-high' })
  assert.equal(seen.length, 1)
  assert.equal(seen[0].mode, 'auto')
  assert.equal(seen[0].proModel, 'gemini-4-hydrogen-high')

  unsub()
  await first.update({ flashModel: 'gemini-4-helium-medium' })
  assert.equal(seen.length, 1)

  const second = createHybridSettings({ settingsPath })
  assert.deepEqual(await second.load(), {
    mode: 'auto',
    proModel: 'gemini-4-hydrogen-high',
    flashModel: 'gemini-4-helium-medium',
  })
})

test('buildHybridContext emits nothing when off and clear routing rules when enabled', () => {
  assert.equal(buildHybridContext({ mode: 'off' }), '')
  const auto = buildHybridContext({ mode: 'auto', proModel: 'gemini-pro', flashModel: 'gemini-flash' })
  assert.match(auto, /Antigravity Hybrid Mode: auto/)
  assert.match(auto, /subagent_antigravity_pro.*gemini-pro/)
  assert.match(auto, /subagent_antigravity_flash.*gemini-flash/)
  assert.match(auto, /2-Try Escalation/)

  assert.match(buildHybridContext({ mode: 'pro-first' }), /Pro-First Plan & Review/)
  assert.match(buildHybridContext({ mode: 'fast' }), /Fast \/ Cost-Saving/)
})

test('parseAgyCommandInput handles status, modes, model overrides, and errors', () => {
  assert.deepEqual(parseAgyCommandInput(''), { action: 'status' })
  assert.deepEqual(parseAgyCommandInput('status'), { action: 'status' })
  assert.deepEqual(parseAgyCommandInput('auto'), { action: 'set-mode', mode: 'auto' })
  assert.deepEqual(parseAgyCommandInput('PRO-FIRST'), { action: 'set-mode', mode: 'pro-first' })
  assert.deepEqual(parseAgyCommandInput('pro gemini-4-hydrogen-high'), {
    action: 'set-model',
    role: 'pro',
    model: 'gemini-4-hydrogen-high',
  })
  assert.deepEqual(parseAgyCommandInput('flash clear'), {
    action: 'set-model',
    role: 'flash',
    model: null,
  })
  assert.equal(parseAgyCommandInput('unknown').action, 'invalid')
  assert.equal(parseAgyCommandInput('pro bad model').action, 'invalid')
})

test('hybrid route reads, validates, persists settings, and exposes metrics summary', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-antigravity-hybrid-route-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const uiSettings = createUiSettings({ settingsPath: join(dir, 'ui-settings.json') })
  const hybridSettings = createHybridSettings({ settingsPath: join(dir, 'hybrid-settings.json') })
  const metrics = createRunMetrics()
  metrics.record({ role: 'pro', model: 'gemini-pro', durationSeconds: 1.5, totalTokens: 420, numTurns: 2, stopReason: 'completed' })

  const handlers = createRouteHandlers({}, uiSettings, hybridSettings, metrics)
  assert.equal(ROUTES.hybrid, '/api/colab-antigravity-console/hybrid')

  const getRes = responseOf()
  await handlers.hybrid(requestOf('GET'), getRes)
  assert.equal(getRes.statusCode, 200)
  const initial = JSON.parse(getRes.body)
  assert.equal(initial.ok, true)
  assert.equal(initial.hybrid.mode, 'off')
  assert.equal(initial.metrics.summary.proRuns, 1)
  assert.equal(initial.metrics.summary.totalTokens, 420)

  const postRes = responseOf()
  await handlers.hybrid(requestOf('POST', { mode: 'auto', proModel: 'gemini-pro' }), postRes)
  assert.equal(postRes.statusCode, 200)
  assert.deepEqual(JSON.parse(postRes.body).hybrid, {
    mode: 'auto',
    proModel: 'gemini-pro',
    flashModel: null,
  })

  const badRes = responseOf()
  await handlers.hybrid(requestOf('POST', { mode: 'invalid' }), badRes)
  assert.equal(badRes.statusCode, 400)
  assert.equal(JSON.parse(badRes.body).error.code, 'bad-request')
})

test('models route enforces auth required', () => {
  const registeredRoutes = []
  const ctx = {
    subagents: { registerProvider() { return () => {} } },
    subprocess: { spawn() { throw new Error('unused') } },
    webServer: {
      register(entry) {
        registeredRoutes.push(entry)
        return () => {}
      },
    },
    inject(names, callback) {
      if (names.includes('webServer')) callback(ctx)
    },
    effect(fn) {
      return fn()
    },
  }
  applySubagent(ctx, {})
  assert.equal(registeredRoutes.length, 1)
  assert.equal(registeredRoutes[0].path, '/api/dsh-antigravity/models')
  assert.equal(registeredRoutes[0].auth, 'required')
})

test('startAntigravityRun reports token and duration metrics on completion', async () => {
  const samples = []
  const stdout = new PassThrough()
  const deferred = Promise.withResolvers()
  const run = await startAntigravityRun(
    { prompt: [{ type: 'text', text: 'summarize' }], cwd: process.cwd(), signal: new AbortController().signal },
    {
      cwd: process.cwd(),
      role: 'pro',
      model: 'gemini-4-hydrogen-high',
      permissionMode: 'default',
      env: {},
      disposeGraceMs: 3000,
      binary: 'agy',
      onMetrics: (sample) => samples.push(sample),
      spawn() {
        setImmediate(() => {
          stdout.write(JSON.stringify({
            event: 'result',
            result: {
              status: 'SUCCESS',
              response: 'done',
              conversation_id: 'conv-42',
              duration_seconds: 2.34,
              num_turns: 3,
              usage: { total_tokens: 900 },
            },
          }) + '\n')
          stdout.end()
          deferred.resolve({ exitCode: 0, signal: null })
        })
        return {
          stdout,
          done: deferred.promise,
          terminate() {},
          waitForExit: () => deferred.promise.then(() => true),
        }
      },
    },
  )
  const settled = await run.result
  assert.equal(settled.stopReason, 'completed')
  assert.equal(samples.length, 1)
  assert.deepEqual(samples[0], {
    role: 'pro',
    model: 'gemini-4-hydrogen-high',
    durationSeconds: 2.34,
    totalTokens: 900,
    numTurns: 3,
    conversationId: 'conv-42',
    stopReason: 'completed',
  })
})

test('root apply registers default/pro/flash providers, /agy command, and dynamic systemPrompt context', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-antigravity-root-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const hybridSettings = createHybridSettings({ settingsPath: join(dir, 'hybrid-settings.json') })
  const runMetrics = createRunMetrics()

  const providers = []
  const commands = []
  const contexts = []
  const skills = []
  const routes = []
  const spawned = []

  const ctx = {
    logger: { info() {}, warn() {} },
    subagents: {
      registerProvider(provider) {
        providers.push(provider)
        return () => {}
      },
    },
    subprocess: {
      resolveExecutable: async (cmd) => cmd,
      spawn(spec) {
        spawned.push(spec)
        const stdout = new PassThrough()
        const deferred = Promise.withResolvers()
        setImmediate(() => {
          stdout.write(JSON.stringify({
            event: 'result',
            result: { status: 'SUCCESS', response: 'ok', usage: { total_tokens: 50 } },
          }) + '\n')
          stdout.end()
          deferred.resolve({ exitCode: 0, signal: null })
        })
        return {
          stdout,
          done: deferred.promise,
          terminate() {},
          waitForExit: () => deferred.promise.then(() => true),
        }
      },
    },
    webServer: {
      register(entry) {
        routes.push(entry)
        return () => {}
      },
    },
    commands: {
      register(def) {
        commands.push(def)
        return () => {}
      },
    },
    systemPrompt: {
      context(def) {
        contexts.push(def)
        return () => {}
      },
    },
    skills: {
      register(def) {
        skills.push(def)
        return () => {}
      },
    },
    effect(fn) {
      return fn()
    },
    inject(names, callback) {
      callback(ctx)
    },
  }

  applyRoot(ctx, { model: 'fallback-model' }, { hybridSettings, runMetrics })
  assert.deepEqual(providers.map((p) => p.name), ['antigravity', 'antigravity-pro', 'antigravity-flash'])
  assert.equal(commands.length, 1)
  assert.equal(commands[0].name, 'agy')
  assert.equal(contexts.length, 1)
  assert.equal(contexts[0].name, 'antigravity:hybrid-mode')
  assert.equal(contexts[0].text(), '')
  assert.equal(skills.length, 1)
  assert.equal(skills[0].name, 'antigravity-hybrid')
  assert.equal(skills[0].source, 'dsh-antigravity-cli')
  assert.deepEqual(skills[0].invocation, { modelInvocable: true, userInvocable: true })
  assert.match(skills[0].content, /2-Try Escalation Rule/)
  assert.doesNotMatch(skills[0].content, /^---/)
  assert.ok(routes.some((r) => r.path === ROUTES.hybrid && r.auth === 'required'))

  const autoRes = await commands[0].handler({ rawInput: 'auto' })
  assert.equal(autoRes.kind, 'success')
  assert.match(contexts[0].text(), /Antigravity Hybrid Mode: auto/)

  const proRes = await commands[0].handler({ rawInput: 'pro gemini-4-hydrogen-high' })
  assert.equal(proRes.kind, 'success')
  const flashRes = await commands[0].handler({ rawInput: 'flash gemini-4-helium-medium' })
  assert.equal(flashRes.kind, 'success')

  const proProvider = providers.find((p) => p.name === 'antigravity-pro')
  const run = await proProvider.start({
    prompt: [{ type: 'text', text: 'plan it' }],
    cwd: process.cwd(),
    signal: new AbortController().signal,
  })
  assert.equal((await run.result).stopReason, 'completed')
  assert.ok(spawned[0].argv.includes('gemini-4-hydrogen-high'))

  const statusText = formatHybridStatus(hybridSettings.snapshot(), runMetrics.snapshot())
  assert.match(statusText, /Pro 1 \/ Flash 0/)
})

test('client decorates /agy popupSelect when commandUi is available', async () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let definition = null
  const sandbox = {
    window: { __ModuleLoader__: { load(value) { definition = value } } },
    fetch: async (_url, init) => {
      if (init?.method === 'POST') {
        const body = JSON.parse(init.body)
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            hybrid: { mode: body.mode ?? 'off', proModel: null, flashModel: null },
            metrics: { recent: [], summary: { totalRuns: 0, totalTokens: 0, proRuns: 0, flashRuns: 0 } },
          }),
        }
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          preferences: { sidebarPlacement: 'more' },
          hybrid: { mode: 'pro-first', proModel: null, flashModel: null },
          metrics: { recent: [], summary: { totalRuns: 0, totalTokens: 0, proRuns: 0, flashRuns: 0 } },
        }),
      }
    },
  }
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  const plugin = definition.factory(() => ({ createElement() {} }))

  const decorated = []
  const commandUi = {
    decorate(name, spec) {
      decorated.push({ name, spec })
      return () => {}
    },
  }
  const slots = {
    inject(_owner, callback) {
      const res = callback()
      if (res && typeof res.next === 'function') {
        let step = res.next()
        while (!step.done) step = res.next()
      }
      return () => {}
    },
    register() { return () => {} },
  }
  const locale = { bind: () => (k) => k, register: () => () => {} }
  const ctx = {
    slots,
    locale,
    commandUi,
    layout: { selectPanel() {} },
    configForms: { get: () => ({}), whileServed: (_ns, fn) => fn() },
    get(name) {
      if (name === 'commandUi') return commandUi
      if (name === 'locale') return locale
      if (name === 'slots') return slots
      return undefined
    },
    effect(fn) { return fn() },
  }

  plugin.apply(ctx)
  assert.equal(decorated.length, 1)
  assert.equal(decorated[0].name, 'agy')
  assert.equal(decorated[0].spec.kind, 'popupSelect')

  const options = await decorated[0].spec.options()
  assert.equal(options.length, 4)
  assert.equal(options.find((o) => o.id === 'pro-first').active, true)

  await decorated[0].spec.onSelect({ id: 'auto' })
  assert.equal(plugin.__consoleTest.getHybridState().mode, 'auto')
})
