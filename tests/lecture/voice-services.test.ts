/** 自己接的配音服务：每一家都用假的服务念一遍，看地址、钥匙、要念的字发得对不对，回来的声音认不认得出。没有连外网。 */
import { createHash } from 'node:crypto'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { aliyunUrl, awsHeaders, huaweiHeaders, mobvoiSign, tencentHeaders } from '../../src/host/voices/sign.js'
import { joined, pieces, soundType } from '../../src/host/voices/sound.js'
import { noMarks } from '../../src/host/voices/cn.js'
import { say, voicesFrom } from '../../src/host/voices/index.js'
import { rowsIn } from '../../src/host/voices/lists.js'
import { VoiceFault } from '../../src/host/voices/run.js'
import { edgeToken } from '../../src/host/voices/edge.js'
import type { Net } from '../../src/host/voices/run.js'
import { tongueOf } from '../../src/host/voices/tongue.js'
import { withHeader } from '../../src/host/voices/sound.js'
import type { VoiceKind } from '../../src/model/voices/kind.js'
import { VOICE_KINDS, kindOf } from '../../src/model/voices/kinds.js'
import { OpenAiTtsEndpointSchema } from '../../src/model/tts.js'

// 内置的 Edge 直接连微软，测试里把那条 WebSocket 换成假的，不连外网。
const MP3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(200, 7)])
const PCM = Buffer.alloc(400, 3)
const WAV = withHeader(PCM, 24000)
const b64 = (bytes: Buffer): string => bytes.toString('base64')
const json = (value: unknown, status = 200): Response => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } })
const sound = (bytes: Buffer = MP3, type = 'audio/mpeg'): Response => new Response(new Uint8Array(bytes), { headers: { 'content-type': type } })
const lines = (...values: unknown[]): Response => new Response(values.map((one) => JSON.stringify(one)).join('\n'), { headers: { 'content-type': 'text/plain' } })

interface Sent { readonly url: string; readonly method: string; readonly headers: Headers; readonly body: string }
const KEY = 'secret-key-123456'

