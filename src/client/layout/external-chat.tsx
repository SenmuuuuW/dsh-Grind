/** 外部 Agent 驱动的右侧栏「导师对话」：直接续接当前外部 CLI 的会话上下文并与白板/课程同步。 */
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { BackendChatView, BackendChoice } from '../../model/backend.js'
import { loadCourse } from '../course/state.js'
import { post, request } from '../request.js'
import { backendDisplayName } from '../study/backend-store.js'
import { loadTopic } from '../study/state.js'
import { useStudyText } from '../study/text.js'
import { useLocale, useText } from '../text.js'
import { Icon } from '../ui/icons.js'
import { TutorFace } from '../ui/tutor.js'
import { Words } from '../ui/words.js'

const TOOL_LABELS_ZH: Readonly<Record<string, string>> = {
  course_ask: '发起摸底提问', course_plan: '更新课程路线', course_quiz: '生成随堂小测', course_topics: '整理真题考点',
  course_gauge: '发起记忆检测', course_work: '批改课后题', whiteboard_teach: '更新白板讲解', whiteboard_listen: '评阅费曼复述',
  whiteboard_picture: '查找配图', book_read: '翻阅学习资料',
}
const TOOL_LABELS_EN: Readonly<Record<string, string>> = {
  course_ask: 'Asked intake questions', course_plan: 'Updated course route', course_quiz: 'Created quiz', course_topics: 'Sorted exam topics',
  course_gauge: 'Checked memory', course_work: 'Reviewed homework', whiteboard_teach: 'Updated whiteboard', whiteboard_listen: 'Reviewed explanation',
  whiteboard_picture: 'Looked up image', book_read: 'Read study material',
}

export function ExternalChat({ sessionId, backend, rev }: {
  readonly sessionId: string
  readonly backend: BackendChoice
  readonly rev?: number | undefined
}): ReactNode {
  const copy = useText()
  const { extChat } = useStudyText()
  const locale = useLocale()
  const [view, setView] = useState<BackendChatView | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)
  const wasRunning = useRef(false)
  const seenCount = useRef(0)

  const sync = useCallback(async (): Promise<void> => {
    try {
      const next = await request<BackendChatView>(`/backend/chat?sessionId=${encodeURIComponent(sessionId)}`, undefined, 'study')
      setView(next)
      if (wasRunning.current && !next.running) {
        void loadTopic(sessionId)
        void loadCourse(sessionId)
      }
      wasRunning.current = next.running
    } catch { /* 保持上次已读内容 */ }
  }, [sessionId])

  useEffect(() => { void sync() }, [sync, rev, backend.id, backend.model])

  const running = view?.running === true
  useEffect(() => {
    const timer = setInterval(() => { void sync() }, running ? 1200 : 8000)
    return () => clearInterval(timer)
  }, [running, sync])

  const messages = view?.messages ?? []
  useEffect(() => {
    if (messages.length !== seenCount.current || running) {
      seenCount.current = messages.length
      const el = listRef.current
      if (el) el.scrollTop = el.scrollHeight
    }
  }, [messages.length, running])

  const send = async (): Promise<void> => {
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    setDraft('')
    try {
      const next = await post<BackendChatView>('/backend/chat', { sessionId, text }, 'study')
      setView(next)
      wasRunning.current = next.running
    } catch {
      setDraft(text)
    } finally {
      setSending(false)
    }
  }

  const stop = async (): Promise<void> => {
    try {
      const next = await post<BackendChatView>('/backend/stop', { sessionId }, 'study')
      setView(next)
      wasRunning.current = next.running
    } catch { /* ignore */ }
  }

  const onSubmit = (event: FormEvent): void => { event.preventDefault(); void send() }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    void send()
  }

  const toolLabels = locale === 'zh' ? TOOL_LABELS_ZH : TOOL_LABELS_EN
  const label = backendDisplayName(view?.backend ?? backend)

  return (
    <div className="dt2-ext-chat" data-dt2-ext-chat={backend.id}>
      <div className="dt2-ext-bar">
        <span className="dt2-ext-agent" title={label}><Icon name="spark" size={14} /><b>{label}</b></span>
        <span className="dt2-ext-ctx">{view?.externalSessionId ? extChat.resumed : extChat.ready}</span>
      </div>

      <div ref={listRef} className="dt2-ext-list">
        {messages.length === 0 && !running && (
          <p className="dt2-ext-empty">{extChat.empty(label)}</p>
        )}
        {messages.map((entry) => {
          if (entry.role === 'user') {
            return <div key={entry.id} className="dt2-said"><div>{entry.text}</div></div>
          }
          if (entry.role === 'tool') {
            const name = entry.toolName ?? entry.text
            return (
              <div key={entry.id} className="dt2-ext-tool" data-error={entry.isError || undefined}>
                <Icon name={entry.isError ? 'close' : 'check'} size={12} />
                <span>{toolLabels[name] ?? name}</span>
              </div>
            )
          }
          if (entry.role === 'error') {
            return <div key={entry.id} className="dt2-ext-err" role="alert">{entry.text}</div>
          }
          return (
            <div key={entry.id} className="dt2-ext-msg">
              <Words text={entry.text} />
            </div>
          )
        })}
        {running && (
          <div className="dt2-ext-busy" role="status">
            <TutorFace mood="think" size={22} />
            <span>{extChat.thinking}</span>
          </div>
        )}
      </div>

      <form className="dt2-ext-form" onSubmit={onSubmit}>
        <textarea
          className="dt2-ext-input"
          rows={2}
          value={draft}
          placeholder={copy.chatAsk}
          aria-label={copy.chatAsk}
          data-dt2-input="ext-chat"
          disabled={sending}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <div className="dt2-ext-actions">
          {running && (
            <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="ext-stop" onClick={() => { void stop() }}>
              {extChat.stop}
            </button>
          )}
          <button type="submit" className="dt2-btn dt2-btn-accent" data-dt2-action="ext-send" disabled={sending || !draft.trim()}>
            {extChat.send}
          </button>
        </div>
      </form>
    </div>
  )
}
