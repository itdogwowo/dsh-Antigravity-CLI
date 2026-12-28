import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { resolveBinary } from '../lib/cli.js'
import { initialProbeHistory } from '../lib/initial.js'
import { parseAccountProbeOutput } from '../lib/parsers.js'
import { createConsoleService } from '../lib/service.js'

const ACCOUNT_OK = {
  ok: true,
  currentBalance: 50,
  consumptionRateHourly: 0,
  assignmentsCount: 0,
  eligibleGpus: ['G4', 'A100', 'L4', 'T4'],
  ineligibleGpus: ['H100'],
  eligibleTpus: ['V6E1', 'V5E1'],
  ineligibleTpus: [],
}

function result(stdout = '', extra = {}) {
  return { ok: true, exitCode: 0, stdout, stderr: '', reason: null, ...extra }
}

function failure(reason = 'exit', extra = {}) {
  return { ok: false, exitCode: reason === 'timeout' || reason === 'missing' ? null : 1, stdout: '', stderr: '', reason, ...extra }
}

function createExec(overrides = {}) {
  const calls = []
  const pick = (name, fallback) => {
    const value = overrides[name]
    if (typeof value === 'function') return value()
    return value === undefined ? fallback : value
  }

  async function exec(command, args, options) {
    calls.push({ command, args: [...args], options })
    if (args.some((arg) => arg.endsWith('colab_account.py'))) {
      return pick('account', result(JSON.stringify(ACCOUNT_OK)))
    }
    if (command === 'colab') {
      const joined = args.join(' ')
      if (joined === 'sessions') return pick('sessions', result('[colab] No active sessions found on server.'))
      if (joined === 'usage') {
        return pick('usage', result('Current balance: 50.00 compute units\nUsage rate: 0.00/hr\nActive assignments: 0'))
      }
      if (args[0] === 'new') return pick('new', result('Session created'))
      if (args[0] === 'status') {
        return pick('status', result('[dsh-t4-test1234] endpoint-1 | Hardware: T4 | Shape: Standard | Variant: GPU | Status: IDLE'))
      }
      if (args[0] === 'exec') {
        return pick('exec', result('COLAB_CONSOLE_GPU={"name":"Tesla T4","vramMiB":15360}'))
      }
      if (args[0] === 'stop') return pick('stop', result('Session terminated'))
    }
    if (command === 'agy') {
      const joined = args.join(' ')
      if (joined === '--version') return pick('agyVersion', result('Version: 1.6.4'))
      if (joined === 'login --status') return pick('agyLogin', result('signed in'))
      if (joined === 'usage --json') {
        return pick('agyUsage', result(JSON.stringify({ status: 'SUCCESS', command: { data: { groups: [] } } })))
      }
      if (joined === 'models') return pick('agyModels', result('model-a\tModel A'))
    }
    return failure('spawn')
  }

  return { exec, calls }
}

function createService(t, overrides = {}, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-colab-console-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const { exec, calls } = createExec(overrides)
  const service = createConsoleService({
    exec,
    env: {},
    platform: 'linux',
    exists: () => false,
    dataFile: join(directory, 'state.json'),
    makeSessionName: () => 'dsh-t4-test1234',
    ...options,
  })
  return { service, calls, directory }
}

