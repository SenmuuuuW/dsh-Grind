/**
 * 自动探测外部 Agent CLI 可用的模型列表与对应推理等级，减少用户手动填写出错。
 *
 * - Antigravity CLI (`agy`)：运行 `agy models` 解析 `<id>\t<name>`；ID 已含档位后缀时不再重复展示推理等级。
 * - Codex CLI (`codex`)：读取 `$CODEX_HOME/models_cache.json`（及 `config.toml`），零子进程开销直接拿到模型和 `supported_reasoning_levels`。
 * - OpenCode CLI (`opencode`)：运行 `opencode models --verbose` 解析 `provider/model`、显示名及每个模型的 `variants`。
 * - Claude Code CLI (`claude`)：结合 `~/.claude/settings.json` 中的自定义模型与 `claude --help` 列出的官方别名及 `--effort` 档位。
 */
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { EXTERNAL_EFFORTS } from '../../model/backend.js'
import type { BackendEffort, BackendModelCatalog, BackendModelInfo } from '../../model/backend.js'
import { resolveCommand } from './exec.js'

const QUERY_TIMEOUT_MS = 8000
const MAX_QUERY_BYTES = 2 * 1024 * 1024

const EFFORT_LABELS: Readonly<Record<string, string>> = {
  none: 'None',
  minimal: 'Minimal',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'XHigh',
  max: 'Max',
}

const toEfforts = (ids: readonly string[]): BackendEffort[] =>
  [...new Set(ids.map((id) => id.trim()).filter(Boolean))].map((id) => ({ id, name: EFFORT_LABELS[id.toLowerCase()] ?? id }))

const DEFAULT_EFFORTS: readonly BackendEffort[] = toEfforts(EXTERNAL_EFFORTS)

function runQuick(executable: string, args: readonly string[], timeoutMs = QUERY_TIMEOUT_MS): Promise<string | undefined> {
  return new Promise((resolve) => {
    const env: NodeJS.ProcessEnv = { ...process.env }
    delete env.CLAUDECODE
    const child = spawn(executable, [...args], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    let stdout = ''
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
    }, timeoutMs)
    timer.unref?.()
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => { if (stdout.length < MAX_QUERY_BYTES) stdout += chunk })
    child.once('error', () => done(undefined))
    child.once('close', (code) => done(code === 0 ? stdout : undefined))
  })
}

/* ----------------------------------------------------- Antigravity CLI */

const BAKED_EFFORT_ID = /-(?:none|minimal|low|medium|high|xhigh|max)$/i
const BAKED_EFFORT_NAME = /\((?:none|minimal|low|medium|high|xhigh|max)\)\s*$/i

export function parseAgyModels(stdout: string): BackendModelCatalog {
  const models: BackendModelInfo[] = []
  const seen = new Set<string>()
  for (const raw of stdout.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || !line.includes('\t')) continue
    const tab = line.indexOf('\t')
    const id = line.slice(0, tab).trim()
    const name = line.slice(tab + 1).trim()
    if (!id || !name || /\s/.test(id) || seen.has(id)) continue
    seen.add(id)
    const baked = BAKED_EFFORT_ID.test(id) || BAKED_EFFORT_NAME.test(name)
    models.push({ id, name, efforts: baked ? [] : DEFAULT_EFFORTS })
  }
  return { models, defaultEfforts: DEFAULT_EFFORTS }
}

export async function listAntigravityModels(customCommand?: string): Promise<BackendModelCatalog> {
  const exe = await resolveCommand(customCommand?.trim() || 'agy')
  if (!exe) return { models: [], defaultEfforts: DEFAULT_EFFORTS }
  const out = await runQuick(exe, ['models'])
  return out ? parseAgyModels(out) : { models: [], defaultEfforts: DEFAULT_EFFORTS }
}

/* ----------------------------------------------------------- Codex CLI */