/** 一家一行：第一次请求发到哪，它会怎么回。不写怎么回的，就是直接回一段声音。 */
const EXPECT: Readonly<Record<string, readonly [string, (sent: Sent) => Response] | readonly [string]>> = {
  mimo: ['https://api.xiaomimimo.com/v1/chat/completions', () => json({ choices: [{ message: { audio: { data: b64(WAV) } } }] })],
  doubao: ['https://voice.cn-beijing.volces.com/api/v3/text-to-speech/multi_female_vv_v3_uranus_bigtts/streaming', () => lines({ event: 'ready' }, { event: 'audio', audio: b64(MP3.subarray(0, 90)) }, { event: 'audio', audio: b64(MP3.subarray(90)) }, { event: 'final', is_final: true })],
  doubao2: ['https://openspeech.bytedance.com/api/v3/tts/unidirectional', () => lines({ code: 0, data: b64(MP3) }, { code: 0, data: null }, { code: 20000000, message: 'OK' })],
  bailian: ['https://trial.cn-beijing.maas.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer', () => json({ output: { audio: { url: 'http://dashscope-result.oss-cn-beijing.aliyuncs.com/one.mp3?sign=a', data: '' } } })],
  minimax: ['https://api.minimax.cn/v1/t2a_v2', () => json({ data: { audio: MP3.toString('hex'), status: 2 }, base_resp: { status_code: 0, status_msg: 'success' } })],
  'minimax-io': ['https://api.minimax.io/v1/t2a_v2', () => json({ data: { audio: MP3.toString('hex') }, base_resp: { status_code: 0 } })],
  siliconflow: ['https://api.siliconflow.cn/v1/audio/speech'], zhipu: ['https://open.bigmodel.cn/api/paas/v4/audio/speech', () => sound(WAV, 'audio/wav')], stepfun: ['https://api.stepfun.com/v1/audio/speech'],
  moark: ['https://api.moark.com/v1/audio/speech', () => sound(WAV, 'application/octet-stream')],
  tencent: ['https://tts.tencentcloudapi.com/', () => json({ Response: { Audio: b64(MP3), RequestId: 'x' } })],
  baidu: ['https://aip.baidubce.com/rest/2.0/speech/publiccloudspeech/v1/tts'], youdao: ['https://openapi.youdao.com/ttsapi'],
  huawei: ['https://sis-ext.cn-north-4.myhuaweicloud.com/v1/project-value/tts', () => json({ trace_id: 'x', result: { data: b64(MP3) } })],
  mobvoi: ['https://open.mobvoi.com/api/tts/v1'], aispeech: ['https://tts.duiopen.com/runtime/v2/synthesize?voiceId=sp_index_yyqiaf&productId=id-value&apikey=secret-key-123456'],
  aliyun: ['https://nls-meta.cn-shanghai.aliyuncs.com/?AccessKeyId=id-value&Action=CreateToken', ({ url }) => (url.includes('CreateToken') ? json({ Token: { Id: 'tok', ExpireTime: 4_000_000_000 } }) : sound())],
  databaker: ['https://openapi.data-baker.com/oauth/2.0/token?grant_type=client_credentials', ({ url }) => (url.includes('/oauth/') ? json({ access_token: 'tok', expires_in: 86400 }) : sound())],

  azure: ['https://eastasia.tts.speech.microsoft.com/cognitiveservices/v1'], openrouter: ['https://openrouter.ai/api/v1/audio/speech', () => sound(WAV, 'audio/wav')],
  gemini: ['https://generativelanguage.googleapis.com/v1beta/models/', () => json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: b64(PCM) } }] } }] })],
  google: ['https://texttospeech.googleapis.com/v1/text:synthesize', () => json({ audioContent: b64(MP3) })], elevenlabs: ['https://api.elevenlabs.io/v1/text-to-speech/'], polly: ['https://polly.us-east-1.amazonaws.com/v1/speech'],
  fish: ['https://api.fish.audio/v1/tts'], xai: ['https://api.grok.com/v1/tts'], mistral: ['https://api.mistral.ai/v1/audio/speech', () => json({ audio_data: b64(MP3) })], inworld: ['https://api.inworld.ai/v1/audio/speech'],
  cartesia: ['https://api.cartesia.ai/tts/bytes'], deepgram: ['https://api.deepgram.com/v'], together: ['https://api.together.ai/v1/audio/speech'], deepinfra: ['https://api.deepinfra.com/v1/openai/audio/speech'],
  assemblyai: ['https://tts.us.assemblyai.com/v1/openai/audio/speech'], speechify: ['https://api.speechify.ai/v1/audio/stream'], murf: ['https://global.api.murf.ai/v1/speech/stream'], smallest: ['https://api.smallest.ai/waves/v1/tts'],
  soniox: ['https://tts-rt.soniox.com/tts'], heygen: ['https://api.heygen.com/v3/models/audio/tts', () => json({ data: { audio_url: 'https://files.heygen.com/one.mp3' } })], nvidia: ['https://877104f7-e885-42b9-8de8-f6e4c6303969.invocation.api.nvcf.nvidia.com/v1/audio/synthesize', () => sound(PCM, 'application/octet-stream')],
  naver: ['https://naveropenapi.apigw.ntruss.com/tts-premium/v1/tts'], ibm: ['https://api.us-south.text-to-speech.watson.cloud.ibm.com/v1/synthesize?voice='],
  neuphonic: ['https://api.neuphonic.com/sse/speak/zh', () => new Response([PCM.subarray(0, 200), PCM.subarray(200)].map((one) => `event: message\ndata: ${JSON.stringify({ status_code: 200, data: { audio: b64(one) } })}\n`).join('\n'), { headers: { 'content-type': 'text/event-stream' } })],
  gradium: ['https://api.gradium.ai/api/speech/tts', () => sound(WAV, 'audio/wav')], rime: ['https://coda.api.rime.ai/'], groq: ['https://api.groq.com/openai/v1/audio/speech', () => sound(WAV, 'audio/wav')], unreal: ['https://api.v8.unrealspeech.com/stream'],

  voicevox: ['http://127.0.0.1:50021/audio_query?text=', ({ url }) => (url.includes('audio_query') ? json({ accent_phrases: [], kana: '' }) : sound(WAV, 'audio/wav'))],
  aivis: ['http://127.0.0.1:10101/audio_query?text=', ({ url }) => (url.includes('audio_query') ? json({ accent_phrases: [] }) : sound(WAV, 'audio/wav'))],
  alltalk: ['http://127.0.0.1:7851/api/tts-generate', ({ url }) => (url.includes('generate') ? json({ status: 'generate-success', output_file_url: '/audio/one.wav' }) : sound(WAV, 'audio/wav'))],
  cosyvoice: ['http://127.0.0.1:50000/inference_sft', () => sound(PCM, 'text/plain')],
  'breeze-home': ['http://127.0.0.1:7860/v1/audio/speech', () => sound(PCM, 'audio/pcm')],
}

