/** 换到下一段，前面写过的板书还留在旁边，每条缩成一行。像真的黑板：没擦掉的字一直看得见，点一下翻回去看。 */
import type { ReactNode } from 'react'

import { plainMath } from '../../../model/lecture/labels.js'
import { isCopy } from '../fold.js'
import type { Group } from '../fold.js'
import { Words } from '../../ui/words.js'
import { useText } from '../text.js'

export interface Written { readonly at: string; readonly text: string }
const TITLE = /^\*\*[^*]+\*\*$/

// 缩成一行以后，条目前面的横杠就没用了；「# 标题」改成加粗，不露井号
const linesOf = (text: string): string[] => text.split('\n').map((line) => line.trim().replace(/^[-*•] +/, '').replace(/^#{1,6} +(.+)$/, (_, head: string) => `**${head.replace(/\*\*/g, '')}**`)).filter(Boolean)
const titleOf = (text: string): string => { const first = linesOf(text)[0] ?? ''; return TITLE.test(first) ? first : '' }

/** 第 `index` 组之前，前几段写下的板书。同一个标题后来又写了一遍的（一笔账补齐了），只留后来那份。 */
export function earlierOf(groups: readonly Group[], index: number): Written[] {
  const here = groups[index]
  if (!here || here.kind !== 'lesson' || !here.heading) return []
  let out: (Written & { readonly title: string })[] = []
  for (const { kind, segmentId, items } of groups.slice(0, index)) {
    if (kind !== 'lesson' || segmentId === here.segmentId) continue
    for (const item of items) {
      if (item.kind !== 'write' || item.action.style || item.crossed !== undefined || isCopy(item) || here.items.some((one) => one.kind === 'write' && one.action.id === item.action.id)) continue
      const [lines, title] = [linesOf(item.action.text), titleOf(item.action.text)]
      if (title) out = out.filter((one) => one.title !== title)
      out.push({ at: item.at, title, text: lines.reduce((all, line) => `${all}${line.startsWith('→') ? ' ' : ' · '}${line}`) })
    }
  }
  const again = new Set(here.items.flatMap((item) => (item.kind === 'write' ? titleOf(item.action.text) || [] : [])))
  return out.filter(({ title }) => !again.has(title)).map(({ at, text }) => ({ at, text }))
}

export function Earlier({ list, onLook }: { readonly list: readonly Written[]; readonly onLook: (at: string) => void }): ReactNode {
  const copy = useText()
  return (
    <div className="dt2-wb-earlier" role="group" aria-label={copy.scene.earlier}>
      <span>{copy.scene.earlier}</span>
      {list.map(({ at, text }) => <button key={at} type="button" data-dt2-wb-earlier={at} title={plainMath(text.replace(/\*\*/g, ''))} onClick={() => onLook(at)}><Words text={text} /></button>)}
    </div>
  )
}
