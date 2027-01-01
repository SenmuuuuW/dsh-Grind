/**
 * 各家把声音送回来的样子都不一样：直接是文件、JSON 里夹着 base64 或十六进制、只给一个下载地址、没有文件头的原始波形。
 * 这里把它们都变成播放器放得了的一段声音。
 */
import type { AudioClip } from '../lecture/speech.js'

const TYPES: readonly (readonly [RegExp, string])[] = [
  [/^RIFF[\s\S]{4}WAVE/, 'audio/wav'], [/^fLaC/, 'audio/flac'], [/^OggS/, 'audio/ogg'], [/^ID3/, 'audio/mpeg'], [/^[\s\S]{4}ftyp/, 'audio/mp4'], [/^\x1aE\xdf\xa3/, 'audio/webm'],
]
/** 看开头几个字节认出是哪种声音。 */
export function soundType(bytes: Buffer): string | undefined {
  const head = bytes.toString('latin1', 0, 12)
  const known = TYPES.find(([mark]) => mark.test(head))?.[1]
  if (known) return known
  if (bytes.length < 4 || bytes[0] !== 0xff) return undefined
  // MP3 和 AAC 的帧头挨得很近，差在第二个字节的「层」
  if ((bytes[1]! & 0xf6) === 0xf0) return 'audio/aac'
  return (bytes[1]! & 0xe0) === 0xe0 && (bytes[1]! & 0x06) !== 0 && (bytes[2]! & 0xf0) !== 0xf0 ? 'audio/mpeg' : undefined
}

/** 光有波形没有文件头的，补一个 WAV 头。都是 16 位单声道。 */
export function withHeader(pcm: Buffer, rate: number): Buffer {
  const head = Buffer.alloc(44)
  head.write('RIFF', 0, 'latin1')
  head.writeUInt32LE(36 + pcm.length, 4)
  head.write('WAVEfmt ', 8, 'latin1')
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20)
  head.writeUInt16LE(1, 22)
  head.writeUInt32LE(rate, 24)
  head.writeUInt32LE(rate * 2, 28)
  head.writeUInt16LE(2, 32)
  head.writeUInt16LE(16, 34)
  head.write('data', 36, 'latin1')
  head.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([head, pcm])
}

/** 一段 WAV 里真正的波形，和它前面的头。 */
function split(wav: Buffer): { readonly head: Buffer; readonly data: Buffer } | undefined {
  const at = wav.indexOf('data', 12, 'latin1')
  if (at < 0) return undefined
  const size = wav.readUInt32LE(at + 4)
  const from = at + 8
  return { head: wav.subarray(0, from), data: wav.subarray(from, size > 0 && from + size <= wav.length ? from + size : wav.length) }
}

/** 长的分几次合成，接成一段。MP3 首尾相接就能放，WAV 要把几段波形并到一个头底下。 */
export function joined(clips: readonly AudioClip[]): AudioClip {
  const [first, ...rest] = clips
  if (rest.length === 0) return first!
  if (first!.contentType !== 'audio/wav') return { audio: Buffer.concat(clips.map(({ audio }) => audio)), contentType: first!.contentType }
  const parts = clips.flatMap(({ audio }) => split(audio) ?? [])
  const data = Buffer.concat(parts.map((part) => part.data))
  const head = Buffer.from(parts[0]!.head)
  head.writeUInt32LE(head.length - 8 + data.length, 4)
  head.writeUInt32LE(data.length, head.length - 4)
  return { audio: Buffer.concat([head, data]), contentType: 'audio/wav' }
}

/** 顺着 `data.audio`、`output.audio.0.url` 这样的路往里找。 */
export const at = (value: unknown, path: string): unknown => path.split('.').filter(Boolean).reduce<unknown>((now, key) => (now && typeof now === 'object' ? (now as Record<string, unknown>)[key] : undefined), value)

/** `sound`：已经是声音了。`link`：还要去这个地址拿。 */
export type Found = { readonly sound: Buffer } | { readonly link: string }

