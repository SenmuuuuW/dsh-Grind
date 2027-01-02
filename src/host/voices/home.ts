/** 装在自己电脑（或家里另一台电脑）上的程序怎么发。照各家源码写，2026 年 12 月核对。资料表在 `model/voices/kinds-home.ts`。 */
import type { AudioClip } from '../lecture/speech.js'
import { post, spoken } from './abroad.js'
import { breezeHome } from './breeze.js'
import type { Speaker } from './index.js'
import { bearer, openAiBody, openAiCall } from './openai.js'
import type { Ask, Call, Net } from './run.js'
import { VoiceFault, listen } from './run.js'
import { at, reasonIn } from './sound.js'
import { inVoice, nameOf, tongue } from './tongue.js'

const query = (fields: Readonly<Record<string, string>>): string => new URLSearchParams(fields).toString()
const form = (url: string, fields: Readonly<Record<string, string>>, more: Partial<Call> = {}): Call => ({ url, headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: query(fields), ...more })

/** 先问一次，拿回一段 JSON，再用它去问第二次。 */
async function askFirst(net: Net, url: string, init: RequestInit): Promise<unknown> {
  const reply = await net.send(url, { redirect: 'error', signal: net.signal, ...init })
  const said = await reply.text()
  let value: unknown
  try { value = JSON.parse(said) as unknown } catch { value = undefined }
  if (!reply.ok || value === undefined) throw new VoiceFault(reply.status, (reasonIn(value) ?? said).slice(0, 200))
  return value
}

/** VOICEVOX 和 AivisSpeech：先把字变成读法，再拿读法去合成。 */
const voicevox: Speaker = async (ask, net) => {
  const how = await askFirst(net, `${ask.base}/audio_query?${query({ text: ask.text, speaker: ask.voice })}`, { method: 'POST' })
  return post(`${ask.base}/synthesis?${query({ speaker: ask.voice })}`, {}, how)
}

const alltalk: Speaker = async (ask, net) => {
  const lang = tongue(ask)
  const made = await askFirst(net, `${ask.base}/api/tts-generate`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: query({
      text_input: ask.text, text_filtering: 'none', character_voice_gen: ask.voice, narrator_enabled: 'false', narrator_voice_gen: ask.voice, text_not_inside: 'character',
      language: lang === 'zh' ? 'zh-cn' : lang, output_file_name: 'dsh_grind', output_file_timestamp: 'true', autoplay: 'false', autoplay_volume: '0.8',
    }),
  })
  const file = at(made, 'output_file_url')
  if (typeof file !== 'string') throw new VoiceFault(200, (reasonIn(made) ?? 'no audio in the reply').slice(0, 200))
  // 新版只给后半截地址。给全了的也只认同一台电脑
  const url = new URL(file, `${ask.base}/`)
  return { url: `${ask.base}${url.pathname}${url.search}`, method: 'GET' }
}

/** Piper 换过一次地址，新的没有就用旧的。 */
const piper: Speaker = async (ask, net): Promise<AudioClip> => {
  const body = { text: ask.text, ...(ask.voice === 'default' ? {} : { voice: ask.voice }) }
  try { return await listen(post(`${ask.base}/synthesize`, {}, body), net) } catch (error) {
    if (!(error instanceof VoiceFault) || (error.status !== 404 && error.status !== 405)) throw error
    return listen(post(`${ask.base}/`, {}, body), net)
  }
}

const XTTS: Readonly<Record<string, string>> = { zh: 'zh-cn', yue: 'zh-cn' }
const xttsLang = (ask: Ask): string => XTTS[tongue(ask)] ?? tongue(ask)

/** 第二版的 IndexTTS 没有起好名字的声音，直接写那台电脑上一段录音的位置。 */
const indextts = (ask: Ask): Call => ask.extra.ver === 'v1'
  ? post(`${ask.base}/audio/speech`, {}, { model: ask.model || 'index-tts', input: ask.text, voice: ask.voice })
  : post(`${ask.base}/tts_url`, {}, { text: ask.text, spk_audio_path: ask.voice })

const marytts = (ask: Ask): Call => form(`${ask.base}/process`, {
  INPUT_TEXT: ask.text, INPUT_TYPE: 'TEXT', OUTPUT_TYPE: 'AUDIO', AUDIO: 'WAVE_FILE', LOCALE: ask.extra.locale || inVoice(ask.voice).replace('-', '_'), VOICE: ask.voice,
})

const android = (ask: Ask): Call => post(`${ask.base}/api/tts`, {}, { text: ask.text, engine: ask.extra.engine ?? '', locale: inVoice(ask.voice), voice: ask.voice, speed: 50, pitch: 100 })

export const HOME: Readonly<Record<string, Speaker>> = {
  orpheus: openAiCall, f5: openAiCall, speaches: openAiCall, ollama: openAiCall,
  kokoro: spoken(() => ({ stream: false })),
  'vllm-omni': spoken((ask) => ({ language: ask.extra.lang && ask.extra.lang !== 'auto' ? nameOf(ask) : 'Auto' })),
  'qwen3-home': spoken((ask) => ({ language: nameOf(ask) })),
  localai: spoken((ask) => ({ language: tongue(ask) })),
  chatterbox: spoken((ask) => ({ language: tongue(ask) })),
  // Kokoro 的语言代号只有一个字母，中文是 z、西语是 e
  mlx: spoken((ask) => (/kokoro/i.test(ask.model) ? { lang_code: ({ zh: 'z', es: 'e', fr: 'f', hi: 'h', it: 'i', ja: 'j', pt: 'p' } as Record<string, string>)[tongue(ask)] ?? 'a' } : {})),
  'cosyvoice-api': (ask) => ({ url: `${ask.base}/v1/audio/speech`, headers: bearer(ask.key), body: JSON.stringify(openAiBody(ask)) }),
  cosyvoice: (ask) => form(`${ask.base}/inference_sft`, { tts_text: ask.text, spk_id: ask.voice }, { pcm: Number(ask.extra.rate) || 22050 }),
  'fish-speech': (ask) => post(`${ask.base}/v1/tts`, bearer(ask.key), { text: ask.text, format: 'wav', ...(ask.voice === 'default' ? {} : { reference_id: ask.voice }) }),
  'chattts-ui': (ask) => form(`${ask.base}/tts`, { text: ask.text, voice: ask.voice, wav: '1' }),
  xtts: (ask) => post(`${ask.base}/tts_to_audio/`, {}, { text: ask.text, speaker_wav: ask.voice, language: xttsLang(ask) }),
  coqui: (ask) => form(`${ask.base}/api/tts`, { text: ask.text, speaker_id: ask.voice === 'default' ? '' : ask.voice, language_id: ask.extra.lang === 'none' ? '' : xttsLang(ask) }),
  'bert-vits2': (ask) => ({ url: `${ask.base}/voice?${query({ text: ask.text, model_name: ask.voice, language: ({ zh: 'ZH', en: 'EN' } as Record<string, string>)[tongue(ask)] ?? 'JP' })}` }),
  voxcpm: (ask) => post(`${ask.base}/generate`, {}, { target_text: ask.text, response_format: 'mp3' }),
  'breeze-home': breezeHome, voicevox, aivis: voicevox, alltalk, piper, indextts, marytts, android,
}
