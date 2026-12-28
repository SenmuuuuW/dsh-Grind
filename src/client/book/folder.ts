/**
 * 选择或拖入文件夹时，筛出插件读得了的文件、按自然顺序排好，并把同一个文件夹里的照片归成一份。
 * 纯前端逻辑，不碰 React 或网络，方便单测直接验证。
 */

export const SUPPORTED_DOC = /\.(pdf|docx?|pptx?)$/i
export const SUPPORTED_PHOTO = /\.(jpe?g|png|heic|heif|webp)$/i
/** 和宿主 `src/host/book/shelf.ts` 保持一致。 */
export const MOST_PHOTOS = 40
export const MAX_DEPTH = 16
export const MAX_SCAN_ENTRIES = 5000

const natural = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true })

export const isSupportedDoc = (name: string): boolean => SUPPORTED_DOC.test(name)
export const isSupportedPhoto = (name: string): boolean => SUPPORTED_PHOTO.test(name)
export const isSupportedFile = (name: string): boolean => isSupportedDoc(name) || isSupportedPhoto(name)

/** 忽略隐藏文件/目录、macOS 打包残留和 Office 临时锁文件。 */
export function isIgnoredPath(path: string): boolean {
  const parts = path.split(/[\\/]/).filter(Boolean)
  if (parts.length === 0) return true
  if (parts.some((part) => part.startsWith('.') || part === '__MACOSX')) return true
  return parts.at(-1)!.startsWith('~$')
}

export interface FolderFile {
  readonly file: File
  /** 相对于所选/拖入文件夹的路径，使用 `/` 分隔，不含根文件夹名。 */
  readonly path: string
  /** 所在子目录，根目录为 `''`。 */
  readonly dir: string
}

export interface CollectedFolder {
  readonly name: string
  readonly files: readonly FolderFile[]
  /** 非忽略、但格式不支持的文件数。 */
  readonly skipped: number
}

export type FolderItem =
  | { readonly id: string; readonly kind: 'file'; readonly name: string; readonly label: string; readonly file: File }
  | { readonly id: string; readonly kind: 'photos'; readonly name: string; readonly label: string; readonly photos: readonly File[] }

export interface FolderPlan {
  readonly name: string
  readonly items: readonly FolderItem[]
  readonly skipped: number
}

export interface DropEntry {
  readonly isFile: boolean
  readonly isDirectory: boolean
  readonly name: string
  readonly file?: ((ok: (file: File) => void, err?: (error: unknown) => void) => void) | undefined
  readonly createReader?: (() => { readEntries(ok: (entries: readonly DropEntry[]) => void, err?: (error: unknown) => void): void }) | undefined
}

export interface DropCapture {
  readonly directFiles: readonly File[]
  readonly fileEntries: readonly DropEntry[]
  readonly dirEntries: readonly DropEntry[]
}

/** 必须在 `drop` 事件同步阶段调用，await 之后 Chromium 会清空 `dataTransfer.items`。 */
export function captureDrop(dataTransfer: DataTransfer): DropCapture {
  const directFiles: File[] = []
  const fileEntries: DropEntry[] = []
  const dirEntries: DropEntry[] = []
  const items = dataTransfer.items
  if (items) {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]
      if (!item || item.kind !== 'file') continue
      const entry = (item as DataTransferItem & { webkitGetAsEntry?: () => DropEntry | null }).webkitGetAsEntry?.() ?? null
      if (entry?.isDirectory) dirEntries.push(entry)
      else if (entry?.isFile) fileEntries.push(entry)
      else {
        const file = item.getAsFile?.()
        if (file) directFiles.push(file)
      }
    }
  }
  if (directFiles.length === 0 && fileEntries.length === 0 && dirEntries.length === 0 && dataTransfer.files) {
    directFiles.push(...dataTransfer.files)
  }
  return { directFiles, fileEntries, dirEntries }
}

