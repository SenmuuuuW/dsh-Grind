/**
 * DSH-Grind 零安装在线试玩站（纯静态、不调 LLM、零后端）。
 * 复用真实的试听课（sample.ts）与全部交互实验（tools/lessons/labs/）。
 */
import { provideArt } from '../../src/client/lecture/experiment/art.js'
declare const __PLAYGROUND_ART__: Record<string, string>
if (typeof __PLAYGROUND_ART__ !== 'undefined') provideArt(__PLAYGROUND_ART__)

import type { ReactNode } from 'react'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'

import { setLocale } from '../../src/client/text.js'
import { SHARE_STYLES } from '../../src/client/share/styles.js'
import { STYLES, BOARD_STYLES } from '../../src/client/lecture/styles.js'
import { STYLES as APP_STYLES } from '../../src/client/styles.js'
import { useClock } from '../../src/client/lecture/clock.js'
import { setBoardPrefs, useBoardPrefs } from '../../src/client/lecture/prefs.js'
import { LecturePlayer } from '../../src/client/lecture/player.js'
import { Board } from '../../src/client/lecture/views/board.js'
import { Stage } from '../../src/client/lecture/views/stage.js'
import { HAND_STEP, sampleApi } from '../../src/client/study/sample.js'
import { Icon } from '../../src/client/ui/icons.js'
import { Line } from '../../src/client/ui/words.js'
import { TutorFace } from '../../src/client/ui/tutor.js'
import { verdictText } from '../../src/model/lecture/guess.js'
import { lesson, topics } from '../lessons/labs/cases.js'
import { LAB_GROUPS } from './catalog.generated.js'

type Tab = 'sample' | 'labs' | 'install'

const LAB_COUNT = Object.keys(topics).length
const GROUP_LIST = (() => {
  const map = new Map<string, { zh: string; en: string; keys: string[] }>()
  for (const key of Object.keys(topics)) {
    const g = LAB_GROUPS[key] ?? { zh: '其他实验', en: 'Other' }
    const id = g.zh
    let entry = map.get(id)
    if (!entry) {
      entry = { zh: g.zh, en: g.en, keys: [] }
      map.set(id, entry)
    }
    entry.keys.push(key)
  }
  return [...map.values()].sort((a, b) => b.keys.length - a.keys.length)
})()

const FEATURED_KEYS = [
  'gradient_descent',
  'secant',
  'sine',
  'projectile',
  'spring',
  'heat',
  'buoyancy',
  'riemann',
].filter((k) => k in topics)

