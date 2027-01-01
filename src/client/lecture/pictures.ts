/** 白板上的网上配图：图存在本机，用编号去要；存成文件的课里，图跟着文件一起来。去哪里找由学习者选。 */
import { useEffect, useSyncExternalStore } from 'react'

import type { Picture, PictureSource } from '../../model/lecture/types.js'
import { post, request } from '../request.js'

/** 读到的图；null 是没读到。 */
const known = new Map<string, Picture | null>()
const asking = new Set<string>()
/** `web`：登录了 DeepSeek 或填了钥匙，能选「全网」。 */
export interface PictureChoice { readonly source: PictureSource; readonly web: boolean }
let choice: PictureChoice | null = null
const listeners = new Set<() => void>()
const tell = (): void => { for (const listener of [...listeners]) listener() }
const subscribe = (listener: () => void): (() => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

/** 图已经在手里了，不用再去要。 */
export function providePictures(pictures: Readonly<Record<string, Picture>>): void {
  for (const [pick, picture] of Object.entries(pictures)) known.set(pick, picture)
  tell()
}

async function load(pick: string): Promise<void> {
  if (known.get(pick) || asking.has(pick)) return
  asking.add(pick)
  try { known.set(pick, (await request<{ picture: Picture }>(`/one?pick=${encodeURIComponent(pick)}`, undefined, 'picture')).picture) } catch { known.set(pick, null) }
  asking.delete(pick)
  tell()
}
/** undefined 是还在读，null 是没读到。 */
export function usePicture(pick: string): Picture | null | undefined {
  useEffect(() => { void load(pick) }, [pick])
  return useSyncExternalStore(subscribe, () => known.get(pick), () => undefined)
}

const settle = ({ source, web }: PictureChoice): void => { choice = { source, web }; tell() }
/** null 是不知道（还没读到，或者没有后台），那就不列这一项。 */
export function usePictureChoice(): PictureChoice | null {
  useEffect(() => { request<PictureChoice>('/settings', undefined, 'picture').then(settle, () => undefined) }, [])
  return useSyncExternalStore(subscribe, () => choice, () => null)
}
export async function choosePictures(source: PictureSource): Promise<void> {
  const before = choice
  if (before) settle({ ...before, source })
  try { settle(await post<PictureChoice>(`/${source}`, {}, 'picture')) } catch { if (before) settle(before) }
}
export function resetPicturesForTests(): void { known.clear(); asking.clear(); choice = null }
