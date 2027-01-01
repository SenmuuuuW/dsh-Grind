/** 能接的配音服务都在这里。加一家：在下面几张表里填它的资料，再到 `host/voices/` 写它怎么发。 */
import type { VoiceKind } from './kind.js'
import { ABROAD_KINDS } from './kinds-abroad.js'
import { CN_KINDS } from './kinds-cn.js'
import { HOME_KINDS } from './kinds-home.js'

/** 照着 OpenAI 做的接口都能用它，以前配好的那些也归它。 */
export const OPEN_KIND: VoiceKind = {
  id: 'openai-like', name: { zh: 'OpenAI 兼容接口', en: 'OpenAI-compatible' }, where: 'any', base: '', key: 'maybe',
  models: [], formats: ['wav', 'mp3', 'opus', 'aac', 'flac'], voices: [], most: 1000,
  fields: [],
  note: { zh: '地址后面是 /v1/audio/speech 的都可以用，中转站、网关大多是这种。', en: 'Anything that answers at /v1/audio/speech, including most gateways.' },
}

export const OWN_KIND: VoiceKind = {
  id: 'own', name: { zh: '自己填接口', en: 'Any other HTTP API' }, where: 'any', base: '', key: 'maybe',
  models: [], formats: ['mp3'], voices: [], most: 300,
  note: {
    zh: '上面没有的，照它文档里的例子填。要念的字写 {{text}}，声音写 {{voice}}，Key 写 {{key}}，型号写 {{model}}，念的时候会换成真的。回来的是声音、链接还是夹在 JSON 里，都会自己认。',
    en: 'Copy the example from the service’s docs. Write {{text}} for the words, {{voice}} for the voice, {{key}} for the key and {{model}} for the model. Audio, links and audio inside JSON are all recognised.',
  },
  fields: [
    { id: 'method', name: { zh: '怎么发', en: 'Method' }, start: 'POST', pick: [{ value: 'POST', label: 'POST' }, { value: 'GET', label: 'GET' }] },
    { id: 'path', name: { zh: '声音在 JSON 的哪里', en: 'Where the audio is in the JSON' }, hint: 'data.audio', maybe: true },
    { id: 'rate', name: { zh: 'PCM 每秒多少个点', en: 'PCM sample rate' }, hint: '24000', maybe: true },
    { id: 'headers', name: { zh: '请求头，一行一个', en: 'Headers, one per line' }, start: 'Authorization: Bearer {{key}}', long: true, maybe: true },
    { id: 'body', name: { zh: '正文', en: 'Body' }, start: '{"text": "{{text}}", "voice": "{{voice}}"}', long: true, maybe: true },
  ],
}

export const VOICE_KINDS: readonly VoiceKind[] = [...CN_KINDS, ...ABROAD_KINDS, ...HOME_KINDS, OPEN_KIND, OWN_KIND]

/** 没写是哪一家的，是以前配好的 OpenAI 兼容服务。 */
export const kindOf = (id: string | undefined): VoiceKind | undefined => (id === undefined ? OPEN_KIND : VOICE_KINDS.find((one) => one.id === id))
