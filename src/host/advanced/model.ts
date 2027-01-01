/**
 * 增强面板的模型调用：只走 DSH 自己的模型服务，用学习者自己的额度。
 * 调用前浏览器已经展示过额外调用/耗时/发送内容并得到确认。
 */
import type { Context } from '@deepseek-ai/cordis'

import { AdvancedError } from '../../model/advanced.js'

export interface AdvancedAskRequest {
  readonly system: string
  readonly user: string
}
export interface AdvancedAskResult {
  readonly text: string
  readonly tokens: number
}
export type AdvancedAsk = (request: AdvancedAskRequest, signal: AbortSignal) => Promise<AdvancedAskResult>

interface Failure { readonly code?: string; readonly message?: string }
interface Chunk {
  readonly type: string
  readonly text?: string
  readonly usage?: { readonly inputTokens?: number; readonly outputTokens?: number }
  readonly reason?: { readonly kind: string; readonly failure?: Failure }
}
interface Info {
  readonly name?: string
  readonly defaultMaxTokens?: number
  readonly reasoning?: { readonly efforts?: readonly { readonly id: string }[] }
}
interface Llm {
  prepareCall(
    config: Record<string, unknown>,
    signal: AbortSignal,
    configure: (controls: Record<string, unknown>, model: Info) => Record<string, unknown>,
  ): Promise<{ readonly config: Record<string, unknown>; stream(options: Record<string, unknown>): AsyncIterable<Chunk> }>
}
interface Defaults { currentSelection(): { readonly provider: string; readonly model: string } }

// 完整蓝图（多个节点 × 六维依据）很容易超过 16k；上限交给模型自身 defaultMaxTokens 约束。
const MOST_TOKENS = 32_000

export function hostAdvancedAsk(ctx: Context, own: () => { readonly provider: string; readonly model: string } | null = () => null): AdvancedAsk {
  const service = <T>(name: string): T | undefined => (ctx.get as (name: string) => unknown).call(ctx, name) as T | undefined
  return async ({ system, user }, signal) => {
    const llm = service<Llm>('llm')
    if (!llm) throw new AdvancedError('model-unavailable', 'DSH 模型服务不可用，请先在 DSH 里选择模型或登录后再试。', 503)
    const picked = own() ?? service<Defaults>('agentDefaultModel')?.currentSelection()
    if (!picked) throw new AdvancedError('model-unavailable', '还没有可用的默认模型，请先在 DSH 里选择模型后再试。', 503)
    let call: Awaited<ReturnType<Llm['prepareCall']>>
    try {
      call = await llm.prepareCall({ provider: picked.provider, model: picked.model }, signal, (controls, model) => ({
        ...controls,
        maxTokens: Math.min(MOST_TOKENS, model.defaultMaxTokens ?? MOST_TOKENS),
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new AdvancedError('model-unavailable', `无法准备模型调用：${message}`, 503)
    }
    const signalWithLimit = AbortSignal.any([signal, AbortSignal.timeout(150_000)])
    let reply = ''
    let tokens = 0
    try {
      for await (const chunk of call.stream({
        ...call.config,
        system,
        messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
        signal: signalWithLimit,
      })) {
        if (chunk.type === 'text-delta') reply += chunk.text ?? ''
        else if (chunk.type === 'usage') tokens = (chunk.usage?.inputTokens ?? 0) + (chunk.usage?.outputTokens ?? 0)
        else if (chunk.type === 'finish' && (chunk.reason?.kind === 'error' || chunk.reason?.kind === 'aborted')) {
          const failure = chunk.reason.failure
          if (signal.aborted) throw new AdvancedError('cancelled', '已取消本次生成。已保存的资料和蓝图不受影响。', 499)
          throw new AdvancedError('model-failed', `模型没有完成回答（${failure?.code ?? chunk.reason.kind}）。请稍后重试；如果是额度、限流或登录问题，请先在 DSH 里处理。`, 502)
        }
      }
    } catch (error) {
      if (error instanceof AdvancedError) throw error
      if (signal.aborted) throw new AdvancedError('cancelled', '已取消本次生成。已保存的资料和蓝图不受影响。', 499)
      if (signalWithLimit.aborted) throw new AdvancedError('model-timeout', '模型等待超时，已停止。已保存的资料和学习目标不会丢，可以稍后重试。', 504)
      const message = error instanceof Error ? error.message : String(error)
      throw new AdvancedError('model-failed', `模型调用失败：${message}`, 502)
    }
    ctx.logger.debug(`[diagnostic-tutor] advanced design model call used ${tokens} tokens`)
    if (reply.trim() === '') throw new AdvancedError('model-empty', '模型没有返回内容，请重试。', 502)
    return { text: reply, tokens }
  }
}
