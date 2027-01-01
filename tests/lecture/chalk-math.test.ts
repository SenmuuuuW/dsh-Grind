import { describe,expect,it } from 'vitest'
import { engine,conflict } from '../../src/model/lecture/chalk/math.js'
import type { Chalk,Inquiry,Part } from '../../src/model/lecture/chalk/types.js'
import { mathState } from '../../src/model/lecture/chalk/math-state.js'
import { formula } from '../../src/model/lecture/chalk/math-expression.js'
import { simulate,substitute } from '../../src/model/lecture/chalk/math-lesson.js'

const ask=(text:string,previous?:Chalk,context=''):Inquiry=>({text,context,previous,zh:/[\u4e00-\u9fff]/.test(text),id:'F'})
const start=(parts:Part[]):Chalk=>({type:'chalk',domain:'math',id:'F',parts})
function teach(text:string,previous?:Chalk,context=''){
  const q=ask(text,previous,context)
  const result=engine.plan(q)
  expect(result?.steps.length,result?.why??text).toBeGreaterThan(0)
  let scene=previous
  if(previous)expect(result?.steps[0]?.do.type).toBe('revise')
  for(const {do:act} of result!.steps){
    scene=act.type==='chalk'?act:simulate(scene!,act)
    expect(engine.check(substitute(scene))).toEqual([])
    expect(engine.study(substitute(scene),q.zh).facts.length).toBeGreaterThan(0)
  }
  return scene!
}
const read=(s:Chalk)=>mathState(substitute(s),true)
const measure=(s:Chalk)=>read(s).marks[0]!
const p=(id:string,x:number,y:number)=>({id,kind:'point',x,y})
const curve=(fn:string):Part=>({id:'f',kind:'curve',fn})
describe('math as an editable set of objects',()=>{
  it('keeps expression precedence, shared parameters and a safe grammar',()=>{
    expect(formula('-x^2+2x+cos(0)').fn(3)).toBe(-2)
    expect(formula('2^(1+2)').fn(0)).toBe(8)
    expect(formula('3πx').fn(2)).toBeCloseTo(6*Math.PI)
    for(const code of ['window.alert(1)','x.x','3; x','document()',String.raw`\href{bad}{1}`,'f(1)','x**'.repeat(80),'x=0'])expect(()=>formula(code)).toThrow()
    const s=teach('函数 y=kx+1，k=3 和 y=-2x+4 的交点')
    expect(measure(s).roots?.[0]).toBeCloseTo(.6)
    const moved=teach('把 k 改成 -1',s)
    expect(measure(moved).roots).toEqual([3])
    expect(s.vars![0]!.value).toBe(3)
  })
  it('finds both crossings including repeated roots and roots outside a standard sample range',()=>{
    const broad=teach('y=0.1x²−4x+1 和 y=5 的交点')
    expect(measure(broad).roots).toHaveLength(2)
    const tangent=teach('Find the intersections of y=x² and y=2x-1')
    expect(measure(tangent).roots).toEqual([1])
    const disjoint=teach('y=3x-1 和 y=3x+2 相交吗')
    expect(measure(disjoint).roots).toEqual([])
    const pole=teach('y=1/(x-2) 与 y=0 的交点')
    expect(measure(pole).roots).toEqual([])
    const trig=teach('sin(x) 和 cos(x) 在 [0, 2π] 的交点')
    expect(measure(trig).roots?.[1]).toBeCloseTo(Math.PI*1.25)
  })
  it('isolates the changed line and recalculates instead of shifting the dots',()=>{
    const s=teach('y = 2x + 1 和 y = -x + 7 的交点')
    expect(measure(s).roots).toEqual([2])
    const u=teach('第一条直线的斜率改成 5 呢',s)
    expect(u.parts[1]).toEqual(s.parts[1])
    expect(measure(u).roots).toEqual([1])
    expect(measure(teach('把第二条换成 y=-2x+4',u)).roots![0]).toBeCloseTo(3/7)
  })
  it('separates directed area, geometric area, and midpoint estimates',()=>{
    const s=teach('y=x² 与 y=2x 围成的面积')
    expect(measure(s).value).toBeCloseTo(4/3)
    const a=teach('定积分 y=x^2 在 [0,2] 上是多少')
    expect(measure(a).value).toBeCloseTo(8/3)
    expect(measure(teach('把上限改成 5',a)).value).toBeCloseTo(125/3)
    const b=start([curve('x'),{kind:'integral',id:'I',f:'f',from:2,to:-1,slices:24}])
    expect(measure(b).value).toBe(-1.5)
    expect(measure(b).sum).toBeCloseTo(-1.5)
    b.parts[1]!.unsigned=true
    expect(measure(b).value).toBe(2.5)
    const d=teach('y = sin(x) 在 [0,π] 上的积分')
    expect(measure(d).value).toBeCloseTo(2)
  })
  it('draws the original curve but never gives a slope at a cusp or finite area across a pole',()=>{
    for(const s of ['求 f(x)=|x| 在 x=0 的切线','y=1/x 在 [-1,1] 上的积分']){
      const frame=read(teach(s))
      expect(frame.plots.length).toBe(1)
      expect(frame.marks).toHaveLength(0)
    }
    expect(engine.check(start([curve('1/(x-0.123)'),{id:'I',kind:'integral',f:'f',from:-1,to:1}]))).not.toHaveLength(0)
  })
  it('moves a secant continuously and returns to the same time step',()=>{
    const base=teach('导数的几何意义')
    expect(base.example).toBe(true)
    expect(measure({...base,at:0}).slope).toBe(3)
    const mid=measure({...base,at:12}).slope
    expect(mid).toBe(2.25)
    expect(measure(base).slope).toBe(2)
    expect(measure({...base,at:12}).slope).toBe(mid)
    expect(measure(teach('求函数 y=x²+2x−3 在 x=2 处的切线')).slope).toBe(6)
  })
  it('supports translated and scaled dependent curves in dependency order',()=>{
    const s=start([{id:'g',kind:'shift',of:'f',dx:2,dy:-1,sy:3,sx:2},curve('x^2'),{id:'V',kind:'vertex',f:'g'}])
    expect(measure(s).y).toBe(-1)
    expect(measure(s).x).toBe(2)
    expect(read(s).plots[1]!.fn(4)).toBe(2)
    expect(engine.check(start([{id:'g',kind:'shift',of:'g'}]))).not.toHaveLength(0)
  })
  it('resolves geometry after a move, rejects cyclic or ill-posed constraints',()=>{
    const s=teach('point P(0,3) and A(-1,0), B(5,0): foot of P on AB')
    expect(read(s).geo.at(-1)!.ps[0]).toEqual([0,0])
    const moved=teach('把 P 移到 (4,7)',s)
    expect(read(moved).geo.at(-1)!.value).toBeCloseTo(7)
    const tri=teach('三角形三边是 3、4、5，怎么知道面积')
    expect(read(tri).geo.at(-1)!.value).toBeCloseTo(6)
    const cycle=start([{kind:'mid',from:'M',to:'B',id:'M'},p('B',4,0)])
    expect(engine.check(cycle).join('')).toMatch(/Cyclic/)
    expect(engine.check(start([p('A',1,2),p('B',1,2),{kind:'line',id:'l',from:'A',to:'B'}]))).not.toHaveLength(0)
    expect(engine.plan(ask('三角形三边是 1、2、8'))?.steps).toEqual([])
  })
  it('keeps a triangle constraint after an arbitrary drag',()=>{
    const t=teach('什么是等边三角形？')
    const s=simulate(t,{type:'revise',target:t.id,set:[{id:'B',x:4.73,y:1.9}]})
    const points=read(s).geo.find(o=>o.part.kind==='polygon')!.ps
    const sides=points.map(([x,y],i)=>Math.hypot(x-points[(i+1)%3]![0],y-points[(i+1)%3]![1]))
    expect(Math.max(...sides)-Math.min(...sides)).toBeCloseTo(0,10)
  })
  it('ties a sliding point to a segment and keeps the degenerate endpoint visible',()=>{
    const state=teach('A(0,0)、B(5,0)、C(2,3)，动点P在AB上，三角形APC的面积怎么变化')
    expect(read(state).geo.at(-1)!.value).toBeCloseTo(5.625)
    const onA=simulate(state,{type:'revise',target:'F',set:[{id:'P',t:0}]})
    expect(read(onA).geo.at(-1)!.value).toBe(0)
    const circle=teach('单位圆上60度的余弦')
    expect(read(circle).geo.at(-1)!.ps[0]![0]).toBeCloseTo(.5)
    const grown=simulate(circle,{type:'revise',target:'F',set:[{id:'circle',r:3}]})
    expect(read(grown).geo.at(-1)!.ps[0]![0]).toBeCloseTo(1.5)
  })
  it('maps vectors row by row and keeps projection direction',()=>{
    const s=teach('矩阵 [[2,1],[1,3]] 作用于向量 (1,2) 以后会怎样')
    expect(read(s).geo.at(-1)!.ps).toEqual([[4,7]])
    const t=teach('矩阵改成 [[0,-1],[1,0]]',s)
    expect(read(t).geo.at(-1)!.ps).toEqual([[-2,1]])
    const v=teach('给定向量 u=(2,-3), v=(1,4)，把 u 投影到 v')
    expect(read(v).geo.at(-1)!.ps[1]![0]).toBeCloseTo(-10/17)
    expect(read(teach('a=(2,3)，b=(-4,1)，a-2b 的结果')).geo.at(-1)!.ps[1]).toEqual([10,1])
  })
  it('keeps multiplicity and recomputes the mean, median, and both denominators',()=>{
    const s=teach('数据 2、5、7、11、80 的均值和中位数')
    const changed=teach('把 80 改成 200',s)
    expect(read(changed).data[0]!.mean).toBe(45)
    expect(read(changed).data[0]!.median).toBe(7)
    expect(read(teach('去掉最大值',changed)).data[0]!.median).toBe(6)
    const d=teach('数据 1,3,3,5 比较样本方差与总体方差')
    expect(read(d).data[0]!.stats.map(k=>k.value)).toEqual([8/3,2])
    const fit=read(teach('最小二乘拟合点 (1,2)，(2,4)，(3,9)')).data[0]!.fit
    expect(fit?.slope).toBeCloseTo(3.5)
    expect(fit?.offset).toBeCloseTo(-2)
  })
  it('does not make up missing inputs or hijack unrelated fields',()=>{
    for(const text of ['信号的卷积积分','数据结构的图','电路的传递函数','工作压力','邻接矩阵','概率密度函数','投影仪'])expect(engine.score(ask(text))).toBe(0)
    for(const text of ['已知某条曲线和 y= 单独一个点','矩阵 [[2,1],[3]] 作用于向量 (1,2)','三角形的两个点 A(1,1)，求第三点','函数 y=kx+3 的零点','y=x^2 的定积分'])expect(engine.plan(ask(text))?.steps??[]).toEqual([])
  })
  it('checks given conditions without mistaking a valid first step for a mismatch',()=>{
    const q=ask('比较 y=2x+1 和 y=x²-2 的交点')
    expect(conflict(q,start([curve('x*x-2')]))).toBeUndefined()
    expect(conflict(q,start([curve('2*x-1')]))).toBeTruthy()
    expect(conflict(ask('A(2,3)、B(4,5) 的中点'),start([p('A',2,3)]))).toBeUndefined()
    expect(conflict(ask('A(2,3)、B(4,5) 的中点'),start([p('A',2,5)]))).toBeTruthy()
    expect(conflict(ask('数据 3、3、5 的均值'),start([{kind:'series',id:'d',values:[3,5,5]}]))).toBeTruthy()
    expect(conflict(ask('y=x² 在 [1,4] 的定积分'),start([curve('x^2'),{kind:'integral',id:'I',f:'f',from:0,to:4}]))).toBeTruthy()
  })
})

it('keeps optional local explanations in step with the measured slope and the actual subdivisions',()=>{
  const speak=(text:string)=>engine.plan(ask(text))!.steps.map(s=>s.say)
  const tangent=speak('y=x² 在 x=2 处，割线怎么变成切线？')
  expect(tangent[0]).toContain('相除得 5')
  expect(tangent[1]).toContain('1.0625，相除得 4.25')
  expect(tangent[2]).toContain('约为 4')
  const area=speak('求 y=x² 在区间 [0,2] 上的定积分。')
  expect(area[1]).toContain('4 个矩形合起来约 2.625')
  expect(area[2]).toContain('16 个矩形合起来约 2.66')
})
