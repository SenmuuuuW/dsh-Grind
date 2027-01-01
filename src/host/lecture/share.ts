/**
 * 把一堂课存成一个网页文件，发给没装 DSH 的人也能听。
 *
 * - 文件里有三样：讲课的内容、用到的图片、播放器（`lib/share.js`，和白板是同一套组件）。不联网，双击就开。
 * - 只放导师讲的课。学习者的回答、举手问的话和导师对它的回应、对话编号、时间，都不写进去。
 * - 只有一种回应要带上：导师发现讲错了的更正。不带的话，发给别人的就还是错的那一份。
 * - 内容是模型写的，按数据放进去，不当程序跑：页面只许运行这一份播放器（按指纹认），不许连网。
 */
import { createHash } from 'node:crypto'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { z } from 'zod'

import { lessonModels, lessonPlayer } from './player.js'
import { illustrations } from './art.js'
import { SAFE_KEY } from '../../model/lecture/schema.js'
import { stepActions } from '../../model/lecture/types.js'
import type { LectureView, Picture, SavedNotes, Segment, SharedLesson } from '../../model/lecture/types.js'
import type { WebServerLike } from '../http.js'
import { guarded } from '../trust-fence.js'
import type { Pictures } from './pictures.js'
import { notesOf } from './share-notes.js'
import type { Pages } from './share-notes.js'
import type { LectureStore } from './store.js'

export const SHARE_PREFIX = '/diagnostic-tutor/share'
/** 编译以后在 `lib/host/lecture/`，播放器在 `lib/`。 */
const PLAYER = new URL('../../share.js', import.meta.url)
const MAX_BODY = 512 * 1024
const MAX_FILE = 8 * 1024 * 1024
const Save = { save: z.literal(true).optional(), name: z.string().max(200).optional() }
const Body = z.strictObject({ key: z.string().regex(SAFE_KEY), cover: z.string().max(400_000).regex(/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/).optional(), ...Save })
/** 存笔记：白板当时多宽、什么字、多大，和排课时说好要学的几点。 */
const Keep = z.strictObject({ key: z.string().regex(SAFE_KEY), look: z.strictObject({ width: z.number().int().min(200).max(2000), font: z.string().max(80), size: z.enum(['small', 'medium', 'large']) }), points: z.array(z.string().max(500)).max(40).optional(), ...Save })
const PHONE_DOWNLOADS = '/sdcard/Download'
const EXPORT_FOLDER = 'DSH-Go'

/** 手机/平板的 WebView 不会处理 <a download>，所以让电脑端直接写进手机自己的下载目录。 */
async function saveOnPhone(text: string, wanted: string | undefined): Promise<string | undefined> {
  try { await access(PHONE_DOWNLOADS) } catch { return undefined }
  const dir = join(PHONE_DOWNLOADS, EXPORT_FOLDER)
  await mkdir(dir, { recursive: true })
  const clean = String(wanted ?? '').replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 80) || 'lesson'
  const tail = /^(.*?)(\.[A-Za-z0-9]{1,8})$/.exec(clean)
  const stem = ((tail ? tail[1] : clean) ?? clean).replace(/[ .]+$/g, '') || 'lesson'
  const ext = (tail ? tail[2] : undefined) ?? '.html'
  for (let i = 1; i < 1000; i++) {
    const filename = i === 1 ? `${stem}${ext}` : `${stem} (${i})${ext}`
    try {
      await writeFile(join(dir, filename), text, { encoding: 'utf8', flag: 'wx' })
      return `Download/${EXPORT_FOLDER}/${filename}`
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
  throw new Error('too many files')
}

async function bodyOf<T>(req: IncomingMessage, shape: z.ZodType<T>): Promise<T | undefined> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    total += (chunk as Buffer).length
    if (total > MAX_BODY) return undefined
    chunks.push(chunk as Buffer)
  }
  try { return shape.safeParse(JSON.parse(Buffer.concat(chunks).toString('utf8'))).data } catch { return undefined }
}

