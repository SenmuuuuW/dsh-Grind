/** 章节排序动作：保存整章顺序；已有路线时宿主会按新章节顺序重排。 */
import type { AdvancedDesign } from '../../model/advanced.js'
import { postDesign } from './api.js'
import type { DesignReply } from './api.js'

type Run = (key: string, work: () => Promise<void>) => Promise<void>

export function useChapterOrder(
  design: AdvancedDesign | null,
  applyDesign: (design: AdvancedDesign) => void,
  run: Run,
  setNotice: (notice: string | null) => void,
) {
  const saveChapterOrder = (order: readonly string[]): void => {
    if (!design) return
    void run('chapter-order', async () => {
      const reply = await postDesign<DesignReply>('/chapter-order', { designId: design.id, order })
      applyDesign(reply.design)
      setNotice(reply.design.route !== undefined && reply.design.routeStale !== true
        ? '章节顺序已保存；路线已重排，未学课节已重新安排，已开始课节保持不变。'
        : '章节顺序已保存；生成或重排路线时会按此顺序排列。')
    })
  }
  return { saveChapterOrder }
}
