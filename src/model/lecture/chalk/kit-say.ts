/** 学习者用一句话改图：「把 c 改成 3」「b=6，走到第 2 步」。只认图上真有的条件，认不出就说有哪些。 */
import { Kit, type Dial } from './kit-build.js'
import { materialOf } from './kit-shelf.js'
import type { Change, Inquiry, Proposal } from './types.js'

const TO = '\\s*(?:的值|的大小)?\\s*(?:=|＝|:|：|改成|改为|变成|变为|换成|调到|调成|设为|设成|取|是|到|(?:changes? |goes |set )?to|becomes?|is|equals?)\\s*'
const NUMBER = '([-−]?\\d+(?:\\.\\d+)?)'
const plain = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 这个条件可以怎么叫：代号、标签，标签带着代号的（「平均 μ」）各算一个。 */
function namesOf({ name, label }: Dial): string[] {
  const words = (label ?? '').split(/\s+/).filter(Boolean)
  return [...new Set([label ?? '', name, ...words.filter((one) => one.length > 1 || !/[\u4e00-\u9fff]/.test(one))])].filter(Boolean).sort((a, b) => b.length - a.length)
}

function numberFor(text: string, dial: Dial): number | undefined {
  for (const name of namesOf(dial)) {
    const found = new RegExp('(?<![\\p{L}\\p{N}_])' + plain(name) + TO + NUMBER, 'iu').exec(text) ?? (/[\u4e00-\u9fff]/.test(name) ? new RegExp(plain(name) + TO + NUMBER, 'iu').exec(text) : null)
    if (found) return Number(found[1]!.replace('−', '-'))
  }
  return undefined
}

export function planFor({ previous, text, zh }: Inquiry): Proposal | undefined {
  if (previous?.domain !== 'kit') return undefined
  const kit = new Kit(previous, zh, false), dials = kit.dials()
  const sets = new Map<string, Change>(), said: string[] = []
  const put = (id: string, name: string, value: Change[string]): void => { sets.set(id, { ...sets.get(id), id, [name]: value } as Change) }
  let vars = previous.vars
  for (const dial of dials) {
    const value = numberFor(text, dial)
    if (value === undefined) continue
    said.push((dial.label ?? dial.name) + ' = ' + String(value))
    if (dial.of) put(dial.of, dial.name, value)
    else vars = vars?.map((knob) => (knob.name === dial.name ? { ...knob, value, min: Math.min(knob.min, value), max: Math.max(knob.max, value) } : knob))
  }
  // 一串数：图上只有一处要一串，写三个以上的数就是在换它
  const rows = previous.parts.flatMap((part) => (part.kind === 'use' ? Object.entries(materialOf(String(part.of))?.inputs ?? {}).flatMap(([name, { value }]) => (Array.isArray(value) && typeof value[0] === 'number' ? [{ id: part.id, name }] : [])) : []))
  const list = /(?:[-−]?\d+(?:\.\d+)?\s*[,，、\s]\s*){2,}[-−]?\d+(?:\.\d+)?/.exec(text)?.[0]
  if (rows.length === 1 && list) {
    const values = list.split(/[,，、\s]+/).filter(Boolean).map((one) => Number(one.replace('−', '-')))
    put(rows[0]!.id, rows[0]!.name, values)
    said.push(values.join(', '))
  }
  const step = /第\s*(\d+)\s*步|\bstep\s*(\d+)/i.exec(text), at = step ? Number(step[1] ?? step[2]) : undefined
  if (at !== undefined) said.push(zh ? '第 ' + String(at) + ' 步' : 'step ' + String(at))
  if (!said.length) {
    const known = dials.map((dial) => dial.label ?? dial.name).join(zh ? '、' : ', ')
    return { steps: [], why: known ? (zh ? '没认清要改哪一处。这张图上能改的有：' + known + '。比如写「' + (dials[0]!.label ?? dials[0]!.name) + ' 改成 5」。' : 'Which value? You can change ' + known + '.') : zh ? '这张图上没有能改的数。' : 'There is no value to change here.' }
  }
  return { steps: [{ say: said.join(zh ? '，' : ', '), do: { type: 'revise', target: previous.id, ...(sets.size ? { set: [...sets.values()] } : {}), ...(vars !== previous.vars ? { vars } : {}), ...(at === undefined ? {} : { at }) } }] }
}
