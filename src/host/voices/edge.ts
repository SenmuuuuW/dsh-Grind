/** Edge 浏览器的声音：直接连微软的朗读接口，不用另装服务。走 WebSocket，令牌在本地算。 */
import { createHash, randomBytes } from 'node:crypto'
import WebSocket from 'ws'
import type { AudioClip } from '../lecture/speech.js'
import type { Speaker } from './index.js'
import type { Ask, Net } from './run.js'
import { VoiceFault } from './run.js'
import { inVoice } from './tongue.js'

/** 声音名单的地址。只认 Edge 浏览器的 User-Agent，不用钥匙。 */
export const EDGE_VOICES_URL = 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=6A5AA1D4EAFF4E9FB37E23D68491D6F4'
export const EDGE_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4'
const WSS_URL = 'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1'
const VERSION = '2-143.0.3650.75'
const FORMAT = 'audio-24khz-48kbitrate-mono-mp3'
/** 一次合成总共最多等这么久；客户端的耐心是 25 秒，重试也得赶在它放弃之前。 */
const TIMEOUT_MS = 20_000
/** 一次连线最多等这么久；没动静就先掐掉重连，免得一次卡住把重试的时间也耗光。 */
const ATTEMPT_MS = 12_000
const XML: Readonly<Record<string, string>> = { '&': '&#38;', '<': '&#60;', '>': '&#62;', "'": '&#39;', '"': '&#34;' }
const inXml = (value: string): string => value.replace(/[<>&'"]/g, (one) => XML[one] ?? one)

// Sec-MS-GEC v2 的算法抄自 msedge-tts（MIT，Copyright (c) 2023 Migushthe2nd）和 rany2/edge-tts 的分析，
// 见 https://github.com/Migushthe2nd/MsEdgeTTS/blob/main/src/SecMsGec.ts 。微软只认这种带校验的令牌。
const COPYRIGHT = 'Copyright (C) Microsoft Corporation. All rights reserved.'
const SWAP_FIRST = { word: 0xEF0569FB, sum: 0x76F50F34, product: 0xC3EFEA97 }
const SWAP_SECOND = { word: 0xC31713DB, sum: 0x1881CE3C, product: 0x35BD1EC9 }
const MIX_FIRST = [0xCF98B111, 0x87085B9F, 0x12CEB96D, 0x257E1D83]
const MIX_SECOND = [0xA27416F5, 0xD38396FF, 0x7C932B89, 0xBFA49F69]
const swapHalves = (value: number): number => ((value << 16) | (value >>> 16)) >>> 0
const swapTerm = (word: number, key: number, m: { readonly word: number; readonly sum: number; readonly product: number }): number => {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), m.word)
  const product = Math.imul(swapHalves(sum), m.sum) >>> 0
  return (Math.imul(swapHalves(product), m.product) + product) >>> 0
}
const swapAndMultiply = (value: number, more: readonly number[]): number => {
  let one = value
  for (const m of more) one = Math.imul(swapHalves(one), m) >>> 0
  return one
}
function cs64(message: Buffer, digest: Buffer): Buffer {
  const firstKey = (digest.readUInt32LE(0) | 1) >>> 0
  const secondKey = (digest.readUInt32LE(4) | 1) >>> 0
  const padded = Buffer.alloc(Math.ceil(message.length / 8) * 8)
  message.copy(padded)
  let swapSum = 0
  let lastSwap = 0
  let mix = 0
  let mixSum = 0
  for (let at = 0; at < padded.length; at += 8) {
    const first = padded.readUInt32LE(at)
    const second = padded.readUInt32LE(at + 4)
    const firstSwap = swapTerm(first, firstKey, SWAP_FIRST)
    lastSwap = swapTerm(second, secondKey, SWAP_SECOND)
    swapSum = (swapSum + firstSwap + lastSwap) >>> 0
    mix = swapAndMultiply(Math.imul(mix + first, firstKey), MIX_FIRST)
    mixSum = (mixSum + mix) >>> 0
    mix = swapAndMultiply(Math.imul(mix + second, secondKey), MIX_SECOND)
    mixSum = (mixSum + mix) >>> 0
  }
  const out = Buffer.alloc(8)
  out.writeUInt32LE((lastSwap ^ mix) >>> 0, 0)
  out.writeUInt32LE((swapSum ^ mixSum) >>> 0, 4)
  return out
}
/** 这一分钟的令牌。`now` 是毫秒时间戳，测试里可以填死。 */
export function edgeToken(now = Date.now()): string {
  let ticks = Math.floor(now / 1000) + 11644473600
  ticks -= ticks % 300
  const message = Buffer.from(`${COPYRIGHT}${ticks}0000000${TRUSTED_CLIENT_TOKEN}`, 'utf8')
  const digest = createHash('sha256').update(message).digest()
  return `${cs64(message, digest).toString('hex').toUpperCase()}-${digest.toString('hex').toUpperCase()}`
}
const speechUrl = (now = Date.now()): string => {
  const connection = randomBytes(16).toString('hex')
  return `${WSS_URL}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&ConnectionId=${connection}&Sec-MS-GEC=${edgeToken(now)}&Sec-MS-GEC-Version=${VERSION}`
}

