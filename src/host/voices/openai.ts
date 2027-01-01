/** OpenAI 那种接口，很多家照着它做：发 `model`、`input`、`voice`，直接回一段声音。 */
import type { Ask, Call } from './run.js'

/** 规范化 `/audio/speech` 的完整地址。 */
export function openAiSpeechUrl(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '')
  if (clean.endsWith('/audio/speech')) return clean
  // 有的不叫 v1（智谱是 v4，有的把它放在 /openai 底下），末尾已经写了版本的就照它的来
  if (/\/(?:v\d+(?:beta)?|openai)$/.test(clean)) return `${clean}/audio/speech`
  return `${clean}/v1/audio/speech`
}

export const bearer = (key: string): Record<string, string> => ({ 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) })

export const openAiBody = ({ text, voice, model, format }: Ask): Record<string, unknown> => ({ ...(model ? { model } : {}), input: text, voice, response_format: format })

export const openAiCall = (ask: Ask): Call => ({ url: openAiSpeechUrl(ask.base), headers: bearer(ask.key), body: JSON.stringify(openAiBody(ask)) })
