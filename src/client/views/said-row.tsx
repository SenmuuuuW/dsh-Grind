/**
 * 学习者在白板、小测、课程页上点的和写的，在导师对话里也露出来，看得出后面那段回答答的是什么。
 *
 * 这些话是插件替他发给导师的，宿主不当成他说的，只画一行「收到执行请求」，`chat-styles.ts` 把那一行藏了。
 * 来源不能改成学习者本人：宿主把本人说的话当成授权的依据，而这些话里引着导师出的题。所以只多画一行，不动消息。
 * 插件自己催导师的（提前备课、接着写）没有 `said`，不画；升级以前发的也没有，照旧不画。
 * 在题目卡片上答的也不画：答的内容就写在那张卡上。
 */
import type { Context } from '@deepseek-ai/cordis'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { ReactNode } from 'react'

import type { ConversationNodeDefinition } from '../host-types.js'
import { Words } from '../ui/words.js'
import { asRecord } from './toolview-helpers.js'
import { buildTurnRowViewNode, mountTurnRow, readEventSeq } from './turn-row.js'

export const SAID_ROW_KIND = 'dtutor-said'

export interface SaidRowState {
  readonly anchorSeq: number
  readonly text: string
}

/** 学习者说的那句。不是我们替他发的，或者是插件自己催的，就没有。 */
function saidIn(data: Record<string, unknown> | undefined): string | undefined {
  const source = asRecord(data?.source)
  if (source?.kind !== 'whiteboard-lecture' && source?.kind !== 'diagnostic-tutor') return undefined
  if (typeof source.said === 'string') return source.said.trim() || undefined
  if (source.said !== true || !Array.isArray(data?.content)) return undefined
  return data.content.map((block) => asRecord(block)).flatMap((block) => (block?.type === 'text' && typeof block.text === 'string' ? [block.text] : [])).join('').trim() || undefined
}

export const saidDefinition: ConversationNodeDefinition<SaidRowState> = {
  kind: SAID_ROW_KIND,
  target: 'chat',
  match: ({ type, data }) => (type === 'user/message' && typeof data?.id === 'string' && saidIn(data) !== undefined ? { id: data.id, role: 'start' } : null),
  start: (_context, { event }) => ({ anchorSeq: readEventSeq(event), text: saidIn(event.data) ?? '' }),
  update: ({ state }) => state,
  buildViewNode: (context) => buildTurnRowViewNode(SAID_ROW_KIND, context),
}

/** 和宿主画的学习者气泡一个样子。 */
export function SaidRow({ node }: Pick<PropsRuntime<'conversation.chat.node'>, 'node'>): ReactNode {
  const text = asRecord(node?.data)?.text
  return typeof text === 'string' && text ? <div className="dt2-said" data-dt2-said=""><div><Words text={text} /></div></div> : null
}

export function mountSaidRow(ctx: Context): void {
  mountTurnRow(ctx, saidDefinition, SaidRow, () => undefined)
}
