/**
 * 内置外部 Agent CLI 驱动：Claude Code CLI、Codex CLI、Antigravity CLI、OpenCode CLI，以及自定义命令驱动。
 *
 * 默认收紧 Coding Agent 的内置工具权限（如 Claude `--tools ""` + `--strict-mcp-config`、Codex `--sandbox read-only`、
 * Antigravity `--sandbox`、OpenCode 拒绝 bash/edit/write），仅允许调用 Grind 暴露的环回 MCP 教学工具。
 */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { BACKEND_NAMES } from '../../model/backend.js'
import type { BackendId } from '../../model/backend.js'
import { listAntigravityModels, listClaudeModels, listCodexModels, listOpencodeModels } from './catalog.js'
import { detectCli, failIfNonZero, formatTurnPrompt, parseJsonLine, runSubprocess } from './exec.js'
import type { AgentDriver, DriverDetectResult, TurnHooks, TurnInput, TurnResult } from './types.js'

/* ----------------------------------------------------- Claude Code CLI */

export const claudeCodeDriver: AgentDriver = {
  id: 'claude-code',
  name: BACKEND_NAMES['claude-code'],
  command: 'claude',
  supportsEffort: true,
  supportsResume: true,
  detect: (customCommand) => detectCli('claude', customCommand),
  listModels: (customCommand) => listClaudeModels(customCommand),
  async runTurn(input: TurnInput, hooks: TurnHooks): Promise<TurnResult> {
    const exe = input.choice.command?.trim() || 'claude'
    const args: string[] = [
      '--print',
      '--output-format', 'stream-json',
      '--verbose',
      '--tools', '',
      '--strict-mcp-config',
      '--mcp-config', hooks.mcpConfigPath,
      '--allowedTools', 'mcp__dsh_grind__*',
      '--disable-slash-commands',
    ]
    if (hooks.externalSessionId) {
      args.push('--resume', hooks.externalSessionId)
    } else if (input.systemPrompt.trim()) {
      args.push('--system-prompt-file', hooks.systemPromptFile)
    }
    if (input.choice.model) args.push('--model', input.choice.model)
    if (input.choice.effort) args.push('--effort', input.choice.effort)

    let sessionId = hooks.externalSessionId
    let text = ''
    const { stdout, stderr, code } = await runSubprocess({
      command: exe,
      args,
      cwd: input.cwd,
      stdin: formatTurnPrompt(input, false),
      signal: hooks.signal,
      onLine: (line) => {
        const obj = parseJsonLine(line)
        if (!obj) return
        if (typeof obj.session_id === 'string' && obj.session_id) {
          sessionId = obj.session_id
          hooks.onExternalSessionId(sessionId)
        }
        if (obj.type === 'result' && typeof obj.result === 'string') {
          text = obj.result
        }
      },
    })
    failIfNonZero(claudeCodeDriver.name, code, stderr, stdout)
    return { text: text || stdout.trim(), ...(sessionId === undefined ? {} : { externalSessionId: sessionId }) }
  },
}

/* ----------------------------------------------------------- Codex CLI */

export const codexDriver: AgentDriver = {
  id: 'codex',
  name: BACKEND_NAMES.codex,
  command: 'codex',
  supportsEffort: true,
  supportsResume: true,
  detect: (customCommand) => detectCli('codex', customCommand),
  listModels: () => listCodexModels(),
  async runTurn(input: TurnInput, hooks: TurnHooks): Promise<TurnResult> {
    const exe = input.choice.command?.trim() || 'codex'
    const mcpFlags = [
      '-c', `mcp_servers.dsh_grind.url=${JSON.stringify(hooks.mcpUrl)}`,
      '-c', 'mcp_servers.dsh_grind.bearer_token_env_var="DSH_GRIND_MCP_TOKEN"',
      ...(input.choice.effort ? ['-c', `model_reasoning_effort=${JSON.stringify(input.choice.effort)}`] : []),
    ]
    const args: string[] = hooks.externalSessionId
      ? ['exec', 'resume', hooks.externalSessionId, '--json', '--skip-git-repo-check', ...mcpFlags, ...(input.choice.model ? ['-m', input.choice.model] : []), '-']
      : ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'read-only', ...mcpFlags, ...(input.choice.model ? ['-m', input.choice.model] : []), '-']

    let threadId = hooks.externalSessionId
    const chunks: string[] = []
    const { stdout, stderr, code } = await runSubprocess({
      command: exe,
      args,
      cwd: input.cwd,
      stdin: formatTurnPrompt(input, !hooks.externalSessionId),
      env: { DSH_GRIND_MCP_TOKEN: hooks.mcpToken },
      signal: hooks.signal,
      onLine: (line) => {
        const obj = parseJsonLine(line)
        if (!obj) return
        if (obj.type === 'thread.started' && typeof obj.thread_id === 'string' && obj.thread_id) {
          threadId = obj.thread_id
          hooks.onExternalSessionId(threadId)
        }
        const item = obj.item as Record<string, unknown> | undefined
        if (obj.type === 'item.completed' && item?.type === 'agent_message' && typeof item.text === 'string') {
          chunks.push(item.text)
        }
      },
    })
    failIfNonZero(codexDriver.name, code, stderr, stdout)
    return { text: chunks.join('\n').trim() || stdout.trim(), ...(threadId === undefined ? {} : { externalSessionId: threadId }) }
  },
}