export function parseCodexCache(rawJson: string, configToml?: string): BackendModelCatalog {
  const models: BackendModelInfo[] = []
  const seen = new Set<string>()
  const allEfforts = new Set<string>()

  try {
    const data = JSON.parse(rawJson) as { models?: Array<{ slug?: string; display_name?: string; visibility?: string; supported_reasoning_levels?: Array<string | { effort?: string }> }> }
    for (const item of data.models ?? []) {
      if (!item.slug || item.visibility === 'hide' || seen.has(item.slug)) continue
      seen.add(item.slug)
      const levelIds = (item.supported_reasoning_levels ?? [])
        .map((entry) => (typeof entry === 'string' ? entry : entry?.effort ?? ''))
        .filter(Boolean)
      for (const lvl of levelIds) allEfforts.add(lvl)
      models.push({
        id: item.slug,
        name: item.display_name?.trim() || item.slug,
        efforts: toEfforts(levelIds),
      })
    }
  } catch { /* ignore malformed cache */ }

  if (configToml) {
    const match = /^\s*model\s*=\s*["']([^"']+)["']/m.exec(configToml)
    const configured = match?.[1]?.trim()
    if (configured && !seen.has(configured)) {
      models.unshift({ id: configured, name: configured, efforts: allEfforts.size > 0 ? toEfforts([...allEfforts]) : DEFAULT_EFFORTS })
    }
  }

  return { models, defaultEfforts: allEfforts.size > 0 ? toEfforts([...allEfforts]) : DEFAULT_EFFORTS }
}

export async function listCodexModels(): Promise<BackendModelCatalog> {
  const codexHome = process.env.CODEX_HOME || join(homedir(), '.codex')
  const [cache, config] = await Promise.all([
    readFile(join(codexHome, 'models_cache.json'), 'utf8').catch(() => undefined),
    readFile(join(codexHome, 'config.toml'), 'utf8').catch(() => undefined),
  ])
  const customCatalogPath = config ? /^\s*model_catalog_json\s*=\s*["']([^"']+)["']/m.exec(config)?.[1]?.trim() : undefined
  const customCatalog = customCatalogPath ? await readFile(customCatalogPath, 'utf8').catch(() => undefined) : undefined
  if (!cache && !customCatalog && !config) return { models: [], defaultEfforts: DEFAULT_EFFORTS }
  const primary = parseCodexCache(cache ?? '{}', config)
  if (!customCatalog) return primary
  const extra = parseCodexCache(customCatalog)
  const seen = new Set(primary.models.map((m) => m.id))
  const merged = [...primary.models, ...extra.models.filter((m) => !seen.has(m.id))]
  return { models: merged, defaultEfforts: primary.defaultEfforts.length > 0 ? primary.defaultEfforts : extra.defaultEfforts }
}

/* -------------------------------------------------------- OpenCode CLI */

export function parseOpencodeVerbose(stdout: string): BackendModelCatalog {
  const models: BackendModelInfo[] = []
  const seen = new Set<string>()
  const allEfforts = new Set<string>()
  const lines = stdout.split(/\r?\n/)

  for (let i = 0; i < lines.length; i += 1) {
    const header = lines[i]!.trim()
    if (!header || header.startsWith('{') || header.startsWith('}') || !header.includes('/')) continue
    if (/\s/.test(header)) continue
    let jsonText = ''
    if (lines[i + 1]?.trim().startsWith('{')) {
      let depth = 0
      const buf: string[] = []
      for (let j = i + 1; j < lines.length; j += 1) {
        const line = lines[j]!
        buf.push(line)
        for (const ch of line) {
          if (ch === '{') depth += 1
          else if (ch === '}') depth -= 1
        }
        if (depth === 0) { i = j; break }
      }
      jsonText = buf.join('\n')
    }
    if (seen.has(header)) continue
    seen.add(header)
    const [group] = header.split('/', 1)
    let name = header
    let efforts: BackendEffort[] = []
    if (jsonText) {
      try {
        const meta = JSON.parse(jsonText) as { name?: string; variants?: Record<string, unknown> }
        if (typeof meta.name === 'string' && meta.name.trim()) name = meta.name.trim()
        if (meta.variants && typeof meta.variants === 'object') {
          const keys = Object.keys(meta.variants)
          for (const key of keys) allEfforts.add(key)
          efforts = toEfforts(keys)
        }
      } catch { /* fallback to id only */ }
    }
    models.push({ id: header, name, ...(group ? { group } : {}), efforts })
  }
  return { models, defaultEfforts: allEfforts.size > 0 ? toEfforts([...allEfforts]) : DEFAULT_EFFORTS }
}

