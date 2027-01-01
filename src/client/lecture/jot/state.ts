/** 白板笔记的状态：手里拿着什么、写过哪些、怎么撤销，写完攒一小会儿存一次。 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { withJots } from '../../../model/lecture/jots-limits.js'
import type { JotColor } from '../../../model/lecture/jots-limits.js'
import type { Jot, TextJot } from '../../../model/lecture/jots.js'
import { ApiError } from '../../request.js'
import type { LectureApi } from '../api.js'

export const TOOLS = ['hand', 'pen', 'mark', 'erase', 'text'] as const
export type Tool = (typeof TOOLS)[number]
/** 每样笔有哪几种颜色，第一个是一开始的。 */
export const PAINTS: Readonly<Partial<Record<Tool, readonly JotColor[]>>> = {
  pen: ['blue', 'red', 'green', 'ink'], mark: ['amber', 'green', 'blue', 'red'], text: ['blue', 'red', 'green', 'ink'],
}
/** 上回拿的笔和颜色，关掉再打开还是它。 */
const last: { tool: Tool; colors: Partial<Record<Tool, JotColor>> } = { tool: 'pen', colors: {} }

/** 停笔这么久才存，连着写几笔只存一次；没存上隔一会儿再试。 */
const SAVE_MS = 500
const RETRY_MS = 5000
/** 一次最多送这么长，宿主收得下。 */
const POST_MOST = 40_000
/** 停笔这么久，白板才接着跟着讲课走，免得正写着纸就动了。 */
export const REST_MS = 4000

