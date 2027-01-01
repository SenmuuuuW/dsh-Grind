/** MiniMax：国内和国外两个站，接口一样，Key 不通用。声音是十六进制写在 JSON 里的，出错也回 200。 */
import { bearer } from './openai.js'
import type { Ask, Call } from './run.js'
import { nameOf, told } from './tongue.js'

export const minimaxCall = (ask: Ask): Call => ({
  url: `${ask.base}/v1/t2a_v2`, headers: bearer(ask.key), path: 'data.audio',
  body: JSON.stringify({
    model: ask.model, text: ask.text, stream: false, language_boost: 'auto', ...told(ask, (lang) => ({ language_boost: lang === 'yue' ? 'Chinese,Yue' : nameOf(ask) })),
    voice_setting: { voice_id: ask.voice, speed: 1, vol: 1, pitch: 0 }, audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
  }),
})
