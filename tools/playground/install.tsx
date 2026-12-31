/** 安装页。字都是 README 的原文，由 `readme.mjs` 在构建时取出来，这里只管摆在哪。 */
import type { MouseEvent, ReactNode } from 'react'
import { useState } from 'react'

import { Icon } from '../../src/client/ui/icons.js'
import { TutorFigure } from '../../src/client/ui/tutor.js'
import { Credit } from './credit.js'
import { readme, Text } from './readme.js'
import { REPO } from './route.js'

declare const __VERSION__: string

export function Install({ zh }: { readonly zh: boolean }): ReactNode {
  const page = readme(zh)
  const [copied, setCopied] = useState(false)
  const copy = async (event: MouseEvent): Promise<void> => {
    const name = (event.target as Element).closest<HTMLElement>('[data-copy]')?.dataset.copy
    if (name === undefined) return
    // 复制不了就算了，字就在那里，能自己选
    try { await navigator.clipboard.writeText(name) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className="dt2-home" data-dt2-root="home">
      <div className="dt2-home-body">
        <section className="dt2-today pg-top">
          <div className="dt2-today-top">
            <div className="dt2-today-say">
              <h1 className="dt2-today-date">{page.install}<small>DSH-Grind {__VERSION__}</small></h1>
              <figure className="dt2-bubble"><blockquote>{page.slogan}</blockquote></figure>
            </div>
            <TutorFigure />
          </div>
          <div className="pg-card" data-copied={copied ? '' : undefined} onClick={(event) => { void copy(event) }}><Text html={page.intro + page.installHtml} className="pg-install" /></div>
          <p className="pg-said" role="status">{copied ? (zh ? '复制好了' : 'Copied') : ''}</p>
        </section>
        <section>
          <h2 className="dt2-home-h">{page.featuresName}</h2>
          <div className="pg-more">{page.features.map(({ name, html, src, alt }) => <figure key={name}>{src && <img src={src} alt={alt} loading="lazy" />}<figcaption><b>{name}</b><Text html={html} /></figcaption></figure>)}</div>
        </section>
        {page.updateHtml && <section><h2 className="dt2-home-h">{page.update}</h2><div className="pg-card"><Text html={page.updateHtml} /></div></section>}
        <section><h2 className="dt2-home-h">{page.faqName}</h2><div className="pg-card pg-faq">{page.faq.map(({ ask, html }) => <details key={ask}><summary>{ask}</summary><Text html={html} /></details>)}</div></section>
        <nav className="pg-links">
          <a className="dt2-btn" href={`${REPO}/blob/main/docs/guide.md`} target="_blank" rel="noreferrer noopener"><Icon name="book" size={16} />{zh ? '使用说明' : 'Guide (Chinese)'}</a>
          <a className="dt2-btn" href={`${REPO}/issues/new/choose`} target="_blank" rel="noreferrer noopener"><Icon name="chat" size={16} />{zh ? '提个 issue' : 'Open an issue'}</a>
          {zh && <a className="dt2-btn" href={`${REPO}#反馈和交流`} target="_blank" rel="noreferrer noopener"><Icon name="hand" size={16} />微信群</a>}
        </nav>
        <p className="dt2-home-credit">{page.independent}<br /><Credit zh={zh} /></p>
      </div>
    </div>
  )
}
