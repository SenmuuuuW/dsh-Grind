/** 资料动作：指定角色、授权联网搜索、AI 筛选、读取全文并加入原书库；所有模型/联网调用都在宿主完成。 */
import type { AdvancedDesign } from '../../model/advanced.js'
import type { MaterialRole } from '../../model/advanced.js'
import { postDesign } from './api.js'
import type { DesignReply } from './api.js'

export function useAdvancedResearch(
  design: AdvancedDesign | null,
  applyDesign: (design: AdvancedDesign) => void,
  run: (key: string, work: () => Promise<void>) => Promise<void>,
  setNotice: (message: string | null) => void,
) {
  const decideResearch = (planId: string, approve: boolean): void => {
    if (!design) return
    void run(`research:${planId}`, async () => {
      const reply = await postDesign<DesignReply>('/research', { designId: design.id, planId, approve }, 360_000)
      applyDesign(reply.design)
    })
  }
  const filterResearch = (planId: string): void => {
    if (!design) return
    void run(`research:filter:${planId}`, async () => {
      const reply = await postDesign<DesignReply>('/research/filter', { designId: design.id, planId }, 360_000)
      applyDesign(reply.design)
      setNotice('AI 已给出推荐和理由。推荐只表示值得考虑；勾选并确认后才会读取全文、加入书库和当前设计。')
    })
  }
  const addResearchWeb = (planId: string, urls: readonly string[]): void => {
    if (!design) return
    if (urls.length === 0) { setNotice(null); return }
    void run(`research:add:${planId}`, async () => {
      const reply = await postDesign<DesignReply & { readonly added?: number }>('/research/add-web', { designId: design.id, planId, urls }, 360_000)
      applyDesign(reply.design)
      setNotice(`已把 ${reply.added ?? urls.length} 篇网页加入原书库并挂到当前设计；资料已变化，需要重新做资料体检/蓝图才能进入课堂。`)
    })
  }
  const setMaterialRole = (materialId: string, role: MaterialRole): void => {
    if (!design) return
    void run(`material-role:${materialId}`, async () => {
      const reply = await postDesign<DesignReply>('/material/role', { designId: design.id, materialId, role })
      applyDesign(reply.design)
      setNotice('资料角色已更新；旧体检、往年考点统计和蓝图关联已失效，需要重新体检/分析。')
    })
  }
  return { decideResearch, filterResearch, addResearchWeb, setMaterialRole }
}
