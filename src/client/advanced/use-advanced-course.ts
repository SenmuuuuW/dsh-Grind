/** 正式课程生成与知识点进度：调用宿主发布课程、打开原课程页面并轮询进度。 */
import { useEffect, useState } from 'react'

import type { AdvancedDesign } from '../../model/advanced.js'
import { newCourseSession, openTopic } from '../study/state.js'
import { getDesign, postDesign } from './api.js'
import type { DesignReply } from './api.js'
import type { DisplayProgress } from './labels.js'

export function useAdvancedCourse(
  design: AdvancedDesign | null,
  open: boolean,
  applyDesign: (design: AdvancedDesign) => void,
  run: (key: string, work: () => Promise<void>) => Promise<void>,
) {
  const [progress, setProgress] = useState<Readonly<Record<string, DisplayProgress>>>({})
  const refreshProgress = async (): Promise<void> => {
    if (!design?.enhancedCourse) return
    try {
      const reply = await getDesign<{ readonly progress: Readonly<Record<string, DisplayProgress>> }>(`/progress?id=${encodeURIComponent(design.id)}`)
      setProgress(reply.progress)
    } catch { /* 进度暂时读不到时保留上一次结果 */ }
  }
  const startEnhancedCourse = (): void => {
    if (!design) return
    void run('start-course', async () => {
      const sessionId = await newCourseSession()
      if (sessionId === undefined) throw new Error('无法新建学习会话，请稍后重试。')
      const reply = await postDesign<DesignReply>('/start-course', { designId: design.id, sessionId }, 60_000)
      applyDesign(reply.design)
      setProgress({})
      openTopic(sessionId, 'next')
    })
  }
  useEffect(() => {
    if (!open || !design?.enhancedCourse) return undefined
    void refreshProgress()
    const timer = setInterval(() => { void refreshProgress() }, 15_000)
    return () => clearInterval(timer)
  }, [open, design?.id, design?.enhancedCourse?.sessionId])
  return { progress, refreshProgress, startEnhancedCourse }
}
