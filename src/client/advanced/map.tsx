/**
 * 知识蓝图思维导图：树形结构 + 先修关系虚线箭头 + 缩放/拖动/折叠/搜索/全屏。
 * 和表格使用同一份节点数据；点击节点打开详情。
 */
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { BlueprintNode } from '../../model/advanced.js'
import { PROGRESS_LABEL, WEIGHT_LABEL } from './labels.js'
import type { DisplayProgress } from './labels.js'

interface Edge { readonly from: string; readonly to: string; readonly d: string }

export interface MindMapProps {
  readonly nodes: readonly BlueprintNode[]
  readonly selectedId: string | null
  readonly onSelect: (id: string) => void
  readonly progress?: Readonly<Record<string, DisplayProgress>> | undefined
}

export function MindMap({ nodes, selectedId, onSelect, progress }: MindMapProps): ReactNode {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [search, setSearch] = useState('')
  // 默认显示全部先修线（带箭头）；点节点时再突出相关关系、淡化其他线。
  const [showAllEdges, setShowAllEdges] = useState(true)
  const [zoom, setZoom] = useState(1)
  const [full, setFull] = useState(false)
  const [edges, setEdges] = useState<Edge[]>([])
  const [rightPad, setRightPad] = useState(20)
  const shellRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>())
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)

  const { byId, children, roots } = useMemo(() => {
    const map = new Map(nodes.map((node) => [node.id, node]))
    const kids = new Map<string, BlueprintNode[]>()
    const top: BlueprintNode[] = []
    for (const node of nodes) {
      if (node.parentId && map.has(node.parentId) && node.parentId !== node.id) {
        const list = kids.get(node.parentId) ?? []
        list.push(node)
        kids.set(node.parentId, list)
      } else {
        top.push(node)
      }
    }
    return { byId: map, children: kids, roots: top }
  }, [nodes])

  const query = search.trim().toLowerCase()
  const matches = (node: BlueprintNode): boolean =>
    query === '' || `${node.title} ${node.note ?? ''} ${node.gap ?? ''}`.toLowerCase().includes(query)

  // 先修关系虚线：量出当前可见节点的位置后重画。
  useLayoutEffect(() => {
    const recompute = (): void => {
      const canvas = canvasRef.current
      if (!canvas) return
      const base = canvas.getBoundingClientRect()
      const next: Edge[] = []
      const boxes = [...nodeRefs.current.values()].map((el) => {
        const r = el.getBoundingClientRect()
        return { left: (r.left - base.left) / zoom, right: (r.right - base.left) / zoom, top: (r.top - base.top) / zoom, bottom: (r.bottom - base.top) / zoom }
      })
      const covered = (x: number, y: number): boolean => boxes.some((b) => x > b.left + 2 && x < b.right - 2 && y > b.top + 2 && y < b.bottom - 2)
      type PendingEdge = { from: string; to: string; sx: number; sy: number; tx: number; ty: number; top: number; bottom: number }
      const pending: PendingEdge[] = []
      for (const node of nodes) {
        for (const prereq of node.prereqIds) {
          const from = nodeRefs.current.get(prereq)
          const to = nodeRefs.current.get(node.id)
          if (!from || !to) continue
          const a = from.getBoundingClientRect()
          const b = to.getBoundingClientRect()
          const sx = (a.right - base.left) / zoom
          const sy = (a.top - base.top) / zoom + a.height / zoom / 2
          const tx = (b.right - base.left) / zoom
          const ty = (b.top - base.top) / zoom + b.height / zoom / 2
          pending.push({
            from: prereq, to: node.id, sx, sy, tx, ty,
            top: Math.min(sy, ty), bottom: Math.max(sy, ty),
          })
        }
      }
      // 所有竖直通道都放在节点卡片右侧的同一片空白走线区；同一高度附近重叠的线至少相隔 16px，
      // 上下不重叠的线可复用同一通道，避免线挤在一起或压在卡片上。
      const rightmost = Math.max(0, ...boxes.map((box) => box.right))
      const sorted = [...pending].sort((left, right) => left.top - right.top || left.bottom - right.bottom)
      const laneEnds: number[] = []
      let lastLaneX = rightmost + 16
      for (const edge of sorted) {
        let lane = laneEnds.findIndex((end) => end + 10 < edge.top)
        if (lane === -1) {
          lane = laneEnds.length
          laneEnds.push(-Infinity)
        }
        laneEnds[lane] = edge.bottom
        const laneX = rightmost + 16 + lane * 16
        lastLaneX = Math.max(lastLaneX, laneX)
        const pts: [number, number][] = []
        const addSeg = (x1: number, y1: number, x2: number, y2: number): void => {
          const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4))
          for (let i = 0; i <= n; i += 1) {
            if (pts.length > 0 && i === 0) continue
            pts.push([x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n])
          }
        }
        // 直角折线：从先修节点右边缘水平进入右侧走线区，再竖直到目标所在高度，最后向左进入目标右边缘。
        // 每段按 4px 取样，遇到任何节点卡片内部就断开，线不会压在文字上。
        addSeg(edge.sx, edge.sy, laneX, edge.sy); addSeg(laneX, edge.sy, laneX, edge.ty); addSeg(laneX, edge.ty, edge.tx, edge.ty)
        let d = ''
        let pen = false
        for (const [px, py] of pts) {
          if (covered(px, py)) { pen = false; continue }
          d += `${pen ? ' L ' : ' M '}${px.toFixed(1)} ${py.toFixed(1)}`
          pen = true
        }
        if (d.trim() !== '') next.push({ from: edge.from, to: edge.to, d: d.trim() })
      }
      setEdges(next)
      // 走线区可能比节点内容更宽：动态补足画布右侧留白，保证所有线都能滚动看到。
      const padRight = Number.parseFloat(getComputedStyle(canvas).paddingRight) || 0
      const contentRight = base.width / zoom - padRight
      const needed = Math.max(20, Math.ceil(lastLaneX + 16 - contentRight))
      setRightPad((before) => (before === needed ? before : needed))
    }
    recompute()
    window.addEventListener('resize', recompute)
    return () => window.removeEventListener('resize', recompute)
  }, [nodes, collapsed, query, zoom])

  useEffect(() => {
    if (!full) return undefined
    const onKey = (event: globalThis.KeyboardEvent): void => { if (event.key === 'Escape') setFull(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [full])

  const toggleCollapse = (id: string): void => {
    setCollapsed((before) => {
      const next = new Set(before)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const target = event.target as HTMLElement | null
    if (target?.closest('button, a, input, textarea, select')) return
    const shell = shellRef.current
    if (!shell) return
    drag.current = { x: event.clientX, y: event.clientY, left: shell.scrollLeft, top: shell.scrollTop }
    shell.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const shell = shellRef.current
    const start = drag.current
    if (!shell || !start) return
    shell.scrollLeft = start.left - (event.clientX - start.x)
    shell.scrollTop = start.top - (event.clientY - start.y)
  }
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>): void => {
    drag.current = null
    const shell = shellRef.current
    if (shell?.hasPointerCapture(event.pointerId)) shell.releasePointerCapture(event.pointerId)
  }

  const renderNode = (node: BlueprintNode): ReactNode => {
    const kids = children.get(node.id) ?? []
    const isCollapsed = query === '' && collapsed.has(node.id)
    const dim = query !== '' && !matches(node)
    const prereqNames = node.prereqIds.map((id) => byId.get(id)?.title ?? id).join('、')
    const pointIdsUnder = (id: string): string[] => {
      const current = byId.get(id)
      if (!current) return []
      if (current.kind === 'point') return [current.id]
      return (children.get(id) ?? []).flatMap((child) => pointIdsUnder(child.id))
    }
    const under = pointIdsUnder(node.id)
    const done = under.filter((id) => progress?.[id] === 'done').length
    const active = under.filter((id) => progress?.[id] === 'learning' || progress?.[id] === 'review').length
    const state: DisplayProgress = node.kind === 'point'
      ? (progress?.[node.id] ?? 'not-started')
      : (under.length > 0 && done === under.length ? 'done' : active > 0 ? 'learning' : 'not-started')
    const progressTitle = node.kind === 'point' ? `学习进度：${PROGRESS_LABEL[state]}` : `已学完 ${done}/${under.length} 个知识点`
    return (
      <li key={node.id}>
        <div className="dt2-adv-tree-row">
          {kids.length > 0 ? (
            <button
              type="button" className="dt2-adv-collapse-btn" aria-label={isCollapsed ? `展开 ${node.title}` : `折叠 ${node.title}`}
              aria-expanded={!isCollapsed} onClick={() => toggleCollapse(node.id)}
            >{isCollapsed ? '▸' : '▾'}</button>
          ) : <span className="dt2-adv-collapse-gap" />}
          <button
            type="button" className="dt2-adv-node" data-node-id={node.id} data-selected={selectedId === node.id} data-dim={dim}
            ref={(el) => { if (el) nodeRefs.current.set(node.id, el); else nodeRefs.current.delete(node.id) }}
            title={`${node.title}｜${WEIGHT_LABEL[node.weight]}｜建议时间占比 ${node.timeShare}%${prereqNames ? `｜先修：${prereqNames}` : ''}`}
            onClick={() => onSelect(node.id)}
          >
            <span className={`dt2-adv-w dt2-adv-w-${node.weight}`}>{node.weight}</span>
            <span className="dt2-adv-prog-dot" data-progress={state} title={progressTitle} aria-label={progressTitle} />
            <span className="dt2-adv-node-title">{node.title}</span>
            <small>{node.timeShare}%</small>
            {node.userEdited === true && <small>· 已手改</small>}
            {node.prereqIds.length > 0 && <small>· 先修 {node.prereqIds.length}</small>}
          </button>
        </div>
        {kids.length > 0 && !isCollapsed && <ul>{kids.map(renderNode)}</ul>}
      </li>
    )
  }

  return (
    <div className={full ? 'dt2-adv-map-wrap dt2-adv-map-full' : 'dt2-adv-map-wrap'}>
      <div className="dt2-adv-map-tools">
        <input className="dt2-adv-input" style={{ flex: '1 1 150px', maxWidth: 240, padding: '4px 8px' }} type="search" placeholder="搜索知识点、备注…" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="搜索知识点" />
        <button type="button" className="dt2-adv-btn dt2-adv-btn-small" onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))} aria-label="缩小">−</button>
        <span className="dt2-adv-muted" aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" className="dt2-adv-btn dt2-adv-btn-small" onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))} aria-label="放大">＋</button>
        <button type="button" className="dt2-adv-btn dt2-adv-btn-small" onClick={() => { setZoom(1); setCollapsed(new Set()) }}>重置视图</button>
        {query !== '' && <span className="dt2-adv-muted">匹配 {nodes.filter(matches).length} 个节点</span>}
        <label className="dt2-adv-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <input type="checkbox" checked={showAllEdges} onChange={(event) => setShowAllEdges(event.target.checked)} />显示全部先修线
        </label>
        <button type="button" className="dt2-adv-btn dt2-adv-btn-small dt2-adv-btn-quiet" style={{ marginLeft: 'auto' }} onClick={() => setFull((value) => !value)}>{full ? '退出全屏' : '全屏'}</button>
      </div>
      <div
        ref={shellRef} className="dt2-adv-map-shell" onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={endDrag} onPointerCancel={endDrag}
      >
        <div ref={canvasRef} className="dt2-adv-map-canvas" style={{ transform: `scale(${zoom})`, paddingRight: rightPad }}>
          <svg className="dt2-adv-map-svg" aria-hidden="true">
            <defs>
              <marker id="dt2-adv-map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#d97706" />
              </marker>
            </defs>
            {edges.filter((edge) => showAllEdges || (selectedId !== null && (edge.from === selectedId || edge.to === selectedId))).map((edge) => {
              const strong = selectedId !== null && (edge.from === selectedId || edge.to === selectedId)
              const dim = selectedId !== null && !strong
              return <path key={`${edge.from}->${edge.to}`} d={edge.d} fill="none" stroke="#d97706" strokeOpacity={dim ? 0.14 : strong ? 0.95 : 0.55} strokeWidth={strong ? 2 : 1.2} strokeDasharray="5 3" markerEnd="url(#dt2-adv-map-arrow)" />
            })}
          </svg>
          <ul className="dt2-adv-tree">{roots.map(renderNode)}</ul>
          {nodes.length === 0 && <p className="dt2-adv-muted">还没有节点。</p>}
        </div>
      </div>
      <p className="dt2-adv-muted" style={{ margin: 0 }}>缩进实线表示层级；橙色虚线箭头表示先修关系（从先修节点指向后续节点），默认全部显示。点一个节点会加粗它的先修关系、淡化其他线。节点旁小圆点：灰=未开始、橙=学习中、绿=已学完、蓝=待复习（悬停看文字）。</p>
    </div>
  )
}