const PG_STYLE = `
:root {
  --dsh-font-family-text-default: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC',
    'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif;
  --dsw-font-family: var(--dsh-font-family-text-default);
  --dsh-font-family-code-default: 'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas,
    'Liberation Mono', Menlo, Courier, 'PingFang SC', 'Microsoft YaHei';
  --ds-font-family-code: var(--dsh-font-family-code-default);
}
html, body, #root { height: 100%; margin: 0; }
body { background: var(--dt2-bg, #f7f8fb); color: var(--dt2-text, #162038); font-family: var(--dsw-font-family); -webkit-font-smoothing: antialiased; }
button, input, select { font-family: inherit; }
.pg-app { display: flex; flex-direction: column; height: 100%; background: var(--dt2-bg); color: var(--dt2-text); }
.pg-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 10px clamp(14px, 3vw, 28px); background: var(--dt2-raised); border-bottom: 1px solid var(--dt2-line); z-index: 10; }
.pg-brand { display: flex; align-items: center; gap: 9px; font-weight: 700; font-size: 16px; white-space: nowrap; text-decoration: none; color: inherit; }
.pg-badge { font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 999px; background: color-mix(in srgb, var(--dt2-accent, #3f64e8) 14%, transparent); color: var(--dt2-accent-ink, #3f64e8); }
.pg-tabs { display: flex; align-items: center; gap: 4px; background: var(--dt2-bg); padding: 3px; border-radius: 10px; border: 1px solid var(--dt2-line); }
.pg-tab { border: 0; background: transparent; color: var(--dt2-muted); padding: 6px 12px; border-radius: 7px; font: 600 13px/1.2 inherit; cursor: pointer; white-space: nowrap; transition: background 120ms, color 120ms; }
.pg-tab[data-active="1"] { background: var(--dt2-raised); color: var(--dt2-text); box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
.pg-actions { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.pg-pill { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--dt2-line); background: var(--dt2-raised); color: var(--dt2-text); border-radius: 8px; padding: 5px 10px; font: 500 13px/1.2 inherit; cursor: pointer; text-decoration: none; white-space: nowrap; }
.pg-pill:hover { border-color: var(--dt2-accent, #3f64e8); color: var(--dt2-accent-ink, #3f64e8); }
.pg-pill-primary { background: var(--dt2-accent, #3f64e8); border-color: var(--dt2-accent, #3f64e8); color: #fff; }
.pg-pill-primary:hover { opacity: 0.92; color: #fff; }

.pg-main { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.pg-sample-wrap { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.pg-sample-wrap .dt2-wb-root { flex: 1; min-height: 0; }

/* Labs Explorer */
.pg-labs-page { flex: 1; min-height: 0; overflow-y: auto; padding: 20px clamp(14px, 3vw, 32px) 40px; max-width: 1120px; width: 100%; margin: 0 auto; box-sizing: border-box; }
.pg-labs-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.pg-labs-head h1 { margin: 0; font-size: 20px; font-weight: 700; }
.pg-labs-head p { margin: 4px 0 0; font-size: 13px; color: var(--dt2-muted); }
.pg-search { width: min(320px, 100%); padding: 8px 12px; border-radius: 10px; border: 1px solid var(--dt2-line); background: var(--dt2-raised); color: var(--dt2-text); font: 400 14px/1.3 inherit; outline: none; }
.pg-search:focus { border-color: var(--dt2-accent, #3f64e8); }
.pg-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 18px; }
.pg-chip { border: 1px solid var(--dt2-line); background: var(--dt2-raised); color: var(--dt2-muted); border-radius: 999px; padding: 4px 11px; font: 500 12px/1.4 inherit; cursor: pointer; }
.pg-chip[data-active="1"] { background: var(--dt2-accent, #3f64e8); border-color: var(--dt2-accent, #3f64e8); color: #fff; }
.pg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.pg-card { text-align: left; border: 1px solid var(--dt2-line); background: var(--dt2-raised); color: var(--dt2-text); border-radius: 12px; padding: 12px 14px; cursor: pointer; transition: border-color 120ms, transform 120ms; display: flex; flex-direction: column; gap: 4px; }
.pg-card:hover { border-color: var(--dt2-accent, #3f64e8); transform: translateY(-1px); }
.pg-card-cat { font-size: 11px; color: var(--dt2-muted); }
.pg-card-title { font-size: 14px; font-weight: 600; line-height: 1.35; }
.pg-card-id { font-size: 11px; color: var(--dt2-muted); font-family: var(--ds-font-family-code); opacity: 0.75; }

/* Lab Player */
.pg-lab-stage { flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--dt2-raised); }
.pg-lab-bar { display: flex; align-items: center; gap: 10px; padding: 8px clamp(14px, 3vw, 28px); border-bottom: 1px solid var(--dt2-line); background: var(--dt2-raised); }
.pg-lab-title { font-weight: 600; font-size: 15px; margin-right: auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pg-lab-bottom { display: flex; align-items: center; gap: 14px; padding: 10px clamp(14px, 3vw, 28px); min-height: 58px; border-top: 1px solid var(--dt2-line); background: var(--dt2-raised); font-size: 14px; }
.pg-lab-bottom p { flex: 1; margin: 0; line-height: 1.5; }
.pg-lab-stage:has(.dt2-lab[data-lesson=try], [data-dc-mode=try]) .pg-lab-trying { display: block; }
.pg-lab-stage:has(.dt2-lab[data-lesson=try], [data-dc-mode=try]) .pg-lab-trying + p { display: none; }
.pg-lab-trying { display: none; }

/* Install Panel */
.pg-install { flex: 1; min-height: 0; overflow-y: auto; padding: 28px clamp(16px, 4vw, 40px) 48px; max-width: 760px; width: 100%; margin: 0 auto; box-sizing: border-box; }
.pg-install-card { background: var(--dt2-raised); border: 1px solid var(--dt2-line); border-radius: 16px; padding: 22px 24px; margin-bottom: 16px; }
.pg-install-card h2 { margin: 0 0 8px; font-size: 18px; }
.pg-install-card p, .pg-install-card li { font-size: 14px; line-height: 1.7; color: var(--dt2-muted); }
.pg-install-card code { background: var(--dt2-bg); padding: 2px 6px; border-radius: 5px; font-size: 13px; color: var(--dt2-text); font-family: var(--ds-font-family-code); }

.pg-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 7px clamp(14px, 3vw, 28px); font-size: 12px; color: var(--dt2-muted); border-top: 1px solid var(--dt2-line); background: var(--dt2-raised); }
.pg-foot a { color: var(--dt2-accent-ink, #3f64e8); text-decoration: none; }

@media (max-width: 640px) {
  .pg-brand span.pg-brand-sub { display: none; }
  .pg-actions { margin-left: 0; }
}
`

