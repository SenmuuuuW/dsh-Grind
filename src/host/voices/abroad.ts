/** 国外各家怎么发。照各家官方文档写，2026 年 12 月核对。资料表在 `model/voices/kinds-abroad.ts`。 */
import { breeze } from './breeze.js'
import type { Speaker } from './index.js'
import { edge } from './edge.js'
import { minimaxCall } from './minimax.js'
import { bearer, openAiBody, openAiCall, openAiSpeechUrl } from './openai.js'
import type { Ask, Call } from './run.js'
import { VoiceFault } from './run.js'
import { awsHeaders } from './sign.js'
import { inVoice, place, told, tongue } from './tongue.js'

/** 发一段 JSON。 */
export const post = (url: string, headers: Readonly<Record<string, string>>, body: unknown, more: Partial<Call> = {}): Call =>
  ({ url, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), ...more })

export const inXml = (value: string): string => value.replace(/[<>&'"]/g, (one) => `&#${one.charCodeAt(0)};`)

/** 地址里的 `region` 换成学习者填的地区。 */
export function placed({ base, extra }: Ask): string {
  const region = (extra.region ?? '').trim().toLowerCase()
  if (!/\bregion\b/.test(base)) return base
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(region)) throw new VoiceFault(undefined, 'the region is missing')
  return base.replace(/\bregion\b/, region)
}

const azure = (ask: Ask): Call => {
  // 世纪互联的账号在另一个域名上
  const base = ask.extra.region?.startsWith('china') ? placed(ask).replace('.speech.microsoft.com', '.speech.azure.cn') : placed(ask)
  const lang = inVoice(ask.voice)
  return {
    url: `${base}/cognitiveservices/v1`,
    headers: { 'ocp-apim-subscription-key': ask.key, 'content-type': 'application/ssml+xml', 'x-microsoft-outputformat': 'audio-24khz-96kbitrate-mono-mp3', 'user-agent': 'dsh-grind' },
    body: `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang}'><voice xml:lang='${lang}' name='${inXml(ask.voice)}'>${inXml(ask.text)}</voice></speak>`,
  }
}

const google = (ask: Ask): Call => post(`${ask.base}/v1/text:synthesize`, { 'x-goog-api-key': ask.key },
  { input: { text: ask.text }, voice: { languageCode: inVoice(ask.voice), name: ask.voice }, audioConfig: { audioEncoding: 'MP3' } }, { path: 'audioContent' })

const gemini = (ask: Ask): Call => post(`${ask.base}/v1beta/models/${encodeURIComponent(ask.model)}:generateContent`, { 'x-goog-api-key': ask.key }, {
  contents: [{ role: 'user', parts: [{ text: ask.text }] }],
  generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: /gemini-[12]\.|gemini-3\.[01]/.test(ask.model) ? { prebuiltVoiceConfig: { voiceName: ask.voice } } : { voice: ask.voice } } },
}, { path: 'candidates.0.content.parts.0.inlineData.data', pcm: 24000 })

const polly = (ask: Ask): Call => {
  const url = new URL(`${placed(ask)}/v1/speech`)
  const body = JSON.stringify({ Engine: ask.model || 'neural', OutputFormat: 'mp3', Text: ask.text, TextType: 'text', VoiceId: ask.voice })
  return { url: url.href, body, headers: awsHeaders({ id: ask.extra.id ?? '', key: ask.key, method: 'POST', url, region: ask.extra.region ?? '', service: 'polly', headers: { 'content-type': 'application/json' }, body, now: ask.now }) }
}

const eleven = (ask: Ask): Call => post(`${ask.base}/v1/text-to-speech/${encodeURIComponent(ask.voice)}?output_format=mp3_44100_128`, { 'xi-api-key': ask.key },
  { text: ask.text, model_id: ask.model, ...(ask.model === 'eleven_multilingual_v2' ? {} : told(ask, (lang) => ({ language_code: lang === 'yue' ? 'zh' : lang }))) })

const cartesia = (ask: Ask): Call => post(`${ask.base}/tts/bytes`, { authorization: `Bearer ${ask.key}`, 'cartesia-version': '2026-08-14' },
  { model_id: ask.model, transcript: ask.text, voice: ask.voice, language: tongue(ask), output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 } })

const deepgram = (ask: Ask): Call => post(`${ask.base}/${ask.voice.startsWith('flux') ? 'v2' : 'v1'}/speak?model=${encodeURIComponent(ask.voice)}&encoding=mp3`, { authorization: `Token ${ask.key}` }, { text: ask.text })