test('account probe parser keeps only allowlisted accelerator fields', () => {
  const parsed = parseAccountProbeOutput(JSON.stringify({
    ...ACCOUNT_OK,
    eligibleGpus: [' t4 ', 'T4', 'bad code!', 42, 'A'.repeat(80)],
    ineligibleGpus: ['h100'],
    token: 'SECRET_TOKEN',
    email: 'private@example.com',
  }))
  assert.equal(parsed.balanceCU, 50)
  assert.equal(parsed.usageRatePerHourCU, 0)
  assert.equal(parsed.activeAssignments, 0)
  assert.deepEqual(parsed.plan.eligibleGpus, ['T4'])
  assert.deepEqual(parsed.plan.ineligibleGpus, ['H100'])
  assert.deepEqual(parsed.plan.eligibleTpus, ['V6E1', 'V5E1'])
  assert.ok(!JSON.stringify(parsed).includes('SECRET_TOKEN'))
  assert.ok(!JSON.stringify(parsed).includes('example.com'))
  assert.throws(() => parseAccountProbeOutput('not json'))
  assert.throws(() => parseAccountProbeOutput(JSON.stringify({ ok: false, reason: 'missing' })))
  assert.throws(() => parseAccountProbeOutput(JSON.stringify({
    ok: true,
    currentBalance: 1,
    consumptionRateHourly: 0,
  })))
  const partial = parseAccountProbeOutput(JSON.stringify({
    ok: true,
    currentBalance: 1,
    consumptionRateHourly: 0,
    eligibleGpus: ['T4'],
  }))
  assert.deepEqual(partial.plan.eligibleGpus, ['T4'])
  assert.equal(partial.plan.ineligibleGpus, null)
  assert.equal(partial.plan.eligibleTpus, null)
  assert.equal(partial.plan.ineligibleTpus, null)
})

test('python helper resolution supports environment override', () => {
  assert.equal(resolveBinary('python', { env: { DSH_COLAB_PYTHON: ' custom/python ' }, platform: 'win32' }), 'custom/python')
  assert.equal(resolveBinary('python', { env: {}, platform: 'win32' }), 'python')
  assert.equal(resolveBinary('python', { env: {}, platform: 'linux' }), 'python3')
})

test('snapshot reads live balance and plan eligibility without leaking helper extras', async (t) => {
  const account = result(JSON.stringify({
    ...ACCOUNT_OK,
    token: 'SECRET_TOKEN',
    email: 'private@example.com',
  }))
  const { service, calls } = createService(t, { account }, { now: () => 1000 })
  const snapshot = await service.snapshot()

  assert.equal(snapshot.colab.balanceCU, 50)
  assert.equal(snapshot.colab.balanceSource, 'live')
  assert.equal(snapshot.colab.sessionsSource, 'live')
  assert.equal(snapshot.colab.cliAvailable, true)
  assert.equal(snapshot.colab.plan.source, 'live')
  assert.equal(snapshot.colab.plan.checkedAt, 1000)
  assert.equal(snapshot.colab.plan.error, null)
  assert.deepEqual(snapshot.colab.plan.eligibleGpus, ['G4', 'A100', 'L4', 'T4'])
  assert.deepEqual(snapshot.colab.plan.ineligibleGpus, ['H100'])
  assert.deepEqual(snapshot.colab.plan.eligibleTpus, ['V6E1', 'V5E1'])
  assert.deepEqual(snapshot.colab.plan.ineligibleTpus, [])
  const serialized = JSON.stringify(snapshot)
  assert.ok(!serialized.includes('SECRET_TOKEN'))
  assert.ok(!serialized.includes('private@example.com'))
  assert.ok(calls.some((call) => call.args.some((arg) => arg.endsWith('colab_account.py'))))
  assert.ok(!calls.some((call) => call.command === 'colab' && call.args.join(' ') === 'usage'))
})

test('snapshot falls back to colab usage when the account helper is unavailable', async (t) => {
  const account = result(JSON.stringify({ ok: false, reason: 'missing' }))
  const { service, calls } = createService(t, { account }, { now: () => 2000 })
  const snapshot = await service.snapshot()

  assert.equal(snapshot.colab.balanceCU, 50)
  assert.equal(snapshot.colab.balanceSource, 'live')
  assert.equal(snapshot.colab.plan.source, 'unavailable')
  assert.equal(snapshot.colab.plan.error.code, 'plan-unavailable')
  assert.equal(snapshot.colab.plan.checkedAt, null)
  assert.equal(snapshot.colab.plan.eligibleGpus, null)
  assert.ok(calls.some((call) => call.command === 'colab' && call.args.join(' ') === 'usage'))
})

