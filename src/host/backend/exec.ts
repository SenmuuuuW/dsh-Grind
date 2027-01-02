/** 外部 CLI 子进程发现、版本探测、安全执行（shell: false）与超时/中断清理。 */
import { spawn } from 'node:child_process'
import { access, constants, mkdir, mkdtemp, rename, writeFile } from 'node:fs/promises'
import { delimiter, dirname, isAbsolute, join } from 'node:path'

import type { DriverDetectResult, TurnInput } from './types.js'

const DETECT_TIMEOUT_MS = 2500
const KILL_GRACE_MS = 3000
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024

/** 在 PATH（或绝对路径）中查找可执行文件，兼容 macOS / Linux / Windows。 */
export async function resolveCommand(command: string, env: NodeJS.ProcessEnv = process.env): Promise<string | undefined> {
  const trimmed = command.trim()
  if (!trimmed) return undefined
  const check = async (file: string): Promise<string | undefined> => {
    try {
      await access(file, process.platform === 'win32' ? constants.F_OK : constants.X_OK)
      return file
    } catch {
      return undefined
    }
  }
  const exts = process.platform === 'win32' ? (env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM').split(';').filter(Boolean) : ['']
  if (isAbsolute(trimmed) || trimmed.includes('/') || trimmed.includes('\\')) {
    for (const ext of exts) {
      const hit = await check(ext && !trimmed.toLowerCase().endsWith(ext.toLowerCase()) ? trimmed + ext : trimmed)
      if (hit) return hit
    }
    return undefined
  }
  const pathEnv = env.PATH ?? env.Path ?? ''
  for (const dir of pathEnv.split(delimiter)) {
    if (!dir) continue
    for (const ext of exts) {
      const candidate = join(dir, ext && !trimmed.toLowerCase().endsWith(ext.toLowerCase()) ? trimmed + ext : trimmed)
      const hit = await check(candidate)
      if (hit) return hit
    }
  }
  return undefined
}

async function probeVersion(executable: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const child = spawn(executable, ['--version'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true })
    let out = ''
    let settled = false
    const done = (value: string | undefined): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL') } catch { /* ignore */ }
      done(undefined)
    }, DETECT_TIMEOUT_MS)
    timer.unref?.()
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => { if (out.length < 4096) out += chunk })
    child.once('error', () => done(undefined))
    child.once('close', (code) => {
      if (code !== 0) return done(undefined)
      const first = out.trim().split(/\r?\n/, 1)[0]?.trim()
      done(first ? first.slice(0, 80) : undefined)
    })
  })
}

export async function detectCli(defaultCommand: string, customCommand?: string, checkVersion = true): Promise<DriverDetectResult> {
  const target = customCommand?.trim() || defaultCommand
  const resolvedPath = await resolveCommand(target)
  if (!resolvedPath) return { available: false }
  const version = checkVersion ? await probeVersion(resolvedPath) : undefined
  return { available: true, resolvedPath, ...(version === undefined ? {} : { version }) }
}

export interface SpawnSpec {
  readonly command: string
  readonly args: readonly string[]
  readonly cwd: string
  readonly stdin: string
  readonly env?: Record<string, string | undefined> | undefined
  readonly signal: AbortSignal
  readonly onLine?: ((line: string) => void) | undefined
}

