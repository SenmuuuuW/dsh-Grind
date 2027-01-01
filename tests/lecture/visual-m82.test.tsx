// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {section,cubeEvents,type Point3} from '../../src/model/lecture/labs/discrete-geometry.js'
import {vertexId,faceOn} from '../../src/client/lecture/labs/m82-section.js'
import {geometryViews} from '../../src/client/lecture/labs/discrete-geometry.js'
import {Position} from '../../src/client/lecture/labs/paper.js'

const unit={a:1,b:1,side:1}
const Cube=geometryViews.cubeplane!
function draw(t:number,p=unit,compact=false,phase:'place'|'done'|null=null){
  const marker=phase&&{phase,axis:{min:3,max:6,step:1,start:4,unit:''},timed:false,label:'边数',describe:String,value:5}
  const div=document.createElement('div')
  div.innerHTML=renderToStaticMarkup(<Position.Provider value={marker}>
    <svg><Cube name="cubeplane" uid="test" p={p} zh compact={compact} t={t}/></svg>
  </Position.Provider>)
  return div
}
it('猜题只见法线和预测，揭晓时同号指向同一坐标，预测与结果同时保留',()=>{
  for(const compact of [true,false]){
    const hidden=draw(3,unit,compact,'place')
    expect(hidden.querySelector('[data-mark]')).toBeTruthy()
    expect(hidden.querySelector('[data-answer],[data-m82],[data-spot="section"]')).toBeNull()
    expect(hidden.textContent).not.toMatch(/面积|六边形/)
    const shown=draw(3,unit,compact,'done')
    expect(shown.querySelectorAll('[data-mark],[data-answer]')).toHaveLength(2)
    for(let i=1;i<=6;i++){
      const pair=shown.querySelectorAll('[data-m82="'+i+'"]')
      expect(pair).toHaveLength(2)
      expect(pair[0]!.textContent).toBe(String(i))
      expect(pair[1]!.textContent).toBe(String(i))
      expect(pair[0]!.getAttribute('aria-label')).toBe(pair[1]!.getAttribute('aria-label'))
    }
    expect(shown.textContent).toContain('面积 ≈ 1.299')
  }
})

it('过角时三对合并，不给其他仍在原棱上的交点重新编号，倒放结果一致',()=>{
  const ids=(t:number)=>{
    const q=section(unit,t)
    return q.out.map(v=>vertexId(v.p,q.n)).sort()
  }
  for(const t of [1,2,4,5])expect(ids(t)).toEqual([1,3,5])
  for(const t of [3,4-1e-8,2+1e-8])expect(ids(t)).toEqual([1,2,3,4,5,6])
  const edge=(q:Point3)=>q.map(x=>Math.abs(x)===.5?x:'*').join(',')
  for(const a of [-2.7,-1,0,1e-14,.4,1,3])for(const b of [0,1,-1,.7,2.3]){
    const p={...unit,a,b},seen=new Map<string,number>()
    const stops=[0,...cubeEvents(p),3,6]
    for(const t of stops.flatMap(u=>[u-1e-6,u,u+1e-6]).filter(u=>u>=0&&u<=6).reverse()){
      const q=section(p,t),ids=q.out.map(v=>vertexId(v.p,q.n))
      expect(new Set(ids).size).toBe(q.out.length)
      q.out.forEach(({p},i)=>{
        const key=edge(p)
        if(!key.includes('*'))return
        if(seen.has(key))expect(ids[i]).toBe(seen.get(key))
        seen.set(key,ids[i]!)
      })
    }
  }
})

it('正视保留真实边长，棱长加倍面积变四倍，退化到点和棱时为零，贴面仍有面积',()=>{
  for(const a of [0,1,-1,100])for(const b of [-100,0,.7,1])for(const t of [0,1.6,3,4,5.3,6]){
    const q=section({...unit,a,b},t),ps=q.out.map(v=>v.p),flat=faceOn(ps,q.n,0,0,1)
    ps.forEach((p,i)=>{
      const j=(i+1)%ps.length,r=ps[j]!,u=flat[i]!,v=flat[j]!
      expect(Math.hypot(v.x-u.x,v.y-u.y)).toBeCloseTo(Math.hypot(r[0]-p[0],r[1]-p[1],r[2]-p[2]),11)
    })
  }
  expect(draw(3,{...unit,side:2}).textContent).toContain('面积 ≈ 5.196')
  for(const [a,b,n,area] of [[1,1,1,0],[1,0,2,0],[0,0,4,1]] as const){
    const view=draw(0,{a,b,side:1})
    expect(view.querySelectorAll('[data-m82]')).toHaveLength(2*n)
    expect(view.querySelector('[data-spot="section"]')!.getAttribute('data-name')).toContain('面积 '+area)
  }
})

it('相切时仍写出边数、面积和方程右端，过角前后的极近点不挪位、不合并',()=>{
  const touch=draw(6,{...unit,b:0},true)
  expect(touch.textContent).toContain('方程右端 d = 1')
  expect(touch.textContent).toContain('一条棱')
  expect(touch.textContent).toContain('多边形边数 0')
  expect(touch.textContent).toContain('面积 0')
  const split=draw(2.001,unit,true)
  expect(split.querySelectorAll('[data-m82]')).toHaveLength(12)
  for(const key of ['corner','face']){
    const one=split.querySelector('g[data-spot="'+key+'0"] circle')!
    const two=split.querySelector('g[data-spot="'+key+'1"] circle')!
    const d=Math.hypot(...['cx','cy'].map(k=>Number(one.getAttribute(k))-Number(two.getAttribute(k))))
    expect(d).toBeGreaterThan(0)
    expect(d).toBeLessThan(1)
    const x=(id:string)=>Number(split.querySelector('text[data-spot="'+key+id+'"]')!.getAttribute('x'))
    expect(x('1')-x('0')).toBeGreaterThan(14)
  }
})

it('手机滑块的焦点轮廓与立体图编号留有间隙，五边形不能误数为六边形',()=>{
  for(const [p,t] of [[unit,3],[{a:.5,b:.8,side:1},2.4]] as const){
    const view=draw(t,p,true)
    const labels=[...view.querySelectorAll('text[data-spot^="corner"]')]
    expect(labels).toHaveLength(t===3?6:5)
    // 圆心 x=22，拖动热区半径 22，另给数字半个字宽和纸白描边。
    for(const label of labels)expect(Number(label.getAttribute('x'))).toBeGreaterThanOrEqual(53)
  }
})
