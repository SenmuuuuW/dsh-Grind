// @vitest-environment jsdom
import { clean } from '../../src/client/lecture/labs/plot-paper.js'
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {views} from '../../src/client/lecture/labs/spectrum.js'
import {Geodesic} from '../../src/client/lecture/labs/analytic-surfaces.js'
import {Hand} from '../../src/client/lecture/physics/drag.js'
import {setup} from './lab-examples.js'

// 对比图宽 400 个 SVG 单位。390 px 课堂中实际画幅为 354 px，320 px 课堂中为 284 px。
function draw(name:'singular'|'geodesic',zh:boolean,t:number,other:boolean,compact=true){
  const Scene=name==='singular'?views.singular!:Geodesic
  const p=(b:boolean)=>name==='singular'?setup(name,{truncate:b?1:0}):setup(name,{lat:b?0:45})
  const root=document.createElement('div')
  const hand={zh,controls:[],p:p(other),t,duration:6,tick:'',change:()=>{}}
  root.innerHTML=renderToStaticMarkup(<Hand.Provider value={hand}><svg>
    <Scene name={name} p={hand.p} t={t} zh={zh} uid="pair" paired compact={compact} counterpart={p(!other)}/>
  </svg></Hand.Provider>)
  return root
}
const size=(e:Element)=>Number(e.getAttribute('font-size'))

it('M12 输入面的单位圆、右奇异向量与独立缩放说明在两组里都能读清',()=>{
  for(const zh of [false,true])for(const t of [2.46,6])for(const cut of [false,true]){
    const root=draw('singular',zh,t,cut)
    const labels=[...root.querySelectorAll('text')].filter(e=>/Unit circle|plane|scale|v₁|v₂|单位圆|平面|缩放/i.test(e.textContent!))
    const description=labels.map(e=>e.textContent).join(' ')
    for(const word of ['v₁','v₂',...(zh?['单位圆','平面','缩放']:['Unit circle','plane','scale'])])expect(description).toContain(word)
    for(const e of labels)expect(size(e)*284/400,e.textContent!).toBeGreaterThan(10)
    expect(root.querySelector('[data-spot="full"]')!==null).toBe(cut)
    expect(root.textContent).toContain((zh?'矩阵误差 ':'Matrix error ')+(cut?2:0))
  }
})

it('M12 单位圆在最低处时，键盘焦点轮廓与下方的缩放说明不相交',()=>{
  for(const zh of [false,true]){
    const root=draw('singular',zh,4.5,true)
    const handle=root.querySelector('[data-grab="time"]')!
    const scale=[...root.querySelectorAll('text')].find(e=>/缩放|scales/.test(e.textContent!))!
    const bottom=Number(handle.getAttribute('cy'))+Number(handle.getAttribute('r'))
    expect(Number(scale.getAttribute('y'))-size(scale)).toBeGreaterThan(bottom)
  }
})

it('M40 两条路线分行显示名称和读数，圈问仍能读到整项，共用比例不随纬度改变',()=>{
  for(const zh of [false,true])for(const t of [2.46,6])for(const equator of [false,true]){
    const root=draw('geodesic',zh,t,equator)
    const lengths=equator?[Math.PI/2,Math.PI/2]:[Math.PI/Math.sqrt(8),Math.PI/3]
    for(const [i,id] of ['other','travel'].entries()){
      const label=root.querySelector('[data-spot="'+id+'"]')!
      const word=(zh?['纬线','大圆']:['Parallel','Great circle'])[i]!
      const value=clean(lengths[i]!*t/6,5)
      expect(label.getAttribute('data-name')!.replace(/\s+/g,' ')).toBe(word+' '+value)
      const lines=[...label.querySelectorAll('text')]
      expect(lines.map(e=>e.textContent)).toEqual([word,value])
      for(const e of lines)expect(size(e)*284/400).toBeGreaterThan(10)
      const dot=label.parentElement!.querySelector(':scope > circle')!
      expect(Number(dot.getAttribute('cx'))).toBeCloseTo(400*(.34+.61*lengths[i]!*t/6/(Math.PI/2)),7)
    }
  }
})
