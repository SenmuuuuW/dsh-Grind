/** 国内各家怎么发。照各家官方文档写，2026 年 12 月核对。资料表在 `model/voices/kinds-cn.ts`。 */
import { randomUUID } from 'node:crypto'

import type { AudioClip } from '../lecture/speech.js'
import { post } from './abroad.js'
import type { Speaker } from './index.js'
import { minimaxCall } from './minimax.js'
import { bearer, openAiCall } from './openai.js'
import { VoiceFault } from './run.js'
import type { Ask, Call, Net } from './run.js'
import { aliyunUrl, huaweiHeaders, mobvoiSign, tencentHeaders, xunfeiUrl, youdaoSign } from './sign.js'
import { talk } from './socket.js'
import { at, reasonIn } from './sound.js'
import { nameOf, place, told, tongue } from './tongue.js'

/** 有的服务把括号里的字当成「笑一下」「停一下」的记号，不会念出来。换成逗号，字还在，停顿也还在。 */
export const noMarks = (text: string): string => text
  .replace(/[()（）[\]【】]/g, /[\u4e00-\u9fff]/.test(text) ? '，' : ', ')
  .replace(/[,，]\s*(?=[,，。！？；：.!?;:])/g, '').replace(/([，。！？；：])[，]+/g, '$1').replace(/^[,，\s]+|[,，\s]+$/g, '').trim()

const mimo = (ask: Ask): Call => post(`${ask.base}/chat/completions`, { 'api-key': ask.key },
  { model: ask.model, messages: [{ role: 'assistant', content: noMarks(ask.text) }], audio: { format: 'wav', voice: ask.voice } }, { path: 'choices.0.message.audio.data' })

/** 阿里百炼：新老几种型号共用一把 Key，地址和字段各是各的。声音给的是下载地址。 */
const bailian = (ask: Ask): Call => {
  const work = ask.extra.workspace?.trim()
  const base = work && /^[\w-]+$/.test(work) ? ask.base.replace('//trial.', `//${work}.`) : ask.base
  if (/^qwen3?-tts|^qwen3-/.test(ask.model)) {
    return post(`${base}/api/v1/services/aigc/multimodal-generation/generation`, bearer(ask.key), { model: ask.model, input: { text: ask.text, voice: ask.voice, language_type: 'Auto', ...told(ask, () => ({ language_type: nameOf(ask) })) } }, { path: 'output.audio.url' })
  }
  return post(`${base}/api/v1/services/audio/tts/SpeechSynthesizer`, bearer(ask.key),
    { model: ask.model, input: { text: noMarks(ask.text), voice: ask.voice, format: 'mp3', sample_rate: 24000, language_hints: [tongue(ask)] } }, { path: 'output.audio.url' })
}

const doubao = (ask: Ask): Call => post(`${ask.base}/api/v3/text-to-speech/${encodeURIComponent(ask.voice)}/streaming`, { 'x-api-key': ask.key }, {
  text: ask.text, model_id: ask.model, ...told(ask, (lang) => ({ language_code: lang })), output_format: { format: 'mp3', sample_rate: 24000 }, enable_inline_tag: false,
}, { path: 'audio' })

/** 豆包 2.0：老账号没有新的 API Key，用应用编号加 Access Token。 */
const doubao2 = (ask: Ask): Call => post(`${ask.base}/api/v3/tts/unidirectional`, {
  ...(ask.extra.appid ? { 'x-api-app-id': ask.extra.appid, 'x-api-access-key': ask.key } : { 'x-api-key': ask.key }), 'x-api-resource-id': ask.model, 'x-api-request-id': randomUUID(),
}, {
  user: { uid: 'dsh-grind' },
  req_params: { text: ask.text, speaker: ask.voice, audio_params: { format: 'mp3', sample_rate: 24000 }, ...told(ask, () => ({ additions: JSON.stringify({ explicit_language: place(ask).toLowerCase() }) })) },
}, { path: 'data' })

