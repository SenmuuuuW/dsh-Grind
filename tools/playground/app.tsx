/**
 * DSH-Grind 零安装在线试玩站（纯静态、不调模型、没有后端）。
 * 试听课、白板和实验都是插件里的真组件，样式也是插件自己的，外面只加了三个页签和一张安装说明。
 */
import { provideArt } from '../../src/client/lecture/experiment/art.js'
declare const __PLAYGROUND_ART__: Record<string, string>
provideArt(__PLAYGROUND_ART__)

import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { BOARD_STYLES } from '../../src/client/lecture/styles.js'
import { Stage } from '../../src/client/lecture/views/stage.js'
import { HAND_STEP, sampleApi } from '../../src/client/study/sample.js'
import { STUDY_STYLES } from '../../src/client/study/styles.js'
import { STYLES } from '../../src/client/styles.js'
import { setLocale } from '../../src/client/text.js'
import { Hero } from '../../src/client/ui/hero.js'
import { Icon } from '../../src/client/ui/icons.js'
import type { IconName } from '../../src/client/ui/icons.js'
import { TutorFace } from '../../src/client/ui/tutor.js'
import { Credit } from './credit.js'
import { Home } from './home.js'
import { Install } from './install.js'
import { LabPlayer } from './lab-player.js'
import { Labs } from './labs.js'
import { go, REPO, usePlace } from './route.js'
import type { Page } from './route.js'
import { PLAYGROUND_STYLES } from './styles.js'
import { LABS, labAt } from './subjects.js'
import { useTouched } from './touched.js'

const TABS: readonly (readonly [page: Page, icon: IconName, zh: string, en: string])[] = [
  ['home', 'board', '首页', 'Home'], ['labs', 'tune', '做实验', 'Experiments'], ['install', 'box', '安装', 'Install'],
]

function Sample({ zh }: { readonly zh: boolean }): ReactNode {
  const locale = zh ? 'zh' : 'en'
  const api = useMemo(() => sampleApi(locale), [locale])
  const touched = useTouched()
  const [started, setStarted] = useState(touched)
  if (!started) {
    return (
      <div className="dt2-wb-root pg-stage">
        <Hero topic={zh ? '记忆' : 'Memory'} title={zh ? '先看看导师怎么上课' : 'See how the tutor teaches'} say={zh ? '一节一分钟左右的小课，会出声，也有字幕。' : 'A small lesson of about a minute, with sound and captions.'}>
          <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" onClick={() => setStarted(true)}><Icon name="play" />{zh ? '试听一下' : 'Play the sample'}</button>
        </Hero>
      </div>
    )
  }
  // 结尾那个按钮写的是「换我说一个主题」，这里说不了，去看怎么装
  return <div className="dt2-wb-root pg-stage"><Stage key={locale} api={api} sample={{ handStep: HAND_STEP, from: 'home' }} onHome={() => go('install')} /></div>
}

/** 图标库里没有太阳和月亮，照它的画法补两个。 */
const Sky = ({ dark }: { readonly dark: boolean }): ReactNode => (
  <svg width={18} height={18} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dark ? 'M10 13.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8zM10 2.6v1.2M10 16.2v1.2M2.6 10h1.2M16.2 10h1.2M4.8 4.8l.8.8M14.4 14.4l.8.8M15.2 4.8l-.8.8M5.6 14.4l-.8.8' : 'M16.4 11.8A6.8 6.8 0 0 1 8.2 3.6a6.8 6.8 0 1 0 8.2 8.2z'} />
  </svg>
)

const query = new URLSearchParams(location.search)
const firstZh = query.get('lang') !== 'en'
setLocale(firstZh ? 'zh' : 'en')

