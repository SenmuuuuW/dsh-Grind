/** 主面板右边：这门课自己的对话。样子见 `chat-styles.ts`。 */
import type { FactoryLocalComponentPropsOf, PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { CSSProperties, ReactNode } from 'react'
import { useEffect } from 'react'

import { useBoardSignal } from '../goal-store.js'
import { useBackendChoice } from '../study/backend-store.js'
import { loadTopic } from '../study/state.js'
import { useText } from '../text.js'
import { ExternalChat } from './external-chat.js'

/** conversation.content 的 views 局部插槽：固定显示 Chat 视图（照 t9 实验）。 */
function FixedChatView(props: FactoryLocalComponentPropsOf<'conversation.content', 'views'>): ReactNode {
  return <>{props.renderSlot('conversation.session', { view: 'chat' })}</>
}

/** DSH 原生嵌入对话，单独抽成子组件以保证切换后端时 Hook 顺序稳定。 */
function NativeConversation(
  props: PropsRuntime<'dtutor.chat'> & PropsRenderFactories & { readonly rev: number | undefined },
): ReactNode {
  const { sessionId, rev, useSession, useConversation, useSessions, renderFactorySlot } = props
  const copy = useText()
  const session = useSession ? useSession((value) => value) : {}
  const conversation = useConversation ? useConversation((value) => value) : {}
  const summaryBlank = useSessions
    ? useSessions((state) => state.byId[sessionId]?.blank)
    : undefined

  const activeTargets = conversation.activeTargets ? conversation.activeTargets.size : 0
  const active = activeTargets > 0 || (!session.blank && !session.awaitingFirstTurn) || Boolean(session.running)
  const shellPhase = active ? 'active' : session.promptAttempted ? 'engaging' : 'blank'
  const settling = shellPhase === 'blank' && session.openState === 'loading' && summaryBlank !== true
  const hero = shellPhase === 'blank' && (session.openState === 'open' || summaryBlank === true)
  const phase = settling ? 'settling' : hero ? 'hero' : 'active'

  return (
    <div className="dt2-chat-body" data-dt2-board-rev={rev} style={{ '--dt2-ask': JSON.stringify(copy.chatAsk) } as CSSProperties}>
      {renderFactorySlot('conversation.content', { variant: 'embedded', phase, hero }, { slots: { views: FixedChatView } })}
    </div>
  )
}

/** 嵌入对话子插槽组件（session 作用域）。 */
export function EmbeddedConversation(
  props: PropsRuntime<'dtutor.chat'> & PropsRenderFactories,
): ReactNode {
  const { sessionId } = props
  const backend = useBackendChoice()
  const rev = useBoardSignal(sessionId, props.useProjection)
  // 在对话的题卡上作答会让宿主端进入复习考试，顶上的开关要跟着变
  useEffect(() => { if (rev !== undefined) void loadTopic(sessionId) }, [sessionId, rev])

  // 切到外部 CLI Agent 时，侧边栏直接接入对应的外部 Agent 会话，延续同一上下文
  if (backend.id !== 'dsh') {
    return (
      <div className="dt2-chat-body" data-dt2-board-rev={rev}>
        <ExternalChat sessionId={sessionId} backend={backend} rev={rev} />
      </div>
    )
  }
  return <NativeConversation {...props} rev={rev} />
}
