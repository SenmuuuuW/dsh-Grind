import type {Beat} from '../order.js'
import type {Group} from '../fold.js'

/** An edit may move the graph and fill a cell on an older table at once.
 * Resolve the actual copy through foldBoard, never through a global row index. */
export function activeRow(groups:readonly Group[],active:number,placed:(at:string)=>HTMLElement|undefined,beat?:Beat){
  for(const g of groups){
    for(const item of g.items){
      if((item.kind==='derive'||item.kind==='term')&&item.beat===active){
        const together=beat?.step.beside
        const drawing=g.items.find(i=>i.kind==='chalk'&&i.moves.some(m=>m.beat===active)||
          (i.kind==='scene'||i.kind==='chalk')&&together?.type==='show'&&together.target===i.action.id)
        const note=placed(item.at),figure=drawing&&placed(drawing.at)
        // Only follow the adjacent copy in a single column. A wide drawing
        // lives in a separate column and follows its existing policy.
        if(note&&figure?.nextElementSibling===note)return note
      }
      if(item.kind!=='table')continue
      const change=item.changes.find(c=>c.beat===active)?.action
      if(!change?.row)continue
      const row=placed(item.at)?.querySelector<HTMLElement>('[data-dt2-row="'+change.row+'"]')
      if(row)return row
    }
  }
}

/** 单栏里，讲到同一行的图和推导时一起找位置。实验量到窄屏后会从横排变成方图。 */
export function followPair(board: HTMLElement, figure: HTMLElement, note: HTMLElement, jump: boolean, touched: () => boolean) {
  let previous = ''
  const place = () => {
    if (touched() || figure.querySelector('[data-lesson="try"]')) return
    const a = figure.getBoundingClientRect(), b = note.getBoundingClientRect()
    const height = board.clientHeight
    const top = Math.min(a.top, b.top)
    const span = Math.max(a.bottom, b.bottom) - top
    const size = [height, Math.round(span), Math.round(a.width)].join('/')
    if (previous === size) return
    const row = note.hasAttribute('data-dt2-row') ||
      (figure.nextElementSibling === note && !!note.querySelector('.dt2-wb-derive, .dt2-wb-term'))
    const room = height - (row ? 72 : 43)
    // 很长的表格允许接着往下读，先保住图。短的则连同第一步的标题一起留在眼前。
    const head = figure.dataset.beat?.endsWith(':0:v') ? 76 : 20
    const spare = Math.max(8, Math.min(head, room - span))
    // If only part of the pair fits, keep the changed row above the controls.
    const delta = (row && b.bottom-top>room ? Math.min(b.top-8,b.bottom-room) : top-spare) - board.getBoundingClientRect().top
    if (Math.abs(delta) > 1) board.scrollTo({ top: board.scrollTop + delta, behavior: jump || previous ? 'auto' : 'smooth' })
    previous = size
  }
  place()
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(place)
  observer.observe(figure)
  observer.observe(note)
  observer.observe(board)
  return () => observer.disconnect()
}
