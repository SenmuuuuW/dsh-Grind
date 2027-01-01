/**
 * 手写的那一块：写字板或者一张照片，加一个「认成文字」。认出来的字交给打字的框，学习者核对过再发。
 *
 * - 认字要花学习者自己的额度，每次都由他点。请谁认写在按钮旁边，和放扫描的书是同一套。
 * - 认完以后写的和照片都留着，好对着改。
 */
import type { ClipboardEvent, DragEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import type { ReadBy } from '../../model/book/types.js'
import { asHandPng } from '../book/photo.js'
import { loadWays, useTray } from '../book/tray.js'
import { ApiError, request } from '../request.js'
import { Icon } from '../ui/icons.js'
import { fresh, pictureOf } from './ink.js'
import type { Stroke } from './ink.js'
import { Pad } from './pad.js'
import { useWriteText } from './text.js'

/** 一张写满的纸，模型要看几十秒。 */
const PATIENCE = 150_000
const codeOf = (error: unknown): string => (error instanceof ApiError && error.code) || 'failed'
export const imageIn = (data: DataTransfer | null): File | undefined => [...(data?.files ?? [])].find(({ type, name }) => type.startsWith('image/') || /\.hei[cf]$/i.test(name))

/** 照片转正、去掉阴影。iPhone 的 HEIC 浏览器打不开，请宿主（Mac 上）先转一遍。 */
async function opened(file: File): Promise<Blob> {
  try { return await asHandPng(file) } catch (error) {
    if (codeOf(error) !== 'heic') throw error
    const { src } = await request<{ src: string }>('/heic', { method: 'POST', body: file, patience: 40_000 }, 'book')
    return asHandPng(new File([await (await fetch(src)).blob()], 'photo.jpg', { type: 'image/jpeg' }))
  }
}

export interface DeskProps {
  readonly disabled?: boolean
  /** 打开时板上先有的字：在白板上写的搬过来问，或者刚才收起来的。 */
  readonly start?: readonly Stroke[] | undefined
  /** 板上现在有哪些字。外面替它记着，收起来再打开还在。 */
  readonly onKeep?: ((strokes: readonly Stroke[]) => void) | undefined
  /** 还有没有写了、放了却没认成文字的，外面发送之前要看。 */
  readonly onLeft?: ((left: boolean) => void) | undefined
  /** 没认就想发，数字加一，这里提醒一句。 */
  readonly nudged?: number | undefined
  /** 粘贴进打字框的图。 */
  readonly given?: File | undefined
  readonly onText: (lines: readonly string[]) => void
  readonly onClose: () => void
}

export function HandDesk({ disabled = false, start, onKeep, onLeft, nudged = 0, given, onText, onClose }: DeskProps): ReactNode {
  const copy = useWriteText()
  const { ways } = useTray()
  // 撤回是退回上一步的样子：擦掉的、清空的也找得回来
  const [past, setPast] = useState<readonly (readonly Stroke[])[]>([start ?? []])
  const strokes = past.at(-1)!
  const [erasing, setErasing] = useState(false)
  const [photo, setPhoto] = useState<{ readonly png?: Blob; readonly src?: string; readonly read?: boolean } | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [reading, setReading] = useState<AbortController | null>(null)
  const picker = useRef<HTMLInputElement | null>(null)
  /** 照片、认字都可能晚回来：已经换了一张、关掉了，就不算。 */
  const turn = useRef(0)

  useEffect(() => { void loadWays() }, [])
  useEffect(() => { onKeep?.(strokes) }, [strokes])
  useEffect(() => () => { reading?.abort() }, [reading])
  useEffect(() => () => { if (photo?.src) URL.revokeObjectURL(photo.src) }, [photo?.src])

  const change = (next: (now: readonly Stroke[]) => readonly Stroke[]): void => setPast((all) => { const [now, then] = [all.at(-1)!, next(all.at(-1)!)]; return then === now ? all : [...all, then] })
  const take = (file: File | undefined): void => {
    if (!file || disabled) return
    const mine = (turn.current += 1)
    setTrouble(null)
    setDone(false)
    setPhoto({})
    opened(file).then((png) => { if (mine === turn.current) setPhoto({ png, src: URL.createObjectURL(png) }) }, (error: unknown) => { if (mine === turn.current) { setPhoto(null); setTrouble(codeOf(error)) } })
  }
  useEffect(() => { take(given) }, [given])

  const left = fresh(strokes)
  const ready = photo ? photo.png !== undefined && !photo.read : left.length > 0
  const unread = photo ? !photo.read : left.length > 0
  useEffect(() => { onLeft?.(unread); return () => onLeft?.(false) }, [onLeft, unread])
  useEffect(() => { if (nudged > 0) setTrouble('left') }, [nudged])
  const go = async (by: ReadBy): Promise<void> => {
    if (!ready || reading) return
    const mine = (turn.current += 1)
    const halt = new AbortController()
    setReading(halt)
    setTrouble(null)
    setDone(false)
    try {
      const asked = by === 'mac' ? { by } : { provider: by.provider, model: by.model, name: by.name }
      const body = photo?.png ?? await pictureOf(left)
      const { lines } = await request<{ lines: string[] }>(`/hand?${new URLSearchParams(asked)}`, { method: 'POST', body, headers: { 'content-type': 'image/png' }, patience: PATIENCE, signal: halt.signal }, 'book')
      if (mine !== turn.current) return
      if (lines.length === 0) { setTrouble('faint'); return }
      if (photo) setPhoto({ ...photo, read: true }); else setPast((all) => all.map((then) => then.map((one) => (left.some(({ id }) => id === one.id) ? { ...one, read: true } : one))))
      setDone(true)
      onText(lines)
    } catch (error) { if (mine === turn.current && !halt.signal.aborted) setTrouble(codeOf(error)) } finally { setReading((now) => (now === halt ? null : now)) }
  }
  const stop = (): void => { turn.current += 1; reading?.abort(); setReading(null) }

  const readers = ways?.chosen?.sees ? [ways.chosen] : ways?.others ?? []
  const off = !ready || disabled || reading !== null
  const mac = ways?.mac === true && (readers.length === 0 || !ways.chosen?.sees || (trouble !== null && trouble !== 'left'))
  const tool = (icon: 'edit' | 'eraser' | 'undo' | 'trash' | 'photo', label: string, onClick: () => void, more: { readonly pressed?: boolean; readonly off?: boolean } = {}): ReactNode => (
    <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-hand={icon} aria-label={label} title={label} aria-pressed={more.pressed} disabled={disabled || reading !== null || more.off === true} onClick={onClick}><Icon name={icon} /></button>
  )
  const drawing = photo === null
  return (
    <div className="dt2-hand" data-dt2-hand-desk={drawing ? 'pad' : 'photo'} onPaste={(event: ClipboardEvent) => { const file = imageIn(event.clipboardData); if (file) { event.preventDefault(); event.stopPropagation(); take(file) } }}
      onDragOver={(event: DragEvent) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.stopPropagation() } }}
      onDrop={(event: DragEvent) => { const file = imageIn(event.dataTransfer); if (file) { event.preventDefault(); event.stopPropagation(); take(file) } }}>
      <div className="dt2-hand-tools" onMouseDown={(event) => event.preventDefault()}>
        {drawing ? (
          <>
            {tool('edit', copy.pen, () => setErasing(false), { pressed: !erasing })}
            {tool('eraser', copy.erase, () => setErasing(true), { pressed: erasing })}
            {tool('undo', copy.undo, () => setPast((all) => (all.length > 1 ? all.slice(0, -1) : all)), { off: past.length < 2 })}
            {tool('trash', copy.clear, () => { change(() => []); setDone(false); setErasing(false) }, { off: strokes.length === 0 })}
          </>
        ) : <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-hand="back" disabled={reading !== null} onClick={() => { turn.current += 1; setPhoto(null); setTrouble(null); setDone(false) }}><Icon name="edit" />{copy.back}</button>}
        <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-hand="photo" title={copy.drop} disabled={disabled || reading !== null} onClick={() => picker.current?.click()}><Icon name="photo" />{copy.photo}</button>
        <input ref={picker} type="file" accept="image/*,.heic,.heif" hidden onChange={(event) => { take(event.target.files?.[0]); event.target.value = '' }} />
        <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon dt2-hand-close" data-dt2-hand="close" aria-label={copy.close} title={copy.close} onClick={onClose}><Icon name="close" size={16} /></button>
      </div>
      {drawing ? (
        <div className="dt2-hand-sheet">
          <Pad strokes={strokes} erasing={erasing} disabled={disabled || reading !== null} label={copy.pad} onChange={(next) => { setDone(false); change(next) }} />
          {strokes.length === 0 && <p className="dt2-hand-hint">{copy.hint}</p>}
        </div>
      ) : <div className="dt2-hand-photo">{photo.src ? <img src={photo.src} alt={copy.photoOf} /> : <p role="status">{copy.opening}</p>}</div>}
      <div className="dt2-hand-foot">
        {trouble && <p className="dt2-error" role="alert" data-dt2-hand-trouble={trouble}>{copy.trouble[trouble] ?? copy.trouble.failed}</p>}
        {done && <p role="status" data-dt2-hand-done="">{copy.done}{drawing && ` ${copy.more}`}</p>}
        {reading ? <p role="status" className="dt2-hand-now"><span>{copy.reading}</span><button type="button" className="dt2-btn-link" data-dt2-hand="stop" onClick={stop}>{copy.stop}</button></p>
          : ways === null ? <small>{copy.checking}</small> : (
            <>
              {!ways.chosen?.sees && <small>{copy.others(ways.chosen?.name)}{readers.length === 0 && <> <button type="button" className="dt2-btn-link" data-dt2-hand="ways" onClick={() => { void loadWays() }}>{copy.again}</button></>}</small>}
              <div className="dt2-hand-ways" onMouseDown={(event) => event.preventDefault()}>
                {readers.map((by, i) => <button key={`${by.provider}/${by.model}`} type="button" className={i === 0 && ready ? 'dt2-btn dt2-btn-accent' : 'dt2-btn'} data-dt2-hand-by={by.model} disabled={off} onClick={() => { void go({ provider: by.provider, model: by.model, name: by.name }) }}>{ways.chosen?.sees ? copy.read : copy.ask(by.name)}</button>)}
                {mac && <button type="button" className="dt2-btn-link" data-dt2-hand-by="mac" title={copy.macHint} disabled={off} onClick={() => { void go('mac') }}>{copy.mac}</button>}
                {readers.length > 0 && !done && <small>{copy.by(ways.chosen?.sees ? ways.chosen.name : readers[0]!.name)}</small>}
              </div>
            </>
          )}
      </div>
    </div>
  )
}