function App(): ReactNode {
  const { page, lab } = usePlace()
  const [zh, setZh] = useState(firstZh)
  const [dark, setDark] = useState(() => query.get('theme') === 'dark' || (query.get('theme') !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches))
  const title = lab === undefined ? undefined : LABS[labAt(lab)]?.title[zh ? 0 : 1]
  // 试听课是从首页点进去的
  const tab = Math.max(0, TABS.findIndex(([key]) => key === page))
  const inside = page === 'sample' ? { title: zh ? '试听课' : 'Sample lesson', up: 'home' as const } : title === undefined ? undefined : { title, up: 'labs' as const }
  const up = inside && TABS.find(([key]) => key === inside.up)![zh ? 2 : 3]

  useEffect(() => { document.documentElement.lang = zh ? 'zh-Hans' : 'en' }, [zh])
  useEffect(() => { document.body.toggleAttribute('data-ds-dark-theme', dark) }, [dark])
  useEffect(() => { document.title = page === 'home' ? (zh ? 'DSH-Grind 在线试玩' : 'DSH-Grind Playground') : `${inside?.title ?? TABS[tab]![zh ? 2 : 3]} · DSH-Grind ${zh ? '在线试玩' : 'Playground'}` }, [page, inside?.title, tab, zh])
  const speak = (): void => { setLocale(zh ? 'en' : 'zh'); setZh(!zh) }

  return (
    <div className="dt2-shell">
      <style>{STYLES + BOARD_STYLES + STUDY_STYLES + PLAYGROUND_STYLES}</style>
      <header className="dt2-bar">
        {inside === undefined
          ? <a className="pg-brand" href="#"><TutorFace size={30} /><b className="dt2-bar-title">DSH-Grind</b><span className="pg-tag">{zh ? '在线试玩' : 'Playground'}</span></a>
          : (
            <nav className="dt2-bar-left" aria-label={zh ? '现在在哪' : 'Where you are'}>
              <a className="dt2-btn dt2-btn-quiet dt2-btn-icon" href={inside.up === 'home' ? '#' : '#labs'} aria-label={zh ? `回到「${up}」` : `Back to ${up}`} title={zh ? `回到「${up}」` : `Back to ${up}`}><Icon name="back" /></a>
              <button type="button" className="dt2-crumb" onClick={() => go(inside.up)}>{up}</button><i className="dt2-crumb-gap" aria-hidden="true" />
              <h1 className="dt2-bar-title" title={inside.title}>{inside.title}</h1>
            </nav>
          )}
        <div className="dt2-seg" role="group" data-of={TABS.length} data-at={tab} aria-label={zh ? '看哪一页' : 'Pages'}>
          {TABS.map(([key, icon, ...name]) => <button key={key} type="button" className="dt2-seg-item" aria-pressed={TABS[tab]![0] === key} onClick={() => go(key)}><Icon name={icon} size={16} />{name[zh ? 0 : 1]}</button>)}
        </div>
        <div className="dt2-bar-right pg-tools">
          <button type="button" className="dt2-btn dt2-btn-quiet" lang={zh ? 'en' : 'zh-Hans'} onClick={speak}>{zh ? 'EN' : '中文'}</button>
          <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={dark ? (zh ? '换成浅色' : 'Use light colours') : zh ? '换成深色' : 'Use dark colours'} title={dark ? (zh ? '换成浅色' : 'Use light colours') : zh ? '换成深色' : 'Use dark colours'} onClick={() => setDark(!dark)}><Sky dark={dark} /></button>
          <a className="dt2-btn dt2-btn-quiet" href={REPO} target="_blank" rel="noreferrer noopener" aria-label="GitHub"><Icon name="share" size={16} /><span className="pg-word">GitHub</span></a>
        </div>
      </header>
      {page === 'home' ? <Home zh={zh} /> : page === 'install' ? <Install zh={zh} /> : page === 'labs' && lab === undefined ? <Labs zh={zh} /> : <>
        {lab === undefined ? <Sample zh={zh} /> : <LabPlayer key={`${lab}-${String(zh)}`} name={lab} zh={zh} />}
        <p className="pg-credit"><Credit zh={zh} /></p>
      </>}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
