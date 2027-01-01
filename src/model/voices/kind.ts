/** 一家配音服务在设置里要说清楚的事：叫什么、去哪领 Key、要填哪几样、有哪些现成的声音。不含 zod，浏览器端也用。 */
import type { OpenAiAudioFormat } from '../tts-types.js'

export interface Words { readonly zh: string; readonly en: string }

/** 除了 API Key 还要填的。 */
export interface VoiceField {
  readonly id: string
  readonly name: Words
  readonly hint?: string | undefined
  /** 一开始就填好的。 */
  readonly start?: string | undefined
  /** 只能从这几个里选。 */
  readonly pick?: readonly { readonly value: string; readonly label: string }[] | undefined
  /** 可以空着。 */
  readonly maybe?: boolean | undefined
  /** 要写好几行的。 */
  readonly long?: boolean | undefined
}

export interface ReadyVoice {
  readonly name: string
  readonly voice: string
  /** 这个声音只能配这个型号。 */
  readonly model?: string | undefined
}

/** 从服务那里取回来的一个声音。`about` 是它会什么话、男声女声。 */
export interface VoiceRow { readonly voice: string; readonly name: string; readonly about: string }

export interface VoiceKind {
  readonly id: string
  readonly name: Words
  /** `cn` 国内的，`abroad` 国外的，`home` 装在自己电脑上的，`any` 自己填。 */
  readonly where: 'cn' | 'abroad' | 'home' | 'any'
  readonly base: string
  readonly key: 'need' | 'maybe' | 'none'
  /** 这家不叫 API Key 的，写它自己的叫法。 */
  readonly keyName?: string | undefined
  readonly keyUrl?: string | undefined
  readonly docs?: string | undefined
  /** 第一个是默认的。空的就是这家不分型号。 */
  readonly models: readonly string[]
  /** 能要哪些格式，第一个是默认的。 */
  readonly formats: readonly OpenAiAudioFormat[]
  readonly fields?: readonly VoiceField[] | undefined
  readonly voices: readonly ReadyVoice[]
  /** 去哪看全部声音。 */
  readonly voicesUrl?: string | undefined
  /** 一次最多念几个字，长的分几次。 */
  readonly most: number
  readonly note?: Words | undefined
  /** 每个人的地址都不一样，要自己填的。 */
  readonly ownBase?: boolean | undefined
  /** 能用 Key 把它全部的声音取回来挑。 */
  readonly lists?: boolean | undefined
}

/** 念哪种话。不说清楚，有的服务会拿英语的念法去念别的话。 */
export const LANG: VoiceField = {
  id: 'lang', name: { zh: '念哪种话', en: 'Language' }, start: 'auto',
  pick: [
    ['auto', '看文字自己认 / Auto'], ['zh', '中文'], ['yue', '粤语'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['ja', '日本語'],
    ['ko', '한국어'], ['pt', 'Português'], ['it', 'Italiano'], ['ru', 'Русский'], ['ar', 'العربية'], ['hi', 'हिन्दी'],
  ].map(([value, label]) => ({ value: value!, label: label! })),
}

/** 地址里也可能带着要填的空，先去掉再看这个地址能不能用。 */
export const withoutBlanks = (url: string): string => url.replace(/\{\{\s*\w+\s*\}\}/g, 'x')