/** 每份更正放在哪段课的第几步后面。更正的是课里的东西才算；只是更正某次单独的回答，别人没看过那次回答，就不带。 */
function fixesOf(segments: readonly Segment[], lessons: readonly Segment[]): Map<Segment, { host: string; step: number }> {
  const byId = new Map(segments.map((segment) => [segment.id, segment]))
  const taught = new Set(lessons.flatMap(({ steps }) => steps.flatMap(stepActions).flatMap(action => 'id' in action ? [action.id] : [])))
  const told = new Set(lessons.map(({ id }) => id))
  const out = new Map<Segment, { host: string; step: number }>()
  for (const fix of [...segments].sort((a, b) => a.seq - b.seq)) {
    if (!fix.correction || fix.dropped || fix.anchor === undefined) continue
    // 旧版本把每个 cross 都当作更正。只划掉个人答疑里的东西，不属于可分享的正文。
    const crossed = fix.steps.flatMap(({ do: a }) => a?.type === 'cross' ? [a.target] : [])
    if (crossed.length && !crossed.some((target) => taught.has(target))) continue
    // Attach a correction to the original material, even when the learner
    // moved the live playhead while waiting for it. Never export a hand.
    const source=fix.frame&&told.has(fix.frame.segmentId)?fix.frame.segmentId+':'+fix.frame.step:fix.anchor
    let [host = '', step = '0'] = source.split(':')
    if (!told.has(host) && !fix.steps.flatMap(stepActions).some(action => 'target' in action && taught.has(action.target))) continue
    // 在听另一份回应时提出来的，顺着找回原来那段课
    for (let hop = 0; byId.get(host)?.kind === 'answer' && hop <= segments.length; hop += 1) [host = '', step = '0'] = (byId.get(host)?.anchor ?? '').split(':')
    if (!lessons.some(({ id }) => id === host)) continue
    out.set(fix, { host, step: Number(step) })
    told.add(fix.id)
    for (const action of fix.steps.flatMap(stepActions)) if (action && 'id' in action) taught.add(action.id)
  }
  return out
}

/** 能给别人看的那部分。 */
export async function sharedOf({ lecture, segments }: LectureView, pictures: Pick<Pictures, 'read'>): Promise<SharedLesson> {
  const lessons = segments.filter(({ kind, dropped }) => kind === 'lesson' && !dropped)
  const fixed = [...fixesOf(segments, lessons)]
  const parts = lessons.map(({ id, title, steps, sheet }) => {
    const fixes = fixed.flatMap(([fix, { host, step }]) => (host === id ? [{ step, title: fix.title, steps: fix.steps }] : []))
    return { title, steps, ...(sheet ? { sheet } : {}), ...(fixes.length > 0 ? { fixes } : {}) }
  })
  const picks = parts.flatMap(({ steps, fixes = [] }) => [...steps, ...fixes.flatMap((fix) => fix.steps)].flatMap(({ do: action }) => (action?.type === 'picture' ? [action.pick] : [])))
  const kept: Record<string, Picture> = {}
  // 全网搜来的说不清授权，图不跟着走，只留网址
  for (const pick of new Set(picks)) { const picture = await pictures.read(pick); if (picture) kept[pick] = picture.site ? { ...picture, src: '' } : picture }
  const art = await illustrations(lessonModels(parts))
  return { v: 1, topic: lecture.topic, locale: lecture.locale, parts, pictures: kept, ...(Object.keys(art).length ? { art } : {}) }
}

const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)
/** 放进 `<script>` 里不会提前结束标签。 */
const inert = (json: string): string => json.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

