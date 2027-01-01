/** 题目上的图：用白板那几张图卡，不跟着讲课走。没答时不显示程序算出来的结果，答完摆全，还能自己动手。 */
import type { ReactNode } from 'react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { Figure } from '../../../model/course/figure.js'
import { ChalkCard, ChalkQuestion } from '../chalk/board.js'
import type { Item } from '../fold.js'
import { LecturePlayer } from '../player.js'
import { BarsCard } from './bars.js'
import { TableCard } from './cards.js'
import { DiagramCard } from './diagram.js'
import type { Turn } from './guess.js'
import { MoleculeCard } from './molecule.js'
import { PlaneCard } from './plane.js'
import { PlotCard } from './plot.js'
import { RayCard } from './ray.js'
import { SceneCard } from './scene.js'

const NOTHING = { marks: [], moves: [], planned: [], grows: [], points: [], curves: [], areas: [], sends: [], sets: [], changes: [] }

/** 自己有多宽，图按这个宽度排。 */
function useRoom(): readonly [(el: HTMLDivElement | null) => void, number] {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(560)
  useLayoutEffect(() => {
    if (!box) return undefined
    const measure = (): void => { if (box.clientWidth > 0) setWidth(box.clientWidth) }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [box])
  return [setBox, width]
}

export function StillFigure({ figure, answered }: { readonly figure: Figure; readonly answered: boolean }): ReactNode {
  const [box, width] = useRoom()
  const made = useRef<LecturePlayer>()
  const player = made.current ??= new LecturePlayer({ offline: true })
  useEffect(() => () => player.dispose(), [player])
  // 一页上可能有好几张，SVG 里的编号各用各的
  const at = `q${useId().replace(/[^A-Za-z0-9]/g, '')}:0`
  // 题里的波没写时刻，画的是起头那一刻。答完接着讲的也得是同一刻，不能跳到末尾
  const action = figure.type === 'chalk' && figure.domain === 'wave' && figure.at === undefined ? { ...figure, at: 0 } : figure
  const item = useMemo(() => ({ ...NOTHING, kind: figure.type, beat: -1, at, action }) as unknown as Item, [figure, at])
  const turn: Turn = { waiting: !answered, live: false, guess: undefined, now: false, decide: () => {} }
  const seen: Turn = { ...turn, waiting: false }
  const draw = (): ReactNode => {
    switch (item.kind) {
      case 'chalk': return answered ? <ChalkCard item={item} player={player} width={width} turn={seen} frozen={false} /> : <ChalkQuestion action={item.action} width={width} />
      case 'scene': return <SceneCard item={item} player={player} width={width} free={answered} />
      case 'plot': return <PlotCard item={item} player={player} width={width} turn={seen} />
      case 'diagram': return <DiagramCard item={item} player={player} width={width} active={-1} />
      case 'plane': return <PlaneCard item={item} player={player} width={width} still={!answered} />
      case 'table': return <TableCard item={item} player={player} />
      case 'bars': return <BarsCard item={item} player={player} turn={seen} />
      case 'molecule': return <MoleculeCard item={item} player={player} width={width} turn={seen} plain={!answered} />
      // 光往哪边拐就是答案，没答时只画射进来的那一半
      case 'ray': return <RayCard item={item} player={player} width={width} turn={turn} />
      default: return null
    }
  }
  return <div ref={box} className="dt2-still" data-dt2-figure={figure.type} data-answered={answered}>{draw()}</div>
}
