/**
 * 画知识点地图：一层 SVG 连线垫在下面，节点是绝对定位的 HTML 按钮。布局给的是 `list` 时按层列出同样的按钮，不画线。
 *
 * - 只认识节点和边，不认识大纲：名字、状态、高亮角色和读屏文字都由上层算好传进来。
 * - 节点的字号、内边距和布局估算用同一组数字（`NODE_METRICS`，见 `styles.ts`），字不随画布缩放。
 * - DOM 顺序按层排，Tab 从前置走到后续。
 */
import type { ReactNode } from 'react'
import { useId } from 'react'

import type { ConceptStatus } from '../../model/derive.js'
import { plainMath } from '../../model/lecture/labels.js'
import { fill, useText } from '../text.js'
import type { GraphNodeInput, LayoutResult, PlacedNode } from './layout.js'
import { Line } from '../ui/words.js'

/** 选中后的角色：目标、它的前置链、其余变淡。没有选中时没有角色。 */
export type NodeRole = 'target' | 'prereq' | 'dim'

export interface MapNode extends GraphNodeInput {
  readonly status: ConceptStatus
  readonly role: NodeRole | undefined
  /** 学习者点中的就是它（选中一课时，课里的知识点是目标，但不算点中）。 */
  readonly pressed: boolean
  /** 导师这一题正在问它。 */
  readonly asking: boolean
  /** 读屏文字：名字、状态、需要先会什么。 */
  readonly description: string
}

/** 六种状态的图形各不相同，不只靠颜色。颜色取自和徽章共用的 `dt2-status-*`，镂空用画布底色。 */
const GLYPHS: Readonly<Record<ConceptStatus, ReactNode>> = {
  shown: <circle cx="7" cy="7" r="5.4" fill="currentColor" />,
  partial: (
    <>
      <circle cx="7" cy="7" r="5.1" fill="none" stroke="currentColor" strokeWidth="1.35" />
      <path d="M7 1.9A5.1 5.1 0 0 0 7 12.1Z" fill="currentColor" />
    </>
  ),
  gap: (
    <>
      <circle cx="7" cy="7" r="5.1" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <path d="M4.7 4.7l4.6 4.6M9.3 4.7l-4.6 4.6" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
    </>
  ),
  misconception: (
    <>
      <path d="M7 1.1L12.9 7 7 12.9 1.1 7Z" fill="currentColor" />
      <path className="dt2-glyph-cut" d="M7 4.2v3.1M7 9.5v0.01" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  claimed: <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.35" />,
  unprobed: <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="2.3 2" />,
}

export function StatusGlyph({ status }: { readonly status: ConceptStatus }): ReactNode {
  return (
    <svg className={`dt2-glyph dt2-status-${status}`} viewBox="0 0 14 14" aria-hidden="true" data-dt2-glyph={status}>
      {GLYPHS[status]}
    </svg>
  )
}

export function GraphView({ result, nodes, onPick }: {
  readonly result: LayoutResult
  readonly nodes: readonly MapNode[]
  readonly onPick: (id: string) => void
}): ReactNode {
  const copy = useText()
  // 主面板和右侧栏镜像会同时存在，箭头的 id 不能写死。去掉冒号，免得在 url(#…) 里出岔子
  const arrowId = `dt2-arrow-${useId().replace(/:/g, '')}`
  const byId = new Map(nodes.map((node) => [node.id, node]))

  const button = (id: string, box?: PlacedNode): ReactNode => {
    const node = byId.get(id)
    if (node === undefined) return null
    return (
      <button
        key={id}
        type="button"
        className={`dt2-node dt2-status-${node.status}`}
        style={box && { left: box.x, top: box.y, width: box.width, height: box.height }}
        title={plainMath(node.label)}
        aria-label={node.description}
        aria-pressed={node.pressed}
        data-dt2-node={id}
        data-dt2-node-status={node.status}
        data-dt2-node-role={node.role}
        data-dt2-node-asking={node.asking ? '' : undefined}
        onClick={() => onPick(id)}
      >
        <StatusGlyph status={node.status} />
        <span className="dt2-node-label"><Line text={node.label} /></span>
      </button>
    )
  }

  if (result.kind === 'list') {
    return (
      <div className="dt2-map-list">
        <p className="dt2-muted">{result.reason === 'too-narrow' ? copy.mapTooNarrow : copy.mapTooTangled}</p>
        {result.layers.map((ids, i) => {
          const level = fill(copy.mapLevel, { n: i + 1 })
          return (
            <div key={i} role="group" aria-label={level}>
              <p className="dt2-muted">{level}</p>
              <div className="dt2-map-layer">{ids.map((id) => button(id))}</div>
            </div>
          )
        })}
      </div>
    )
  }

  const { width, height, edges, layers } = result.layout
  const boxes = new Map(result.layout.nodes.map((box) => [box.id, box]))
  const lit = (id: string): boolean => {
    const role = byId.get(id)?.role
    return role === 'target' || role === 'prereq'
  }
  const anyRole = nodes.some((node) => node.role !== undefined)

  return (
    <div className="dt2-map-graph" style={{ width, height }}>
      <svg className="dt2-map-lines" width={width} height={height} aria-hidden="true">
        <defs>
          {['', '-on'].map((suffix) => (
            <marker
              key={suffix}
              id={arrowId + suffix}
              className={`dt2-map-arrow${suffix}`}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="8"
              markerHeight="8"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M1.5 2L8.5 5L1.5 8Z" />
            </marker>
          ))}
        </defs>
        {edges.map(({ from, to, path }) => {
          const role = !anyRole ? undefined : lit(from) && lit(to) ? 'on' : 'dim'
          return (
            <path
              key={`${from}>${to}`}
              className="dt2-map-line"
              d={path}
              markerEnd={`url(#${arrowId}${role === 'on' ? '-on' : ''})`}
              data-dt2-edge={`${from}>${to}`}
              data-dt2-edge-role={role}
            />
          )
        })}
      </svg>
      {layers.flat().map((id) => button(id, boxes.get(id)))}
    </div>
  )
}