export function pageOf(lesson: SharedLesson | SavedNotes, player: string): string {
  const [{ topic, locale }, parts] = 'parts' in lesson ? [lesson, lesson.parts] : [lesson.view.lecture, lesson.view.segments]
  const code = lessonPlayer(player, lessonModels(parts)).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
  const hash = createHash('sha256').update(code).digest('base64')
  const rules = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`
  return `<!DOCTYPE html>
<html lang="${locale === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${rules}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(topic)}</title>
<style>html, body { height: 100%; margin: 0; } body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif; } #app { height: 100%; height: 100dvh; }</style>
</head>
<body>
<div id="app"></div>
<script type="application/json" id="lesson">${inert(JSON.stringify(lesson))}</script>
<script>${code}</script>
</body>
</html>
`
}

export function createShareHandler(store: Pick<LectureStore, 'view' | 'jots'>, pictures: Pick<Pictures, 'read'>, player: () => Promise<string> = () => readFile(PLAYER, 'utf8'), pages?: Pages): ReturnType<typeof guarded> {
  const fail = (res: ServerResponse, status: number, code: string): void => { res.statusCode = status; res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify({ ok: false, error: { code } })) }
  return guarded(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const what = req.method === 'POST' ? url.pathname.slice(SHARE_PREFIX.length) : ''
    if (what === '/file') {
      try {
        const chunks: Buffer[] = []
        let total = 0
        for await (const chunk of req) {
          total += (chunk as Buffer).length
          if (total > MAX_FILE) return fail(res, 413, 'too-large')
          chunks.push(chunk as Buffer)
        }
        const saved = await saveOnPhone(Buffer.concat(chunks).toString('utf8'), url.searchParams.get('name') ?? undefined)
        if (!saved) return fail(res, 404, 'not-phone')
        res.statusCode = 200
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.setHeader('x-content-type-options', 'nosniff')
        res.setHeader('cache-control', 'no-store')
        res.end(JSON.stringify({ ok: true, saved }))
      } catch { fail(res, 500, 'failed') }
      return
    }
    let lesson: SharedLesson | SavedNotes | undefined
    let wantSave = false
    let saveAs: string | undefined
    if (what === '/lesson') {
      const body = await bodyOf(req, Body)
      if (!body) return fail(res, 400, 'invalid-input')
      wantSave = body.save === true
      saveAs = body.name
      const view = store.view(body.key)
      lesson = view && { ...await sharedOf(view, pictures), cover: body.cover }
      if (lesson?.parts.length === 0) lesson = undefined
    } else if (what === '/notes') {
      const body = await bodyOf(req, Keep)
      if (!body) return fail(res, 400, 'invalid-input')
      wantSave = body.save === true
      saveAs = body.name
      const view = store.view(body.key)
      lesson = view && await notesOf(view, { ...body, jots: store.jots(body.key), pictures, pages })
    }
    if (!lesson) return fail(res, 404, 'not-found')
    try {
      const page = pageOf(lesson, await player())
      const saved = wantSave ? await saveOnPhone(page, saveAs ?? ('parts' in lesson ? lesson.topic : lesson.view.lecture.topic)) : undefined
      if (saved) {
        res.statusCode = 200
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.setHeader('x-content-type-options', 'nosniff')
        res.setHeader('cache-control', 'no-store')
        res.end(JSON.stringify({ ok: true, saved }))
        return
      }
      res.statusCode = 200
      // 只给界面拿去存，不在 DSH 自己的地址上当网页打开
      res.setHeader('content-type', 'application/octet-stream')
      res.setHeader('content-disposition', 'attachment')
      res.setHeader('x-content-type-options', 'nosniff')
      res.setHeader('cache-control', 'no-store')
      res.end(page)
    } catch { fail(res, 500, 'failed') }
  })
}
export const registerShareHttp = (server: WebServerLike, store: LectureStore, pictures: Pictures, pages?: Pages): (() => void) =>
  server.register({ kind: 'prefix', path: SHARE_PREFIX, auth: 'required', handler: createShareHandler({ view: (key) => store.best(key), jots: (key) => store.jots(key) }, pictures, undefined, pages) })
