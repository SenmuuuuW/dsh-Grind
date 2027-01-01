/**
 * 解析系统 pnpm 的真实可执行路径，避免在 `env -i HOME=...` 隔离环境中
 * 因 Volta / Corepack / fnm 等 shim 找不到原 HOME 配置而报错。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

function defaultVoltaWhich() {
  try {
    return execFileSync('volta', ['which', 'pnpm'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

function readHead(filePath) {
  try {
    return readFileSync(filePath, 'utf8').slice(0, 512)
  } catch {
    return ''
  }
}

function isJsEntry(filePath, head) {
  const ext = extname(filePath).toLowerCase()
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') return true
  return /^#!.*\bnode\b/m.test(head.split('\n', 1)[0] ?? '')
}

function isCorepack(filePath, head) {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase()
  if (normalized.includes('/corepack/')) return true
  return /\bcorepack\b/.test(head)
}

function isVoltaShim(filePath) {
  const base = basename(filePath).toLowerCase()
  return base === 'volta-shim' || base === 'volta-shim.exe'
}

/**
 * 解析系统 pnpm 候选路径，返回隔离环境中可直接执行的真实目标与运行方式。
 *
 * @param {string} candidate
 * @param {{
 *   env?: NodeJS.ProcessEnv
 *   home?: string
 *   realpath?: (p: string) => string
 *   exists?: (p: string) => boolean
 *   readHead?: (p: string) => string
 *   voltaWhich?: () => string
 * }} [opts]
 * @returns {{ path: string, useNode: boolean, corepackHome?: string }}
 */
export function resolvePnpm(candidate, opts = {}) {
  const env = opts.env ?? process.env
  const home = opts.home ?? env.HOME ?? homedir()
  const realpath = opts.realpath ?? ((p) => realpathSync(p))
  const exists = opts.exists ?? existsSync
  const headOf = opts.readHead ?? readHead
  const voltaWhich = opts.voltaWhich ?? defaultVoltaWhich

  let target = candidate
  const firstReal = safeRealpath(target, realpath)
  if (isVoltaShim(firstReal)) {
    const resolved = voltaWhich()
    if (resolved && exists(resolved)) target = resolved
  }

  const finalPath = safeRealpath(target, realpath)
  const head = headOf(finalPath)
  const useNode = isJsEntry(finalPath, head)
  const corepack = isCorepack(finalPath, head)
  const corepackHome = corepack ? (env.COREPACK_HOME || join(home, '.cache', 'node', 'corepack')) : undefined
  return { path: finalPath, useNode, ...(corepackHome ? { corepackHome } : {}) }
}

function safeRealpath(filePath, fn) {
  try {
    return fn(filePath)
  } catch {
    return filePath
  }
}

function shQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

/**
 * 生成隔离环境 `bin/pnpm` 包装脚本内容。
 *
 * @param {string} nodePath
 * @param {{ path: string, useNode: boolean, corepackHome?: string }} resolved
 * @returns {string}
 */
export function formatPnpmWrapper(nodePath, resolved) {
  // `exec 变量=值 命令` 在 sh 里会把「变量=值」当成命令名，所以单独一行 export
  const env = resolved.corepackHome ? `export COREPACK_HOME=${shQuote(resolved.corepackHome)}\n` : ''
  const cmd = resolved.useNode
    ? `${shQuote(nodePath)} ${shQuote(resolved.path)}`
    : shQuote(resolved.path)
  return `#!/bin/sh\n${env}exec ${cmd} "$@"\n`
}

// 路径里有空格、中文或软链接时，直接拼 file:// 会对不上，脚本就什么也不写、也不报错
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [nodePath, candidate] = process.argv.slice(2)
  if (!nodePath || !candidate) {
    process.stderr.write('Usage: resolve-pnpm.mjs <nodePath> <pnpmPath>\n')
    process.exit(2)
  }
  process.stdout.write(formatPnpmWrapper(nodePath, resolvePnpm(candidate)))
}