/* ----------------------------------------------------- Antigravity CLI */

export const antigravityDriver: AgentDriver = {
  id: 'antigravity',
  name: BACKEND_NAMES.antigravity,
  command: 'agy',
  supportsEffort: true,
  supportsResume: true,
  detect: (customCommand) => detectCli('agy', customCommand),
  listModels: (customCommand) => listAntigravityModels(customCommand),
  async runTurn(input: TurnInput, hooks: TurnHooks): Promise<TurnResult> {
    const exe = input.choice.command?.trim() || 'agy'
    const settingsPath = join(hooks.tempDir, 'agy-settings.json')
    await writeFile(settingsPath, JSON.stringify({
      mcpServers: {
        dsh_grind: {
          type: 'http',
          url: hooks.mcpUrl,
          headers: { Authorization: `Bearer ${hooks.mcpToken}` },
        },
      },
    }), { mode: 0o600 })

    const args: string[] = [
      '--print',
      '--output-format', 'stream-json',
      '--disable-slash-commands',
      '--sandbox',
      '--settings', settingsPath,
    ]
    if (hooks.externalSessionId) args.push('--resume', hooks.externalSessionId)
    if (input.choice.model) args.push('--model', input.choice.model)
    if (input.choice.effort) args.push('--effort', input.choice.effort)

    let conversationId = hooks.externalSessionId
    let text = ''
    const { stdout, stderr, code } = await runSubprocess({
      command: exe,
      args,
      cwd: input.cwd,
      stdin: formatTurnPrompt(input, !hooks.externalSessionId),
      signal: hooks.signal,
      onLine: (line) => {
        const obj = parseJsonLine(line)
        if (!obj) return
        const foundId = [obj.conversation_id, obj.conversationId, obj.session_id, obj.sessionId].find((v): v is string => typeof v === 'string' && v.length > 0)
        if (foundId) {
          conversationId = foundId
          hooks.onExternalSessionId(foundId)
        }
        if (typeof obj.result === 'string') text = obj.result
        else if (obj.type === 'text' && typeof obj.text === 'string') text += obj.text
      },
    })
    failIfNonZero(antigravityDriver.name, code, stderr, stdout)
    return { text: text || stdout.trim(), ...(conversationId === undefined ? {} : { externalSessionId: conversationId }) }
  },
}

/* -------------------------------------------------------- OpenCode CLI */

