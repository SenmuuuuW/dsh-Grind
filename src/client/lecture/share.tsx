/** 「存成文件」：把一节课做成一个网页文件，不装 DSH 的人双击就能听；和「存下我的笔记」，存给自己看的那一份。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { coverOf } from '../ui/cover.js'
import { Icon } from '../ui/icons.js'
import type { IconName } from '../ui/icons.js'
import { boardPrefs } from './prefs.js'
import { useText } from './text.js'

/** 图片多的课要多等一会儿。 */
const WAIT_MS = 30_000
/** 文件名里不能有的字符换成空格，太长就截短。 */
export const safeName = (title: string): string => title.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 60) || 'lesson'
export const fileName = (title: string): string => `${safeName(title)}.html`
export async function saveAs(blob: Blob, name: string): Promise<string | undefined> {
  if (/Android/i.test(navigator.userAgent)) {
    try {
      const reply = await fetch(`/diagnostic-tutor/share/file?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, signal: AbortSignal.timeout(WAIT_MS), body: blob })
      if (reply.ok) {
        const { saved } = (await reply.json()) as { saved?: unknown }
        if (typeof saved === 'string') return saved
      }
    } catch { /* 本机存不了时，再退回浏览器自己的下载 */ }
  }
  const href = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href, download: name }).click()
  // 浏览器取走之前不能收回
  setTimeout(() => URL.revokeObjectURL(href), 60_000)
  return undefined
}

async function fetchPage(what: 'lesson' | 'notes', body: object, name: string): Promise<Blob | { saved: string }> {
  const phone = /Android/i.test(navigator.userAgent)
  const reply = await fetch(`/diagnostic-tutor/share/${what}`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(WAIT_MS), body: JSON.stringify(phone ? { ...body, save: true, name } : body) })
  if (!reply.ok) throw new Error(`HTTP ${reply.status}`)
  if (phone && reply.headers.get('content-type')?.includes('application/json')) return (await reply.json()) as { saved: string }
  return new Blob([await reply.arrayBuffer()], { type: 'text/html' })
}

async function saveLesson(what: 'lesson' | 'notes', body: object, name: string): Promise<string | undefined> {
  const page = await fetchPage(what, body, name)
  return page instanceof Blob ? saveAs(page, name) : page.saved
}

/** 按一下，做好一个文件，存到下载里。 */
function FileButton({ act, icon, label, busy, done, hint, make }: { readonly act: string; readonly icon: IconName; readonly label: string; readonly busy: string; readonly done: string; readonly hint?: string; readonly make: (button: HTMLElement) => Promise<string | undefined> }): ReactNode {
  const copy = useText()
  const [state, setState] = useState<'idle' | 'busy' | 'made' | 'failed'>('idle')
  const [saved, setSaved] = useState<string>()
  const save = async (button: HTMLElement): Promise<void> => {
    setState('busy')
    try { setSaved(await make(button)); setState('made') } catch { setState('failed') }
  }
  return (
    <span className="dt2-wb-share" data-dt2-share={state}>
      <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-wb-act={act} title={hint} disabled={state === 'busy'} onClick={({ currentTarget }) => { void save(currentTarget) }}><Icon name={icon} size={16} />{state === 'busy' ? busy : label}</button>
      {state === 'made' && <small role="status">{saved ? copy.savedTo(saved) : done}</small>}
      {state === 'failed' && <small role="alert">{copy.shareFailed}</small>}
    </span>
  )
}

/** `lessonKey`：哪一堂课；`title`：课名，也是文件名。 */
export function ShareButton({ lessonKey, title }: { readonly lessonKey: string; readonly title: string }): ReactNode {
  const copy = useText()
  return <FileButton act="share" icon="file" label={copy.share} busy={copy.sharing} done={copy.shareMade} hint={copy.shareHint} make={async () => saveLesson('lesson', { key: lessonKey, cover: coverOf(title) }, fileName(title))} />
}

/** 整块白板连同自己写的画的，存一份给自己。`ready`：刚写的先存好。宽窄和字号照眼前这块白板。 */
export function NotesButton({ lessonKey, title, points, ready }: { readonly lessonKey: string; readonly title: string; readonly points?: readonly string[] | undefined; readonly ready: () => Promise<void> }): ReactNode {
  const copy = useText()
  return <FileButton act="keep-notes" icon="edit" label={copy.jotKeep} busy={copy.jotKeeping} done={copy.jotKept} make={async (button) => {
    await ready()
    const { font, size } = boardPrefs()
    const width = Math.round(button.closest('.dt2-wb-sheet')?.getBoundingClientRect().width ?? 0) || 1040
    return saveLesson('notes', { key: lessonKey, look: { width, font, size }, ...(points ? { points } : {}) }, fileName(`${safeName(title)} ${copy.jotFile}`))
  }} />
}
