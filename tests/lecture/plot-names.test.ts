import { describe, expect, it } from 'vitest'

import { dotRooms, placeLabels, tracksOf } from '../../src/client/lecture/views/plot-dot.js'
import { areaOf, crossed, endName, hits, mainName, titleName } from '../../src/client/lecture/views/plot-names.js'
import type { Area } from '../../src/client/lecture/views/plot-names.js'
import { layoutPlot } from '../../src/model/lecture/layout.js'
import type { PlotAction, PointAction } from '../../src/model/lecture/types.js'

const NAME = '晨光面包房的生产可能性曲线'
const plotOf = (fn: string, width: number, ys: number[]) => layoutPlot({ type: 'plot', id: 'p', fn, xMin: 0, xMax: 4, label: NAME, yLabel: '吐司（条/天）', xLabel: '蛋糕（个/天）' } as PlotAction, width, [], false, ys)
const point = (name: string, x: number, y: number): PointAction => ({ type: 'point', target: 'p', name, label: name, x, y })
/** 真课里出问题的那张图：左上角又是名字，又是 A、B 两个点。 */
const POINTS = [point('A', 0, 16), point('B', 1, 15), point('C', 2, 12), point('D', 3, 7), point('E', 4, 0), point('F', 2, 8), point('G', 3, 10)]

describe('图上的字不叠在一起', () => {
  it.each([360, 480, 620])('曲线的名字让开线和点，点的标签让开名字（宽 %i）', (width) => {
    const plot = plotOf('16 - x^2', width, POINTS.map(({ y }) => y!))
    const dots = dotRooms(plot, POINTS)
    const title = titleName(plot, NAME, dots)
    expect([hits(title.area, dots), crossed(plot, title.area)]).toEqual([0, 0])
    expect(title.area.bottom < plot.toY(0) || title.area.top > plot.toY(0)).toBe(true)
    const tracks = tracksOf(POINTS.map((action, beat) => ({ beat, action })) as unknown as Parameters<typeof tracksOf>[0])
    const labels = placeLabels(plot, tracks, {}, [title.area]).map(({ dx, dy, anchor }, i): Area => areaOf(plot.toX(POINTS[i]!.x) + dx, plot.toY(POINTS[i]!.y!) + dy, anchor, `${POINTS[i]!.name}  (${POINTS[i]!.x}, ${POINTS[i]!.y})`))
    expect(labels.map((label) => hits(label, [title.area]))).toEqual(POINTS.map(() => 0))
  })
  it('左上角空着就还写在左上角；让人先猜的时候不挪，免得说漏往哪边走', () => {
    expect(titleName(plotOf('x^2', 560, []), NAME, []).anchor).toBe('start')
    const plot = plotOf('16 - x^2', 560, [])
    expect(titleName(plot, NAME, dotRooms(plot, POINTS), true).anchor).toBe('start')
  })
})

it('同一拍出现的直线和抛物线，线尾的名字不能贴到另一条线上',()=>{
  for(const width of [280,353,620]) {
    const plot=layoutPlot({type:'plot',id:'p',fn:'x^2',xMin:-.5,xMax:1.5,label:'y = x²'},width,['x'])
    const name=endName(plot,plot.extra[0]!.points,'y = x')!
    expect(crossed(plot,name.area),String(width)).toBe(0)
  }
})

describe('图名里写了两条线', () => {
  it('说的是整张图，主线自己也标名字；写的就是主线的，不重复', () => {
    expect(mainName({ fn: 'x^3', label: 'y=x³ 与 y=4x 围成的图形', yLabel: 'y' })).toBe('y = x³')
    expect(mainName({ fn: 'x^2-1', label: '曲线 y=x²−1 与水平线的交点', yLabel: 'y' })).toBe('y = x² − 1')
    expect(mainName({ fn: 'x^2', label: '曲线 y=x²', yLabel: 'y' })).toBeUndefined()
    expect(mainName({ fn: 'x^2', label: '$f(x)=x^2$', yLabel: 'y' })).toBeUndefined()
    expect(mainName({ fn: '20-x', label: '需求 D(p)', yLabel: 'p' })).toBeUndefined()
  })
})
