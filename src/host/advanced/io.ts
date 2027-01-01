/** 增强接口的请求/响应基础：JSON 读写、错误信封、Zod 输入结构与请求大小限制。 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'

import { ADVANCED_ID, ADVANCED_MATERIAL_MAX_CHARS, AdvancedError, DesignKindSchema, IntakeSchema, MaterialRoleSchema } from '../../model/advanced.js'

export const MAX_BODY = 4 * 1024 * 1024

export function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

export const fail = (res: ServerResponse, status: number, code: string, message: string, issues?: unknown): void =>
  send(res, status, { ok: false, error: { code, message, ...(issues === undefined ? {} : { issues }) } })

export async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BODY) throw new AdvancedError('invalid-input', '请求内容过大。增强面板单次请求上限约 4 MB，请分份上传或缩短文本。', 413)
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as unknown
  } catch {
    throw new AdvancedError('invalid-input', '请求内容不是合法 JSON。', 400)
  }
}

export function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown, message: string): T {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`).join('；')
    throw new AdvancedError('invalid-input', `${message}（${detail}）`, 400)
  }
  return parsed.data
}

export const Session = z.object({ designId: z.string().min(1).max(96) })
export const ExamQuery = z.object({ sessionId: z.string().trim().min(1).max(240) })
export const CreateBody = z.object({ topic: z.string().trim().min(1).max(300), kind: DesignKindSchema, locale: z.enum(['zh', 'en']).optional() })
export const MaterialBody = Session.extend({
  name: z.string().trim().min(1).max(300),
  role: z.union([MaterialRoleSchema, z.literal('auto')]).optional(),
  text: z.string().min(1).max(ADVANCED_MATERIAL_MAX_CHARS),
})
export const MaterialScopeBody = Session.extend({ mode: z.enum(['all', 'first10']) })
export const MaterialRemoveBody = Session.extend({ materialId: z.string().min(1).max(96) })
export const MaterialRoleBody = Session.extend({ materialId: z.string().min(1).max(96), role: MaterialRoleSchema })
export const FromBookBody = Session.extend({
  bookId: z.string().min(1).max(120),
  role: z.union([MaterialRoleSchema, z.literal('auto')]).optional(),
  ocr: z.boolean().optional(),
})
export const LinkBody = Session.extend({ sessionId: z.string().trim().min(1).max(240), policy: z.enum(['advanced', 'existing']).optional() })
export const StartCourseBody = Session.extend({ sessionId: z.string().trim().min(1).max(240) })
export const GapBody = Session.extend({ gapId: z.string().regex(ADVANCED_ID), choice: z.enum(['add-material', 'approve-web-research', 'continue-with-current']) })
export const ResearchBody = Session.extend({ planId: z.string().min(1).max(96), approve: z.boolean() })
export const ResearchFilterBody = Session.extend({ planId: z.string().min(1).max(96) })
export const ResearchAddWebBody = Session.extend({
  planId: z.string().min(1).max(96),
  urls: z.array(z.string().trim().min(1).max(2000)).min(1).max(24),
})
export const IntakeBody = Session.extend({ intake: IntakeSchema })
export const EditBody = Session.extend({
  nodeId: z.string().regex(ADVANCED_ID),
  weight: z.enum(['A', 'B', 'C', 'D']),
  timeShare: z.number().int().min(0).max(100),
  prereqIds: z.array(z.string().regex(ADVANCED_ID)).max(40),
  note: z.string().max(2000).optional(),
})
export const ChapterOrderBody = Session.extend({ order: z.array(z.string().regex(ADVANCED_ID)).min(1).max(80) })
