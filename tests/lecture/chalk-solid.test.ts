import {describe,expect,it} from 'vitest'
import {engine,conflict} from '../../src/model/lecture/chalk/solid.js'
import {preview,resolved} from '../../src/model/lecture/chalk/solid-change.js'
import {section,volume,fits} from '../../src/model/lecture/chalk/solid-section.js'
import {world,limit} from '../../src/model/lecture/chalk/solid-space.js'
import type {Chalk,Part,Revise} from '../../src/model/lecture/chalk/types.js'

const board=(...parts:Part[]):Chalk=>({id:'C',domain:'solid',type:'chalk',parts})
const inquiry=(text:string,previous?:Chalk,context='')=>({text,context,zh:/[\u4e00-\u9fff]/.test(text),id:'C',previous})
function ask(text:string,previous?:Chalk,context=''){
  const p=engine.plan(inquiry(text,previous,context))
  expect(p?.steps.length,p?.why).toBeGreaterThan(0)
  const first=p!.steps[0]!.do
  return first.type==='chalk'?first:preview(previous!,first)
}
function measure(s:Chalk){
  const w=world(s)
  return section(w.bodies[0]!,w.plane!)
}
const size:Part={id:'A',kind:'cube',size:6,unit:'cm'}
const move:Part={id:'S',kind:'slice',normal:[1,1,1],from:6,pos:0}