function SampleView({ zh, onGoLabs }: { zh: boolean; onGoLabs: () => void }): ReactNode {
  const locale = zh ? 'zh' : 'en'
  const api = useMemo(() => sampleApi(locale), [locale])
  return (
    <div className="pg-sample-wrap">
      <div className="dt2-wb-root">
        <Stage key={locale} api={api} sample={{ handStep: HAND_STEP, from: 'home' }} onHome={onGoLabs} />
      </div>
    </div>
  )
}

function LabPlayer({
  name,
  zh,
  onBack,
  onPick,
}: {
  name: string
  zh: boolean
  onBack: () => void
  onPick: (k: string) => void
}): ReactNode {
  const [take, setTake] = useState(0)
  const segment = useMemo(() => lesson(name, zh), [name, zh])
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const player = useMemo(() => new LecturePlayer({ verdict: (a, g) => verdictText(a, g, zh ? 'zh' : 'en') }), [zh])
  const view = useSyncExternalStore(player.subscribe, player.getView)
  const { trying } = useBoardPrefs()

  useEffect(() => {
    player.setInstant(reduce)
    player.setPace('step')
    const first = segment.steps[0]?.do
    player.load([segment], first?.type === 'write' ? { segmentId: segment.id, step: 0 } : undefined)
    player.setOffer(trying !== 'listen')
    player.play()
    return () => player.dispose()
  }, [player, segment, reduce, take])

  useEffect(() => player.setOffer(trying !== 'listen'), [player, trying])
  useClock(player, view.phase === 'playing')

  const waiting = view.phase === 'guessing'
  const playing = view.phase === 'playing'
  const finished = view.phase === 'part-end' || view.phase === 'done'
  const reset = () => {
    setBoardPrefs({ trying: 'ask' })
    setTake((n) => n + 1)
  }
  const next = () => {
    if (finished) reset()
    else if (playing) player.skip()
    else player.play()
  }
  const compared = player.guessAt(view.active) && player.elapsedOf(view.active) >= player.durationOf(view.active)
  const spoken = reduce && !waiting ? segment.steps[view.active]?.say : view.caption
  const caption = compared ? segment.steps[view.active]?.say || segment.title : spoken || segment.title
  const titlePair = topics[name]
  const title = titlePair ? (zh ? titlePair[0] : titlePair[1]) : name

  const allKeys = Object.keys(topics)
  const idx = allKeys.indexOf(name)
  const prevKey = allKeys[(idx - 1 + allKeys.length) % allKeys.length]!
  const nextKey = allKeys[(idx + 1) % allKeys.length]!

  return (
    <div className="pg-lab-stage dt2-wb-root">
      <div className="pg-lab-bar">
        <button type="button" className="pg-pill" onClick={onBack}>
          ← {zh ? '返回实验列表' : 'All labs'}
        </button>
        <span className="pg-lab-title">{title}</span>
        <button type="button" className="pg-pill" onClick={() => onPick(prevKey)} title={zh ? '上一个实验' : 'Previous lab'}>
          ‹
        </button>
        <button type="button" className="pg-pill" onClick={() => onPick(nextKey)} title={zh ? '下一个实验' : 'Next lab'}>
          ›
        </button>
        <button type="button" className="pg-pill" onClick={reset} title={zh ? '重播' : 'Replay'}>
          <Icon name="refresh" size={15} />
        </button>
      </div>
      <div className="dt2-wb-stage">
        <Board plain player={player} view={view} onReply={async () => {}} />
      </div>
      <div className="pg-lab-bottom">
        {waiting ? (
          <span style={{ color: 'var(--dt2-muted)' }}>
            {zh ? '先标一下你的猜测，也可以直接听。拖动和方向键都能用。' : 'Mark your prediction by dragging or arrow keys, or listen directly.'}
          </span>
        ) : (
          <>
            {playing && (
              <button type="button" className="dt2-btn dt2-btn-quiet" onClick={() => player.pause()} aria-label={zh ? '暂停' : 'Pause'}>
                <Icon name="pause" />
              </button>
            )}
            <p className="pg-lab-trying">
              {zh ? '当前在自由拖动实验参数。点「回到板书」可恢复原题。' : 'Free experimentation mode. Restore the lesson to return to the original example.'}
            </p>
            <p>
              <Line text={caption} />
            </p>
            <button type="button" className="dt2-btn dt2-btn-quiet" onClick={next}>
              {finished ? (zh ? '再看一遍' : 'Replay') : playing ? (zh ? '下一步' : 'Next') : zh ? '继续' : 'Continue'}
              <Icon name={finished ? 'refresh' : 'forward'} size={17} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function parseHash(): { tab: Tab; lab: string | null } {
  const raw = location.hash.replace(/^#/, '')
  if (raw.startsWith('lab/')) {
    const id = raw.slice(4)
    if (id in topics) return { tab: 'labs', lab: id }
  }
  if (raw === 'labs') return { tab: 'labs', lab: null }
  if (raw === 'install') return { tab: 'install', lab: null }
  return { tab: 'sample', lab: null }
}

function App(): ReactNode {
  const initial = parseHash()
  const [tab, setTab] = useState<Tab>(initial.tab)
  const [activeLab, setActiveLab] = useState<string | null>(initial.lab)
  const [zh, setZh] = useState(() => new URLSearchParams(location.search).get('lang') !== 'en')
  const [dark, setDark] = useState(() => {
    const t = new URLSearchParams(location.search).get('theme')
    return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  })
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<string>('ALL')

  useEffect(() => {
    setLocale(zh ? 'zh' : 'en')
    document.documentElement.lang = zh ? 'zh-Hans' : 'en'
  }, [zh])

  useEffect(() => {
    document.body.toggleAttribute('data-ds-dark-theme', dark)
  }, [dark])

  useEffect(() => {
    const onHash = () => {
      const next = parseHash()
      setTab(next.tab)
      setActiveLab(next.lab)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const goTab = (next: Tab) => {
    setTab(next)
    setActiveLab(null)
    location.hash = next === 'sample' ? '' : next
  }
  const openLab = (key: string) => {
    setTab('labs')
    setActiveLab(key)
    location.hash = `lab/${key}`
  }

  const filteredLabs = useMemo(() => {
    const q = query.trim().toLowerCase()
    const keys = group === 'ALL'
      ? Object.keys(topics)
      : group === 'FEATURED'
        ? FEATURED_KEYS
        : GROUP_LIST.find((g) => g.zh === group)?.keys ?? []
    if (!q) return keys
    return keys.filter((k) => {
      const [z, e] = topics[k]!
      const g = LAB_GROUPS[k]
      return (
        k.toLowerCase().includes(q) ||
        z.toLowerCase().includes(q) ||
        e.toLowerCase().includes(q) ||
        (g && (g.zh.toLowerCase().includes(q) || g.en.toLowerCase().includes(q)))
      )
    })
  }, [query, group])

  return (
    <div className="pg-app">
      <style>{APP_STYLES + BOARD_STYLES + SHARE_STYLES + STYLES + PG_STYLE}</style>
      <header className="pg-nav">
        <a className="pg-brand" href="#" onClick={(e) => { e.preventDefault(); goTab('sample') }}>
          <TutorFace size={30} />
          <span>DSH-Grind</span>
          <span className="pg-badge">{zh ? '免安装在线试玩' : 'Live Playground'}</span>
        </a>

        <nav className="pg-tabs" aria-label="Playground sections">
          <button type="button" className="pg-tab" data-active={tab === 'sample' ? '1' : '0'} onClick={() => goTab('sample')}>
            {zh ? '1 分钟试听课' : 'Sample Lesson'}
          </button>
          <button type="button" className="pg-tab" data-active={tab === 'labs' ? '1' : '0'} onClick={() => goTab('labs')}>
            {zh ? `交互实验室 (${LAB_COUNT})` : `Labs (${LAB_COUNT})`}
          </button>
          <button type="button" className="pg-tab" data-active={tab === 'install' ? '1' : '0'} onClick={() => goTab('install')}>
            {zh ? '安装完整版' : 'Get Full Version'}
          </button>
        </nav>

        <div className="pg-actions">
          <button type="button" className="pg-pill" onClick={() => setZh((v) => !v)}>
            {zh ? 'EN' : '中文'}
          </button>
          <button type="button" className="pg-pill" onClick={() => setDark((v) => !v)} title={zh ? '切换明暗' : 'Toggle theme'}>
            {dark ? '☀' : '☾'}
          </button>
          <a className="pg-pill pg-pill-primary" href="https://github.com/SenmuuuuW/dsh-Grind" target="_blank" rel="noreferrer noopener">
            GitHub ★
          </a>
        </div>
      </header>

      <main className="pg-main">
        {tab === 'sample' && <SampleView zh={zh} onGoLabs={() => goTab('labs')} />}

        {tab === 'labs' && activeLab && (
          <LabPlayer key={activeLab + (zh ? 'z' : 'e')} name={activeLab} zh={zh} onBack={() => goTab('labs')} onPick={openLab} />
        )}

        {tab === 'labs' && !activeLab && (
          <div className="pg-labs-page">
            <div className="pg-labs-head">
              <div>
                <h1>{zh ? `交互实验室广场（${LAB_COUNT} 个）` : `Interactive Labs (${LAB_COUNT})`}</h1>
                <p>{zh ? '全部由前端按公式实时计算，不消耗模型额度。点开即可拖动参数、先猜再讲。' : 'All computed live in your browser from real formulas — zero LLM calls.'}</p>
              </div>
              <input
                id="pg-lab-search"
                name="q"
                className="pg-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={zh ? '搜索实验名或学科，如：梯度、电路、导数…' : 'Search labs or subjects…'}
              />
            </div>

            <div className="pg-chips">
              <button type="button" className="pg-chip" data-active={group === 'ALL' ? '1' : '0'} onClick={() => setGroup('ALL')}>
                {zh ? `全部 (${LAB_COUNT})` : `All (${LAB_COUNT})`}
              </button>
              {FEATURED_KEYS.length > 0 && (
                <button type="button" className="pg-chip" data-active={group === 'FEATURED' ? '1' : '0'} onClick={() => setGroup('FEATURED')}>
                  {zh ? `精选入门 (${FEATURED_KEYS.length})` : `Featured (${FEATURED_KEYS.length})`}
                </button>
              )}
              {GROUP_LIST.map((g) => (
                <button key={g.zh} type="button" className="pg-chip" data-active={group === g.zh ? '1' : '0'} onClick={() => setGroup(g.zh)}>
                  {zh ? g.zh : g.en} ({g.keys.length})
                </button>
              ))}
            </div>

            <div className="pg-grid">
              {filteredLabs.map((k) => {
                const [z, e] = topics[k]!
                const g = LAB_GROUPS[k]
                return (
                  <button key={k} type="button" className="pg-card" onClick={() => openLab(k)}>
                    <span className="pg-card-cat">{g ? (zh ? g.zh : g.en) : ''}</span>
                    <span className="pg-card-title">{zh ? z : e}</span>
                    <span className="pg-card-id">{k}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {tab === 'install' && (
          <div className="pg-install">
            <div className="pg-install-card">
              <h2>{zh ? '想要用自己的 PDF、往年期末卷子或自由「圈一下」提问？' : 'Want to study your own PDFs, past exams, or ask anything on the board?'}</h2>
              <p>
                {zh
                  ? '本在线试玩页仅运行纯静态前端，用于免安装体验白板节奏与交互实验。完整版 DSH-Grind 作为开源免费插件运行在 DeepSeek Harness（DSH）中，支持摸底排课、导入课本/卷子/论文/Obsidian、随时圈选追问与费曼复述挑错。'
                  : 'This playground runs 100% client-side with zero LLM calls. Install the free open-source DSH-Grind plugin in DeepSeek Harness (DSH) to unlock custom courses, PDF/exam/Obsidian import, circle-to-ask, and Feynman teaching.'}
              </p>
            </div>
            <div className="pg-install-card">
              <h2>{zh ? '3 步安装完整版（v0.5.0）' : 'Install Full Version in 3 Steps (v0.5.0)'}</h2>
              <ol>
                <li>
                  {zh ? '安装桌面版 ' : 'Install '}
                  <a href="https://github.com/deepseek-ai/deepseek-harness" target="_blank" rel="noreferrer noopener">DeepSeek Harness (DSH)</a>
                  {zh ? '（建议 0.4.1 或更新版本）。' : ' (>= 0.3.0-rc.2).'}
                </li>
                <li>
                  {zh ? '在 DSH 左栏点击「插件 → 添加插件」，输入 ' : 'In DSH Plugins → Add plugin, enter '}
                  <code>dsh-grind@0.5.0</code>
                  {zh ? ' 并安装（国内慢可切中国大陆镜像源）。' : ' and install.'}
                </li>
                <li>{zh ? '点击「立即启用」，左栏出现「学习」即可开课。' : 'Click Enable now and open Learn in the sidebar.'}</li>
              </ol>
            </div>
          </div>
        )}
      </main>

      <footer className="pg-foot">
        <span>
          {zh ? '基于开源项目 ' : 'Built from '}
          <a href="https://github.com/SenmuuuuW/dsh-Grind" target="_blank" rel="noreferrer noopener">DSH-Grind</a>
          {zh ? '（代码 MIT）' : ' (MIT)'}
        </span>
        <span>
          {zh
            ? '插画二次创作署名：上善无形（溟月）/ ZipZipPipe（DeepSeek 鲸鱼娘），CC BY-NC-SA 4.0（非商用）'
            : 'Artwork adapted from 上善无形 & ZipZipPipe, CC BY-NC-SA 4.0 (Non-Commercial)'}
        </span>
      </footer>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
