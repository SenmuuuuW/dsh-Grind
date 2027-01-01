/**
 * B 站的视频课。页面上的字多半是菜单和推荐的别的视频，标题、简介、分集目录写在页面自带的一段数据里，从那里取。
 * 视频里讲的话读不到（字幕要登录才给），资料开头就写明，免得导师当成听过。
 */
import { z } from 'zod'

import { wordsOf } from './page.js'
import type { Row } from './page.js'

const Text = z.string().catch('')
const Seconds = z.number().nonnegative().catch(0)
const Episode = z.object({ title: Text, bvid: Text, arc: z.object({ duration: Seconds }).catch({ duration: 0 }) })
const State = z.object({ videoData: z.object({
  bvid: z.string().regex(/^BV\w+$/), title: z.string().min(1), desc: Text, owner: z.object({ name: Text }).catch({ name: '' }),
  pages: z.array(z.object({ page: z.number(), part: Text, duration: Seconds })).catch([]),
  ugc_season: z.object({ title: Text, sections: z.array(z.object({ title: Text, episodes: z.array(Episode).catch([]) })).catch([]) }).optional().catch(undefined),
}) })

export interface Video { readonly title: string; readonly url: string; readonly rows: readonly Row[]; /** 目录里有几集。单独一个视频是 0。 */ readonly episodes: number }

/** 视频网站。专栏文章（`/read`、`/opus`）是字，照平常的网页读。 */
export const isVideoSite = ({ hostname, pathname }: URL): boolean => /(^|\.)(youtube|youku|iqiyi|ixigua|douyin)\.com$|^v\.qq\.com$|^youtu\.be$/.test(hostname) || (isBilibili(hostname) && !/^\/(read|opus)\//.test(pathname))
const isBilibili = (host: string): boolean => /(^|\.)bilibili\.com$/.test(host)

const long = (seconds: number): string => (seconds >= 3600 ? `约 ${Math.round(seconds / 360) / 10} 小时` : seconds >= 60 ? `${Math.round(seconds / 60)} 分钟` : seconds > 0 ? `${Math.round(seconds)} 秒` : '')
const timed = (name: string, seconds: number): string => (long(seconds) ? `${name}（${long(seconds)}）` : name)
const BEFORE = 'window.__INITIAL_STATE__='
const MOST = 600

export function videoOf(html: string, at: URL): Video | undefined {
  const from = isBilibili(at.hostname) ? html.indexOf(BEFORE) : -1
  const to = from < 0 ? -1 : html.indexOf(';(function', from)
  if (to < 0) return undefined
  let state: z.infer<typeof State>
  try { state = State.parse(JSON.parse(html.slice(from + BEFORE.length, to))) } catch { return undefined }
  const { bvid, title, desc, owner, pages, ugc_season: season } = state.videoData
  const rows: Row[] = []
  let [episodes, seconds] = [0, 0]
  const list = (heading: string, items: readonly { readonly name: string; readonly seconds: number }[]): void => {
    if (items.length === 0) return
    rows.push({ text: heading, level: 2 }, ...items.slice(0, MOST).map(({ name, seconds: one }) => ({ text: timed(wordsOf(name), one) })))
    episodes += items.length
    seconds += items.reduce((sum, one) => sum + one.seconds, 0)
  }
  // 只有一集的，那一集就是这个视频自己，不算目录，看它在哪个合集里。本来就分了集的不看合集，那里常是 UP 主的广告
  if (pages.length > 1) list('分集目录', pages.map(({ page, part, duration }) => ({ name: `P${page} ${part}`, seconds: duration })))
  else for (const { title: name, episodes: items } of season?.sections ?? []) list(`合集「${wordsOf(season!.title)}」${name && name !== '正片' ? `：${wordsOf(name)}` : ''}`, items.map((one, i) => ({ name: `第 ${i + 1} 个 ${one.title}`, seconds: one.arc.duration })))
  const about = desc.split(/\r?\n/).map(wordsOf).filter((line) => /[\p{L}\p{N}]/u.test(line)).map((text) => ({ text }))
  const facts = [owner.name && `UP 主：${wordsOf(owner.name)}`, episodes > 0 && `共 ${episodes} 集`, long(seconds)].filter(Boolean).join(' · ')
  return {
    title: wordsOf(title), url: `https://www.bilibili.com/video/${bvid}/`, episodes,
    rows: [{ text: `这份资料是一门 B 站视频课的${episodes > 0 ? '简介和分集目录' : '标题和简介'}。视频里讲的话没有读到。` }, ...(facts ? [{ text: facts }] : []), ...(about.length > 0 ? [{ text: '简介', level: 2 as const }, ...about] : []), ...rows],
  }
}
