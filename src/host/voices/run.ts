/**
 * 发一次合成请求，把回来的东西变成声音。每家只说清楚「发什么」，怎么认返回、怎么报错都在这里。
 *
 * - 密钥只发给学习者填的那个地址。声音要再去别的地址下载的，不带密钥。
 * - 有的服务出错也回 200，错误写在 JSON 里，所以没找到声音就当出错，把它说的话带回来。
 */
import type { AudioClip } from '../lecture/speech.js'
import { isAllowedTtsUrl } from '../../model/tts-types.js'
import { at, decoded, findSound, joined, pieces, reasonIn, soundType, withHeader } from './sound.js'
import type { Found } from './sound.js'

export interface Ask {
  readonly text: string
  readonly voice: string
  readonly model: string
  readonly format: 'wav' | 'mp3' | 'opus' | 'aac' | 'flac'
  /** 服务地址，末尾没有斜杠。 */
  readonly base: string
  readonly key: string
  /** 这家另外要填的：地区、应用编号、第二把钥匙。 */
  readonly extra: Readonly<Record<string, string>>
  readonly now: Date
}

export interface Call {
  readonly url: string
  readonly method?: 'GET' | 'POST'
  readonly headers?: Readonly<Record<string, string>>
  readonly body?: string | FormData
  /** 声音在 JSON 的哪里。不写就自己找。 */
  readonly path?: string
  /** 回来的是没有文件头的 16 位波形，每秒这么多个点。 */
  readonly pcm?: number
}

/** 出了什么事。`status` 是 HTTP 的，没连上就没有。`said` 是对方的原话。 */
export class VoiceFault extends Error {
  constructor(readonly status: number | undefined, readonly said: string) { super(said) }
}

export interface Net {
  readonly send: typeof fetch
  readonly signal: AbortSignal
  /** 怎么连 WebSocket。测试里换成假的。 */
  readonly dial?: ((url: string) => WebSocket) | undefined
}

const MOST_BYTES = 40 * 1024 * 1024
const json = (text: string): unknown => { try { return JSON.parse(text) as unknown } catch { return undefined } }

async function bytesOf(reply: Response): Promise<Buffer> {
  const bytes = Buffer.from(await reply.arrayBuffer())
  if (bytes.length > MOST_BYTES) throw new VoiceFault(reply.status, 'audio is too large')
  return bytes
}

/** 一行一段 JSON 的，或者 `data: {…}` 一段一段推过来的。 */
function linesOf(text: string): unknown[] {
  return text.split(/\r?\n/).map((line) => line.replace(/^data:\s*/, '').trim()).filter((line) => line.startsWith('{')).map(json).filter((one) => one !== undefined)
}

const clipOf = (bytes: Buffer, call: Call, said = ''): AudioClip | undefined => {
  const type = soundType(bytes)
  if (type) return { audio: bytes, contentType: type }
  if (call.pcm && bytes.length > 0) return { audio: withHeader(bytes, call.pcm), contentType: 'audio/wav' }
  // 认不出是什么，可它自己说是声音
  const named = said.split(';')[0]!.trim().toLowerCase()
  return bytes.length >= 32 && named.startsWith('audio/') ? { audio: bytes, contentType: named } : undefined
}

async function follow(found: Found, call: Call, { send, signal }: Net): Promise<AudioClip | undefined> {
  if ('sound' in found) return clipOf(found.sound, call)
  // 有的云存储给的是 http 地址，换成 https 一样能下
  const url = found.link.replace(/^http:\/\/(?=[^/]*\.(?:aliyuncs|myqcloud|volces|baidubce)\.com)/, 'https://')
  if (!isAllowedTtsUrl(url)) throw new VoiceFault(undefined, 'the audio link is not https')
  const reply = await send(url, { signal })
  if (!reply.ok) throw new VoiceFault(reply.status, `audio download: HTTP ${reply.status}`)
  return clipOf(await bytesOf(reply), call, reply.headers.get('content-type') ?? '')
}

/** 把 JSON（可能是好几段）里的声音找出来。 */
async function heard(values: readonly unknown[], call: Call, net: Net): Promise<AudioClip | undefined> {
  const found = values.flatMap((value): Found[] => {
    const inside = call.path === undefined ? undefined : at(value, call.path)
    const one = typeof inside === 'string' ? decoded(inside, call.pcm !== undefined || values.length > 1) : findSound(value)
    return one ? [one] : []
  })
  const sounds = found.flatMap((one) => ('sound' in one ? [one.sound] : []))
  if (sounds.length > 0) return clipOf(Buffer.concat(sounds), call)
  return found[0] ? follow(found[0], call, net) : undefined
}

export async function listen(call: Call, net: Net): Promise<AudioClip> {
  const reply = await net.send(call.url, {
    method: call.method ?? 'POST', redirect: 'error', signal: net.signal, headers: call.headers ?? {}, ...(call.body === undefined ? {} : { body: call.body }),
  })
  const bytes = await bytesOf(reply)
  const type = reply.headers.get('content-type') ?? ''
  // 没有文件头的波形，开头碰巧像 `{` 也不能当成 JSON
  const worded = /json|text|event-stream|xml|html/i.test(type) || (call.pcm === undefined && /^\s*[{[]/.test(bytes.toString('latin1', 0, 8)))
  if (!reply.ok) {
    const said = bytes.toString('utf8', 0, 4000).trim()
    throw new VoiceFault(reply.status, (reasonIn(json(said) ?? linesOf(said).at(-1)) ?? (/^\s*</.test(said) ? '' : said)).slice(0, 200))
  }
  if (!worded || soundType(bytes)) {
    const clip = clipOf(bytes, call, type)
    if (clip) return clip
    throw new VoiceFault(reply.status, bytes.length < 32 ? 'empty audio response' : 'the reply is not audio')
  }
  const said = bytes.toString('utf8')
  const whole = json(said)
  const values = whole === undefined ? linesOf(said) : Array.isArray(whole) ? whole : [whole]
  // 有的把波形标成 text/plain
  const clip = values.length === 0 && call.pcm && !/^\s*</.test(said) ? clipOf(bytes, call) : await heard(values, call, net)
  if (clip) return clip
  throw new VoiceFault(reply.status, (reasonIn(values.at(-1)) ?? 'no audio in the reply').slice(0, 200))
}

/** 太长的切成几段，一段一段合成再接起来。 */
export async function listenAll(text: string, most: number, one: (part: string) => Promise<AudioClip>): Promise<AudioClip> {
  const clips: AudioClip[] = []
  for (const part of pieces(text, most)) clips.push(await one(part))
  if (clips.length === 0) throw new VoiceFault(undefined, 'nothing to say')
  return joined(clips)
}