/** 一条 WebSocket 的同步接口，测试里换成假的。 */
export interface EdgeLine {
  onopen?: (() => void) | null
  onmessage?: ((event: { data: unknown }) => void) | null
  onerror?: ((error: unknown) => void) | null
  onclose?: (() => void) | null
  send(data: string): void
  close(): void
}
export type EdgeDial = (url: string, headers: Readonly<Record<string, string>>) => EdgeLine

const stamp = (): string => new Date().toUTCString()
const configFrame = (): string => `X-Timestamp:${stamp()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n${JSON.stringify({ context: { synthesis: { audio: { metadataoptions: { sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'false' }, outputFormat: FORMAT } } } })}\r\n`
const ssmlFrame = (id: string, voice: string, text: string): string => `X-Timestamp:${stamp()}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\nX-RequestId:${id}\r\n\r\n<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${inVoice(voice)}'><voice name='${inXml(voice)}'><prosody pitch='+0Hz' rate='+0%' volume='+0%'>${inXml(text)}</prosody></voice></speak>`

/** 把一帧二进制消息里的音频剥出来：开头两个字节是头有多长。 */
const soundIn = (data: unknown): Buffer => {
  const bytes = Buffer.isBuffer(data) ? data : data instanceof ArrayBuffer ? Buffer.from(data) : Array.isArray(data) ? Buffer.concat((data as unknown[]).map((one) => Buffer.from(one as ArrayBuffer))) : Buffer.alloc(0)
  if (bytes.length < 2) return Buffer.alloc(0)
  const head = bytes.readUInt16BE(0)
  return head + 2 <= bytes.length ? bytes.subarray(head + 2) : Buffer.alloc(0)
}
const textOf = (data: unknown): string => (typeof data === 'string' ? data : Buffer.isBuffer(data) ? data.toString('utf8') : '')

/** 换成 Edge 自己的 ws；全局的 WebSocket 在 Node 里带不了 User-Agent。 */
export const edgeDial: EdgeDial = (url, headers) => new WebSocket(url, { headers }) as unknown as EdgeLine

/** 连上以后发配置和要念的字，把回来的声音收齐。 */
function speak(ask: Ask, signal: AbortSignal, dial: EdgeDial, waitMs: number): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    let line: EdgeLine
    try { line = dial(speechUrl(ask.now.getTime()), { 'User-Agent': EDGE_UA }) } catch (error) { reject(error); return }
    const parts: Buffer[] = []
    let ready = false
    let over = false
    const request = randomBytes(16).toString('hex')
    const stop = (error?: unknown): void => {
      if (over) return
      over = true
      clearTimeout(timer)
      signal.removeEventListener('abort', cut)
      try { line.close() } catch { /* 已经断了 */ }
      if (error === undefined && parts.length > 0) resolve(Buffer.concat(parts))
      else reject(error ?? new VoiceFault(undefined, 'no audio in the reply'))
    }
    const cut = (): void => stop(signal.reason ?? new Error('aborted'))
    const timer = setTimeout(() => stop(new VoiceFault(undefined, 'Timed out waiting for the voice')), waitMs)
    if (signal.aborted) { cut(); return }
    signal.addEventListener('abort', cut, { once: true })
    line.onopen = () => {
      ready = true
      line.send(configFrame())
      line.send(ssmlFrame(request, ask.voice, ask.text))
    }
    line.onmessage = (event) => {
      if (over) return
      const data = event.data
      if (typeof data === 'string') {
        if (data.includes('Path:turn.end')) stop()
        return
      }
      const sound = soundIn(data)
      if (sound.length > 0) parts.push(sound)
    }
    line.onerror = () => stop(new VoiceFault(undefined, 'the connection was refused. The voice service may be blocked'))
    line.onclose = () => stop(ready ? new VoiceFault(undefined, 'the connection closed early') : new VoiceFault(undefined, 'the connection was refused. The voice service may be blocked'))
  })
}

/** 微软的接口偶尔半路断线或握手超时，等一下再连一次就好了；连着几次都不行才算真失败。 */
const TRIES = 3
const AGAIN_MS = 300
const wait = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms) })
/** 合成一句。`dial` 只在测试里用；平时换成带 User-Agent 的 ws。 */
export const edge: Speaker = async (ask: Ask, net: Net): Promise<AudioClip> => {
  if (!ask.voice) throw new VoiceFault(undefined, 'the voice is missing')
  const until = Date.now() + TIMEOUT_MS
  for (let tries = 1; ; tries += 1) {
    const left = until - Date.now()
    try {
      const audio = await speak(ask, net.signal, (url, headers) => net.dial === undefined ? edgeDial(url, headers) : net.dial(url) as unknown as EdgeLine, tries < TRIES ? Math.min(left, ATTEMPT_MS) : left)
      return { audio, contentType: 'audio/mpeg' }
    } catch (error) {
      const more = tries < TRIES && !net.signal.aborted && until - Date.now() > AGAIN_MS * tries + 1000
      if (!more) {
        if (error instanceof VoiceFault) throw error
        const said = error instanceof Error ? error.message : String(error)
        throw new VoiceFault(undefined, (said || 'no audio in the reply').slice(0, 200))
      }
    }
    await wait(AGAIN_MS * tries)
  }
}
