/**
 * 直连 DeepSeek 的网页搜索、图片搜索和网页抓取。
 *
 * - 按次收费，从学习者自己的 DeepSeek 账号或钥匙里扣。网页搜索和抓取只有他点了写着价钱的按钮才会来这里。
 *   图片搜索由导师发起，但要学习者先在「网上配图」里选了写着价钱的「全网」，每节课还有次数上限（`lecture/pictures.ts`）。
 * - 钥匙不经我们的手存：每次向 DSH 的登录服务要一份只能发往 DeepSeek 的请求头，用完就丢，不记日志，出错时也不带出来。
 * - 发出去的只有学习者看得见的那句搜索词，或者他要读的网址。不带课题原话，也不填 `ori_question`。
 * - 接口说明：https://api-docs.deepseek.com/zh-cn/guides/search
 */
import type { Context } from '@deepseek-ai/cordis'
import { z } from 'zod'

export type WebTrouble = 'no-key' | 'no-balance' | 'busy' | 'refused' | 'failed'
export class DeepSeekError extends Error { constructor(readonly code: WebTrouble) { super(code) } }

export interface Hit { readonly title: string; readonly url: string; readonly about: string; readonly text: string; readonly date?: string | undefined }
/** 搜到的一张图。`urls` 是 DeepSeek 存的临时链接，大的在前。 */
export interface ImageHit { readonly urls: readonly string[]; readonly page: string; readonly site: string; readonly title: string; readonly about: string }
export interface DeepSeekWeb {
  /** 这个 DSH 能不能直连：有登录服务，而且登录过或填了钥匙。只问有没有，不取出来。 */
  ready(): Promise<boolean>
  search(query: string, signal: AbortSignal): Promise<Hit[]>
  read(url: string, signal: AbortSignal): Promise<{ readonly title: string; readonly text: string }>
  images(query: string, signal: AbortSignal): Promise<ImageHit[]>
}

interface Grant { readonly endpoint: string; readonly headers: Readonly<Record<string, string>>; readonly revoked?: AbortSignal | undefined; reject?(): unknown }
interface Candidate { readonly unresolved?: string | undefined; configured?(): boolean | Promise<boolean> }
interface Auth { authorize(request: object, signal?: AbortSignal): Promise<Grant | undefined>; candidates(request: object): readonly Candidate[] }

const PATIENCE = 30_000
const MOST_BYTES = 12 * 1024 * 1024
/** 价钱按次算，跟条数无关。多要几条，正文读不出来的还能换一条。 */
const COUNT = 10
const Found = z.object({ results: z.array(z.object({
  title: z.string(), url: z.string(), snippet: z.string().catch(''), summary: z.string().catch(''), content: z.string().catch(''), date: z.string().nullable().catch(null),
})) })
const Link = z.string().nullable().catch(null)
const Images = z.object({ results: z.array(z.object({
  image: z.object({ url: Link, thumbnail_url: Link, image_alt: z.string().catch('') }).catch({ url: null, thumbnail_url: null, image_alt: '' }),
  url: z.string().catch(''), title: z.string().catch(''), snippet: z.string().catch(''), site_name: z.string().catch(''),
})) })
/** 要得多一点：有些打不开，有些是卖图的网站，筛掉以后还够挑。价钱跟张数无关。 */
const IMAGES = 20
const Read = z.object({ title: z.string().catch(''), content: z.string() })
const wanted = (path: 'search' | 'fetch') => ({ consumer: 'dsh-grind', accepts: ['account', 'api-key'], billing: 'auto', destination: { path: `/v1/tools/${path}` } })
const troubleOf = (status: number): WebTrouble =>
  status === 401 ? 'no-key' : status === 402 ? 'no-balance' : status === 429 || status === 503 ? 'busy' : status === 400 || status === 403 || status === 404 ? 'refused' : 'failed'

export function hostDeepSeek(ctx: Context, send: typeof fetch = fetch): DeepSeekWeb {
  const auth = (): Auth | undefined => (ctx.get as (name: string) => unknown).call(ctx, 'deepseekAuth') as Auth | undefined
  async function ask<T>(path: 'search' | 'fetch', body: object, shape: z.ZodType<T>, outer: AbortSignal): Promise<T> {
    const signal = AbortSignal.any([outer, AbortSignal.timeout(PATIENCE)])
    const grant = await Promise.resolve().then(() => auth()?.authorize?.(wanted(path), signal)).catch(() => undefined)
    if (!grant) throw new DeepSeekError('no-key')
    let response: Response
    try {
      response = await send(grant.endpoint, {
        // 换了地址就不跟过去：请求头只该交给 DeepSeek
        method: 'POST', redirect: 'error', body: JSON.stringify(body), signal: grant.revoked ? AbortSignal.any([signal, grant.revoked]) : signal,
        headers: { ...grant.headers, 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'dsh-grind' },
      })
    } catch { throw new DeepSeekError('failed') }
    if (!response.ok) {
      if (response.status === 401) await Promise.resolve().then(() => grant.reject?.()).catch(() => undefined)
      await response.body?.cancel().catch(() => undefined)
      throw new DeepSeekError(troubleOf(response.status))
    }
    try {
      const raw = await response.text()
      if (raw.length > MOST_BYTES) throw new Error('too large')
      return shape.parse(JSON.parse(raw))
    } catch { throw new DeepSeekError('failed') }
  }
  return {
    async ready() {
      // 旧宿主没有登录服务，服务也可能尚未启动。免费指南不依赖它。
      try {
        for (const one of auth()?.candidates?.(wanted('search')) ?? []) {
          if (one.unresolved !== undefined) return false
          if (await one.configured?.()) return true
        }
      } catch { return false }
      return false
    },
    async search(query, signal) {
      const { results } = await ask('search', { type: 'text', query, count: COUNT, need_content: true }, Found, signal)
      return results.flatMap(({ title, url, snippet, summary, content, date }) =>
        /^https?:\/\//i.test(url) ? [{ title: title.trim() || url, url, about: (snippet || summary).trim(), text: content, ...(date ? { date } : {}) }] : [])
    },
    async read(url, signal) {
      const { title, content } = await ask('fetch', { url }, Read, signal)
      return { title: title.trim(), text: content }
    },
    async images(query, signal) {
      const { results } = await ask('search', { type: 'text_to_image', query, count: IMAGES }, Images, signal)
      return results.flatMap(({ image, url, title, snippet, site_name: site }) => {
        const urls = [image.url, image.thumbnail_url].filter((one): one is string => one !== null && /^https:\/\//i.test(one))
        return urls.length > 0 && /^https?:\/\//i.test(url) ? [{ urls, page: url, site: site.trim() || new URL(url).hostname, title: title.trim(), about: [image.image_alt, snippet].map((text) => text.trim()).filter(Boolean).join(' — ') }] : []
      })
    },
  }
}