export function runSubprocess(spec: SpawnSpec): Promise<{ readonly stdout: string; readonly stderr: string; readonly code: number | null }> {
  return new Promise((resolve, reject) => {
    if (spec.signal.aborted) {
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
      return
    }
    const env: NodeJS.ProcessEnv = { ...process.env }
    // 防止在嵌套终端里启动 Claude Code 时被父会话环境变量拦截
    delete env.CLAUDECODE
    if (spec.env) {
      for (const [key, value] of Object.entries(spec.env)) {
        if (value === undefined) delete env[key]
        else env[key] = value
      }
    }
    const child = spawn(spec.command, [...spec.args], {
      cwd: spec.cwd,
      env,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })

    let stdout = ''
    let stderr = ''
    let lineBuf = ''
    let aborted = false
    let killTimer: ReturnType<typeof setTimeout> | undefined

    const onAbort = (): void => {
      aborted = true
      try { child.kill('SIGTERM') } catch { /* 进程已退 */ }
      killTimer = setTimeout(() => {
        try { child.kill('SIGKILL') } catch { /* 进程已退 */ }
      }, KILL_GRACE_MS)
      killTimer.unref?.()
    }
    spec.signal.addEventListener('abort', onAbort, { once: true })

    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      if (stdout.length < MAX_OUTPUT_BYTES) stdout += chunk
      if (!spec.onLine) return
      lineBuf += chunk
      let nl = lineBuf.indexOf('\n')
      while (nl >= 0) {
        const line = lineBuf.slice(0, nl).trim()
        lineBuf = lineBuf.slice(nl + 1)
        if (line) spec.onLine(line)
        nl = lineBuf.indexOf('\n')
      }
    })

    child.stderr?.setEncoding('utf8')
    child.stderr?.on('data', (chunk: string) => {
      if (stderr.length < MAX_OUTPUT_BYTES) stderr += chunk
    })

    child.once('error', (error) => {
      if (killTimer) clearTimeout(killTimer)
      spec.signal.removeEventListener('abort', onAbort)
      reject(error)
    })

    child.once('close', (code) => {
      if (killTimer) clearTimeout(killTimer)
      spec.signal.removeEventListener('abort', onAbort)
      const tail = lineBuf.trim()
      if (tail && spec.onLine) spec.onLine(tail)
      if (aborted || spec.signal.aborted) {
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
        return
      }
      resolve({ stdout, stderr, code })
    })

    child.stdin?.on('error', () => { /* 子进程提前退出时忽略 EPIPE */ })
    child.stdin?.end(spec.stdin)
  })
}

export function parseJsonLine(line: string): Record<string, unknown> | undefined {
  if (!line.startsWith('{')) return undefined
  try {
    const parsed = JSON.parse(line) as unknown
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : undefined
  } catch {
    return undefined
  }
}

export function formatTurnPrompt(input: TurnInput, includeSystem: boolean): string {
  const sections: string[] = []
  if (includeSystem && input.systemPrompt.trim()) {
    sections.push(`[System Instructions]\n${input.systemPrompt.trim()}`)
  }
  if (input.dynamicContext.trim()) {
    sections.push(input.dynamicContext.trim())
  }
  sections.push(`[Learner Message]\n${input.userText}`)
  return sections.join('\n\n')
}

export function failIfNonZero(driverName: string, code: number | null, stderr: string, stdout: string): void {
  if (code === 0) return
  const detail = (stderr.trim() || stdout.trim()).split(/\r?\n/).slice(-3).join(' ').slice(0, 300)
  throw new Error(`${driverName} exited with code ${String(code)}${detail ? `: ${detail}` : ''}`)
}

export async function writeJsonAtomic(file: string, value: unknown): Promise<void> {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  await writeFile(`${file}.part`, JSON.stringify(value), { mode: 0o600 })
  await rename(`${file}.part`, file)
}

export async function prepareTurnFiles(baseDir: string, mcpUrl: string, token: string, systemPrompt: string): Promise<{
  readonly tempDir: string
  readonly mcpConfigPath: string
  readonly systemPromptFile: string
}> {
  await mkdir(baseDir, { recursive: true, mode: 0o700 })
  const tempDir = await mkdtemp(join(baseDir, 'dsh-grind-agent-'))
  const mcpConfigPath = join(tempDir, 'mcp-config.json')
  const systemPromptFile = join(tempDir, 'system-prompt.txt')
  await Promise.all([
    writeFile(mcpConfigPath, JSON.stringify({
      mcpServers: { dsh_grind: { type: 'http', url: mcpUrl, headers: { Authorization: `Bearer ${token}` } } },
    }), { mode: 0o600 }),
    writeFile(systemPromptFile, systemPrompt, { mode: 0o600 }),
  ])
  return { tempDir, mcpConfigPath, systemPromptFile }
}
