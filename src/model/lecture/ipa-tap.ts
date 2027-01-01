/** 音频雪碧图（`src/client/lecture/ipa/en.mp3`）里每个英语音素的 `[起始毫秒, 时长毫秒]`。 */
export const IPA_SPRITE: Readonly<Record<string, readonly [number, number]>> = {
  aɪ: [0, 504], aʊ: [624, 519], b: [1263, 264], d: [1647, 274], dʒ: [2041, 369],
  e: [2531, 314], eə: [2965, 494], eɪ: [3579, 419], f: [4118, 529], g: [4767, 269],
  h: [5156, 324], i: [5600, 469], 'iː': [6189, 444], j: [6753, 384], k: [7257, 319],
  l: [7697, 589], m: [8405, 634], n: [9159, 579], p: [9858, 264], r: [10242, 554],
  s: [10916, 659], t: [11694, 274], tʃ: [12089, 279], u: [12488, 389], 'uː': [12997, 519],
  v: [13636, 579], w: [14335, 389], z: [14844, 504], æ: [15467, 359],
  ð: [15947, 274], ŋ: [16341, 574], 'ɑː': [17035, 534], ɒ: [17689, 304], ɔɪ: [18113, 459],
  'ɔː': [18692, 459], ə: [19271, 599], əʊ: [19989, 454], 'ɜː': [20563, 549], ɪ: [21232, 294],
  ɪə: [21646, 429], ʃ: [22195, 489], ʊ: [22804, 334], ʊə: [23259, 609], ʌ: [23987, 319],
  ʒ: [24426, 220], θ: [24766, 763],
}

/** 常见写法归一（`ipaKey` 先把 `:` 换成 `ː`、去掉连音弧 `͜͡` 再查此表）。 */
const ALIAS: Readonly<Record<string, string>> = {
  'ɛ': 'e', 'ɛə': 'eə', 'ɡ': 'g', 'ɹ': 'r', 'oʊ': 'əʊ', 'ou': 'əʊ',
  'ɔi': 'ɔɪ', 'ei': 'eɪ', 'ai': 'aɪ', 'au': 'aʊ', 't∫': 'tʃ', '∫': 'ʃ',
}

/**
 * 独占 IPA 特征字符（刻意排除希腊字母 `θ`，因为 `θ` 在物理/数学/化学里高频表示角度或覆盖率）。
 * 含这些字符的合法音标片段在任何语境下都明确是国际音标。
 */
export const STRICT_IPA_MARK = /[əɪʊɔɑʌɜæʃʒðŋːˈˌɛɒɾʔɡɹɚɝ]/
/** 语境是否在讲发音/音标：此时 `θ`、斜杠长音 `/i:/` 与纯 ASCII `/p/`、`/t/` 才能安全识别。 */
const PHONETIC_CONTEXT = /音标|元音|辅音|发音|弱读|强读|连读|爆破音|摩擦音|破擦音|鼻音|清音|浊音|音素|phonem|vowel|consonant|pronounc|schwa|diphthong|weak form/i

/** 合法 IPA 字符集：直接内嵌进匹配正则，杜绝跨词贪婪配对（如前面孤立 `/` 吃掉后面 `/ə/`）与 `[θ = 30°]` 误判。 */
const IPA_TIGHT = 'A-Za-zəɪʊɔɑʌɜæʃʒθðŋːˈˌɛɒɾʔɡɹɚɝ∫͜͡.:'
const URL_SPAN = /(https?:\/\/\S+)/

/** 归一成音频表里的键；不在表里返回 undefined。 */
export function ipaKey(rawInside: string): string | undefined {
  const clean = rawInside.trim().replace(/[ˈˌ͜͡]/g, '').replace(/:/g, 'ː')
  if (Object.hasOwn(IPA_SPRITE, clean)) return clean
  const mapped = ALIAS[clean]
  return mapped && Object.hasOwn(IPA_SPRITE, mapped) ? mapped : undefined
}

export type IpaPart =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'ipa'; readonly raw: string; readonly key: string }

/**
 * 匹配单个音标记号：`/uː/`、`／uː／`、`[ə]`。
 * - 支持紧贴排列（`/uː//ə/`、`/p//b/`、`（/ə/）`、`/uː/→/ə/`）；
 * - 避开 URL（`https://...`）、注释（`//uː/`）、分数（`a/b`）和数组下标（`a[i:]`）。
 */
const IPA_TOKEN = new RegExp(`(?<![A-Za-z0-9_:])(?:([/／])([${IPA_TIGHT}]{1,8})\\1|\\[([${IPA_TIGHT}]{1,8})\\])(?![A-Za-z0-9_:])`, 'g')

function splitPlainIpa(text: string, phonetic: boolean): IpaPart[] {
  if (!/[\/／\[]/.test(text)) return [{ kind: 'text', text }]
  const out: IpaPart[] = []
  let last = 0
  let lastIpaEnd = -1
  for (const match of text.matchAll(IPA_TOKEN)) {
    const full = match[0]!
    const slash = match[1]
    const inside = (match[2] ?? match[3] ?? '').trim()
    // 避开 `//uː/` 或 `//p/`：仅当紧接在上一个已识别 IPA token 之后（如 `/uː//ə/`、`/p//b/`）才允许连续斜杠
    if (slash === '/' && text[match.index - 1] === '/' && match.index !== lastIpaEnd) continue
    const strict = STRICT_IPA_MARK.test(inside)
    const thetaOk = inside.includes('θ') && phonetic
    const colonSlashOk = slash !== undefined && /^[a-zA-Zə]{1,2}:$/.test(inside) && phonetic
    const asciiSlashOk = slash !== undefined && phonetic && !inside.includes(':')
    const key = (strict || thetaOk || colonSlashOk || asciiSlashOk) ? ipaKey(inside) : undefined
    if (!key) continue
    if (match.index > last) out.push({ kind: 'text', text: text.slice(last, match.index) })
    out.push({ kind: 'ipa', raw: full, key })
    last = match.index + full.length
    lastIpaEnd = last
  }
  if (last === 0) return [{ kind: 'text', text }]
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

/**
 * 把一段普通文字拆成纯文本与可点读的音标按钮。
 * - 跳过 `https?://...` URL，绝不误伤路径里的 `/p/`；
 * - 含独占 IPA 字符（不含 `θ`）的音标在任何语境下都识别；
 * - 含 `θ`、ASCII 冒号长音（仅斜杠 `/i:/`，不碰 Python `[i:]`）或纯 ASCII 单音素（仅斜杠 `/p/`）只在语音语境下识别。
 */
export function splitIpa(text: string, around = text): IpaPart[] {
  if (!/[\/／\[]/.test(text)) return [{ kind: 'text', text }]
  const phonetic = STRICT_IPA_MARK.test(around) || PHONETIC_CONTEXT.test(around)
  if (!URL_SPAN.test(text)) return splitPlainIpa(text, phonetic)
  const out: IpaPart[] = []
  for (const [i, chunk] of text.split(URL_SPAN).entries()) {
    if (!chunk) continue
    const parts = i % 2 === 1 ? [{ kind: 'text' as const, text: chunk }] : splitPlainIpa(chunk, phonetic)
    for (const part of parts) {
      const prev = out.at(-1)
      if (part.kind === 'text' && prev?.kind === 'text') out[out.length - 1] = { kind: 'text', text: prev.text + part.text }
      else out.push(part)
    }
  }
  return out
}
