/**
 * 认手写的：学习者用笔写的、拍下来的一张，抄成文字给他自己核对。
 *
 * - 请谁认由他点。模型看图用的是他自己的额度；Mac 自带的不花额度，公式认得差一些。
 * - 图不进资料架，也不直接给导师看：导师只收他核对过的文字。
 */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { lineText } from '../../model/book/types.js'
import type { ReadBy } from '../../model/book/types.js'
import type { Eyes } from './eyes.js'
import { photoType, scannedLines } from './scan.js'
import { ReadError } from './seer.js'
import type { Seer } from './seer.js'

/** 一张图最多这么大。界面送来的早就缩小过了，手机原片也装得下。 */
export const HAND_BYTES = 24 * 1024 * 1024

async function inFolder<T>(work: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-hand-'))
  try { return await work(dir) } finally { await rm(dir, { recursive: true, force: true }) }
}

export async function readHand(seer: Seer, eyes: Eyes, by: ReadBy, png: Uint8Array, signal: AbortSignal): Promise<string[]> {
  if (photoType(png) !== 'png') throw new ReadError('no-picture')
  if (by !== 'mac') return [...(await seer.read(by, png, { no: 1, of: 1, name: '', hand: true }, signal)).lines]
  if (!eyes.ready()) throw new ReadError('cannot-see')
  return inFolder(async (dir) => {
    const [picture, pdf] = [join(dir, 'hand.png'), join(dir, 'hand.pdf')]
    try {
      await writeFile(picture, png)
      await eyes.photos([picture], pdf)
      return scannedLines((await eyes.read(pdf, [1])).get(1) ?? []).map((line) => lineText(line).trim()).filter((line) => line !== '')
    } catch { throw new ReadError('failed') }
  })
}

const SIPS = '/usr/bin/sips'
/** iPhone 拍的 HEIC 浏览器打不开，用 Mac 自带的转成 JPEG 再给回去。别的电脑上转不了。 */
export async function openHeic(bytes: Uint8Array): Promise<Buffer | undefined> {
  if (photoType(bytes) !== 'heic' || process.platform !== 'darwin' || !existsSync(SIPS)) return undefined
  return inFolder(async (dir) => {
    const [from, to] = [join(dir, 'photo.heic'), join(dir, 'photo.jpg')]
    await writeFile(from, bytes)
    const done = await new Promise<boolean>((resolve) => { execFile(SIPS, ['-s', 'format', 'jpeg', '-Z', '2600', from, '--out', to], { timeout: 30_000 }, (error) => resolve(!error)) })
    return done ? readFile(to).catch(() => undefined) : undefined
  })
}
