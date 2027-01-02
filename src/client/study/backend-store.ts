/** 当前选用的底层 Agent 后端共享状态，供顶栏「模型」按钮与侧边栏「导师对话」同步。 */
import { useEffect, useSyncExternalStore } from 'react'

import type { BackendChoice, BackendId } from '../../model/backend.js'
import { request } from '../request.js'

export const DEFAULT_BACKEND: BackendChoice = { id: 'dsh' }

const BACKEND_LABELS: Readonly<Record<BackendId, string>> = {
  dsh: 'DSH', 'claude-code': 'Claude Code CLI', codex: 'Codex CLI', antigravity: 'Antigravity CLI', opencode: 'OpenCode CLI', custom: 'Custom CLI',
}

export function backendDisplayName(choice: BackendChoice): string {
  const base = choice.id === 'custom' && choice.command ? choice.command.split(/[\\/]/).pop() || BACKEND_LABELS.custom : BACKEND_LABELS[choice.id]
  return choice.model ? `${base} · ${choice.model}` : base
}

let current: BackendChoice = DEFAULT_BACKEND
let loaded = false
const listeners = new Set<() => void>()

export const getBackendChoice = (): BackendChoice => current

export function setBackendChoice(next: BackendChoice): void {
  current = next
  loaded = true
  for (const listener of [...listeners]) listener()
}

export function refreshBackendChoice(): Promise<void> {
  return request<{ current?: BackendChoice }>('/backend', undefined, 'study')
    .then((res) => { if (res.current) setBackendChoice(res.current); else loaded = true })
    .catch(() => { loaded = true })
}

export function useBackendChoice(): BackendChoice {
  useEffect(() => { if (!loaded) void refreshBackendChoice() }, [])
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    getBackendChoice,
    getBackendChoice,
  )
}

/** 测试用：重置前端缓存。 */
export function resetBackendStoreForTests(): void {
  current = DEFAULT_BACKEND
  loaded = false
  for (const listener of [...listeners]) listener()
}