const tencent = (ask: Ask): Call => {
  const body = JSON.stringify({ Text: ask.text, SessionId: randomUUID(), VoiceType: Number(ask.voice), Codec: 'mp3', SampleRate: 16000, PrimaryLanguage: tongue(ask) === 'en' ? 2 : 1 })
  const url = new URL(ask.base)
  return { url: url.href, body, path: 'Response.Audio', headers: tencentHeaders({ id: ask.extra.id ?? '', key: ask.key, host: url.host, service: 'tts', action: 'TextToVoice', version: '2019-08-23', region: 'ap-guangzhou', body, now: ask.now }) }
}

const baidu = (ask: Ask): Call => post(`${ask.base}/rest/2.0/speech/publiccloudspeech/v1/tts`, bearer(ask.key), { text: ask.text, voice: ask.voice, lang: 'zh', format: 'mp3', sample_rate: 16000 })

const youdao = (ask: Ask): Call => {
  const salt = randomUUID()
  const id = ask.extra.id ?? ''
  const { sign, curtime } = youdaoSign({ id, key: ask.key, text: ask.text, salt, now: ask.now })
  return {
    url: `${ask.base}/ttsapi`, headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ q: ask.text, appKey: id, salt, sign, signType: 'v3', curtime, format: 'mp3', voiceName: ask.voice }).toString(),
  }
}

const huawei = (ask: Ask): Call => {
  const url = new URL(`${ask.base}/v1/${encodeURIComponent(ask.extra.project ?? '')}/tts`)
  const body = JSON.stringify({ text: ask.text, config: { audio_format: 'mp3', sample_rate: '16000', property: ask.voice } })
  return { url: url.href, body, path: 'result.data', headers: huaweiHeaders({ id: ask.extra.id ?? '', key: ask.key, url, body, now: ask.now }) }
}

const mobvoi = (ask: Ask): Call => {
  const stamp = String(Math.floor(ask.now.getTime() / 1000))
  const id = ask.extra.id ?? ''
  return post(`${ask.base}/api/tts/v1`, {}, { text: ask.text, speaker: ask.voice, audio_type: 'mp3', speed: 1, rate: 24000, appkey: id, timestamp: stamp, signature: mobvoiSign(id, ask.key, stamp) })
}

/** 讯飞只有 WebSocket。地址照样写成 https，连的时候换。 */
const socketUrl = (ask: Ask): string => xunfeiUrl({ base: ask.base.replace(/^http/, 'ws'), id: ask.extra.apikey ?? '', key: ask.key, now: ask.now })
const base64 = (text: string): string => Buffer.from(text, 'utf8').toString('base64')
const soundAt = (message: unknown, path: string): Buffer | undefined => { const text = at(message, path); return typeof text === 'string' && text ? Buffer.from(text, 'base64') : undefined }
const mp3 = (audio: Buffer): AudioClip => ({ audio, contentType: 'audio/mpeg' })

const xunfei: Speaker = async (ask, net) => mp3(await talk({
  url: socketUrl(ask),
  first: [JSON.stringify({ common: { app_id: ask.extra.appid }, business: { aue: 'lame', sfl: 1, auf: 'audio/L16;rate=16000', vcn: ask.voice, tte: 'UTF8' }, data: { status: 2, text: base64(ask.text) } })],
  hear: (message) => (at(message, 'code') ? { fault: message } : { sound: soundAt(message, 'data.audio'), done: at(message, 'data.status') === 2 }),
}, net))

const spark: Speaker = async (ask, net) => mp3(await talk({
  url: socketUrl(ask),
  first: [JSON.stringify({
    header: { app_id: ask.extra.appid, status: 2 }, parameter: { tts: { vcn: ask.voice, speed: 50, volume: 50, pitch: 50, audio: { encoding: 'lame', sample_rate: 24000, channels: 1, bit_depth: 16, frame_size: 0 } } },
    payload: { text: { encoding: 'utf8', compress: 'raw', format: 'plain', status: 2, seq: 0, text: base64(ask.text) } },
  })],
  hear: (message) => (at(message, 'header.code') ? { fault: at(message, 'header') } : { sound: soundAt(message, 'payload.audio.audio'), done: at(message, 'payload.audio.status') === 2 }),
}, net))

