/** 增强设计的资料接口：资料全部先存原书库；同书去重；超过 10 份后可保存“全部读完/只用前 10 份”选择。 */
import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { ADVANCED_MAX_MATERIALS, AdvancedError } from '../../model/advanced.js'
import type { AdvancedDesign } from '../../model/advanced.js'
import type { BookSide } from '../book/mount.js'
import { extractBookText } from './books.js'
import { invalidateAfterMaterialChange } from './flow.js'
import { FromBookBody, MaterialBody, MaterialRemoveBody, MaterialRoleBody, MaterialScopeBody, parseOrThrow, readBody, send } from './io.js'
import type { AdvancedStore } from './store.js'

export interface MaterialRouteDeps {
  readonly store: AdvancedStore
  readonly shelf?: BookSide | undefined
  readonly nowIso: () => string
  readonly exclusive: <T>(id: string, work: (signal: AbortSignal) => Promise<T>) => Promise<T>
  readonly designOf: (id: string) => AdvancedDesign
  readonly success: (res: ServerResponse, design: AdvancedDesign) => Promise<void>
}

function uniqueMaterialName(design: AdvancedDesign, raw: string, exceptId?: string): string {
  let name = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 260) || '未命名资料'
  const taken = (candidate: string): boolean => design.materials.some((material) => material.id !== exceptId && material.name === candidate)
  if (taken(name)) {
    let n = 2
    while (taken(`${name} (${n})`)) n += 1
    name = `${name} (${n})`
  }
  return name
}

export async function handleMaterialRoutes(req: IncomingMessage, res: ServerResponse, route: string, deps: MaterialRouteDeps): Promise<boolean> {
  const { store, shelf, nowIso, exclusive, designOf, success } = deps
  if (route === 'POST /material') {
    const parsed = parseOrThrow(MaterialBody, await readBody(req), 'expected {designId, name, text}')
    const design = designOf(parsed.designId)
    if (design.materials.length >= ADVANCED_MAX_MATERIALS) throw new AdvancedError('too-many-materials', `一个设计最多上传 ${ADVANCED_MAX_MATERIALS} 份资料。`, 409)
    const name = uniqueMaterialName(design, parsed.name)
    design.materials.push({
      id: `m${randomBytes(4).toString('hex')}`, name, role: parsed.role ?? 'auto', text: parsed.text, chars: parsed.text.length, addedAt: nowIso(),
    })
    invalidateAfterMaterialChange(design)
    await success(res, design)
    return true
  }
  if (route === 'POST /material-scope') {
    const parsed = parseOrThrow(MaterialScopeBody, await readBody(req), 'expected {designId, mode}')
    const design = designOf(parsed.designId)
    if (design.materials.length <= 10) {
      delete design.materialSelection
      await success(res, design)
      return true
    }
    if (design.materialSelection !== parsed.mode) {
      design.materialSelection = parsed.mode
      invalidateAfterMaterialChange(design)
    }
    await success(res, design)
    return true
  }
  if (route === 'POST /material/remove') {
    const parsed = parseOrThrow(MaterialRemoveBody, await readBody(req), 'expected {designId, materialId}')
    const design = designOf(parsed.designId)
    if (!design.materials.some((material) => material.id === parsed.materialId)) throw new AdvancedError('not-found', '这份资料不在此设计中。', 404)
    design.materials = design.materials.filter((material) => material.id !== parsed.materialId)
    invalidateAfterMaterialChange(design)
    await success(res, design)
    return true
  }
  if (route === 'POST /material/from-book') {
    const parsed = parseOrThrow(FromBookBody, await readBody(req), 'expected {designId, bookId, role?, ocr?}')
    const design = designOf(parsed.designId)
    const existing = design.materials.find((material) => material.bookId === parsed.bookId)
    if (!existing && design.materials.length >= ADVANCED_MAX_MATERIALS) throw new AdvancedError('too-many-materials', `一个设计最多上传 ${ADVANCED_MAX_MATERIALS} 份资料。`, 409)
    await exclusive(design.id, async (signal) => {
      const imported = await extractBookText(shelf, parsed.bookId, parsed.ocr === true, signal)
      if (existing) {
        design.materials = design.materials.map((material) => material.id === existing.id ? {
          ...material, text: imported.text, chars: imported.text.length, bookId: imported.id, textTruncated: imported.info.truncated,
          ...(parsed.role !== undefined && parsed.role !== 'auto' ? { role: parsed.role } : {}),
        } : material)
      } else {
        design.materials.push({
          id: `m${randomBytes(4).toString('hex')}`, name: uniqueMaterialName(design, imported.name), role: parsed.role ?? 'auto',
          text: imported.text, chars: imported.text.length, addedAt: nowIso(), bookId: imported.id,
          ...(shelf ? { bookKind: (await shelf.books.get(imported.id))?.kind ?? 'text' } : {}),
          textTruncated: imported.info.truncated,
        })
      }
      invalidateAfterMaterialChange(design)
      await store.save(design)
      send(res, 200, { ok: true, design, info: imported.info })
    })
    return true
  }
  if (route === 'POST /material/role') {
    const parsed = parseOrThrow(MaterialRoleBody, await readBody(req), 'expected {designId, materialId, role}')
    const design = designOf(parsed.designId)
    const material = design.materials.find((one) => one.id === parsed.materialId)
    if (!material) throw new AdvancedError('not-found', '这份资料不在此设计中。', 404)
    if (material.role !== parsed.role) {
      design.materials = design.materials.map((one) => one.id === parsed.materialId ? { ...one, role: parsed.role } : one)
      invalidateAfterMaterialChange(design)
      await success(res, design)
    } else {
      await success(res, design)
    }
    return true
  }
  return false
}
