import test from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import {
  ANTIGRAVITY_PERMISSION_MODES,
  Config,
  apply,
  permissionModeFlags,
  startAntigravityRun,
  textTask,
} from '../subagent.js'

const successLine = {
  event: 'result',
  result: {
    status: 'SUCCESS',
    response: 'final answer',
    conversation_id: 'conv-1',
  },
}

const deltaLine = (text) => ({
  event: 'step_update',
  step_update: {
    step_type: 'agent_response',
    state: 'ACTIVE',
    text_delta: text,
  },
})

function createFakeProcess({ autoEndOnTerminate = false } = {}) {
  const stdout = new PassThrough()
  const deferred = Promise.withResolvers()
  let ended = false
  let terminations = 0
  const process = {
    handle: {
      stdin: undefined,
      stdout,
      stderr: undefined,
      done: deferred.promise,
      terminate() {
        terminations += 1
        if (autoEndOnTerminate) process.end(0, 'SIGTERM')
      },
      waitForExit() {
        return deferred.promise.then(() => true)
      },
    },
    writeLine(value) {
      stdout.write(JSON.stringify(value) + '\n')
    },
    end(exitCode = 0, signal = null) {
      if (ended) return
      ended = true
      stdout.end()
      deferred.resolve({ exitCode, signal })
    },
    reject(error) {
      if (ended) return
      ended = true
      stdout.destroy()
      deferred.reject(error)
    },
    get terminations() {
      return terminations
    },
  }
  return process
}

function startWithLines(lines, options = {}) {
  const process = createFakeProcess(options)
  let spawned = null
  let resolved = null
  const request = {
    prompt: [{ type: 'text', text: options.prompt ?? 'do the task' }],
    cwd: '/workspace',
    signal: options.signal ?? new AbortController().signal,
  }
  const runPromise = startAntigravityRun(request, {
    cwd: '/workspace',
    model: options.model,
    permissionMode: options.permissionMode ?? 'default',
    env: options.env ?? {},
    disposeGraceMs: 3000,
    binary: options.binary ?? 'agy',
    resolveExecutable: async (command) => {
      resolved = command
      return `/resolved/${command}`
    },
    spawn: (spec) => {
      spawned = spec
      setImmediate(() => {
        for (const line of lines) process.writeLine(line)
        process.end(options.exitCode ?? 0, options.signalName ?? null)
      })
      return process.handle
    },
    onError: options.onError,
  })
  return {
    process,
    request,
    get spawned() { return spawned },
    get resolved() { return resolved },
    runPromise,
  }
}

test('provider config exposes safe defaults and every permission choice', () => {
  const defaults = Config({})
  const read = (value) => (
    value !== null && value !== undefined && typeof value.get === 'function'
      ? value.get()
      : value
  )
  assert.equal(defaults.providerName, 'antigravity')
  assert.equal(read(defaults.model), undefined)
  assert.equal(read(defaults.permissionMode), 'default')
  assert.equal(read(defaults.disposeGraceMs), 3000)
  assert.deepEqual(read(defaults.env), {})
  for (const key of ['model', 'env', 'permissionMode', 'disposeGraceMs']) {
    assert.equal(typeof defaults[key]?.get, 'function', `${key} must be volatile for the settings form`)
  }
  assert.deepEqual([...ANTIGRAVITY_PERMISSION_MODES], [
    'default',
    'plan',
    'auto',
    'accept-edits',
    'dangerously-skip-permissions',
  ])
})

test('permissionModeFlags maps modes to agy flags without mixing skip flags', () => {
  assert.deepEqual(permissionModeFlags('default'), { mode: undefined, skipPermissions: false })
  assert.deepEqual(permissionModeFlags('plan'), { mode: 'plan', skipPermissions: false })
  assert.deepEqual(permissionModeFlags('accept-edits'), {
    mode: 'accept-edits',
    skipPermissions: false,
  })
  assert.deepEqual(permissionModeFlags('dangerously-skip-permissions'), {
    mode: undefined,
    skipPermissions: true,
  })
  assert.throws(() => permissionModeFlags('yolo'), /unknown permissionMode/)
})

