/**
 * 已获用户确认的联网补查：走 DSH 的 DeepSeek 网页搜索服务（按次计费）。
 * 只有用户点了确认之后，HTTP 处理里才会调用这里的 search。
 */
import type { Context } from '@deepseek-ai/cordis'

import type { ResearchResult } from '../../model/advanced.js'
import { hostDeepSeek } from '../web/deepseek.js'

export interface AdvancedWeb {
  ready(): Promise<boolean>
  search(query: string, signal: AbortSignal): Promise<ResearchResult[]>
  /** 读取已选搜索结果正文，用于严格按原文摘录；读取失败由调用方保留搜索摘要。 */
  read?(url: string, signal: AbortSignal): Promise<{ readonly title: string; readonly text: string }>
}

export function institutionOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return '未知来源'
  }
}

export function hostAdvancedWeb(ctx: Context): AdvancedWeb {
  const web = hostDeepSeek(ctx)
  return {
    ready: () => web.ready().catch(() => false),
    search: async (query, signal) => {
      const hits = await web.search(query, AbortSignal.any([signal, AbortSignal.timeout(45_000)]))
      return hits.slice(0, 6).map((hit) => ({
        query,
        title: hit.title.trim().slice(0, 300) || hit.url,
        url: hit.url,
        institution: institutionOf(hit.url),
        ...(hit.date ? { date: hit.date } : {}),
        snippet: (hit.about || hit.text || '').replace(/\s+/g, ' ').trim().slice(0, 600),
      }))
    },
    read: async (url, signal) => web.read(url, AbortSignal.any([signal, AbortSignal.timeout(45_000)])),
  }
}
