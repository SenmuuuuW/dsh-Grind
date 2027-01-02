/** 用学习者的 Key 把一家全部的声音取回来。各家给的名单长得不一样，编号和名字放在哪几个字段里是数得清的，一起认。 */
import { inVoice, tongue } from './tongue.js'
import { placed } from './abroad.js'
import { EDGE_UA, EDGE_VOICES_URL } from './edge.js'
import { bearer } from './openai.js'
import { VoiceFault } from './run.js'
import type { Ask, Net } from './run.js'
import { awsHeaders } from './sign.js'
import { at, reasonIn } from './sound.js'
import type { VoiceRow } from '../../model/voices/kind.js'

interface Shelf { readonly url: string; readonly method?: 'POST'; readonly headers?: Readonly<Record<string, string>>; readonly body?: string }
type Find = (ask: Ask) => Shelf

const MOST = 600
const v1 = (base: string): string => (/\/(?:v\d+|openai)$/.test(base) ? base : `${base}/v1`)
/** 照着 OpenAI 做的，声音名单大多放在这里。 */
const beside: Find = (ask) => ({ url: `${v1(ask.base)}/audio/voices`, headers: bearer(ask.key) })
const minimax: Find = (ask) => ({ url: `${ask.base}/v1/get_voice`, method: 'POST', headers: bearer(ask.key), body: JSON.stringify({ voice_type: 'all' }) })

const SHELVES: Readonly<Record<string, Find>> = {
  azure: (ask) => ({ url: `${ask.extra.region?.startsWith('china') ? placed(ask).replace('.speech.microsoft.com', '.speech.azure.cn') : placed(ask)}/cognitiveservices/voices/list`, headers: { 'ocp-apim-subscription-key': ask.key } }),
  openrouter: (ask) => ({ url: `${ask.base}/audio/speech/models` }),
  gemini: (ask) => ({ url: `${ask.base}/v1beta/voices?type=prebuilt&page_size=200`, headers: { 'x-goog-api-key': ask.key } }),
  google: (ask) => ({ url: `${ask.base}/v1/voices`, headers: { 'x-goog-api-key': ask.key } }),
  elevenlabs: (ask) => ({ url: `${ask.base}/v2/voices?page_size=100`, headers: { 'xi-api-key': ask.key } }),
  breeze: (ask) => ({ url: `${ask.base}/v1/voices?page_size=100&language_code=${tongue(ask) === 'yue' ? 'zh' : tongue(ask)}`, headers: { 'xi-api-key': ask.key } }),
  polly: (ask) => {
    const url = new URL(`${placed(ask)}/v1/voices?Engine=${encodeURIComponent(ask.model || 'neural')}`)
    return { url: url.href, headers: awsHeaders({ id: ask.extra.id ?? '', key: ask.key, method: 'GET', url, region: ask.extra.region ?? '', service: 'polly', now: ask.now }) }
  },
  'minimax-io': minimax, minimax,
  fish: (ask) => ({ url: `${ask.base}/model?page_size=100&page_number=1&sort_by=score&language=${tongue(ask)}`, headers: bearer(ask.key) }),
  zhipu: (ask) => ({ url: `${ask.base}/voice/list?voiceType=OFFICIAL`, headers: bearer(ask.key) }),
  stepfun: (ask) => ({ url: `${ask.base}/audio/system_voices?model=${encodeURIComponent(ask.model)}`, headers: bearer(ask.key) }),
  xai: (ask) => ({ url: `${ask.base}/v1/tts/voices`, headers: bearer(ask.key) }),
  mistral: (ask) => ({ url: `${ask.base}/v2/audio/voices?page_size=100`, headers: bearer(ask.key) }),
  inworld: (ask) => ({ url: `${new URL(ask.base).origin}/voices/v1/voices?pageSize=500`, headers: { authorization: `Basic ${ask.key}` } }),
  cartesia: (ask) => ({ url: `${ask.base}/voices?limit=100&language=${tongue(ask)}`, headers: { ...bearer(ask.key), 'cartesia-version': '2026-08-14' } }),
  deepgram: (ask) => ({ url: `${ask.base}/v1/models`, headers: { authorization: `Token ${ask.key}` } }),
  together: (ask) => ({ url: `${ask.base}/voices?model=${encodeURIComponent(ask.model)}`, headers: bearer(ask.key) }),
  speechify: (ask) => ({ url: `${ask.base}/v1/voices?limit=200&locale=${tongue(ask)}&model=${encodeURIComponent(ask.model)}`, headers: bearer(ask.key) }),
  murf: (ask) => ({ url: `https://api.murf.ai/v1/speech/voices?model=${encodeURIComponent(ask.model)}`, headers: { 'api-key': ask.key } }),
  smallest: (ask) => ({ url: `${ask.base}/waves/v1/${ask.model.replaceAll('_', '-')}/get_voices`, headers: bearer(ask.key) }),
  heygen: (ask) => ({ url: `${ask.base}/v3/models/audio/voices?type=public&limit=50&language=${tongue(ask)}`, headers: { 'x-api-key': ask.key } }),
  nvidia: (ask) => ({ url: `${ask.base}/v1/audio/list_voices`, headers: bearer(ask.key) }),
  ibm: (ask) => ({ url: `${ask.base}/v1/voices`, headers: { authorization: `Basic ${Buffer.from(`apikey:${ask.key}`).toString('base64')}` } }),
  neuphonic: (ask) => ({ url: `${ask.base}/voices`, headers: { 'x-api-key': ask.key } }),
  gradium: (ask) => ({ url: `${ask.base}/api/voices/?include_catalog=true&limit=500`, headers: { 'x-api-key': ask.key } }),
  edge: () => ({ url: EDGE_VOICES_URL, headers: { 'user-agent': EDGE_UA } }),
  mlx: (ask) => ({ url: `${v1(ask.base)}/audio/voices?model=${encodeURIComponent(ask.model)}` }),
  'fish-speech': (ask) => ({ url: `${ask.base}/v1/references/list?format=json`, headers: { ...bearer(ask.key), accept: 'application/json' } }),
  voicevox: (ask) => ({ url: `${ask.base}/speakers` }), aivis: (ask) => ({ url: `${ask.base}/speakers` }), xtts: (ask) => ({ url: `${ask.base}/speakers` }),
  piper: (ask) => ({ url: `${ask.base}/voices` }), alltalk: (ask) => ({ url: `${ask.base}/api/voices` }), 'bert-vits2': (ask) => ({ url: `${ask.base}/models/info` }),
}

