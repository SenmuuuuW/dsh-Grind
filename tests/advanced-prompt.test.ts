/** 已绑定的已确认权重会出现在原有课程/白板会话的系统提示词上下文里（只读，不改旧数据）。 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

import type { AdvancedDesign, Blueprint } from '../src/model/advanced.js'
import { boot } from './boot.js'

it('绑定的已确认蓝图权重进入该会话的只读提示词上下文', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-prompt-'))
  try {
    const blueprint: Blueprint = {
      version: 1, topic: '机器学习', status: 'confirmed', basisConfidence: 'low',
      nodes: [{
        id: 'm1', parentId: null, title: '梯度下降', kind: 'module', weight: 'A', timeShare: 100, prereqIds: [],
        weightBasis: { factors: (['foundation', 'goalRelevance', 'examData', 'prerequisite', 'difficultyMisconception', 'materialCoverage'] as const).map((dimension) => ({ dimension, judgment: 'medium' as const, reason: '依据', origin: 'ai-inferred' as const, confidence: 'medium' as const })) },
        depth: 'understand', sources: [{ kind: 'ai-inferred', ref: 'AI 推测（无外部依据）', confidence: 'low' }],
        confidence: 'medium', coverage: 'unknown', origin: 'ai-inferred',
      }],
      gaps: [],
    }
    const design: AdvancedDesign = {
      id: 'a1', topic: '机器学习', kind: 'long', locale: 'zh', createdAt: '2026-12-29T00:00:00.000Z', updatedAt: '2026-12-29T00:00:00.000Z',
      stage: 'confirmed', materials: [], gaps: [], research: [], blueprint, appliedBlueprint: blueprint, linkedSessionId: 'a',
    }
    await mkdir(join(root, 'diagnostic-tutor'), { recursive: true })
    await writeFile(join(root, 'diagnostic-tutor', 'advanced.json'), JSON.stringify({ version: 1, designs: [design] }), 'utf8')
    const host = await boot({ dir: root })
    try {
      const a = await host.agent('a')
      const seen = await host.sees(a)
      expect(seen.text).toContain('[Advanced Blueprint Weights]')
      expect(seen.text).toContain('[A] 梯度下降')
      expect(seen.text).toContain('建议时间占比 100%')
      const b = await host.agent('b')
      expect((await host.sees(b)).text).not.toContain('[Advanced Blueprint Weights]')
    } finally { await host.stop() }
  } finally { await rm(root, { recursive: true, force: true }) }
})
