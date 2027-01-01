// @vitest-environment jsdom
/** 联网结果界面：AI 推荐、勾选确认后入库，以及调用筛选模型前的二次确认。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'

import { ResearchSection } from '../src/client/advanced/materials.js'
import type { AdvancedController } from '../src/client/advanced/use-advanced.js'
import type { AdvancedDesign } from '../src/model/advanced.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const design: AdvancedDesign = {
  id: 'a1', topic: '热学', kind: 'review', locale: 'zh', createdAt: '', updatedAt: '', stage: 'research', gaps: [], materials: [],
  research: [{
    plan: {
      id: 'r1', gapId: 'direct', sites: ['example.edu'], queries: ['热学讲义'], contentToSend: '缺资料',
      estimatedCalls: 1, estimatedSeconds: 10, costNote: '以实际为准', createdAt: '',
    },
    approved: true, status: 'done', results: [
      { query: '热学讲义', title: '热学第一章', url: 'https://example.edu/1', institution: 'example.edu', snippet: '摘要', recommended: true, relevance: 'high', authority: 'high', filterReason: '正好补当前缺口' },
      { query: '热学讲义', title: '广告页', url: 'https://example.edu/2', institution: 'example.edu', snippet: '广告', recommended: false, relevance: 'low', authority: 'low', filterReason: '内容无关' },
    ],
  }],
}

function controller(overrides: Partial<AdvancedController> = {}): AdvancedController {
  return {
    design, busy: null, decideResearch: vi.fn(), filterResearch: vi.fn(), addResearchWeb: vi.fn(),
    ...overrides,
  } as unknown as AdvancedController
}

describe('联网结果面板', () => {
  it('显示推荐和理由，选择推荐后把勾选的网址交给入库动作', async () => {
    const adv = controller()
    const root = createRoot(document.body.appendChild(document.createElement('div')))
    try {
      await act(async () => root.render(<ResearchSection adv={adv} />))
      expect(document.body.textContent).toContain('热学第一章')
      expect(document.body.textContent).toContain('AI 推荐')
      expect(document.body.textContent).toContain('AI 理由：正好补当前缺口')
      const pick = Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('选中 AI 推荐'))!
      await act(async () => pick.click())
      const add = Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('读取全文并加入书库'))!
      expect(add.textContent).toContain('已选 1 篇')
      await act(async () => add.click())
      expect(adv.addResearchWeb).toHaveBeenCalledWith('r1', ['https://example.edu/1'])
    } finally {
      await act(async () => root.unmount())
    }
  })

  it('AI 筛选先显示调用说明，确认后才调用模型', async () => {
    const adv = controller()
    const root = createRoot(document.body.appendChild(document.createElement('div')))
    try {
      await act(async () => root.render(<ResearchSection adv={adv} />))
      const start = Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('重新让 AI 筛选'))!
      await act(async () => start.click())
      expect(document.body.textContent).toContain('确认调用模型筛选')
      expect(adv.filterResearch).not.toHaveBeenCalled()
      const confirm = Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('确认调用模型筛选'))!
      await act(async () => confirm.click())
      expect(adv.filterResearch).toHaveBeenCalledWith('r1')
    } finally {
      await act(async () => root.unmount())
    }
  })
})