test('textTask concatenates only non-empty text blocks', () => {
  assert.equal(
    textTask([{ type: 'text', text: 'hello ' }, { type: 'text', text: 'world' }]),
    'hello world',
  )
  assert.throws(() => textTask([]), /only text blocks/)
  assert.throws(() => textTask([{ type: 'text', text: 'x' }, { type: 'image' }]), /only text blocks/)
  assert.throws(() => textTask([{ type: 'text', text: '   ' }]), /must not be empty/)
})

test('startAntigravityRun publishes a run whose final answer is the result text', async () => {
  const onError = []
  const test = startWithLines([
    { event: 'init', conversation_id: 'conv-1' },
    deltaLine('intermediate '),
    deltaLine('text'),
    successLine,
  ], {
    model: 'gemini-2.5-pro',
    permissionMode: 'plan',
    env: { FOO: 'bar' },
    onError: (error) => onError.push(error),
  })
  const run = await test.runPromise
  assert.match(run.id, /^[0-9a-f-]{36}$/)
  assert.equal(test.resolved, 'agy')
  assert.deepEqual(test.spawned.argv, [
    '/resolved/agy',
    '--print=do the task',
    '--output-format',
    'stream-json',
    '--mode',
    'plan',
    '--model',
    'gemini-2.5-pro',
  ])
  assert.equal(test.spawned.cwd, '/workspace')
  assert.deepEqual(test.spawned.stdio, {
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'inherit',
  })
  assert.deepEqual(test.spawned.env, { FOO: 'bar' })
  assert.deepEqual(await run.result, {
    output: [{ type: 'text', text: 'final answer' }],
    stopReason: 'completed',
  })
  assert.deepEqual(onError, [])
  await run.dispose()
  await run.dispose()
  assert.ok(test.process.terminations >= 1)
})

test('dangerously-skip-permissions adds only the skip flag', async () => {
  const test = startWithLines([successLine], {
    permissionMode: 'dangerously-skip-permissions',
  })
  const run = await test.runPromise
  assert.deepEqual(test.spawned.argv, [
    '/resolved/agy',
    '--print=do the task',
    '--output-format',
    'stream-json',
    '--dangerously-skip-permissions',
  ])
  assert.deepEqual(await run.result, {
    output: [{ type: 'text', text: 'final answer' }],
    stopReason: 'completed',
  })
  await run.dispose()
})

test('a failed result status becomes a fixed safe diagnostic', async () => {
  const errors = []
  const test = startWithLines([
    {
      event: 'result',
      result: { status: 'ERROR', response: 'raw internal product detail' },
    },
  ], { onError: (error) => errors.push(error) })
  const run = await test.runPromise
  const result = await run.result
  assert.deepEqual(result, {
    output: [],
    diagnostic: 'Product subagent failure (product: Antigravity; stage: run; category: product-error; exit code: 0)',
    stopReason: 'error',
  })
  assert.equal(errors.length, 1)
  assert.ok(!String(result.diagnostic).includes('raw internal'))
  await run.dispose()
})

test('success without answer text is an invalid result', async () => {
  const test = startWithLines([
    { event: 'result', result: { status: 'SUCCESS', response: '' } },
  ])
  const run = await test.runPromise
  const result = await run.result
  assert.equal(result.stopReason, 'error')
  assert.equal(result.output.length, 0)
  assert.match(result.diagnostic, /stage: run; category: invalid-result/)
  await run.dispose()
})

test('a non-zero exit without a result event is a process failure', async () => {
  const test = startWithLines([], { exitCode: 2 })
  const run = await test.runPromise
  const result = await run.result
  assert.deepEqual(result, {
    output: [],
    diagnostic: 'Product subagent failure (product: Antigravity; stage: process; category: process; exit code: 2)',
    stopReason: 'error',
  })
  await run.dispose()
})

test('exit zero without a result event keeps the accumulated streamed text', async () => {
  const test = startWithLines([deltaLine('streamed '), deltaLine('answer')], { exitCode: 0 })
  const run = await test.runPromise
  assert.deepEqual(await run.result, {
    output: [{ type: 'text', text: 'streamed answer' }],
    stopReason: 'completed',
  })
  await run.dispose()
})

test('local cancellation resolves aborted and terminates the managed range', async () => {
  const controller = new AbortController()
  const test = startWithLines([], {
    signal: controller.signal,
    autoEndOnTerminate: true,
  })
  const run = await test.runPromise
  controller.abort()
  assert.deepEqual(await run.result, { output: [], stopReason: 'aborted' })
  assert.ok(test.process.terminations >= 1)
  await run.dispose()
})

