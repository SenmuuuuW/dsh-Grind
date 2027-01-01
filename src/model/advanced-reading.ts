/**
 * 深度学习设计增强：资料的参与范围、全量分块阅读计划与阅读记录。
 * 这里不依赖 zod、宿主或浏览器 API，客户端和宿主共用同一套切分与估算。
 */
import type { AdvancedDesign, AdvancedMaterial } from './advanced-plan.js'

export interface MaterialChunkState {
  readonly index: number
  readonly fromChar: number
  readonly toChar: number
  readonly chars: number
  readonly pageFrom?: number | undefined
  readonly pageTo?: number | undefined
  note?: string | undefined
  error?: string | undefined
}

export interface MaterialReadState {
  readonly materialId: string
  readonly name: string
  readonly chars: number
  readonly truncated: boolean
  chunks: MaterialChunkState[]
  summary?: string | undefined
  summaryError?: string | undefined
}

export interface MaterialReadingState {
  readonly selection: 'all' | 'first10'
  readonly materialIds: string[]
  readonly excludedNames: string[]
  startedAt: string
  updatedAt: string
  materials: MaterialReadState[]
}

/** 资料/联网结果送进模型的字符预算。 */
export const ADVANCED_MATERIAL_MAX_CHARS = 300_000
export const ADVANCED_MAX_MATERIALS = 24
/** 超过这个数量先让学习者选择全部读取或只用前 10 份。 */
export const ADVANCED_MATERIAL_CHOICE_THRESHOLD = 10
/** 资料总量不超过这里时，直接全文放进资料体检；不截断单份，也不另做阅读总结。 */
export const ADVANCED_DIRECT_READ_CHARS = 48_000
/** 需要分块阅读时，每块最多这么多字符。 */
export const ADVANCED_READ_CHUNK_CHARS = 32_000
/** 每块阅读笔记的长度上限。 */
export const ADVANCED_READ_NOTE_CHARS = 1_200
/** 多块资料合并成一份资料笔记的长度上限。 */
export const ADVANCED_MATERIAL_SUMMARY_CHARS = 2_000

/** 当前参与本次体检/蓝图/正式课程的资料。超过 10 份且未选择时按全部列出，但调用方必须先拒绝或询问。 */
export function activeMaterials(design: Pick<AdvancedDesign, 'materials' | 'materialSelection'>): readonly AdvancedMaterial[] {
  if (design.materials.length <= ADVANCED_MATERIAL_CHOICE_THRESHOLD) return design.materials
  return design.materialSelection === 'first10' ? design.materials.slice(0, ADVANCED_MATERIAL_CHOICE_THRESHOLD) : design.materials
}

export function materialSelectionOf(design: Pick<AdvancedDesign, 'materials' | 'materialSelection'>): 'all' | 'first10' {
  return design.materials.length > ADVANCED_MATERIAL_CHOICE_THRESHOLD && design.materialSelection === 'first10' ? 'first10' : 'all'
}

export function materialChoiceRequired(design: Pick<AdvancedDesign, 'materials' | 'materialSelection'>): boolean {
  return design.materials.length > ADVANCED_MATERIAL_CHOICE_THRESHOLD && design.materialSelection === undefined
}

export interface MaterialChunkPlan {
  readonly index: number
  readonly fromChar: number
  readonly toChar: number
  readonly chars: number
  readonly text: string
  readonly pageFrom?: number | undefined
  readonly pageTo?: number | undefined
}

/** 按页标记和换行切成可读完的块；所有块拼起来必须等于原文，不丢字。 */
export function materialChunkPlans(text: string, limit = ADVANCED_READ_CHUNK_CHARS): MaterialChunkPlan[] {
  if (text === '') return []
  const splitLong = (value: string): string[] => {
    const out: string[] = []
    for (let start = 0; start < value.length;) {
      let end = Math.min(value.length, start + limit)
      if (end < value.length) {
        const newline = value.lastIndexOf('\n', end)
        if (newline > start + Math.floor(limit * 0.6)) end = newline + 1
        if (end > start && end < value.length) {
          const code = value.charCodeAt(end - 1)
          if (code >= 0xD800 && code <= 0xDBFF) end -= 1
        }
      }
      if (end <= start) end = Math.min(value.length, start + limit)
      out.push(value.slice(start, end))
      start = end
    }
    return out
  }
  const units: { readonly text: string; readonly page?: number | undefined }[] = []
  const matches = [...text.matchAll(/\[第\s*(\d+)\s*页\]/g)]
  if (matches.length === 0) {
    for (const part of splitLong(text)) units.push({ text: part })
  } else {
    const first = matches[0]!.index ?? 0
    if (first > 0) for (const part of splitLong(text.slice(0, first))) units.push({ text: part })
    matches.forEach((match, index) => {
      const start = match.index ?? 0
      const end = matches[index + 1]?.index ?? text.length
      const page = Number(match[1])
      const piece = text.slice(start, end)
      if (piece.length <= limit) units.push({ text: piece, ...(Number.isFinite(page) ? { page } : {}) })
      else for (const part of splitLong(piece)) units.push({ text: part, ...(Number.isFinite(page) ? { page } : {}) })
    })
  }
  const chunks: MaterialChunkPlan[] = []
  let current = ''
  let start = 0
  let pages: number[] = []
  const flush = (): void => {
    if (current === '') return
    const pageFrom = pages.length > 0 ? Math.min(...pages) : undefined
    const pageTo = pages.length > 0 ? Math.max(...pages) : undefined
    chunks.push({
      index: chunks.length, fromChar: start, toChar: start + current.length, chars: current.length, text: current,
      ...(pageFrom === undefined ? {} : { pageFrom }), ...(pageTo === undefined ? {} : { pageTo }),
    })
    start += current.length
    current = ''
    pages = []
  }
  for (const unit of units) {
    if (current !== '' && current.length + unit.text.length > limit) flush()
    current += unit.text
    if (unit.page !== undefined) pages.push(unit.page)
  }
  flush()
  return chunks
}

