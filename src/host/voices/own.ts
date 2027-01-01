/**
 * 自己填接口：没有现成的那些，把它文档里的例子抄过来，在要念的字、声音的位置写上 `{{text}}`、`{{voice}}` 就行。
 *
 * 填进去的东西按它落在哪里转义：JSON 里、网址里、XML 里各有各的写法，不然一个引号就把整段请求弄坏了。
 */
import { isAllowedTtsUrl } from '../../model/tts-types.js'
import { withoutBlanks } from '../../model/voices/kind.js'
import { VoiceFault } from './run.js'
import type { Ask, Call } from './run.js'

const inJson = (value: string): string => JSON.stringify(value).slice(1, -1)
const inXml = (value: string): string => value.replace(/[<>&'"]/g, (one) => `&#${one.charCodeAt(0)};`)
const inHeader = (value: string): string => value.replace(/[\r\n]+/g, ' ')

const fill = (shape: string, ask: Ask, wrap: (value: string) => string): string =>
  shape.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, name: string) => {
    const value = ({ text: ask.text, voice: ask.voice, model: ask.model, key: ask.key, format: ask.format } as Record<string, string>)[name]
    return value === undefined ? whole : wrap(value)
  })

/** 一行一个 `名字: 值`。 */
function headersOf(text: string, ask: Ask): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const cut = line.indexOf(':')
    if (cut > 0) out[line.slice(0, cut).trim().toLowerCase()] = inHeader(fill(line.slice(cut + 1).trim(), ask, (value) => value))
  }
  return out
}

export function ownCall(ask: Ask): Call {
  const { extra } = ask
  const url = fill(ask.base, ask, encodeURIComponent)
  if (!isAllowedTtsUrl(url) || new URL(url).host !== new URL(withoutBlanks(ask.base)).host) throw new VoiceFault(undefined, 'the address is not allowed')
  const shape = extra.body?.trim() ?? ''
  const method = extra.method === 'GET' ? 'GET' : 'POST'
  const kind = /^[{[]/.test(shape) ? 'json' : shape.startsWith('<') ? 'xml' : 'form'
  const body = fill(shape, ask, kind === 'json' ? inJson : kind === 'xml' ? inXml : encodeURIComponent)
  const type = kind === 'json' ? 'application/json' : kind === 'xml' ? 'application/ssml+xml' : 'application/x-www-form-urlencoded'
  const rate = Number(extra.rate)
  return {
    url, method,
    headers: { ...(method === 'POST' ? { 'content-type': type } : {}), ...headersOf(extra.headers ?? '', ask) },
    ...(method === 'POST' ? { body } : {}),
    ...(extra.path?.trim() ? { path: extra.path.trim() } : {}),
    ...(Number.isInteger(rate) && rate >= 8000 && rate <= 48000 ? { pcm: rate } : {}),
  }
}