/** 发 JSON、直接回声音的几家，字段名各不相同。 */
const plain: Readonly<Record<string, (ask: Ask) => Call>> = {
  rime: (ask) => post(`${ask.base}/`, { ...bearer(ask.key), accept: 'audio/mpeg' }, { text: ask.text, speaker: ask.voice, lang: tongue(ask), samplingRate: 24000 }),
  murf: (ask) => post(`${ask.base}/v1/speech/stream`, { 'api-key': ask.key }, { text: ask.text, voiceId: ask.voice, model: ask.model, locale: place(ask), format: 'MP3', sampleRate: 24000, channelType: 'MONO' }),
  speechify: (ask) => post(`${ask.base}/v1/audio/stream`, { ...bearer(ask.key), accept: 'audio/mpeg' }, { input: ask.text, voice_id: ask.voice, model: ask.model, language: place(ask) }),
  mistral: (ask) => post(`${ask.base}/v1/audio/speech`, bearer(ask.key), { model: ask.model, input: ask.text, voice_id: ask.voice, language: tongue(ask), response_format: 'mp3' }, { path: 'audio_data' }),
  xai: (ask) => post(`${ask.base}/v1/tts`, bearer(ask.key), { text: ask.text, voice_id: ask.voice, language: 'auto', ...told(ask, (lang) => ({ language: lang === 'zh' ? 'zh' : place(ask) })), output_format: { codec: 'mp3', sample_rate: 24000, bit_rate: 128000 } }),
  smallest: (ask) => post(`${ask.base}/waves/v1/tts`, { ...bearer(ask.key), accept: 'audio/wav' }, { text: ask.text, voice_id: ask.voice, model: ask.model, language: tongue(ask), sample_rate: 24000, output_format: 'mp3' }),
  soniox: (ask) => post(`${ask.base}/tts`, bearer(ask.key), { model: ask.model, language: tongue(ask), voice: ask.voice, audio_format: 'mp3', text: ask.text }),
  gradium: (ask) => post(`${ask.base}/api/speech/tts`, { 'x-api-key': ask.key }, { text: ask.text, voice_id: ask.voice, output_format: 'wav', only_audio: true }),
  unreal: (ask) => post(`${ask.base}/stream`, bearer(ask.key), { Text: ask.text, VoiceId: ask.voice, Bitrate: '192k', Speed: '0', Pitch: '1', Codec: 'libmp3lame' }),
  heygen: (ask) => post(`${ask.base}/v3/models/audio/tts`, { 'x-api-key': ask.key }, { model: ask.model, voice_id: ask.voice, text: ask.text, ...told(ask, (lang) => ({ language: lang })), output_format: { encoding: 'mp3' } }, { path: 'data.audio_url' }),
  neuphonic: (ask) => post(`${ask.base}/sse/speak/${tongue(ask)}`, { 'x-api-key': ask.key, accept: 'text/event-stream' }, { text: ask.text, voice_id: ask.voice, sampling_rate: 24000, encoding: 'pcm_linear' }, { path: 'data.audio', pcm: 24000 }),
  ibm: (ask) => post(`${ask.base}/v1/synthesize?voice=${encodeURIComponent(ask.voice)}`, { authorization: `Basic ${Buffer.from(`apikey:${ask.key}`).toString('base64')}`, accept: 'audio/mp3' }, { text: ask.text }),
}

/** Fish Audio：型号写在请求头里。声音可以不填，那就是它自己挑的。 */
const fish = (ask: Ask): Call => post(`${ask.base}/v1/tts`, { ...bearer(ask.key), model: ask.model }, { text: ask.text, ...(ask.voice === 'default' ? {} : { reference_id: ask.voice }), format: 'mp3', mp3_bitrate: 128 })

const nvidia = (ask: Ask): Call => {
  const form = new FormData()
  const lang = ask.voice.split('.')[1]?.split('-') ?? []
  const fields = { text: ask.text, language: lang.length === 2 ? `${lang[0]!.toLowerCase()}-${lang[1]!}` : place(ask), voice: ask.voice, encoding: 'LINEAR_PCM', sample_rate_hz: '44100' }
  for (const [name, value] of Object.entries(fields)) form.set(name, value)
  return { url: `${ask.base}/v1/audio/synthesize`, headers: ask.key ? { authorization: `Bearer ${ask.key}` } : {}, body: form, pcm: 44100 }
}

const naver = (ask: Ask): Call => ({
  url: `${ask.base}/tts-premium/v1/tts`,
  headers: { 'x-ncp-apigw-api-key-id': ask.extra.id ?? '', 'x-ncp-apigw-api-key': ask.key, 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ speaker: ask.voice, text: ask.text, volume: '0', speed: '0', pitch: '0', format: 'mp3' }).toString(),
})

/** 跟 OpenAI 一样，只是要多说一句是哪种话。 */
export const spoken = (more: (ask: Ask) => Record<string, unknown>): Speaker => (ask) => ({ url: openAiSpeechUrl(ask.base), headers: bearer(ask.key), body: JSON.stringify({ ...openAiBody(ask), ...more(ask) }) })

export const ABROAD: Readonly<Record<string, Speaker>> = {
  ...plain,
  edge, azure, google, gemini, polly, elevenlabs: eleven, breeze, cartesia, deepgram, fish, nvidia, naver,
  // Gemini 只肯给 WAV，别的都给 MP3
  openrouter: (ask) => openAiCall({ ...ask, format: ask.model.startsWith('google/') ? 'wav' : 'mp3' }),
  inworld: openAiCall, groq: openAiCall, deepinfra: openAiCall,
  together: spoken((ask) => ({ stream: false, ...told(ask, (lang) => ({ language: lang })) })),
  assemblyai: spoken((ask) => ({ language: tongue(ask) })),
  'minimax-io': minimaxCall,
}