async function read(url: string, init: RequestInit): Promise<Sent> {
  const { body } = init
  const text = body instanceof FormData ? [...body.entries()].map(([name, value]) => `${name}=${String(value)}`).join('&') : typeof body === 'string' ? body : ''
  return { url, method: init.method ?? 'GET', headers: new Headers(init.headers), body: text }
}

function fake(answer: (sent: Sent) => Response): { readonly net: Net; readonly sent: Sent[] } {
  const sent: Sent[] = []
  const send = (async (url: string | URL | Request, init: RequestInit = {}) => {
    const one = await read(String(url), init)
    sent.push(one)
    return /\.(?:mp3|wav)(?:\?|$)/.test(one.url) ? sound(one.url.includes('.wav') ? WAV : MP3) : answer(one)
  }) as typeof fetch
  return { net: { send, signal: new AbortController().signal }, sent }
}

const EXTRA: Readonly<Record<string, string>> = { region: 'us-east-1', id: 'id-value', project: 'project-value', appid: 'app-value', apikey: 'api-value' }
function service(kind: VoiceKind, more: Partial<Parameters<typeof say>[0]> = {}): Parameters<typeof say>[0] {
  const extra = Object.fromEntries((kind.fields ?? []).filter(({ maybe, start }) => !maybe && start === undefined).map(({ id, hint }) => [id, EXTRA[id] ?? hint ?? 'x']))
  return { kind: kind.id, baseUrl: kind.base, model: kind.models[0] ?? '', responseFormat: kind.formats[0]!, extra, ...(kind.key === 'none' ? {} : { apiKey: KEY }), ...more }
}
const TEXT = '你好，今天讲导数。'