export const opencodeDriver: AgentDriver = {
  id: 'opencode',
  name: BACKEND_NAMES.opencode,
  command: 'opencode',
  supportsEffort: true,
  supportsResume: true,
  detect: (customCommand) => detectCli('opencode', customCommand),
  listModels: (customCommand) => listOpencodeModels(customCommand),
  async runTurn(input: TurnInput, hooks: TurnHooks): Promise<TurnResult> {
    const exe = input.choice.command?.trim() || 'opencode'
    const args: string[] = ['run', '--format', 'json', '--pure']
    if (hooks.externalSessionId) args.push('--session', hooks.externalSessionId)
    if (input.choice.model) args.push('--model', input.choice.model)
    if (input.choice.effort) args.push('--variant', input.choice.effort)

    const config = JSON.stringify({
      mcp: {
        dsh_grind: {
          type: 'remote',
          url: hooks.mcpUrl,
          headers: { Authorization: `Bearer ${hooks.mcpToken}` },
          enabled: true,
        },
      },
      permission: { bash: 'deny', edit: 'deny', write: 'deny' },
    })

    let sessionId = hooks.externalSessionId
    const chunks: string[] = []
    const { stdout, stderr, code } = await runSubprocess({
      command: exe,
      args,
      cwd: input.cwd,
      stdin: formatTurnPrompt(input, !hooks.externalSessionId),
      env: { OPENCODE_CONFIG_CONTENT: config },
      signal: hooks.signal,
      onLine: (line) => {
        const obj = parseJsonLine(line)
        if (!obj) return
        const foundId = [obj.sessionID, obj.session_id, obj.sessionId].find((v): v is string => typeof v === 'string' && v.length > 0)
        if (foundId) {
          sessionId = foundId
          hooks.onExternalSessionId(foundId)
        }
        const part = obj.part as Record<string, unknown> | undefined
        if (part?.type === 'text' && typeof part.text === 'string') chunks.push(part.text)
      },
    })
    failIfNonZero(opencodeDriver.name, code, stderr, stdout)
    return { text: chunks.join('\n').trim() || stdout.trim(), ...(sessionId === undefined ? {} : { externalSessionId: sessionId }) }
  },
}

/* ---------------------------------------------------------- Custom CLI */

export const customDriver: AgentDriver = {
  id: 'custom',
  name: BACKEND_NAMES.custom,
  command: '',
  supportsEffort: true,
  supportsResume: true,
  supportsCustomArgs: true,
  async detect(customCommand?: string): Promise<DriverDetectResult> {
    if (!customCommand?.trim()) return { available: false }
    // 自定义命令不一定支持 --version，只校验可执行文件是否存在
    return detectCli(customCommand.trim(), undefined, false)
  },
  async runTurn(input: TurnInput, hooks: TurnHooks): Promise<TurnResult> {
    const exe = input.choice.command?.trim()
    if (!exe) throw new Error('custom backend requires a command path')
    const vars: Record<string, string> = {
      mcp_url: hooks.mcpUrl,
      mcp_config: hooks.mcpConfigPath,
      system_file: hooks.systemPromptFile,
      session: hooks.externalSessionId ?? '',
      model: input.choice.model ?? '',
      effort: input.choice.effort ?? '',
    }
    const args = (input.choice.args ?? []).map((arg) => arg.replace(/\{(mcp_url|mcp_config|system_file|session|model|effort)\}/g, (_, key: string) => vars[key] ?? ''))
    let sessionId = hooks.externalSessionId
    const { stdout, stderr, code } = await runSubprocess({
      command: exe,
      args,
      cwd: input.cwd,
      stdin: formatTurnPrompt(input, !hooks.externalSessionId),
      env: {
        DSH_GRIND_MCP_URL: hooks.mcpUrl,
        DSH_GRIND_MCP_TOKEN: hooks.mcpToken,
        DSH_GRIND_MCP_CONFIG: hooks.mcpConfigPath,
        DSH_GRIND_SYSTEM_PROMPT_FILE: hooks.systemPromptFile,
        DSH_GRIND_SESSION_ID: hooks.externalSessionId ?? '',
        ...(input.choice.model ? { DSH_GRIND_MODEL: input.choice.model } : {}),
        ...(input.choice.effort ? { DSH_GRIND_EFFORT: input.choice.effort } : {}),
      },
      signal: hooks.signal,
      onLine: (line) => {
        const obj = parseJsonLine(line)
        const foundId = obj && [obj.session_id, obj.sessionId, obj.thread_id, obj.conversation_id].find((v): v is string => typeof v === 'string' && v.length > 0)
        if (foundId) {
          sessionId = foundId
          hooks.onExternalSessionId(foundId)
        }
      },
    })
    failIfNonZero(exe, code, stderr, stdout)
    return { text: stdout.trim(), ...(sessionId === undefined ? {} : { externalSessionId: sessionId }) }
  },
}

export const BUILTIN_DRIVERS: ReadonlyMap<Exclude<BackendId, 'dsh'>, AgentDriver> = new Map([
  [claudeCodeDriver.id, claudeCodeDriver],
  [codexDriver.id, codexDriver],
  [antigravityDriver.id, antigravityDriver],
  [opencodeDriver.id, opencodeDriver],
  [customDriver.id, customDriver],
])
