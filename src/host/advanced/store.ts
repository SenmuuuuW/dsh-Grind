/**
 * 增强功能的独立 JSON 存储：~/.dsh/diagnostic-tutor/advanced.json
 *
 * 不碰旧课程、进度、小测、回顾、笔记的存储域；旧数据没有蓝图也能照常打开。
 * 文件带版本号；写入先落临时文件再重命名；损坏时改名备份后从空文件开始。
 */
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import { ADVANCED_SCHEMA_VERSION, summaryOf } from '../../model/advanced.js'
import type { AdvancedDesign, AdvancedSummary, DesignKind } from '../../model/advanced.js'

const STORE_FILE = 'advanced.json'

interface StoreFile {
  version: typeof ADVANCED_SCHEMA_VERSION
  designs: AdvancedDesign[]
}

export class AdvancedStore {
  #queue: Promise<void> = Promise.resolve()

  constructor(readonly file: string, private readonly data: StoreFile) {}

  list(): AdvancedSummary[] {
    return this.data.designs
      .map(summaryOf)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
  }

  get(id: string): AdvancedDesign | undefined {
    return this.data.designs.find((design) => design.id === id)
  }

  /** 已绑定的最新设计：给系统提示词读取已确认权重用（只读）。 */
  forSession(sessionId: string): AdvancedDesign | undefined {
    for (let i = this.data.designs.length - 1; i >= 0; i -= 1) {
      const design = this.data.designs[i]
      if (design?.linkedSessionId === sessionId || design?.enhancedCourse?.sessionId === sessionId) return design
    }
    return undefined
  }

  async create(topic: string, kind: DesignKind, locale: 'zh' | 'en'): Promise<AdvancedDesign> {
    const now = new Date().toISOString()
    const design: AdvancedDesign = {
      id: `a${Date.now().toString(36)}${randomBytes(4).toString('hex')}`,
      topic, kind, locale, createdAt: now, updatedAt: now, stage: 'materials',
      materials: [], gaps: [], research: [],
    }
    this.data.designs.push(design)
    await this.#persist()
    return design
  }

  async save(design: AdvancedDesign): Promise<void> {
    design.updatedAt = new Date().toISOString()
    const index = this.data.designs.findIndex((one) => one.id === design.id)
    if (index >= 0) this.data.designs[index] = design
    else this.data.designs.push(design)
    await this.#persist()
  }

  async remove(id: string): Promise<boolean> {
    const index = this.data.designs.findIndex((one) => one.id === id)
    if (index < 0) return false
    this.data.designs.splice(index, 1)
    await this.#persist()
    return true
  }

  close(): Promise<void> {
    return this.#queue
  }

  #persist(): Promise<void> {
    const write = this.#queue.then(async () => {
      await mkdir(dirname(this.file), { recursive: true, mode: 0o700 })
      const temp = `${this.file}.${process.pid}.${randomBytes(4).toString('hex')}.part`
      await writeFile(temp, JSON.stringify(this.data), { encoding: 'utf8', mode: 0o600 })
      await rename(temp, this.file)
    })
    this.#queue = write.catch(() => undefined)
    return write
  }
}

export function advancedStoreDir(): string {
  return join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'diagnostic-tutor')
}

export async function openAdvancedStore(dir = advancedStoreDir()): Promise<AdvancedStore> {
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const file = join(dir, STORE_FILE)
  let designs: AdvancedDesign[] = []
  try {
    const raw = await readFile(file, 'utf8')
    const parsed = JSON.parse(raw) as Partial<StoreFile>
    if (parsed.version !== ADVANCED_SCHEMA_VERSION || !Array.isArray(parsed.designs)) throw new Error('unexpected advanced store shape')
    designs = parsed.designs
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      // 损坏或版本不认识：留一份备份，不拖垮旧功能。
      await rename(file, `${file}.corrupt-${Date.now()}.bak`).catch(() => undefined)
    }
  }
  return new AdvancedStore(file, { version: ADVANCED_SCHEMA_VERSION, designs })
}
