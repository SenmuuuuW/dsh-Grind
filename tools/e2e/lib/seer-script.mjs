/**
 * 请模型看图认字时，假模型怎么答。它不会真的看图：走查先把每一页上印的字交给它（`POST /__mock/pages`），它照着交回来，
 * 故意抄错几个字、漏一行。字在图上的哪里它一概不说，那是插件自己量的，也正是要试的。
 */
import { inflateSync } from 'node:zlib'

import { jpegSize } from '../../../lib/host/book/photo-pdf.js'

const MARKER = 'You copy out what is printed or written on one page'
/** 走查交来的：名字里带着这几个字的那一份，第几页印着什么。`turn`：这一页横着存的，得先说要转多少。 */
let pages = new Map()
/** 第几次起答不出来，和答什么。走查用它试「额度用完了」。 */
let fails
export const takePages = (all, fail) => { if (all) pages = new Map(Object.entries(all)); fails = fail }

/** 图多大、是不是真的有东西。太大的图，DSH 会先换成 JPEG 或 WebP 再发，那种只看有没有内容。 */
const sizeOf = (url) => {
  const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
  if (bytes.subarray(1, 4).toString() === 'PNG') return { w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20), whole: inkIn(bytes) }
  return bytes.length > 20_000 ? { w: 1, h: 1, ...jpegSize(bytes), whole: true } : undefined
}
/** 图里真的有东西才算看见了：全白的一页不能照样交出字来。 */
function inkIn(png) {
  const data = []
  for (let at = 8; at < png.length;) { const size = png.readUInt32BE(at); if (png.subarray(at + 4, at + 8).toString() === 'IDAT') data.push(png.subarray(at + 8, at + 8 + size)); at += size + 12 }
  const raw = inflateSync(Buffer.concat(data)); let changes = 0
  for (let i = 4; i < raw.length; i += 97) if (Math.abs(raw[i] - raw[i - 4]) > 60) changes += 1
  return changes > 50
}
const HAND = 'You copy out what a learner wrote by hand'
/** 是不是在请它认字；是的话答什么。 */
export function decideSeer(messages) {
  if (messages.some(({ role, content }) => role !== 'user' && JSON.stringify(content ?? '').includes(HAND))) {
    const png = Buffer.from((messages.at(-1).content.find(({ type }) => type === 'image_url')?.image_url.url ?? ',').split(',')[1], 'base64')
    // 几笔很少，不照整页那样数：图是黑白两色都有就算看见了
    return { kind: 'text', text: png.length > 600 ? 'x² + 6x = -5' : '', read: 'hand' }
  }
  if (!messages.some(({ role, content }) => role !== 'user' && JSON.stringify(content ?? '').includes(MARKER))) return undefined
  const parts = messages.at(-1).content
  const asked = /^Page (\d+) of \d+ of "(.*)"\.$/m.exec(parts.find(({ type }) => type === 'text')?.text ?? '')
  const picture = sizeOf(parts.find(({ type }) => type === 'image_url')?.image_url.url ?? '')
  if (!asked || !picture) throw new Error('认字的请求里缺了页码或者图')
  if (fails && (fails.after -= 1) < 0) return { kind: 'error', status: fails.status, message: fails.message }
  const own = [...pages].find(([name]) => asked[2].includes(name))?.[1][Number(asked[1]) - 1]
  if (!own || !picture.whole) return { kind: 'text', text: 'turn: 0', read: asked[0] }
  if (own.turn && picture.w > picture.h) return { kind: 'text', text: `turn: ${own.turn}`, read: asked[0] }
  return { kind: 'text', text: ['turn: 0', ...own.lines].join('\n'), read: asked[0] }
}