export interface Jots {
  /** 拿写在板上的去问导师。没有导师在的地方不给。 */
  readonly ask?: (() => void) | undefined
  readonly list: readonly Jot[]
  /** 写在这样板书旁边的。 */
  readonly near: (at: string) => readonly Jot[]
  /** 能写。只能看的（以前那一遍）没有工具。 */
  readonly can: boolean
  readonly on: boolean
  readonly tool: Tool
  readonly color: JotColor
  readonly unsaved: boolean
  readonly undoable: boolean
  /** 正在打的那段字。 */
  readonly draft: TextJot | null
  readonly open: () => void
  readonly close: () => void
  readonly pick: (tool: Tool) => void
  readonly dye: (color: JotColor) => void
  readonly change: (put: readonly Jot[], drop?: readonly string[]) => void
  readonly undo: () => void
  readonly type: (draft: TextJot | null) => void
  /** 手刚动过，或者正在打字。 */
  readonly busy: () => boolean
  readonly touch: () => void
  /** 导出前等笔记存好。等待期间撤销到一笔不剩就不导出。 */
  readonly flush: () => Promise<void>
}
const NONE: readonly Jot[] = []
export const newId = (): string => `j${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export function useJots(api: LectureApi['jots'], can: boolean): Jots {
  const [list, setList] = useState<readonly Jot[]>([])
  const [on, setOn] = useState(false)
  const [tool, setTool] = useState<Tool>(last.tool)
  const [colors, setColors] = useState(last.colors)
  const [draft, setDraft] = useState<TextJot | null>(null)
  const [unsaved, setUnsaved] = useState(false)
  const now = useRef(list)
  /** 撤销要用的：每一步反过来做是什么。 */
  const back = useRef<{ put: readonly Jot[]; drop: readonly string[] }[]>([])
  const [steps, setSteps] = useState(0)
  const touched = useRef(0)
  const typing = useRef(false)
  typing.current = draft !== null

  // 每堂课有自己的队列。上一堂课的保存回包不能带走这堂课的笔记。
  const waiting = useMemo(() => ({ put: new Map<string, Jot>(), drop: new Set<string>(), refused: new Set<string>() }), [api])
  const saver = useMemo(() => {
    const { put, drop, refused } = waiting
    let timer: ReturnType<typeof setTimeout> | undefined
    let sending: Promise<void> | undefined
    let active = true
    /** 宿主说这一批里有不对的：下面几次一条一条送，只留下那一条，不连累别的。 */
    let singly = 0
    const later = (ms: number): void => { clearTimeout(timer); timer = setTimeout(autosave, ms) }
    const send = async (): Promise<void> => {
      if (!api?.save) return
      const [some, gone]: [Jot[], string[]] = [[], [...drop]]
      let long = 0
      for (const jot of put.values()) { long += JSON.stringify(jot).length; if (some.length >= (singly > 0 ? 1 : 100) || (some.length > 0 && long > POST_MOST)) break; some.push(jot) }
      try {
        await api.save({ put: some, drop: gone })
        for (const id of gone) drop.delete(id)
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'invalid-input' || !some.length) {
          if (active) setUnsaved(true)
          later(RETRY_MS)
          throw error
        }
        if (some.length > 1) { singly = some.length; return }
        // 只记下仍在板上的拒收版本。改好或撤销以后就能再导出。
        for (const jot of some) if (put.get(jot.id) === jot) refused.add(jot.id)
      }
      for (const jot of some) if (put.get(jot.id) === jot) put.delete(jot.id)
      singly = Math.max(0, singly - 1)
    }
    const flush = async (): Promise<void> => {
      clearTimeout(timer)
      if (!api?.save) return
      // 自动保存和导出共用在途请求。每次等完再看有没有补写或撤销。
      while (sending || put.size + drop.size > 0) await (sending ??= send().finally(() => { sending = undefined }))
      if (active) setUnsaved(refused.size > 0)
      if (refused.size > 0) throw new Error('unsaved notes')
    }
    const autosave = (): void => { void flush().catch(() => undefined) }
    const watch = (): (() => void) => {
      active = true
      window.addEventListener('pagehide', autosave)
      return () => { active = false; window.removeEventListener('pagehide', autosave); autosave() }
    }
    return { later, flush, watch }
  }, [api, waiting])
  useEffect(saver.watch, [saver])

  const apply = useCallback((put: readonly Jot[], drop: readonly string[]): void => {
    now.current = withJots(now.current, { put, drop })
    setList(now.current)
    const { put: puts, drop: drops, refused } = waiting
    for (const id of drop) { refused.delete(id); puts.delete(id); drops.add(id) }
    for (const jot of put) { refused.delete(jot.id); drops.delete(jot.id); puts.set(jot.id, jot) }
    saver.later(SAVE_MS)
  }, [saver, waiting])

  useEffect(() => {
    let gone = false
    now.current = []
    setUnsaved(false)
    setList([])
    back.current = []
    setSteps(0)
    // 没读到就当没写过。读的时候已经写了几笔，接在后面
    api?.load().then((jots) => { if (!gone) { now.current = withJots(jots, { put: [...waiting.put.values()], drop: [...waiting.drop] }); setList(now.current) } }).catch(() => undefined)
    return () => { gone = true }
  }, [api, waiting])

  const change = useCallback((put: readonly Jot[], drop: readonly string[] = []): void => {
    const before = new Map(now.current.map((jot) => [jot.id, jot]))
    const touchedIds = [...new Set([...put.map(({ id }) => id), ...drop])]
    if (touchedIds.length === 0) return
    back.current.push({ put: touchedIds.flatMap((id) => before.get(id) ?? []), drop: touchedIds.filter((id) => !before.has(id)) })
    setSteps(back.current.length)
    apply(put, drop)
  }, [apply])
  const undo = useCallback((): void => {
    const step = back.current.pop()
    if (!step) return
    setSteps(back.current.length)
    apply(step.put, step.drop)
  }, [apply])
  const type = useCallback((next: TextJot | null): void => { touched.current = Date.now(); setDraft(next) }, [])

  const byItem = useMemo(() => { const found = new Map<string, Jot[]>(); for (const jot of list) found.set(jot.at, [...found.get(jot.at) ?? [], jot]); return found }, [list])
  return {
    list, near: (at) => byItem.get(at) ?? NONE, can, on: can && on, tool, unsaved, draft, undoable: steps > 0, change, undo, type,
    color: colors[tool] ?? PAINTS[tool]?.[0] ?? 'blue',
    open: () => setOn(true),
    close: () => { setOn(false); setDraft(null) },
    pick: (next) => { last.tool = next; setTool(next) },
    dye: (color) => { last.colors = { ...last.colors, [tool]: color }; setColors(last.colors) },
    busy: () => on && (typing.current || Date.now() - touched.current < REST_MS),
    touch: () => { touched.current = Date.now() },
    flush: async () => {
      await saver.flush()
      if (now.current.length === 0) throw new Error('no notes to export')
    },
  }
}