export async function listOpencodeModels(customCommand?: string): Promise<BackendModelCatalog> {
  const exe = await resolveCommand(customCommand?.trim() || 'opencode')
  if (!exe) return { models: [], defaultEfforts: DEFAULT_EFFORTS }
  const out = await runQuick(exe, ['models', '--verbose']) ?? await runQuick(exe, ['models'])
  return out ? parseOpencodeVerbose(out) : { models: [], defaultEfforts: DEFAULT_EFFORTS }
}

/* ----------------------------------------------------- Claude Code CLI */

const CLAUDE_BUILTIN_ALIASES: readonly { readonly id: string; readonly name: string }[] = [
  { id: 'opus', name: 'Opus (alias)' },
  { id: 'sonnet', name: 'Sonnet (alias)' },
  { id: 'haiku', name: 'Haiku (alias)' },
]

export function parseClaudeCatalog(helpText?: string, settingsJson?: string): BackendModelCatalog {
  let effortIds: string[] = [...EXTERNAL_EFFORTS]
  if (helpText) {
    const match = /--effort\s+<[^>]+>[\s\S]{0,160}\(([a-z,\s|]+)\)/i.exec(helpText)
    const parsed = match?.[1]?.split(/[,|\s]+/).map((s) => s.trim()).filter(Boolean)
    if (parsed && parsed.length > 0) effortIds = parsed
  }
  const efforts = toEfforts(effortIds)
  const models: BackendModelInfo[] = []
  const seen = new Set<string>()
  const add = (id: string, name?: string): void => {
    const clean = id.trim()
    if (!clean || seen.has(clean)) return
    seen.add(clean)
    models.push({ id: clean, name: name?.trim() || clean, efforts })
  }

  if (settingsJson) {
    try {
      const cfg = JSON.parse(settingsJson) as {
        model?: string
        availableModels?: string[]
        modelPicker?: { options?: Array<{ model?: string; label?: string }> }
        env?: Record<string, string>
      }
      if (typeof cfg.model === 'string') add(cfg.model, `${cfg.model} (settings)`)
      for (const opt of cfg.modelPicker?.options ?? []) {
        if (typeof opt?.model === 'string') add(opt.model, typeof opt.label === 'string' && opt.label.trim() ? opt.label : opt.model)
      }
      for (const one of cfg.availableModels ?? []) {
        if (typeof one === 'string') add(one)
      }
      for (const key of ['ANTHROPIC_DEFAULT_OPUS_MODEL', 'ANTHROPIC_DEFAULT_SONNET_MODEL', 'ANTHROPIC_DEFAULT_HAIKU_MODEL']) {
        const val = cfg.env?.[key]
        if (typeof val === 'string') add(val)
      }
    } catch { /* ignore malformed settings */ }
  }

  // 从 --help 里提取官方示例别名（如 fable / opus / sonnet）
  if (helpText) {
    const aliasHint = /--model\s+<[^>]+>[\s\S]{0,220}e\.g\.[\s\S]{0,80}?([a-z0-9'`,\s]+)\)/i.exec(helpText)
    for (const token of aliasHint?.[1]?.match(/'([a-z0-9._-]+)'/g) ?? []) {
      const id = token.slice(1, -1)
      add(id, `${id.charAt(0).toUpperCase()}${id.slice(1)} (alias)`)
    }
  }
  for (const alias of CLAUDE_BUILTIN_ALIASES) add(alias.id, alias.name)

  return { models, defaultEfforts: efforts }
}

export async function listClaudeModels(customCommand?: string): Promise<BackendModelCatalog> {
  const exe = await resolveCommand(customCommand?.trim() || 'claude')
  const [helpText, settings] = await Promise.all([
    exe ? runQuick(exe, ['--help'], 4000) : Promise.resolve(undefined),
    readFile(join(homedir(), '.claude', 'settings.json'), 'utf8').catch(() => undefined),
  ])
  return parseClaudeCatalog(helpText, settings)
}