/** 一串字是不是声音：下载地址、十六进制、base64。`raw` 是说里面没有文件头，认不出也收。 */
export function decoded(text: string, raw = false): Found | undefined {
  const plain = text.trim().replace(/^data:audio\/[\w.+-]+(?:;[\w=.-]+)*;base64,/, '')
  if (/^https?:\/\/\S+$/.test(plain)) return { link: plain }
  // 一片一片推过来的，最后一片可能很短，也认不出是什么
  if (plain.length < (raw ? 4 : 64)) return undefined
  if (!raw && plain.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(plain)) {
    const bytes = Buffer.from(plain, 'hex')
    if (soundType(bytes)) return { sound: bytes }
  }
  if (!/^[A-Za-z0-9+/_\-\r\n]+=*$/.test(plain)) return undefined
  const bytes = Buffer.from(plain, 'base64')
  return raw || soundType(bytes) ? { sound: bytes } : undefined
}

/** 不知道声音放在 JSON 的哪里时，自己翻一遍。名字像声音的地址优先，图片、文档的地址不要。 */
export function findSound(value: unknown): Found | undefined {
  const links: { readonly link: string; readonly likely: number }[] = []
  let best: Buffer | undefined
  const walk = (now: unknown, name: string, depth: number): void => {
    if (depth > 8) return
    if (typeof now === 'string') {
      const found = decoded(now)
      if (!found) return
      if ('sound' in found) { if (!best || found.sound.length > best.length) best = found.sound } else {
        const likely = (/\.(?:wav|mp3|ogg|opus|flac|aac|m4a)(?:\?|$)/i.test(found.link) ? 2 : 0) + (/audio|sound|voice|speech|wav|mp3|file|url|output|result/i.test(name) ? 1 : 0)
        if (likely > 0) links.push({ link: found.link, likely })
      }
    } else if (Array.isArray(now)) now.forEach((one) => walk(one, name, depth + 1))
    else if (now && typeof now === 'object') for (const [key, one] of Object.entries(now)) walk(one, key, depth + 1)
  }
  walk(value, '', 0)
  if (best) return { sound: best }
  const link = links.sort((a, b) => b.likely - a.likely)[0]?.link
  return link === undefined ? undefined : { link }
}

const WHY = ['message', 'msg', 'Message', 'error_msg', 'error_message', 'errorMessage', 'err_msg', 'errmsg', 'status_msg', 'desc', 'detail', 'errors', 'error', 'code', 'Code', 'errorCode', 'err_no']
/** 出错时对方怎么说的，挑一句最像人话的。 */
export function reasonIn(value: unknown, depth = 0): string | undefined {
  if (typeof value === 'string') return /^\s*\d+\s*$/.test(value) ? `code ${value.trim()}` : value.trim() || undefined
  if (typeof value === 'number') return `code ${value}`
  if (Array.isArray(value)) return value.length > 0 ? reasonIn(value[0], depth + 1) : undefined
  if (!value || typeof value !== 'object' || depth > 4) return undefined
  const record = value as Record<string, unknown>
  for (const name of WHY) {
    const said = record[name] === undefined || record[name] === null ? undefined : reasonIn(record[name], depth + 1)
    if (said) return said
  }
  for (const one of Object.values(record)) if (one && typeof one === 'object') { const said = reasonIn(one, depth + 1); if (said) return said }
  return undefined
}

/** 服务一次收不了这么长的，按句子切开。`most` 是一次最多几个字。 */
export function pieces(text: string, most: number): string[] {
  const out: string[] = []
  let rest = text.trim()
  while ([...rest].length > most) {
    const head = [...rest].slice(0, most).join('')
    const stop = Math.max(...['。', '！', '？', '；', '. ', '! ', '? ', '; '].map((mark) => head.lastIndexOf(mark)))
    const pause = Math.max(...['，', '、', '：', ', ', ' '].map((mark) => head.lastIndexOf(mark)))
    const cut = stop > head.length / 4 ? stop + 1 : pause > head.length / 4 ? pause + 1 : head.length
    out.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  return rest ? [...out, rest] : out
}
