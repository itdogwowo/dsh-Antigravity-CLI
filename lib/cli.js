/**
 * Small, bounded process runner and local CLI discovery for the console.
 *
 * The plugin invokes only the user's already-installed `colab` and `agy` CLIs;
 * it never reads credential stores, OAuth tokens or environment files. Commands
 * take argument arrays (no shell), output is capped, and every call has a
 * timeout with a best-effort process-tree termination on Windows.
 */

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, posix } from 'node:path'

/** Maximum bytes kept from either output stream. */
const OUTPUT_LIMIT_BYTES = 128 * 1024

function nonEmpty(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : ''
}

/**
 * Resolve the executable to invoke.
 *
 * Overrides: DSH_COLAB_BIN, DSH_ANTIGRAVITY_BIN and DSH_COLAB_PYTHON.
 * Otherwise the known per-user install locations are checked, then the bare
 * command name (PATH).
 * @param {'colab'|'agy'|'python'} kind
 * @param {{ env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform, exists?: (path: string) => boolean }} [options]
 * @returns {string}
 */
export function resolveBinary(kind, options = {}) {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const exists = options.exists ?? existsSync

  if (kind === 'colab') {
    const override = nonEmpty(env.DSH_COLAB_BIN)
    if (override !== '') return override
    if (platform === 'win32') {
      const appData = nonEmpty(env.APPDATA)
      if (appData !== '') {
        const candidate = join(appData, 'Python', 'Python314', 'Scripts', 'colab.exe')
        if (exists(candidate)) return candidate
      }
    }
    return 'colab'
  }

  if (kind === 'agy') {
    const override = nonEmpty(env.DSH_ANTIGRAVITY_BIN)
    if (override !== '') return override
    if (platform === 'win32') {
      const localAppData = nonEmpty(env.LOCALAPPDATA)
      if (localAppData !== '') {
        const candidate = join(localAppData, 'agy', 'bin', 'agy.exe')
        if (exists(candidate)) return candidate
      }
      const profile = nonEmpty(env.USERPROFILE)
      if (profile !== '') {
        const candidate = join(profile, '.local', 'bin', 'agy.exe')
        if (exists(candidate)) return candidate
      }
    } else {
      const home = nonEmpty(env.HOME)
      if (home !== '') {
        const candidate = posix.join(home, '.local', 'bin', 'agy')
        if (exists(candidate)) return candidate
      }
    }
    return 'agy'
  }

  if (kind === 'python') {
    const override = nonEmpty(env.DSH_COLAB_PYTHON)
    if (override !== '') return override
    return platform === 'win32' ? 'python' : 'python3'
  }

  throw new Error(`unknown CLI kind: ${String(kind)}`)
}

function killProcessTree(child) {
  if (child === null || child === undefined) return
  if (process.platform === 'win32' && typeof child.pid === 'number') {
    // A setuptools console-script launcher can own a Python child process.
    // Kill the whole tree so a timed-out probe does not linger locally.
    try {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      })
      killer.on('error', () => {})
      if (typeof killer.unref === 'function') killer.unref()
    } catch {
      // Fall through to the direct child kill below.
    }
  }
  try {
    child.kill('SIGKILL')
  } catch {
    // The process may already have exited.
  }
}

/**
 * Run one command without a shell and collect bounded output.
 * @param {string} command
 * @param {string[]} args
 * @param {{ timeoutMs?: number, input?: string | null, env?: NodeJS.ProcessEnv, spawnImpl?: typeof spawn }} [options]
 * @returns {Promise<{ ok: boolean, exitCode: number | null, stdout: string, stderr: string, reason: 'exit' | 'missing' | 'timeout' | 'spawn' | 'output-limit' | null }>}
 */
export function runProcess(command, args, options = {}) {
  const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
    ? Math.floor(options.timeoutMs)
    : 15000
  const env = options.env ?? process.env
  const spawnImpl = options.spawnImpl ?? spawn
  const input = options.input ?? null

  return new Promise((resolve) => {
    let child = null
    let settled = false
    const stdoutChunks = []
    const stderrChunks = []
    let stdoutBytes = 0
    let stderrBytes = 0

    const decode = (chunks) => Buffer.concat(chunks).toString('utf8')

    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(result)
    }

    const timer = setTimeout(() => {
      killProcessTree(child)
      finish({
        ok: false,
        exitCode: null,
        stdout: decode(stdoutChunks),
        stderr: decode(stderrChunks),
        reason: 'timeout',
      })
    }, timeoutMs)
    if (typeof timer.unref === 'function') timer.unref()

    try {
      child = spawnImpl(command, args, {
        env,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    } catch {
      finish({ ok: false, exitCode: null, stdout: '', stderr: '', reason: 'spawn' })
      return
    }

    child.on('error', (error) => {
      const missing = error !== null && typeof error === 'object' && error.code === 'ENOENT'
      finish({
        ok: false,
        exitCode: null,
        stdout: decode(stdoutChunks),
        stderr: decode(stderrChunks),
        reason: missing ? 'missing' : 'spawn',
      })
    })

    child.stdout?.on('data', (chunk) => {
      if (settled) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      stdoutBytes += buffer.length
      if (stdoutBytes > OUTPUT_LIMIT_BYTES) {
        killProcessTree(child)
        finish({
          ok: false,
          exitCode: null,
          stdout: decode(stdoutChunks),
          stderr: decode(stderrChunks),
          reason: 'output-limit',
        })
        return
      }
      stdoutChunks.push(buffer)
    })

    child.stderr?.on('data', (chunk) => {
      if (settled) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      stderrBytes += buffer.length
      if (stderrBytes > OUTPUT_LIMIT_BYTES) {
        killProcessTree(child)
        finish({
          ok: false,
          exitCode: null,
          stdout: decode(stdoutChunks),
          stderr: decode(stderrChunks),
          reason: 'output-limit',
        })
        return
      }
      stderrChunks.push(buffer)
    })

    child.on('close', (code) => {
      if (settled) return
      finish({
        ok: code === 0,
        exitCode: typeof code === 'number' ? code : null,
        stdout: decode(stdoutChunks),
        stderr: decode(stderrChunks),
        reason: code === 0 ? null : 'exit',
      })
    })

    if (child.stdin !== null && child.stdin !== undefined) {
      child.stdin.on('error', () => {})
      try {
        child.stdin.end(input === null || input === undefined ? '' : String(input))
      } catch {
        // The child may have exited before reading stdin; the close event owns the result.
      }
    }
  })
}
