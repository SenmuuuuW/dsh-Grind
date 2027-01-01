/** 按学习者选的那一家去合成。每家怎么发见 `cn.ts`、`abroad.ts`、`home.ts`，自己填的见 `own.ts`。 */
import { kindOf } from '../../model/voices/kinds.js'
import type { VoiceKind, VoiceRow } from '../../model/voices/kind.js'
import type { OpenAiTtsEndpoint, OpenAiTtsVoice } from '../../model/tts-types.js'
import type { AudioClip } from '../lecture/speech.js'
import { ABROAD } from './abroad.js'
import { CN } from './cn.js'
import { HOME } from './home.js'
import { voicesOf } from './lists.js'
import { ownCall } from './own.js'
import { VoiceFault, listen, listenAll } from './run.js'
import type { Ask, Call, Net } from './run.js'
import { openAiCall } from './openai.js'

/** 大多数一问一答，说清楚发什么就行。要先换令牌、要走 WebSocket 的，自己把声音拿回来。 */
export type Speaker = (ask: Ask, net: Net) => Call | Promise<Call | AudioClip>

const SPEAKERS: Readonly<Record<string, Speaker>> = { ...CN, ...ABROAD, ...HOME, own: ownCall }

type Service = Pick<OpenAiTtsEndpoint, 'kind' | 'baseUrl' | 'apiKey' | 'extra' | 'model' | 'responseFormat'>

function asked(service: Service, text: string, voice = '', model = ''): { readonly kind: VoiceKind; readonly ask: Ask } {
  const kind = kindOf(service.kind)
  if (!kind) throw new VoiceFault(undefined, `unknown voice service: ${service.kind}`)
  const starts = Object.fromEntries((kind.fields ?? []).flatMap(({ id, start }) => (start === undefined ? [] : [[id, start]])))
  const extra = { ...starts, ...Object.fromEntries(Object.entries(service.extra ?? {}).filter(([, value]) => value.trim())) }
  return { kind, ask: { text, voice, model: model || service.model, format: service.responseFormat, base: service.baseUrl.trim().replace(/\/+$/, ''), key: service.apiKey ?? '', extra, now: new Date() } }
}

export function say(service: Service, voice: Pick<OpenAiTtsVoice, 'voice' | 'model'>, text: string, net: Net): Promise<AudioClip> {
  const { kind, ask } = asked(service, text, voice.voice, voice.model)
  const speaker = SPEAKERS[kind.id] ?? openAiCall
  return listenAll(text, kind.most, async (part) => {
    const got = await speaker({ ...ask, text: part, now: new Date() }, net)
    return 'audio' in got ? got : listen(got, net)
  })
}

/** 这家有哪些声音。`like` 是学习者那种话的一句，会说它的排前面。 */
export function voicesFrom(service: Service, like: string, net: Net): Promise<VoiceRow[]> {
  const { kind, ask } = asked(service, like)
  return voicesOf(kind.id, ask, net)
}