const IDS = ['voice_id', 'voiceId', 'ShortName', 'canonical_name', 'voice', '_id', 'uid', 'Id', 'id', 'name']
const NAMES = ['display_name', 'displayName', 'LocalName', 'FriendlyName', 'voice_name', 'title', 'Name', 'name']
const ABOUT = ['language', 'locale', 'Locale', 'LanguageCode', 'langCode', 'language_code', 'languageCodes', 'languages', 'gender', 'Gender', 'ssmlGender', 'tags', 'labels']
type Row = Readonly<Record<string, unknown>>
const isRow = (value: unknown): value is Row => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const first = (row: Row, names: readonly string[]): string => {
  for (const name of names) { const value = row[name]; if (typeof value === 'string' && value) return value; if (typeof value === 'number') return String(value) }
  return ''
}
const words = (value: unknown): string[] => (typeof value === 'string' ? [value] : Array.isArray(value) ? value.slice(0, 3).flatMap(words) : isRow(value) ? ['language', 'gender'].flatMap((name) => words(value[name])) : [])

function rowOf(row: Row): VoiceRow | undefined {
  const voice = first(row, IDS)
  if (!voice || voice.length > 160) return undefined
  return { voice, name: (first(row, NAMES) || voice).slice(0, 80), about: [...new Set(ABOUT.flatMap((name) => words(row[name])))].slice(0, 4).join(' · ').slice(0, 80) }
}