/** 要先拿钥匙换一张令牌的。令牌能用很久，换来先记着，过期前几分钟再换。 */
const tokens = new Map<string, { readonly token: string; readonly until: number }>()
async function tokenFor(name: string, now: Date, net: Net, url: string, read: (reply: unknown) => { readonly token: unknown; readonly until: number }): Promise<string> {
  const kept = tokens.get(name)
  if (kept && kept.until - 300_000 > now.getTime()) return kept.token
  const reply = await net.send(url, { redirect: 'error', signal: net.signal })
  const value = await reply.json().catch(() => undefined) as unknown
  const { token, until } = read(value)
  if (typeof token !== 'string' || !token) throw new VoiceFault(reply.ok ? 401 : reply.status, (reasonIn(value) ?? 'no token').slice(0, 200))
  tokens.set(name, { token, until })
  return token
}

const aliyun: Speaker = async (ask, net) => {
  const id = ask.extra.id ?? ''
  const token = await tokenFor(`aliyun ${id} ${ask.key}`, ask.now, net,
    aliyunUrl({ base: 'https://nls-meta.cn-shanghai.aliyuncs.com', id, key: ask.key, salt: randomUUID(), now: ask.now, params: { Action: 'CreateToken', RegionId: 'cn-shanghai', Version: '2019-02-28' } }),
    (reply) => ({ token: at(reply, 'Token.Id'), until: Number(at(reply, 'Token.ExpireTime')) * 1000 }))
  return post(`${ask.base}/stream/v1/tts`, { 'x-nls-token': token }, { appkey: ask.extra.appid, token, text: ask.text, format: 'mp3', voice: ask.voice, sample_rate: 16000 })
}

const DATABAKER: Readonly<Record<string, string>> = { zh: 'ZH', en: 'ENG', ja: 'JP', ko: 'KR', fr: 'FR', es: 'ESP', pt: 'BRA', yue: 'CAT', th: 'THA' }
const databaker: Speaker = async (ask, net) => {
  const id = ask.extra.id ?? ''
  const query = new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: ask.key }).toString()
  const token = await tokenFor(`databaker ${id} ${ask.key}`, ask.now, net, `${ask.base}/oauth/2.0/token?${query}`, (reply) => ({ token: at(reply, 'access_token'), until: ask.now.getTime() + Number(at(reply, 'expires_in') ?? 3600) * 1000 }))
  return post(`${ask.base}/tts`, {}, { access_token: token, version: '2.1', tts_params: { domain: '1', language: DATABAKER[tongue(ask)] ?? 'ZH', voice_name: ask.voice, text: ask.text, audio_fmt: 'MP3', sample_rate: 16000 } })
}

export const CN: Readonly<Record<string, Speaker>> = {
  mimo, bailian, doubao, doubao2, tencent, baidu, youdao, huawei, mobvoi, xunfei, spark, aliyun, databaker, minimax: minimaxCall,
  // 它的声音编号前面要带上型号
  siliconflow: (ask) => openAiCall({ ...ask, text: noMarks(ask.text), voice: ask.voice.includes(':') ? ask.voice : `${ask.model}:${ask.voice}` }),
  zhipu: openAiCall,
  stepfun: (ask) => openAiCall({ ...ask, text: noMarks(ask.text) }),
  moark: (ask) => post(`${ask.base}/audio/speech`, bearer(ask.key), { model: ask.model, input: ask.text, response_data_format: 'blob', ...(ask.voice === 'default' ? {} : { voice: ask.voice }) }),
  aispeech: (ask) => post(`${ask.base}/runtime/v2/synthesize?${new URLSearchParams({ voiceId: ask.voice, productId: ask.extra.id ?? '', apikey: ask.key }).toString()}`, {},
    { context: { productId: ask.extra.id }, request: { requestId: randomUUID(), audio: { audioType: 'mp3', sampleRate: 16000 }, tts: { text: ask.text, textType: 'text', voiceId: ask.voice } } }),
}
