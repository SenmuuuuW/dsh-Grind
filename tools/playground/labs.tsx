/** 实验列表：页头挂一道题，下面能搜、能按学科挑，再往下是分好科的书架。 */
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'

import { Cover } from '../../src/client/ui/cover.js'
import { Icon } from '../../src/client/ui/icons.js'
import { CheerFigure } from '../../src/client/ui/tutor.js'
import { Line } from '../../src/client/ui/words.js'
import { Credit } from './credit.js'
import { LABS, labAt, SUBJECTS } from './subjects.js'
import type { Branch, Subject } from './subjects.js'

/** 没挑学科时，每科先摆这么多行。 */
const ROWS = 5
/** 一科一个，封面不重样。 */
const PICKS: readonly (readonly [lab: string, cover: string])[] = [
  ['projectile', '物理'], ['descent', '机器学习'], ['sine', '数学'], ['bisect', '编程'], ['mendel', '生物'], ['moonPhase', '月亮'],
]
export function Picks({ zh, most = PICKS.length }: { readonly zh: boolean; readonly most?: number }): ReactNode {
  const at = zh ? 0 : 1
  return (
    <div className="dt2-ideas pg-picks">
      {PICKS.slice(0, most).map(([key, cover], i) => {
        const lab = LABS[labAt(key)]
        return lab && <a key={key} className="dt2-idea" style={{ '--n': i } as Record<string, number>} href={`#lab/${key}`}><Cover title={cover} draw /><span className="pg-pick"><b>{lab.title[at]}</b><small><Line text={lab.why[at]} /></small></span></a>
      })}
    </div>
  )
}

/** 点进一个实验再回来，还是刚才搜的词、刚才停的地方。 */
const kept = { query: '', subject: 'all', top: 0, asked: Math.floor(Math.random() * LABS.length) }

function Binder({ subject, at, whole }: { readonly subject: Subject; readonly at: 0 | 1; readonly whole: boolean }): ReactNode {
  const [all, setAll] = useState(false)
  const rows = whole || all || subject.branches.length <= ROWS + 1 ? subject.branches : subject.branches.slice(0, ROWS)
  const left = subject.branches.length - rows.length
  return (
    <article className="dt2-binder pg-binder">
      <Cover title={subject.cover} />
      <header><h3>{subject.name[at]}</h3><small>{at === 0 ? `${subject.count} 个` : subject.count}</small></header>
      <div className="pg-branches">
        {rows.map(({ key, name, labs }) => (
          <section key={key} className="pg-branch">
            <h4>{name[at]}</h4>
            <ul>{labs.map((lab) => <li key={lab.key}><a className="pg-lab" href={`#lab/${lab.key}`} title={lab.why[at]}><Line text={lab.title[at]} /></a></li>)}</ul>
          </section>
        ))}
      </div>
      {left > 0 && <button type="button" className="dt2-btn dt2-btn-quiet dt2-binder-all" onClick={() => setAll(true)}><Icon name="down" size={16} />{at === 0 ? `还有 ${left} 类` : `${left} more topics`}</button>}
    </article>
  )
}

/** 科名、分支名对上了，整类都算；不然看实验自己的名字和它问的那句话。 */
function find(words: string, chosen: string): readonly Subject[] {
  const hit = (...texts: readonly string[]): boolean => texts.some((text) => text.toLowerCase().includes(words))
  return SUBJECTS.filter(({ key }) => chosen === 'all' || key === chosen).flatMap((subject) => {
    if (words === '' || hit(...subject.name)) return [subject]
    const branches = subject.branches.flatMap((branch): Branch[] => {
      const labs = hit(...branch.name) ? branch.labs : branch.labs.filter((lab) => hit(lab.key, ...lab.title, ...lab.why))
      return labs.length > 0 ? [{ ...branch, labs }] : []
    })
    return branches.length > 0 ? [{ ...subject, branches, count: branches.reduce((sum, { labs }) => sum + labs.length, 0) }] : []
  })
}

export function Labs({ zh }: { readonly zh: boolean }): ReactNode {
  const at = zh ? 0 : 1
  const root = useRef<HTMLDivElement | null>(null)
  const [query, setQuery] = useState(kept.query)
  const [subject, setSubject] = useState(kept.subject)
  const [asked, setAsked] = useState(kept.asked)
  Object.assign(kept, { query, subject, asked })
  useLayoutEffect(() => {
    const el = root.current
    if (el) el.scrollTop = kept.top
    return () => { kept.top = el?.scrollTop ?? 0 }
  }, [])

  const words = query.trim().toLowerCase()
  const found = find(words, subject)
  const plain = words === '' && subject === 'all'
  const one = LABS[asked]!
  const another = (): void => setAsked((asked + 1 + Math.floor(Math.random() * (LABS.length - 1))) % LABS.length)
  return (
    <div ref={root} className="dt2-home" data-dt2-root="home">
      <div className="dt2-home-body">
        <section className="dt2-today pg-top">
          <div className="dt2-today-top">
            <div className="dt2-today-say">
              <h1 className="dt2-today-date">{zh ? '动手做实验' : 'Try it yourself'}<small>{zh ? `一共 ${LABS.length} 个` : `${LABS.length} experiments`}</small></h1>
              <figure className="dt2-bubble">
                <blockquote key={one.key}><Line text={one.why[at]} /></blockquote>
                <figcaption>
                  <span>{one.title[at]}</span>
                  <a className="dt2-btn dt2-btn-quiet" href={`#lab/${one.key}`}>{zh ? '试试看' : 'Find out'}<Icon name="forward" size={16} /></a>
                  <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={zh ? '换一题' : 'Another question'} title={zh ? '换一题' : 'Another question'} onClick={another}><Icon name="refresh" size={16} /></button>
                </figcaption>
              </figure>
            </div>
            <CheerFigure turn={0} />
          </div>
          <div className="dt2-composer pg-find">
            <label className="dt2-search"><Icon name="search" size={20} /><input type="search" name="q" autoComplete="off" className="dt2-composer-text" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={zh ? '想看哪个？比如：梯度、电路、排序' : 'Look for one, e.g. gradient, circuit, sorting'} aria-label={zh ? '搜实验' : 'Search experiments'} /></label>
            <div className="dt2-shelf-kinds" role="group" aria-label={zh ? '按学科看' : 'By subject'}>
              {[{ key: 'all', name: ['全部', 'All'] as const, count: LABS.length }, ...SUBJECTS].map(({ key, name, count }) => <button key={key} type="button" className="dt2-kind-chip" aria-pressed={subject === key} onClick={() => setSubject(key)}>{name[at]}<small>{count}</small></button>)}
            </div>
          </div>
        </section>

        {plain && (
          <section>
            <h2 className="dt2-home-h">{zh ? '先玩这几个' : 'Start with these'}</h2>
            <Picks zh={zh} />
          </section>
        )}

        <section>
          {plain && <h2 className="dt2-home-h">{zh ? '按学科找' : 'By subject'}</h2>}
          {found.length === 0
            ? <p className="dt2-muted" role="status">{zh ? `没有找到「${query.trim()}」，换个词试试。` : `Nothing found for “${query.trim()}”. Try another word.`}</p>
            : <div className="pg-shelf">{found.map((one) => <Binder key={one.key} subject={one} at={at} whole={!plain} />)}</div>}
        </section>
        <p className="dt2-home-credit">{zh ? '画面和读数都在你的浏览器里按公式算，不调用模型。' : 'Everything is computed from formulas in your browser. No model is called.'}<br /><Credit zh={zh} /></p>
      </div>
    </div>
  )
}