describe('现场三维实体 · 从条件搭起',()=>{
  it('概念课举例时标出来。沿体对角线移动同一平面，3 条边变成 6 条',()=>{
    const c=ask('立体几何的截面怎么理解')
    expect(c.example).toBe(true)
    expect(engine.study(c,true).end).toBe(limit)
    expect(measure(c).points).toHaveLength(3)
    const current=measure({...c,at:limit})
    expect(current.points).toHaveLength(6)
    expect(current.area).toBeCloseTo(27*Math.sqrt(3),9)
    expect(measure(c)).toEqual(measure({...c,at:0}))
  })
  it('任意平面与长方体相交，法向量反向且等比例放大，面积不变。抵住棱、顶点和完全移出分开处理',()=>{
    const make=(normal:number[],pos:number)=>measure(board(size,{...move,normal,pos}))
    expect(make([1,1,1],1).area).toBeCloseTo(make([-3,-3,-3],-3).area!,10)
    expect(make([1,1,0],6).outline).toBe('edge')
    expect(make([1,1,1],9).outline).toBe('point')
    expect(make([1,1,1],9.001).outline).toBe('empty')
    expect(make([1,0,0],-3).area).toBe(36)
  })
  it('球、柱、锥从同一套尺寸求截面。固定几何量随时能换题',()=>{
    const s=ask('球半径 6.25 cm，截面距球心 3.75 cm，截圆半径是多少？')
    expect(s.example).not.toBe(true)
    expect(measure(s).radius).toBe(5)
    const moved=ask('把截面移到距球心 6.25 cm',s)
    expect(measure(moved).area).toBe(0)
    const c=ask('A cylinder of height 9 and radius 5, vertical section through the axis')
    expect(measure(c).area).toBe(90)
    expect(measure(ask('把切面移到 y=3',c)).area).toBe(72)
    expect(measure(ask('圆柱底面直径 8 cm、高 6 cm，截面过圆柱轴线')).area).toBe(48)
    const anchored=ask('正方体棱长五 cm，底面中心在(2,3,4)，截面z=4')
    expect(world(anchored).bodies[0]!.center).toEqual([2,3,6.5])
    const oblique=board({id:'C',kind:'cylinder',h:30,r:4},{...move,normal:[0,1,1]})
    expect(measure(oblique).area).toBeCloseTo(16*Math.PI*Math.SQRT2,9)
    const cone={id:'T',kind:'cone',h:8,r:6}
    expect(measure(board(cone,{...move,normal:[0,0,1]})).area).toBeCloseTo(9*Math.PI)
    expect(measure(board(cone,{...move,normal:[1,0,0]})).area).toBe(48)
  })
  it('通孔和盲孔只扣真实挖去的体积。剖面经过孔底时按孔底材料计算',()=>{
    const c=ask('长方体 47×28×14 mm，中心钻直径 8、深 9 mm 的盲孔，正剖视图怎么读？')
    expect(measure(c).area).toBe(47*14-8*9)
    expect(volume(world(c).bodies[0]!)).toBeCloseTo(47*28*14-16*9*Math.PI,9)
    expect(measure(ask('切面改成 z=-2',c)).area).toBe(47*28)
    expect(measure(ask('切面改成 z=-1.9',c)).area).toBeCloseTo(47*28-16*Math.PI,9)
    const all=ask('改成通孔',c)
    expect(measure(all).area).toBe(47*14-8*14)
    expect(measure(ask('孔径改到 12 mm',all)).area).toBe(47*14-12*14)
  })
  it('偏心双孔按圆弦求截面，孔相切、越界、孔深越界都要报错',()=>{
    const block={id:'A',kind:'box',w:60,d:24,h:15}
    const H={id:'H',kind:'hole',of:'A',r:5,u:-12},J={...H,id:'J',u:10,depth:7}
    const a=board(block,H,J,{id:'S',kind:'slice',axis:'y',pos:3})
    expect(measure(a).area).toBe(60*15-8*(15+7))
    for(const patch of [{u:-2},{u:27},{depth:16},{axis:'x'}])
      expect(engine.check(board(block,H,{...J,...patch}))).not.toEqual([])
  })
  it('贴合引用随底板厚度重新定位，位移动画复位不叠加',()=>{
    const c=ask('长方体 25×14×5，顶部放一个半径 3 高 8 的圆柱，三视图怎么看？')
    expect(world(c).bodies[1]!.center).toEqual([0,0,6.5])
    const a:Revise={type:'revise',target:c.id,set:[{id:'A',h:8}],add:[{id:'M',kind:'move',of:'A',dx:5}]}
    const d=preview(c,a)
    expect(world({...d,at:limit}).bodies[1]!.center).toEqual([5,0,8])
    expect(world({...d,at:0}).bodies[1]!.center).toEqual([0,0,8])
    expect(world(c).bodies[1]!.center).toEqual([0,0,6.5])
    expect(engine.check(preview(c,{type:'revise',target:c.id,drop:['A']}))).not.toEqual([])
  })
  it('轴孔配合讲径向单边间隙。错位或干涉不会当成刚好装得下',()=>{
    const initial=ask('外径36 mm、内径20 mm、长40 mm的轴套，轴径18 mm 长65 mm，剖开看配合间隙。')
    expect(fits(world(initial))[0]).toMatchObject({gap:1,overlap:40})
    const shifted=preview(initial,{type:'revise',target:'C',set:[{id:'B',x:2}]})
    expect(fits(world(shifted))[0]?.gap).toBe(-1)
    const moved=ask('沿 z 轴拉开 60 mm',initial)
    expect(fits(world(moved))[0]?.overlap).toBe(0)
  })
  it('保留变量和引用，部分构建不算错，明确换尺寸或换平面才拦',()=>{
    const shared={...board({id:'A',kind:'sphere',r:'$r'}),vars:[{name:'r',value:4,min:1,max:10,step:.1}]}
    const result=engine.plan(inquiry('半径改为7.3',shared))!.steps[0]!.do as Revise
    expect(result.vars?.[0]?.value).toBe(7.3)
    expect(result.set).toBeUndefined()
    expect(resolved(shared).parts[0]!.r).toBe(4)
    const q=inquiry('A cube of edge 6 cm cut by x+y+z=0')
    expect(conflict(q,board(size))).toBeUndefined()
    expect(conflict(q,board({...size,size:8}))).toBeTruthy()
    expect(conflict(q,board(size,{...move,pos:2}))).toBeTruthy()
    expect(conflict(q,board({id:'B',kind:'box',w:60,d:60,h:60,unit:'mm'}))).toBeUndefined()
  })
  it('缺尺寸不冒填，拒绝负值、歧义和跨科干扰',()=>{
    for(const text of ['高为 8 的圆柱截面','体积为 90 的长方体','圆柱半径-2高6','长方体 6×2×3 cm 钻直径 9 mm 的孔'])
      expect(engine.plan(inquiry(text))?.why,text).toBeTruthy()
    for(const text of ['半径为 3 的球体自由落体','球面坐标怎么积分','不用画图，球的定义','数据结构图','结构力学'])
      expect(engine.score(inquiry(text)),text).toBe(0)
    for(const p of [{...size,base:'A'},{...size,size:0},{...size,size:Infinity}])
      expect(engine.check(board(p))).not.toEqual([])
    expect(engine.check(board(size,{...move,normal:[0,0,0]}))).not.toEqual([])
  })
})

it('纵切同心管比较的是距轴线的距离，横切、偏距错和明确给定坐标都不能混同',()=>{
  const text='一根长 50 mm，外径 34 mm、内径 20 mm 的空心圆管，用距轴线 8 mm 且与管轴平行的平面切开，截面有多大？'
  const tube=ask(text)
  expect(measure(tube).area).toBeCloseTo(2*(15-6)*50,8)
  const test=(normal:number[],pos:number,q=text)=>conflict(inquiry(q),board(
    {kind:'cylinder',id:'pipe',r:17,h:50,unit:'mm'},{kind:'hole',id:'bore',of:'pipe',r:10},
    {kind:'slice',id:'plane',normal,pos}))
  expect(test([1,0,0],8)).toBeUndefined()
  expect(test([0,-2,0],16)).toBeUndefined()
  expect(test([0,0,1],8)).toBeTruthy()
  expect(test([1,0,0],7)).toBeTruthy()
  expect(test([0,1,0],8,'长50 mm、外径34 mm、内径20 mm的圆管，用 x=8 平面切开，截面多大？')).toBeTruthy()
})