const readEntryFile = (entry: DropEntry): Promise<File | null> => new Promise((resolve) => {
  if (!entry.file) return resolve(null)
  try {
    entry.file((file) => resolve(file), () => resolve(null))
  } catch {
    resolve(null)
  }
})

/** Chromium 每次 `readEntries` 最多返回 100 项，必须循环到返回空数组。 */
async function readAllChildren(dir: DropEntry, limit: number): Promise<readonly DropEntry[]> {
  const reader = dir.createReader?.()
  if (!reader || limit <= 0) return []
  const out: DropEntry[] = []
  for (;;) {
    const batch = await new Promise<readonly DropEntry[]>((resolve) => {
      try {
        reader.readEntries((entries) => resolve(entries), () => resolve([]))
      } catch {
        resolve([])
      }
    })
    if (batch.length === 0) break
    out.push(...batch)
    if (out.length >= limit) break
  }
  return out
}

export async function collectDrop(capture: DropCapture): Promise<{ readonly directFiles: readonly File[]; readonly folders: readonly CollectedFolder[] }> {
  const directFiles: File[] = [...capture.directFiles]
  for (const entry of capture.fileEntries) {
    const file = await readEntryFile(entry)
    if (file) directFiles.push(file)
  }

  const folders: CollectedFolder[] = []
  const state = { count: 0 }

  for (const root of capture.dirEntries) {
    const files: FolderFile[] = []
    let skipped = 0

    const walk = async (dirEntry: DropEntry, prefix: string, depth: number): Promise<void> => {
      if (depth > MAX_DEPTH || state.count >= MAX_SCAN_ENTRIES) return
      const children = await readAllChildren(dirEntry, MAX_SCAN_ENTRIES)
      for (const child of children) {
        if (state.count >= MAX_SCAN_ENTRIES) return
        const rel = prefix ? `${prefix}/${child.name}` : child.name
        if (isIgnoredPath(rel)) continue
        if (child.isDirectory) {
          state.count += 1
          await walk(child, rel, depth + 1)
          continue
        }
        if (!child.isFile) continue
        state.count += 1
        if (!isSupportedFile(child.name)) {
          skipped += 1
          continue
        }
        const file = await readEntryFile(child)
        if (file) files.push({ file, path: rel, dir: prefix })
      }
    }

    await walk(root, '', 0)
    files.sort((a, b) => natural(a.path, b.path))
    folders.push({ name: root.name, files, skipped })
  }

  return { directFiles, folders }
}

const dirOf = (path: string): string => {
  const slash = path.lastIndexOf('/')
  return slash < 0 ? '' : path.slice(0, slash)
}

/** 从 `<input webkitdirectory>` 拿到的文件列表归成一个文件夹。 */
export function collectFolderInput(files: readonly File[], fallbackName: string): CollectedFolder | null {
  if (files.length === 0) return null
  let rootName = fallbackName
  for (const file of files) {
    const rel = (file.webkitRelativePath || '').replaceAll('\\', '/')
    const parts = rel.split('/').filter(Boolean)
    if (parts.length >= 2) {
      rootName = parts[0]!
      break
    }
  }
  const prefix = `${rootName}/`
  const collected: FolderFile[] = []
  let skipped = 0
  let scanned = 0
  for (const file of files) {
    if (scanned >= MAX_SCAN_ENTRIES) break
    const normalized = (file.webkitRelativePath || '').replaceAll('\\', '/')
    const rel = normalized.startsWith(prefix) ? normalized.slice(prefix.length) : normalized || file.name
    if (isIgnoredPath(rel)) continue
    scanned += 1
    if (!isSupportedFile(file.name)) {
      skipped += 1
      continue
    }
    collected.push({ file, path: rel, dir: dirOf(rel) })
  }
  collected.sort((a, b) => natural(a.path, b.path))
  return { name: rootName, files: collected, skipped }
}

type PlannedItem =
  | { readonly kind: 'file'; readonly name: string; readonly label: string; readonly file: File }
  | { readonly kind: 'photos'; readonly name: string; readonly label: string; readonly photos: readonly File[] }