export interface MaterialReadingPlan {
  readonly mode: 'direct' | 'chunked'
  readonly totalChars: number
  readonly chunkCalls: number
  readonly summaryCalls: number
  readonly prepCalls: number
}

/** 给点击前的确认卡估算阅读调用次数；与实际读取使用同一套切分。 */
export function materialReadingPlan(design: Pick<AdvancedDesign, 'materials' | 'materialSelection'>): MaterialReadingPlan {
  const active = activeMaterials(design)
  const totalChars = active.reduce((sum, material) => sum + material.text.length, 0)
  if (totalChars <= ADVANCED_DIRECT_READ_CHARS) return { mode: 'direct', totalChars, chunkCalls: 0, summaryCalls: 0, prepCalls: 0 }
  let chunkCalls = 0
  let summaryCalls = 0
  for (const material of active) {
    const chunks = materialChunkPlans(material.text)
    chunkCalls += chunks.length
    if (chunks.length > 1) summaryCalls += 1
  }
  return { mode: 'chunked', totalChars, chunkCalls, summaryCalls, prepCalls: chunkCalls + summaryCalls }
}

export function readingIsCurrent(design: Pick<AdvancedDesign, 'materials' | 'materialSelection' | 'materialReading'>): boolean {
  const active = activeMaterials(design)
  const reading = design.materialReading
  if (!reading) return false
  if (reading.selection !== materialSelectionOf(design)) return false
  if (reading.materialIds.length !== active.length) return false
  if (!reading.materialIds.every((id, index) => id === active[index]?.id)) return false
  return active.every((material) => reading.materials.find((one) => one.materialId === material.id)?.chars === material.chars)
}

export function materialReadingComplete(reading: MaterialReadingState | undefined, materialId: string): boolean {
  const one = reading?.materials.find((entry) => entry.materialId === materialId)
  if (!one || one.chunks.length === 0) return false
  if (one.chunks.some((chunk) => chunk.note === undefined || chunk.note === '' || chunk.error !== undefined)) return false
  return one.chunks.length <= 1 || (one.summary !== undefined && one.summary !== '' && one.summaryError === undefined)
}

export function materialReadNote(reading: MaterialReadingState | undefined, materialId: string): string {
  const one = reading?.materials.find((entry) => entry.materialId === materialId)
  if (!one) return ''
  return one.chunks.length <= 1 ? (one.chunks[0]?.note ?? '') : (one.summary ?? '')
}

export function allMaterialReadingsComplete(reading: MaterialReadingState | undefined): boolean {
  return reading !== undefined && reading.materials.every((one) => materialReadingComplete(reading, one.materialId))
}

export interface MaterialReadingProgress {
  readonly materials: number
  readonly chunks: number
  readonly doneChunks: number
  readonly failedChunks: number
  readonly summaries: number
  readonly doneSummaries: number
  readonly complete: boolean
}

export function materialReadingProgress(reading: MaterialReadingState | undefined): MaterialReadingProgress {
  const states = reading?.materials ?? []
  const chunks = states.flatMap((one) => one.chunks)
  const summaries = states.filter((one) => one.chunks.length > 1)
  return {
    materials: states.length,
    chunks: chunks.length,
    doneChunks: chunks.filter((chunk) => chunk.note !== undefined && chunk.note !== '' && chunk.error === undefined).length,
    failedChunks: chunks.filter((chunk) => chunk.error !== undefined).length,
    summaries: summaries.length,
    doneSummaries: summaries.filter((one) => one.summary !== undefined && one.summary !== '' && one.summaryError === undefined).length,
    complete: allMaterialReadingsComplete(reading),
  }
}
