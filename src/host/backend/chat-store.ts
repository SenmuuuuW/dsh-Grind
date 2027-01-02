/**
 * 外部 Agent 侧边栏对话记录：按课程 `sessionId` 持久化在 `~/.dsh/diagnostic-tutor/backend-chat/` 下，
 * 让学习者在右边「导师对话」里直接看到并延续当前外部 Agent 的上下文。
 */
import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'

import type { BackendChatEntry, BackendChatRole } from '../../model/backend.js'
import { writeJsonAtomic } from './exec.js'

const MAX_ENTRIES = 200

export class BackendChatStore {
  readonly #cache = new Map<string, BackendChatEntry[]>()
  readonly #dir: string
  #saving: Promise<void> = Promise.resolve()

  constructor(rootDir: string) {
    this.#dir = join(rootDir, 'backend-chat')
  }

  #file(sessionId: string): string {
    return join(this.#dir, `${sessionId.replace(/[^A-Za-z0-9._-]/g, '_')}.json`)
  }

  async load(sessionId: string): Promise<BackendChatEntry[]> {
    const cached = this.#cache.get(sessionId)
    if (cached) return cached
    let entries: BackendChatEntry[] = []
    try {
      const parsed = JSON.parse(await readFile(this.#file(sessionId), 'utf8')) as unknown
      if (Array.isArray(parsed)) entries = parsed as BackendChatEntry[]
    } catch { /* 还没有对话记录 */ }
    this.#cache.set(sessionId, entries)
    return entries
  }

  append(sessionId: string, entry: { readonly id?: string; readonly role: BackendChatRole; readonly text: string; readonly toolName?: string; readonly isError?: boolean }): BackendChatEntry {
    const item: BackendChatEntry = {
      id: entry.id ?? randomUUID(),
      role: entry.role,
      text: entry.text,
      ...(entry.toolName === undefined ? {} : { toolName: entry.toolName }),
      ...(entry.isError === undefined ? {} : { isError: entry.isError }),
      at: new Date().toISOString(),
    }
    const existing = this.#cache.get(sessionId)
    if (existing) {
      existing.push(item)
      if (existing.length > MAX_ENTRIES) existing.splice(0, existing.length - MAX_ENTRIES)
      this.#flush(sessionId, existing)
    } else {
      this.#saving = this.#saving.then(async () => {
        const list = await this.load(sessionId)
        list.push(item)
        if (list.length > MAX_ENTRIES) list.splice(0, list.length - MAX_ENTRIES)
        await this.#write(sessionId, list)
      }).catch(() => undefined)
    }
    return item
  }

  markToolResult(sessionId: string, callId: string, isError: boolean): void {
    const update = (list: BackendChatEntry[]): boolean => {
      const idx = list.findIndex((item) => item.id === callId)
      if (idx < 0) return false
      list[idx] = { ...list[idx]!, isError }
      return true
    }
    const list = this.#cache.get(sessionId)
    if (list) {
      if (update(list)) this.#flush(sessionId, list)
      return
    }
    this.#saving = this.#saving.then(async () => {
      const loaded = await this.load(sessionId)
      if (update(loaded)) await writeJsonAtomic(this.#file(sessionId), loaded.slice())
    }).catch(() => undefined)
  }

  forget(sessionId: string): void {
    this.#cache.delete(sessionId)
    this.#saving = this.#saving.then(() => rm(this.#file(sessionId), { force: true })).catch(() => undefined)
  }

  carry(from: string, to: string): void {
    this.#saving = this.#saving.then(async () => {
      const list = await this.load(from)
      if (list.length === 0) return
      const copy = list.slice()
      this.#cache.set(to, copy)
      this.#cache.delete(from)
      await this.#write(to, copy)
      await rm(this.#file(from), { force: true }).catch(() => undefined)
    }).catch(() => undefined)
  }

  async flush(): Promise<void> {
    await this.#saving
  }

  #flush(sessionId: string, list: BackendChatEntry[]): void {
    const snap = list.slice()
    this.#saving = this.#saving.then(() => writeJsonAtomic(this.#file(sessionId), snap)).catch(() => undefined)
  }

  async #write(sessionId: string, list: BackendChatEntry[]): Promise<void> {
    await writeJsonAtomic(this.#file(sessionId), list)
  }
}