/** 表格视图与导图同源。 */
export function BlueprintTable({ nodes, selectedId, onSelect, progress }: MindMapProps): ReactNode {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  return (
    <div className="dt2-adv-table-wrap">
      <table className="dt2-adv-table">
        <thead><tr><th>知识点</th><th>层级</th><th>优先级</th><th>建议时间</th><th>进度</th><th>先修</th><th>置信度</th><th>依据摘要</th></tr></thead>
        <tbody>
          {nodes.map((node) => (
            <tr key={node.id} data-selected={selectedId === node.id} onClick={() => onSelect(node.id)}>
              <td>{node.title}{node.userEdited === true ? ' · 已手改' : ''}</td>
              <td>{node.kind === 'module' ? '模块' : node.kind === 'lesson' ? '课' : '知识点'}</td>
              <td><span className={`dt2-adv-w dt2-adv-w-${node.weight}`}>{node.weight}</span></td>
              <td>{node.timeShare}%</td>
              <td>{node.kind === 'point' ? PROGRESS_LABEL[progress?.[node.id] ?? 'not-started'] : '—'}</td>
              <td>{node.prereqIds.length === 0 ? '无' : node.prereqIds.map((id) => byId.get(id)?.title ?? id).join('、')}</td>
              <td>{node.confidence}</td>
              <td>{node.weightBasis.factors.find((factor) => factor.dimension === 'goalRelevance')?.reason ?? node.weightBasis.factors[0]?.reason ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