test('spawn failures reject startup with a safe message and keep the cause internal', async () => {
  const errors = []
  const request = {
    prompt: [{ type: 'text', text: 'task' }],
    cwd: '/workspace',
    signal: new AbortController().signal,
  }
  await assert.rejects(
    startAntigravityRun(request, {
      cwd: '/workspace',
      permissionMode: 'default',
      env: {},
      disposeGraceMs: 3000,
      binary: 'agy',
      resolveExecutable: async () => '/resolved/agy',
      spawn: () => { throw new Error('spawn failed at C:\\private\\path') },
      onError: (error) => errors.push(error),
    }),
    (error) => {
      assert.match(error.message, /stage: startup; category: unknown/)
      assert.ok(!error.message.includes('C:\\private\\path'))
      assert.match(error.cause.message, /spawn failed/)
      return true
    },
  )
  assert.equal(errors.length, 1)
})

test('apply registers one provider with no optional start capabilities', () => {
  const registered = []
  const ctx = {
    subagents: {
      registerProvider(provider) {
        registered.push(provider)
        return () => {}
      },
    },
    subprocess: {
      spawn() { throw new Error('not used') },
      resolveExecutable: async () => '/resolved/agy',
    },
    logger: { warn() {} },
  }
  apply(ctx, {})
  assert.equal(registered.length, 1)
  const provider = registered[0]
  assert.equal(provider.name, 'antigravity')
  assert.equal(provider.inheritsParentContext, false)
  assert.deepEqual(provider.capabilities, {
    agentOptions: false,
    agentPreset: false,
    depthLimit: false,
  })
  assert.throws(() => apply(ctx, { disposeGraceMs: 0 }), /disposeGraceMs/)
  assert.throws(() => apply(ctx, { permissionMode: 'yolo' }), /unknown permissionMode/)
  assert.throws(() => apply(ctx, { providerName: '' }), /providerName/)
})

test('provider reads volatile config references at the start of every run', async () => {
  const registered = []
  const spawnSpecs = []
  const current = {
    model: 'gemini-helium-high',
    permissionMode: 'plan',
    env: { FIRST: 'one' },
    disposeGraceMs: 3000,
  }
  const ref = (key) => ({
    get: () => current[key],
  })
  const ctx = {
    subagents: {
      registerProvider(provider) {
        registered.push(provider)
        return () => {}
      },
    },
    subprocess: {
      resolveExecutable: async () => '/resolved/agy',
      spawn(spec) {
        spawnSpecs.push(spec)
        const process = createFakeProcess()
        setImmediate(() => {
          process.writeLine(successLine)
          process.end(0)
        })
        return process.handle
      },
    },
    logger: { warn() {} },
  }
  apply(ctx, {
    providerName: 'antigravity',
    model: ref('model'),
    permissionMode: ref('permissionMode'),
    env: ref('env'),
    disposeGraceMs: ref('disposeGraceMs'),
  })
  const provider = registered[0]
  const makeRequest = () => ({
    prompt: [{ type: 'text', text: 'do the task' }],
    cwd: process.cwd(),
    signal: new AbortController().signal,
  })

  const first = await provider.start(makeRequest())
  assert.deepEqual(await first.result, {
    output: [{ type: 'text', text: 'final answer' }],
    stopReason: 'completed',
  })
  await first.dispose()
  assert.deepEqual(spawnSpecs[0].argv.slice(1), [
    '--print=do the task',
    '--output-format',
    'stream-json',
    '--mode',
    'plan',
    '--model',
    'gemini-helium-high',
  ])
  assert.deepEqual(spawnSpecs[0].env, { FIRST: 'one' })

  current.model = 'gemini-4-hydrogen-high'
  current.permissionMode = 'default'
  current.env = { SECOND: 'two' }
  const second = await provider.start(makeRequest())
  assert.equal((await second.result).stopReason, 'completed')
  await second.dispose()
  assert.deepEqual(spawnSpecs[1].argv.slice(1), [
    '--print=do the task',
    '--output-format',
    'stream-json',
    '--model',
    'gemini-4-hydrogen-high',
  ])
  assert.deepEqual(spawnSpecs[1].env, { SECOND: 'two' })
})
