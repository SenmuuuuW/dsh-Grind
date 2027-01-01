/**
 * 照网上的一门课学：贴一个网址，或者写想学什么，从指南里挑、请 DeepSeek 搜。挑中的读成一份资料，和课本一样勾、一样排课。
 *
 * - 花钱的按钮旁边一直写着价钱、从哪里扣、发出去的是哪句话。点了才搜，别的时候都不搜。
 * - 贴网址、从指南里挑都不花钱。
 */
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import { ApiError, request } from '../request.js'
import { useLocale } from '../text.js'
import { Icon } from '../ui/icons.js'
import { useWebText } from './web-text.js'
import { addWeb, readPaid, useTray } from './tray.js'

interface GuideCourse { readonly id: string; readonly title: string; readonly school: string; readonly need: string; readonly hard: number; readonly hours: string; readonly site: string; readonly page: string }
interface Offer { readonly courses: readonly GuideCourse[]; readonly direct: boolean; readonly query?: string | undefined }
interface Hit { readonly id: string; readonly title: string; readonly url: string; readonly about: string; readonly date?: string | undefined }
interface Found { readonly query: string; readonly hits: readonly Hit[] }

const WAIT = 260
const PATIENCE = 40_000
/** 像不像网址。写「C++」「node.js」不算，要有路径或者像样的域名。 */
export const isLink = (text: string): boolean => /^https?:\/\/\S+\.\S+$/i.test(text.trim()) || /^[\w-]+(\.[\w-]+)*\.(com|org|net|edu|cn|io|wiki|dev|ai|uk|jp|de|fr|ch|tw|hk|me|info)(\/\S*)?$/i.test(text.trim())
/** 从 App 里分享出来的是一整段：「【课名】 https://…」。里面有网址就用那个网址。 */
export const linkIn = (text: string): string | undefined => (isLink(text) ? text.trim() : /https?:\/\/[^\s<>"'“”‘’（）【】，。；]+\.[^\s<>"'“”‘’（）【】，。；]+/i.exec(text)?.[0])
const hostOf = (url: string): string => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }

function Item({ title, facts, about, url, taken, onTake }: { readonly title: string; readonly facts: string; readonly about?: string | undefined; readonly url: string; readonly taken: boolean; readonly onTake?: (() => void) | undefined }): ReactNode {
  const copy = useWebText()
  return (
    <li className="dt2-web-item">
      <div><b>{title}</b>{facts && <small>{facts}</small>}{about && <p>{about}</p>}</div>
      <span>
        <a href={url} target="_blank" rel="noopener noreferrer">{copy.look} ↗</a>
        {onTake && <button type="button" className="dt2-btn" data-dt2-action="take-web" disabled={taken} onClick={onTake}>{taken ? copy.taken : copy.take}</button>}
      </span>
    </li>
  )
}

/** 只问宿主能不能用，不带网址。付费读取由用户单独确认。 */
export function WebRetry({ id, link, tried }: { readonly id: number; readonly link: string; readonly tried: boolean }): ReactNode {
  const copy = useWebText()
  const [ready, setReady] = useState<boolean>()
  useEffect(() => {
    if (tried) return undefined
    let live = true
    request<Offer>('/courses', undefined, 'web').then(got => { if (live) setReady(got.direct) }, () => { if (live) setReady(false) })
    return () => { live = false }
  }, [tried])
  return <p>{copy.pdf}{!tried && (ready
    ? <> <button type="button" className="dt2-btn-link" data-dt2-action="web-paid" onClick={() => readPaid(id)}>{copy.again}</button> <bdi style={{ overflowWrap: 'anywhere' }}>{link}</bdi></>
    : ready === false && <> {copy.offline}</>)}</p>
}

/** `topic`：他已经写了想学什么，先替他填上。`start`：一上来就摊开。 */
/** `beside`：和这个按钮排在一行的别的来处。 */
export function WebPut({ topic, start = false, beside }: { readonly topic: string; readonly start?: boolean; readonly beside?: ReactNode }): ReactNode {
  const copy = useWebText()
  const locale = useLocale()
  const { papers } = useTray()
  const [open, setOpen] = useState(start)
  const [typed, setTyped] = useState<string | undefined>(undefined)
  const [result, setResult] = useState<{ text: string; locale: string; offer: Offer }>()
  const [found, setFound] = useState<Found | undefined>(undefined)
  const [state, setState] = useState<'idle' | 'busy' | string>('idle')
  const box = useRef<HTMLInputElement | null>(null)
  const text = typed ?? topic.slice(0, 60)
  const link = linkIn(text)
  // 输入变化后旧查询马上失效，不能在等新提示的 260 ms 内提交另一句话。
  const offer: Offer = result?.text === text && result.locale === locale ? result.offer : { courses: [], direct: false }
  useEffect(() => {
    if (!open || link) return undefined
    let live = true
    const timer = setTimeout(() => {
      request<Offer>(`/courses?locale=${locale}&words=${encodeURIComponent(text)}`, undefined, 'web').then((got) => { if (live) setResult({ text, locale, offer: got }) }, () => { if (live) setResult(undefined) })
    }, WAIT)
    return () => { live = false; clearTimeout(timer) }
  }, [open, text, link, locale])
  const has = (url: string): boolean => papers.some((paper) => paper.trouble === undefined && paper.link === url)
  const take = (name: string, url: string, body: object): void => { addWeb(name, url, body); setOpen(false) }
  const search = async (): Promise<void> => {
    const { query } = offer
    if (!offer.direct || query === undefined || state === 'busy') return
    setState('busy')
    try {
      const { hits } = await request<{ hits: readonly Hit[] }>('/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ words: text, locale }), patience: PATIENCE }, 'web')
      setFound({ query, hits })
      setState('idle')
    } catch (error) { setState((error instanceof ApiError && error.code) || 'ds-failed') }
  }
  const go = (): void => { if (link) take(hostOf(/^https?:/i.test(link) ? link : `https://${link}`), link, { url: link }) }
  const hits = found && found.query === offer.query ? found.hits : undefined
  return (
    <div className="dt2-web" data-open={open || undefined}>
      <div className="dt2-papers-put">
        <button type="button" className="dt2-btn dt2-btn-quiet" aria-expanded={open} data-dt2-action="web-open" onClick={() => { setResult(undefined); setOpen(!open); if (!open) setTimeout(() => box.current?.focus(), 0) }}><Icon name="globe" size={18} />{copy.open}</button>
        {beside}
      </div>
      {open && (
        <div className="dt2-web-panel" data-dt2-web="">
          <div className="dt2-web-ask">
            <input ref={box} className="dt2-input" type="text" inputMode="search" maxLength={400} aria-label={copy.ask} placeholder={copy.ask} value={text} data-dt2-input="web"
              onChange={(event) => { setTyped(event.target.value); if (state !== 'busy') setState('idle') }}
              // 这一块在主页的表单里，回车不能把课开了
              onKeyDown={(event) => { if (event.key !== 'Enter' || event.nativeEvent.isComposing) return; event.preventDefault(); event.stopPropagation(); go() }} />
            {link && <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-action="web-read" onClick={go}>{copy.read}</button>}
          </div>
          {link ? <small>{copy.free}</small> : (
            <>
              {offer.courses.length > 0 && (
                <section>
                  <h4>{copy.guide}<a href="https://csdiy.wiki" target="_blank" rel="noopener noreferrer">{copy.guideFrom} ↗</a></h4>
                  <ul>{offer.courses.map((one) => <Item key={one.id} title={one.title} facts={copy.facts(one)} about={one.need ? copy.need(one.need) : undefined} url={one.site || one.page} taken={has(one.site)} onTake={one.site ? () => take(one.title, one.site, { course: one.id, locale }) : undefined} />)}</ul>
                </section>
              )}
              {offer.query !== undefined && (offer.direct ? (
                <div className="dt2-web-paid">
                  <button type="button" className="dt2-btn" data-dt2-action="web-search" disabled={state === 'busy' || hits !== undefined} onClick={() => void search()}><Icon name="search" size={16} />{state === 'busy' ? copy.searching : copy.search}</button>
                  <p data-dt2-cost=""><b>{copy.cost}</b> {copy.sends} <bdi>{offer.query}</bdi></p>
                </div>
              ) : <small>{copy.offline}</small>)}
              {state !== 'idle' && state !== 'busy' && <p className="dt2-error" role="alert">{state === 'ds-refused' ? copy.refused : copy.trouble[state] ?? copy.trouble['ds-failed']}</p>}
              {hits && (
                <section aria-live="polite">
                  <h4>{hits.length > 0 ? copy.hits : copy.empty}</h4>
                  <ul>{hits.map((hit) => <Item key={hit.id} title={hit.title} facts={[hostOf(hit.url), hit.date].filter(Boolean).join(' · ')} about={hit.about} url={hit.url} taken={has(hit.url)} onTake={() => take(hit.title, hit.url, { hit: hit.id })} />)}</ul>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