type PlannedEntry = { readonly sortKey: string; readonly item: PlannedItem }

export function planFolder(folder: CollectedFolder, photoName: (name: string, count: number) => string): FolderPlan {
  const sorted = [...folder.files].sort((a, b) => natural(a.path, b.path))
  const docs: FolderFile[] = []
  const photoGroups = new Map<string, FolderFile[]>()

  for (const entry of sorted) {
    if (isSupportedDoc(entry.file.name)) {
      docs.push(entry)
    } else if (isSupportedPhoto(entry.file.name)) {
      const group = photoGroups.get(entry.dir)
      if (group) group.push(entry)
      else photoGroups.set(entry.dir, [entry])
    }
  }

  const docCounts = new Map<string, number>()
  for (const { file } of docs) {
    const key = file.name.toLowerCase()
    docCounts.set(key, (docCounts.get(key) ?? 0) + 1)
  }

  const entries: PlannedEntry[] = docs.map(({ file, path, dir }) => {
    const collided = (docCounts.get(file.name.toLowerCase()) ?? 0) > 1
    const name = collided && dir !== '' ? `${dir.replaceAll('/', ' - ')} - ${file.name}` : file.name
    return { sortKey: path, item: { kind: 'file', name, label: path, file } }
  })

  const leafOf = (dir: string): string => (dir === '' ? folder.name : dir.split('/').at(-1)!)
  const leafCounts = new Map<string, number>()
  for (const dir of photoGroups.keys()) {
    const key = leafOf(dir).toLowerCase()
    leafCounts.set(key, (leafCounts.get(key) ?? 0) + 1)
  }

  for (const [dir, group] of photoGroups) {
    const leaf = leafOf(dir)
    const collided = (leafCounts.get(leaf.toLowerCase()) ?? 0) > 1
    const baseName = collided && dir !== '' ? dir.replaceAll('/', ' - ') : leaf
    const baseLabel = dir || folder.name
    const chunks = Math.ceil(group.length / MOST_PHOTOS)
    for (let i = 0; i < chunks; i += 1) {
      const slice = group.slice(i * MOST_PHOTOS, (i + 1) * MOST_PHOTOS)
      const part = chunks > 1 ? ` (${i + 1}/${chunks})` : ''
      entries.push({
        sortKey: slice[0]!.path,
        item: {
          kind: 'photos',
          name: photoName(`${baseName}${part}`, slice.length),
          label: photoName(`${baseLabel}${part}`, slice.length),
          photos: slice.map(({ file }) => file),
        },
      })
    }
  }

  entries.sort((a, b) => natural(a.sortKey, b.sortKey))
  const items: FolderItem[] = entries.map(({ item }, index) => ({ ...item, id: `f${index}` }))
  return { name: folder.name, items, skipped: folder.skipped }
}

export function mergeFolderPlans(plans: readonly FolderPlan[], joinNames: (names: readonly string[]) => string): FolderPlan {
  if (plans.length === 0) return { name: '', items: [], skipped: 0 }
  if (plans.length === 1) return plans[0]!

  const nameCounts = new Map<string, number>()
  for (const plan of plans) {
    for (const item of plan.items) {
      if (item.kind !== 'file') continue
      const key = item.name.toLowerCase()
      nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1)
    }
  }

  const items: FolderItem[] = []
  let skipped = 0
  for (const plan of plans) {
    skipped += plan.skipped
    for (const item of plan.items) {
      const id = `f${items.length}`
      const label = `${plan.name}/${item.label}`
      if (item.kind === 'file') {
        const collided = (nameCounts.get(item.name.toLowerCase()) ?? 0) > 1
        const name = collided ? `${plan.name} - ${item.name}` : item.name
        items.push({ id, kind: 'file', name, label, file: item.file })
      } else {
        items.push({ id, kind: 'photos', name: item.name, label, photos: item.photos })
      }
    }
  }

  return { name: joinNames(plans.map((plan) => plan.name)), items, skipped }
}
