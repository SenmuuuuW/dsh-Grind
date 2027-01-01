/** 把图给导师看：先问他用的模型看不看得见图，再走 DSH 自己存图的服务，和 `document_render` 是同一条路。 */
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'

export type SightType = 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
export interface Sight { readonly data: Uint8Array; readonly mediaType: SightType; readonly name: string }
interface Attachments { saveImages(images: readonly Sight[]): Promise<readonly Record<string, unknown>[]> }
interface Llm { resolveModelInfo(provider: string, model: string, signal?: AbortSignal): Promise<{ readonly inputModalities?: readonly string[] }> }
const service = <T>(ctx: Context, name: string): T | undefined => (ctx.get as (name: string) => unknown).call(ctx, name) as T | undefined

export async function canSee(ctx: Context, agent: Agent, signal: AbortSignal | undefined): Promise<boolean> {
  try {
    const header = (agent as unknown as { session?: { requestHeader?(): { config?: { model?: string; provider?: string } } | undefined } }).session?.requestHeader?.()?.config
    const options = (agent as unknown as { options?: { model?: string; provider?: string } }).options
    const [provider, model] = [header?.provider ?? options?.provider, header?.model ?? options?.model]
    const llm = service<Llm>(ctx, 'llm')
    return llm !== undefined && provider !== undefined && model !== undefined && ((await llm.resolveModelInfo(provider, model, signal)).inputModalities ?? []).includes('image')
  } catch { return false }
}
/** 存好一张，返回放进工具结果里的那份引用。存不了就当看不见。 */
export async function shown(ctx: Context, image: Sight): Promise<Record<string, unknown> | undefined> {
  try { return (await service<Attachments>(ctx, 'attachments')?.saveImages([image]))?.[0] } catch { return undefined }
}