test('snapshot keeps the last known plan as stale after a later read failure', async (t) => {
  let clock = 1000
  let fail = false
  const { service } = createService(t, {
    account: () => fail ? failure('spawn') : result(JSON.stringify(ACCOUNT_OK)),
    usage: () => failure('timeout'),
  }, { now: () => clock })

  const live = await service.snapshot()
  assert.equal(live.colab.plan.source, 'live')
  assert.equal(live.colab.plan.checkedAt, 1000)

  clock = 2000
  fail = true
  const stale = await service.snapshot()
  assert.equal(stale.colab.balanceSource, 'stale')
  assert.equal(stale.colab.balanceCU, 50)
  assert.equal(stale.colab.plan.source, 'stale')
  assert.equal(stale.colab.plan.checkedAt, 1000)
  assert.equal(stale.colab.plan.error.code, 'plan-unavailable')
  assert.deepEqual(stale.colab.plan.eligibleGpus, ACCOUNT_OK.eligibleGpus)
  assert.deepEqual(stale.colab.plan.ineligibleGpus, ACCOUNT_OK.ineligibleGpus)
})

test('T4 quick probe updates only the T4 row and keeps eligibility separate', async (t) => {
  const { service, calls, directory } = createService(t, {}, { now: () => 4000 })
  const outcome = await service.probeT4()

  assert.equal(outcome.ok, true)
  assert.equal(outcome.probe.entry.accelerator, 'T4')
  assert.equal(outcome.probe.entry.status, 'available')
  assert.equal(outcome.probe.entry.hardware, 'Tesla T4')
  assert.equal(outcome.probe.entry.vramMiB, 15360)
  assert.equal(outcome.probe.entry.checkedAt, 4000)

  const initial = initialProbeHistory()
  for (const row of outcome.snapshot.probe.history) {
    if (row.accelerator === 'T4') {
      assert.equal(row.checkedAt, 4000)
      assert.equal(row.hardware, 'Tesla T4')
    } else {
      assert.deepEqual(row, initial.find((entry) => entry.accelerator === row.accelerator))
    }
  }
  assert.equal(outcome.snapshot.colab.plan.source, 'live')
  assert.deepEqual(outcome.snapshot.colab.plan.eligibleGpus, ACCOUNT_OK.eligibleGpus)
  assert.deepEqual(outcome.snapshot.colab.plan.ineligibleGpus, ACCOUNT_OK.ineligibleGpus)

  const saved = JSON.parse(readFileSync(join(directory, 'state.json'), 'utf8'))
  for (const row of saved.probeHistory) {
    if (row.accelerator !== 'T4') {
      assert.deepEqual(row, initial.find((entry) => entry.accelerator === row.accelerator))
    }
  }
  assert.ok(calls.some((call) => call.command === 'colab'
    && call.args[0] === 'new'
    && call.args.includes('--gpu')
    && call.args.includes('T4')))
})

test('T4 HTTP 503 is recorded on the T4 row without touching other rows', async (t) => {
  const { service } = createService(t, {
    new: failure('exit', { stderr: 'Backend returned HTTP 503 while allocating T4.' }),
  }, { now: () => 5000 })
  const outcome = await service.probeT4()

  assert.equal(outcome.ok, false)
  assert.equal(outcome.error.code, 'probe-http')
  assert.equal(outcome.probe.entry.status, 'http-error')
  assert.equal(outcome.probe.entry.httpStatus, 503)
  assert.equal(outcome.probe.entry.detailCode, 'backend-503')
  assert.equal(outcome.probe.entry.checkedAt, 5000)
  const initial = initialProbeHistory()
  for (const row of outcome.snapshot.probe.history) {
    if (row.accelerator !== 'T4') {
      assert.deepEqual(row, initial.find((entry) => entry.accelerator === row.accelerator))
    }
  }
  assert.equal(outcome.snapshot.colab.plan.source, 'live')
})
