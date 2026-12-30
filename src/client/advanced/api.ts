/** 增强面板的 HTTP 请求封装与错误文案。 */
import type { AdvancedDesign, AdvancedSummary } from '../../model/advanced.js'
import { ApiError, request } from '../request.js'

export interface DesignReply { readonly ok: true; readonly design: AdvancedDesign }
export interface DesignsReply { readonly ok: true; readonly designs: readonly AdvancedSummary[] }
export interface RemoveReply { readonly ok: true; readonly removed: boolean }
export interface BookImportReply extends DesignReply { readonly info?: { readonly pages: number; readonly readPages: number; readonly unreadablePages: readonly number[]; readonly truncated: boolean } }
export interface LinkConflict { readonly id: string; readonly label: string; readonly advanced: string; readonly existing: string }
export interface LinkCheckReply { readonly conflicts: readonly LinkConflict[]; readonly course: { readonly topic: string; readonly kind: string } | null }

export const getDesign = <T,>(path: string, patience = 20_000): Promise<T> => request<T>(path, { patience }, 'advanced')
export const postDesign = <T,>(path: string, body: unknown, patience = 30_000): Promise<T> =>
  request<T>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), patience }, 'advanced')

export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return String(error)
}