/** 在回来的东西里翻出名单。数组里装的是一串字的，要看它叫什么，不然会把「支持哪些语言」也当成声音。 */
export function rowsIn(value: unknown): VoiceRow[] {
  const out: VoiceRow[] = []
  const walk = (now: unknown, name: string): void => {
    if (Array.isArray(now)) {
      for (const one of now) {
        if (typeof one === 'string') { if (/voice|speaker|reference|^$/i.test(name)) out.push({ voice: one, name: one, about: '' }) } else if (isRow(one)) {
          const nested = Object.entries(one).filter(([key, inner]) => Array.isArray(inner) && /voices|speakers|styles/i.test(key) && (inner as unknown[]).length > 0)
          const row = nested.length > 0 ? undefined : rowOf(one)
          if (row) out.push(row)
          else for (const [key, inner] of nested) walk(inner, key)
        }
      }
    } else if (isRow(now)) for (const [key, inner] of Object.entries(now)) if (typeof inner === 'object') walk(inner, key)
  }
  walk(value, '')
  return out
}

/** 名单的样子太特别，单独认的几家。 */
const ODD: Readonly<Record<string, (value: unknown, ask: Ask) => VoiceRow[]>> = {
  openrouter: (value, ask) => {
    const model = (at(value, 'data') as readonly unknown[] | undefined)?.find((one) => at(one, 'id') === ask.model)
    return rowsIn({ voices: at(model, 'output_modalities.0.supported_parameters.voice.values') }).map((row) => ({ ...row, about: /^[a-z]{2,3}-[A-Z]{2}/.test(row.voice) ? inVoice(row.voice) : '' }))
  },
  // 一个人有好几种语气，编号在语气上
  voicevox: (value) => (Array.isArray(value) ? value : []).flatMap((one) => rowsIn(at(one, 'styles')).map((row) => ({ ...row, name: `${String(at(one, 'name'))} ${row.name}` }))),
  deepgram: (value) => rowsIn(at(value, 'tts')),
  stepfun: (value) => rowsIn(value).map((row) => ({ ...row, name: String(at(value, `voices-details.${row.voice}.voice-name`) || row.voice), about: String(at(value, `voices-details.${row.voice}.voice-description`) ?? '').slice(0, 80) })),
  piper: (value) => (isRow(value) ? Object.keys(value).map((voice) => ({ voice, name: voice, about: '' })) : []),
  'bert-vits2': (value) => (isRow(value) ? Object.values(value) : []).flatMap((one) => { const name = String(at(one, 'model_path') ?? '').split(/[\\/]/).at(-2); return name ? [{ voice: name, name, about: '' }] : [] }),
}

export async function voicesOf(kind: string, ask: Ask, { send, signal }: Net): Promise<VoiceRow[]> {
  const { url, method = 'GET', headers = {}, body } = (SHELVES[kind] ?? beside)(ask)
  const reply = await send(url, { method, headers, redirect: 'error', signal, ...(body === undefined ? {} : { body }) })
  const said = await reply.text()
  let value: unknown
  try { value = JSON.parse(said) as unknown } catch { value = undefined }
  if (!reply.ok) throw new VoiceFault(reply.status, (reasonIn(value) ?? (/^\s*</.test(said) ? '' : said)).slice(0, 200))
  const rows = (ODD[kind === 'aivis' ? 'voicevox' : kind] ?? rowsIn)(value, ask)
  if (rows.length === 0) throw new VoiceFault(reply.status, (reasonIn(value) ?? 'no voices in the reply').slice(0, 200))
  const seen = new Set<string>()
  const mine = tongue(ask)
  /** 会说学习者那种话的排前面。 */
  const near = ({ voice, about, name }: VoiceRow): boolean => new RegExp(`(?:^|[^a-z])(?:${mine === 'zh' ? 'zh|cmn|chinese|mandarin|中文|普通话' : mine === 'es' ? 'es|spanish|español' : mine})(?:[^a-z]|$)`, 'i').test(`${about} ${voice} ${name}`)
  const fresh = rows.filter(({ voice }) => !seen.has(voice) && seen.add(voice))
  return [...fresh.filter(near), ...fresh.filter((row) => !near(row))].slice(0, MOST)
}