describe('每一家都念得出来', () => {
  const plain = VOICE_KINDS.filter(({ id }) => !['own', 'openai-like', 'xunfei', 'spark', 'edge'].includes(id))

  it.each(plain.map((kind) => [kind.id, kind] as const))('%s', async (id, kind) => {
    const [url, answer = () => sound()] = EXPECT[id] ?? [kind.base]
    const { net, sent } = fake(answer)
    const voice = kind.voices[0] ?? { voice: 'my-voice' }
    const clip = await say(service(kind), voice, TEXT, net)

    expect(sent[0]!.url.startsWith(url), `${sent[0]!.url} ≠ ${url}`).toBe(true)
    expect(soundType(clip.audio), '回来的得是播放器认得的声音').toBe(clip.contentType)
    const all = sent.map(({ url: to, body }) => { try { return decodeURIComponent(`${to} ${body}`.replaceAll('+', ' ')) } catch { return `${to} ${body}` } }).join('\n')
    expect(all).toContain('你好，今天讲导数')
    if (kind.voices[0] && voice.voice !== 'default') expect(`${all} ${sent.map(({ headers }) => JSON.stringify([...headers])).join(' ')}`).toContain(voice.voice)
    // 签名的几家钥匙不会原样发出去，别的都得带着
    if (kind.key === 'need' && !['tencent', 'youdao', 'huawei', 'mobvoi', 'aliyun', 'polly', 'ibm'].includes(id)) {
      expect(`${all} ${sent.map(({ headers }) => JSON.stringify([...headers])).join(' ')}`).toContain(KEY)
    }
  })

  it.each(['xunfei', 'spark'])('%s 走 WebSocket，一片一片收', async (id) => {
    const kind = kindOf(id)!
    const said: string[] = []
    const addresses: string[] = []
    const dial = (url: string): WebSocket => {
      addresses.push(url)
      const line = { binaryType: '', close: () => undefined, send: (text: string) => {
        said.push(text)
        const piece = (bytes: Buffer, status: number): unknown => (id === 'xunfei' ? { code: 0, data: { audio: b64(bytes), status } } : { header: { code: 0 }, payload: { audio: { audio: b64(bytes), status } } })
        for (const one of [piece(MP3.subarray(0, 50), 1), piece(MP3.subarray(50), 2)]) line.onmessage?.({ data: JSON.stringify(one) })
      } } as unknown as { onopen?: () => void; onmessage?: (event: { data: string }) => void }
      setTimeout(() => line.onopen?.(), 0)
      return line as unknown as WebSocket
    }
    const clip = await say(service(kind), kind.voices[0]!, TEXT, { ...fake(() => sound()).net, dial })
    expect(clip.audio.equals(MP3)).toBe(true)
    expect(addresses[0]).toMatch(/^wss:\/\/.+authorization=.+date=.+host=/)
    expect(addresses[0]).not.toContain(KEY)
    expect(said[0]).toContain(b64(Buffer.from(TEXT)))
  })

  it('edge 直接连微软：带浏览器身份、算好令牌，文本先转义，声音名单只带浏览器身份', async () => {
    const kind = kindOf('edge')!
    const fakeNet = fake(() => sound())
    const said: string[] = []
    const addresses: string[] = []
    let closed = 0
    const dial = (url: string): WebSocket => {
      addresses.push(url)
      const line = { close: () => { closed += 1 }, send: (text: string) => {
        said.push(text)
        if (text.includes('Path:speech.config')) {
          const head = Buffer.alloc(2); head.writeUInt16BE(4)
          line.onmessage?.({ data: Buffer.concat([head, Buffer.from('Path'), MP3.subarray(0, 50)]) })
          line.onmessage?.({ data: Buffer.concat([head, Buffer.from('Path'), MP3.subarray(50)]) })
        } else line.onmessage?.({ data: 'X-RequestId:x\r\nPath:turn.end\r\n\r\n{}' })
      } } as unknown as { onopen?: () => void; onmessage?: (event: { data: unknown }) => void }
      setTimeout(() => line.onopen?.(), 0)
      return line as unknown as WebSocket
    }
    const clip = await say(service(kind), { voice: 'zh-CN-XiaoxiaoNeural' }, '你好 <b>', { ...fakeNet.net, dial })
    expect(clip.audio.equals(MP3)).toBe(true)
    expect(fakeNet.sent).toEqual([])
    expect(closed).toBeGreaterThan(0)
    expect(addresses[0]).toMatch(/^wss:\/\/speech\.platform\.bing\.com\/.+Sec-MS-GEC=[0-9A-F]{16}-[0-9A-F]{64}&Sec-MS-GEC-Version=2-/)
    expect(addresses[0]).not.toContain('Authorization')
    expect(said[0]).toContain('Path:speech.config')
    expect(said[0]).toContain('audio-24khz-48kbitrate-mono-mp3')
    expect(said.join('\n')).toContain("voice name='zh-CN-XiaoxiaoNeural'")
    expect(said.join('\n')).toContain("xml:lang='zh-CN'")
    expect(said[1]).toContain('你好 &#60;b&#62;')
    const voiceList = fake(() => json([{ ShortName: 'zh-CN-XiaoxiaoNeural', FriendlyName: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', Locale: 'zh-CN', Gender: 'Female' }]))
    const rows = await voicesFrom(service(kind), '你好', voiceList.net)
    expect(rows).toEqual([{ voice: 'zh-CN-XiaoxiaoNeural', name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', about: 'zh-CN · Female' }])
    expect(voiceList.sent[0]!.url).toContain('voices/list?trustedclienttoken=')
    expect(voiceList.sent[0]!.headers.get('user-agent')).toContain('Edg/')
    expect(voiceList.sent[0]!.headers.get('authorization')).toBeNull()
  })
  it('edge 偶尔握手超时或半路断开：再连一次就成了，不会一句没念成', async () => {
    const kind = kindOf('edge')!
    const fakeNet = fake(() => sound())
    let dialed = 0
    const echo = (line: { onmessage?: (event: { data: unknown }) => void }, text: string): void => {
      if (text.includes('Path:speech.config')) {
        const head = Buffer.alloc(2); head.writeUInt16BE(4)
        line.onmessage?.({ data: Buffer.concat([head, Buffer.from('Path'), MP3]) })
      } else line.onmessage?.({ data: 'X-RequestId:x\r\nPath:turn.end\r\n\r\n{}' })
    }
    const dial = (): WebSocket => {
      dialed += 1
      const mine = dialed
      const line = { close: () => {}, send: (text: string) => { if (mine > 1) echo(line, text) } } as unknown as { onmessage?: (event: { data: unknown }) => void; onerror?: (error: unknown) => void; onopen?: () => void; close: () => void; send: (text: string) => void }
      if (mine === 1) setTimeout(() => line.onerror?.(Object.assign(new Error('socket hang up'), { code: 'ETIMEDOUT' })), 0)
      else setTimeout(() => line.onopen?.(), 0)
      return line as unknown as WebSocket
    }
    const clip = await say(service(kind), { voice: 'zh-CN-XiaoxiaoNeural' }, '你好。', { ...fakeNet.net, dial })
    expect(dialed).toBe(2)
    expect(clip.audio.equals(MP3)).toBe(true)
  })
  it('edge 一直连不上：试几次就报错，不会一直重连', async () => {
    const kind = kindOf('edge')!
    const fakeNet = fake(() => sound())
    let dialed = 0
    const dial = (): WebSocket => {
      dialed += 1
      const line = { close: () => {} } as unknown as { onerror?: (error: unknown) => void; onclose?: () => void; close: () => void }
      setTimeout(() => line.onerror?.(new Error('ETIMEDOUT')), 0)
      return line as unknown as WebSocket
    }
    await expect(say(service(kind), { voice: 'zh-CN-XiaoxiaoNeural' }, '你好。', { ...fakeNet.net, dial })).rejects.toBeInstanceOf(VoiceFault)
    expect(dialed).toBe(3)
  })
  it('edge 的令牌按微软的算法算，时间窗内不变、跨窗就换', () => {
    expect(edgeToken(1798768_800_000)).toBe('39C8AF5016FC9143-138F04C3D2DBC0CA6D0CF7ADB294B800862B4B32748BB226C830080DC7BCEC85')
    expect(edgeToken(1798768_800_000 + 299_000)).toBe(edgeToken(1798768_800_000))
    expect(edgeToken(1798768_800_000 + 300_000)).not.toBe(edgeToken(1798768_800_000))
  })
  it('资料表里没有重名的，要填的也都有说法', () => {
    const ids = VOICE_KINDS.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const kind of VOICE_KINDS) {
      expect(kind.formats.length, kind.id).toBeGreaterThan(0)
      expect(kind.most, kind.id).toBeGreaterThan(50)
      for (const { model } of kind.voices) if (model) expect(kind.models, kind.id).toContain(model)
      expect(new Set(kind.voices.map(({ voice }) => voice)).size, kind.id).toBe(kind.voices.length)
      expect(OpenAiTtsEndpointSchema.safeParse({ ...service(kind), id: 'oa-1', name: kind.name.zh, baseUrl: kind.base || 'https://example.com/v1', voices: [{ id: 'v-1', name: 'a', voice: 'a' }] }).success, kind.id).toBe(true)
    }
  })
})

describe('以前的配置和自己填的', () => {
  it('没写是哪家的，照旧当 OpenAI 兼容接口', async () => {
    const { net, sent } = fake(() => sound(WAV, 'audio/wav'))
    await say({ baseUrl: 'https://voice.example.com', apiKey: KEY, model: 'tts-1', responseFormat: 'wav' }, { voice: 'alloy' }, 'hello', net)
    expect(sent[0]).toMatchObject({ url: 'https://voice.example.com/v1/audio/speech', body: JSON.stringify({ model: 'tts-1', input: 'hello', voice: 'alloy', response_format: 'wav' }) })
  })

  it('0.5.0 时接好的，地址末尾不是 v1 也还念得出来', async () => {
    const { net, sent } = fake(({ url }) => (url === 'https://gate.example.com/openai/v1/audio/speech' ? sound(WAV, 'audio/wav') : json({ detail: 'Not Found' }, 404)))
    const clip = await say({ baseUrl: 'https://gate.example.com/openai', apiKey: KEY, model: 'tts-1', responseFormat: 'wav' }, { voice: 'alloy' }, 'hello', net)
    expect(clip.contentType).toBe('audio/wav')
    expect(sent.map(({ url }) => url)).toEqual(['https://gate.example.com/openai/audio/speech', 'https://gate.example.com/openai/v1/audio/speech'])
  })

  it('回来的是没有文件头的波形，补上再放；开头碰巧像 MP3 的也不认错', async () => {
    const bare = Buffer.concat([Buffer.from([0xff, 0xff, 0x02, 0x00]), PCM])
    for (const [type, rate] of [['audio/pcm', 24000], ['audio/L16; rate=16000', 16000]] as const) {
      const clip = await say({ baseUrl: 'https://voice.example.com', model: 'm', responseFormat: 'wav' }, { voice: 'a' }, 'hello', fake(() => sound(bare, type)).net)
      expect([clip.contentType, clip.audio.readUInt32LE(24), clip.audio.length]).toEqual(['audio/wav', rate, 44 + bare.length])
    }
  })

  it('自己电脑上的 Breeze：一次只发一句，声音可以是一段录音，也可以是一句描述', async () => {
    const file = join(await mkdtemp(join(tmpdir(), 'dt2-breeze-')), 'teacher.wav')
    await writeFile(file, WAV)
    const forms: FormData[] = []
    let [busy, most] = [0, 0]
    const send = (async (_url: string, { body }: RequestInit) => {
      busy += 1
      most = Math.max(most, busy)
      forms.push(body as FormData)
      await new Promise((done) => setTimeout(done, 5))
      busy -= 1
      return sound(PCM, 'audio/pcm')
    }) as unknown as typeof fetch
    const net: Net = { send, signal: new AbortController().signal }
    const home = service(kindOf('breeze-home')!)
    await Promise.all([say(home, { voice: `${file}###这是录音里的话` }, '第一句', net), say(home, { voice: '平稳的女老师' }, '第二句', net)])
    expect(most).toBe(1)
    const withRecording = forms.find((one) => one.get('text') === '第一句')!
    expect([(withRecording.get('ref_audio') as File).name, withRecording.get('ref_text'), withRecording.get('instruction')]).toEqual(['teacher.wav', '这是录音里的话', null])
    expect(forms.find((one) => one.get('text') === '第二句')!.get('instruction')).toBe('平稳的女老师')
    // 不是录音的文件不往外发
    await writeFile(file, 'not a recording, just words')
    await expect(say(home, { voice: `${file}###话` }, '第三句', net)).rejects.toThrow('reference recording')
    expect(forms).toHaveLength(2)
  })

  it('自己填的接口：引号和换行不会弄坏请求', async () => {
    const { net, sent } = fake(() => json({ result: { wav: b64(WAV) } }))
    const tricky = '他说："好"\n第二行'
    await say({ kind: 'own', baseUrl: 'https://voice.example.com/say?v={{voice}}', apiKey: KEY, model: 'm', responseFormat: 'wav', extra: { method: 'POST', headers: 'X-Token: {{key}}', body: '{"t":"{{text}}","m":"{{model}}"}' } }, { voice: 'a b' }, tricky, net)
    expect(JSON.parse(sent[0]!.body)).toEqual({ t: tricky, m: 'm' })
    expect(sent[0]!.url).toBe('https://voice.example.com/say?v=a%20b')
    expect(sent[0]!.headers.get('x-token')).toBe(KEY)
  })
})

describe('出错、太长、说哪种话', () => {
  const failing = async (id: string, reply: Response): Promise<VoiceFault> => {
    const kind = kindOf(id)!
    return say(service(kind), kind.voices[0]!, TEXT, fake(() => reply).net).then(() => { throw new Error('应该出错') }, (error: unknown) => error as VoiceFault)
  }
  it('回 200 却是错误的，把对方的话带回来', async () => {
    expect((await failing('minimax', json({ data: null, base_resp: { status_code: 1008, status_msg: 'insufficient balance' } }))).said).toBe('insufficient balance')
    expect((await failing('tencent', json({ Response: { Error: { Code: 'AuthFailure', Message: 'The SecretId is not found' } } }))).said).toBe('The SecretId is not found')
    expect((await failing('baidu', json({ code: 100020, message: 'auth failed', sn: 'x' }))).said).toBe('auth failed')
    expect((await failing('mobvoi', json({ errorMessage: { code: 10012, desc: "The app doesn't exist" }, status: 'error' }))).said).toBe("The app doesn't exist")
    expect((await failing('youdao', json({ errorCode: '108' }))).said).toBe('code 108')
    const denied = await failing('doubao', json({ event: 'error', error: { code: 'unauthorized', message: 'Invalid X-Api-Key' } }, 401))
    expect([denied.status, denied.said]).toEqual([401, 'Invalid X-Api-Key'])
  })

  it('长的按句子切，接成一段', async () => {
    const long = '这是一句话。'.repeat(60)
    expect(pieces(long, 150).every((one) => one.length <= 150 && one.endsWith('。'))).toBe(true)
    expect(pieces(long, 150).join('')).toBe(long)
    const { net, sent } = fake(() => json({ Response: { Audio: b64(MP3) } }))
    const clip = await say(service(kindOf('tencent')!), { voice: '501001' }, long, net)
    expect(sent.length).toBe(3)
    expect(clip.audio.length).toBe(MP3.length * 3)
    const two = joined([{ audio: WAV, contentType: 'audio/wav' }, { audio: WAV, contentType: 'audio/wav' }])
    expect([two.audio.length, two.audio.readUInt32LE(40)]).toEqual([44 + PCM.length * 2, PCM.length * 2])
  })

  it('西语不会按英语念', async () => {
    expect(['Hola, hoy vemos la derivada.', '¿Qué es?', 'The slope of the line', '导数', 'こんにちは'].map(tongueOf)).toEqual(['es', 'es', 'en', 'zh', 'ja'])
    const kind = kindOf('cartesia')!
    const { net, sent } = fake(() => sound())
    await say(service(kind), kind.voices[0]!, 'Hola, hoy vemos la derivada.', net)
    expect(JSON.parse(sent[0]!.body)).toMatchObject({ language: 'es' })
    const picked = fake(() => json({ data: { audio: MP3.toString('hex') } }))
    await say(service(kindOf('minimax')!, { extra: { lang: 'es' } }), { voice: 'v' }, 'Seno', picked.net)
    expect(JSON.parse(picked.sent[0]!.body)).toMatchObject({ language_boost: 'Spanish' })
  })

  it('括号里的字不会被当成语气吞掉', () => {
    expect(noMarks('加速度（单位是米每二次方秒）是 3。')).toBe('加速度，单位是米每二次方秒，是 3。')
    expect(noMarks('（注意）看这里（图 1）。')).toBe('注意，看这里，图 1。')
    expect(noMarks('没有括号，不动。')).toBe('没有括号，不动。')
  })
})

describe('取回全部声音', () => {
  it('各家名单的样子都认得', () => {
    expect(rowsIn({ voices: [{ voice_id: 'a1', name: 'Ana', labels: { gender: 'female' }, verified_languages: [{ language: 'es' }] }] })).toEqual([{ voice: 'a1', name: 'Ana', about: 'female' }])
    expect(rowsIn({ system_voice: [{ voice_id: 'x', voice_name: '新闻女声', description: ['a'] }], voice_cloning: [] })).toEqual([{ voice: 'x', name: '新闻女声', about: '' }])
    expect(rowsIn({ voice_list: [{ voice: 'tongtong', voice_name: '彤彤', voice_type: 'OFFICIAL' }] })).toEqual([{ voice: 'tongtong', name: '彤彤', about: '' }])
    expect(rowsIn({ voices: ['af_heart', 'zf_xiaoxiao'] }).map(({ voice }) => voice)).toEqual(['af_heart', 'zf_xiaoxiao'])
  })

  it('会说中文的排前面，阶跃的名字从另一张表里找', async () => {
    const azure = fake(() => json([{ ShortName: 'en-US-JennyNeural', LocalName: 'Jenny', Locale: 'en-US' }, { ShortName: 'zh-CN-XiaoxiaoNeural', LocalName: '晓晓', Locale: 'zh-CN' }]))
    expect((await voicesFrom(service(kindOf('azure')!), '你好', azure.net)).map(({ name }) => name)).toEqual(['晓晓', 'Jenny'])
    const step = fake(() => json({ voices: ['cixingnansheng'], 'voices-details': { cixingnansheng: { 'voice-name': '磁性男声', 'voice-description': '沉稳' } } }))
    expect(await voicesFrom(service(kindOf('stepfun')!), '你好', step.net)).toEqual([{ voice: 'cixingnansheng', name: '磁性男声', about: '沉稳' }])
    const voicevox = fake(() => json([{ name: '四国めたん', styles: [{ name: 'ノーマル', id: 2 }] }]))
    expect(await voicesFrom(service(kindOf('voicevox')!), 'こんにちは', voicevox.net)).toEqual([{ voice: '2', name: '四国めたん ノーマル', about: '' }])
    const breeze = fake(() => json({ voices: [{ voice_id: 'voc_1', name: 'Lin', origin: 'designed', language_code: 'zh', gender: 'female' }], has_more: false }))
    expect(await voicesFrom(service(kindOf('breeze')!), '你好', breeze.net)).toEqual([{ voice: 'voc_1', name: 'Lin', about: 'zh · female' }])
    expect([breeze.sent[0]!.url, breeze.sent[0]!.headers.get('xi-api-key')]).toEqual(['https://api.breeze.blue/v1/voices?page_size=100&language_code=zh', KEY])
  })
})

describe('签名照官方的例子算得出一样的', () => {
  it('阿里云换令牌', () => {
    const url = aliyunUrl({
      base: 'https://nls-meta.cn-shanghai.aliyuncs.com', id: 'my_access_key_id', key: 'my_access_key_secret', salt: 'b924c8c3-6d03-4c5d-ad36-d984d3116788', now: new Date('2019-04-18T08:32:31Z'),
      params: { Action: 'CreateToken', RegionId: 'cn-shanghai', Version: '2019-02-28' },
    })
    expect(url).toMatch(/&Signature=hHq4yNsPitlfDJ2L0nQPdugdEzM%3D$/)
  })

  it('AWS、腾讯、华为、出门问问', () => {
    const now = new Date('2026-12-31T08:00:00Z')
    const url = new URL('https://polly.us-east-1.amazonaws.com/v1/speech')
    expect(awsHeaders({ id: 'AK', key: 'SK', method: 'POST', url, region: 'us-east-1', service: 'polly', headers: { 'content-type': 'application/json' }, body: '{}', now }).authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=AK\/20261231\/us-east-1\/polly\/aws4_request, SignedHeaders=.*host.*, Signature=[0-9a-f]{64}$/)
    expect(tencentHeaders({ id: 'ID', key: 'SK', host: 'tts.tencentcloudapi.com', service: 'tts', action: 'TextToVoice', version: '2019-08-23', region: 'ap-guangzhou', body: '{}', now }).authorization).toMatch(/^TC3-HMAC-SHA256 Credential=ID\/2026-12-31\/tts\/tc3_request, SignedHeaders=.+, Signature=[0-9a-f]{64}$/)
    const huawei = huaweiHeaders({ id: 'AK', key: 'SK', url: new URL('https://sis-ext.cn-north-4.myhuaweicloud.com/v1/p/tts'), body: '{}', now })
    expect(huawei['x-sdk-date']).toBe('20261231T080000Z')
    expect(huawei.authorization).toMatch(/^SDK-HMAC-SHA256 Access=AK, SignedHeaders=content-type;host;x-sdk-date, Signature=[0-9a-f]{64}$/)
    expect(mobvoiSign('a', 'b', '1')).toBe(createHash('md5').update('a+b+1').digest('hex'))
  })
})
