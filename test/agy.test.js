import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  MAX_PROMPT_CHARS,
  buildAgyArgs,
  isSuccessStatus,
  parseAgyModelsOutput,
  resolveBinary,
  translateAgyLine,
} from '../lib/agy.js'

async function withTempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-antigravity-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('buildAgyArgs puts the prompt behind --print= and adds only requested flags', () => {
  const minimal = buildAgyArgs({ prompt: '--not-a-flag\nsecond line', cwd: '/tmp' })
  assert.deepEqual(minimal, [
    '--print=--not-a-flag\nsecond line',
    '--output-format',
    'stream-json',
  ])

  const full = buildAgyArgs({
    prompt: 'do the task',
    cwd: '/tmp',
    conversationId: '11111111-2222-4333-8444-555555555555',
    mode: 'plan',
    model: 'gemini-2.5-pro',
    skipPermissions: true,
  })
  assert.deepEqual(full, [
    '--print=do the task',
    '--output-format',
    'stream-json',
    '--conversation',
    '11111111-2222-4333-8444-555555555555',
    '--mode',
    'plan',
    '--model',
    'gemini-2.5-pro',
    '--dangerously-skip-permissions',
  ])
})

test('translateAgyLine maps init, streamed text, tool activity and results', () => {
  assert.deepEqual(
    translateAgyLine('{"event":"init","conversation_id":"abc","init":{"cwd":"x"}}'),
    [{ type: 'init', conversationId: 'abc' }],
  )
  assert.deepEqual(
    translateAgyLine('{"event":"step_update","step_update":{"step_type":"agent_response","state":"ACTIVE","text_delta":"pon"}}'),
    [{ type: 'delta', text: 'pon' }],
  )
  assert.deepEqual(
    translateAgyLine('{"event":"step_update","step_update":{"step_type":"tool","state":"ACTIVE","tool_name":"run_command","tool_info":{"parameters":{"CommandLine":"Get-ChildItem  -File"}}}}'),
    [{ type: 'activity', tool: 'run_command', detail: 'Get-ChildItem -File' }],
  )
  assert.deepEqual(
    translateAgyLine('{"event":"step_update","step_update":{"step_type":"tool","state":"DONE","tool_name":"run_command"}}'),
    [{ type: 'activity', tool: '', detail: '' }],
  )
  assert.deepEqual(
    translateAgyLine('{"event":"result","result":{"conversation_id":"abc","status":"SUCCESS","response":"pong\\n","duration_seconds":2.2,"num_turns":1,"usage":{"total_tokens":123}}}'),
    [{
      type: 'result',
      status: 'SUCCESS',
      response: 'pong\n',
      conversationId: 'abc',
      durationSeconds: 2.2,
      totalTokens: 123,
      numTurns: 1,
    }],
  )
  assert.deepEqual(translateAgyLine('not json'), [])
  assert.deepEqual(translateAgyLine(''), [])
  assert.deepEqual(translateAgyLine('{"event":"something_new"}'), [])
})

test('resolveBinary prefers the env override and the per-user installer location', async (t) => {
  const dir = await withTempDir(t)
  assert.equal(resolveBinary({ DSH_ANTIGRAVITY_BIN: ' custom/agy ' }, 'win32'), 'custom/agy')
  assert.equal(resolveBinary({ DSH_ANTIGRAVITY_BIN: '', LOCALAPPDATA: dir }, 'win32'), 'agy')

  await mkdir(join(dir, 'agy', 'bin'), { recursive: true })
  await writeFile(join(dir, 'agy', 'bin', 'agy.exe'), 'stub')
  assert.equal(resolveBinary({ LOCALAPPDATA: dir }, 'win32'), join(dir, 'agy', 'bin', 'agy.exe'))

  assert.equal(resolveBinary({}, 'linux'), 'agy')
})

test('shared CLI helpers expose stable constants and statuses', () => {
  assert.equal(MAX_PROMPT_CHARS, 20_000)
  assert.equal(isSuccessStatus('SUCCESS'), true)
  assert.equal(isSuccessStatus('success'), true)
  assert.equal(isSuccessStatus('ERROR'), false)
  assert.equal(isSuccessStatus(undefined), false)
})

test('parseAgyModelsOutput keeps only tab-separated unique model rows', () => {
  assert.deepEqual(parseAgyModelsOutput([
    'Fetching available models...',
    'gemini-helium-high\tGemini Helium (High)',
    'gemini-helium-low\tGemini Helium (Low)',
    '',
    'gemini-helium-high\tDuplicate',
    'not a model row',
    'gemini-4-hydrogen-xhigh\tGemini Hydrogen (XHigh)',
  ].join('\r\n')), [
    { id: 'gemini-helium-high', label: 'Gemini Helium (High)' },
    { id: 'gemini-helium-low', label: 'Gemini Helium (Low)' },
    { id: 'gemini-4-hydrogen-xhigh', label: 'Gemini Hydrogen (XHigh)' },
  ])
  assert.deepEqual(parseAgyModelsOutput(''), [])
  assert.deepEqual(parseAgyModelsOutput(null), [])
})
