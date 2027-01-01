// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {BjtGuide} from '../../src/client/lecture/labs/bjtguide-principles.js'
import {bjtguide} from '../../src/model/lecture/labs/bjtguide-principles.js'

function board(mode:number,t=6,zh=true){
  const root=document.createElement('div')
  root.innerHTML=renderToStaticMarkup(<svg><BjtGuide name="bjtguide" p={{mode}} t={t} zh={zh} compact={zh} uid="ce"/></svg>)
  expect(root.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
  return root
}

type Point=[number,number]
type Segment=[Point,Point]
const on=([x,y]:Point,[[a,b],[u,v]]:Segment)=>x>=Math.min(a,u)&&x<=Math.max(a,u)&&y>=Math.min(b,v)&&y<=Math.max(b,v)

// 从渲染出的水平、垂直导线恢复连通性。只把线段相接的部分并入同一节点，
// 电阻体、电流源、极板间隙绝不能成为导线。两个地符号共用参考电势。
function trace(root:HTMLElement){
  const find=(id:string)=>root.querySelector(`[data-spot=${id}]`)!
  const plane=find('base').parentElement!
  const segments:Segment[]=[],grounds:Point[]=[]
  for(const path of plane.querySelectorAll('path')){
    if(path.closest('[data-spot]'))continue
    const d=path.getAttribute('d')!
    const ground=/^M([\d.]+) ([\d.]+)v7m/.exec(d)
    if(ground){grounds.push([Number(ground[1]),Number(ground[2])]);continue}
    for(const [,a,b,dir,c] of d.matchAll(/M([\d.]+) ([\d.]+)([HV])([\d.]+)/g)){
      const [x,y,u]=[Number(a),Number(b),Number(c)] as const
      segments.push([[x,y],dir==='H'?[u,y]:[x,u]])
    }
  }
  expect(grounds).toHaveLength(2)
  const rail=(point:Point)=>{
    const paths=new Set(segments.filter(s=>on(point,s)))
    expect(paths.size,`open at ${point}`).toBeGreaterThan(0)
    for(const a of paths)for(const b of segments)if(a.some(p=>on(p,b))||b.some(p=>on(p,a)))paths.add(b)
    return (p:Point)=>[...paths].some(s=>on(p,s))
  }
  const port=(id:string):Point=>{
    const dot=find(id).querySelector('circle')!
    return [Number(dot.getAttribute('cx')),Number(dot.getAttribute('cy'))]
  }
  const resistor=(id:string):Segment=>{
    const bar=find(id).querySelector('rect[stroke]')!
    const value=(key:string)=>Number(bar.getAttribute(key))
    const x=value('x')+value('width')/2,y=value('y')
    return [[x,y],[x,y+value('height')]]
  }
  const origin=(id:string):Point=>{
    const at=find(id).getAttribute('transform')!.match(/translate\(([\d.]+) ([\d.]+)\)/)!
    return [Number(at[1]),Number(at[2])]
  }
  const cap=(id:string):Segment=>{
    const [x,y]=origin(id)
    const part=find(id)
    expect(part.querySelector('path')!.getAttribute('d')).toBe('M-15 -5H15M-15 5H15')
    return part.getAttribute('transform')!.includes('rotate(90)')?[[x-5,y],[x+5,y]]:[[x,y-5],[x,y+5]]
  }
  const [x,y]=origin('gm')
  expect(find('gm').querySelector('g')!.getAttribute('transform')).toContain('rotate(90)')
  const gm:Segment=[[x,y-27],[x,y+27]]
  return {find,rail,port,resistor,cap,gm,grounds}
}

it('共射混合 π 的两只电容、受控源、ro、RC、RL 和 RE 各自连到正确节点，不能跨元件短接',()=>{
  for(const mode of [11,12,13]){
    const {find,rail,port,resistor,cap,gm,grounds}=trace(board(mode))
    const B=rail(port('base')),C=rail(port('outNode')),E=rail(gm[1])
    const ground=(p:Point)=>grounds.some(rail(p))
    expect(B(port('outNode'))).toBe(false)
    expect(E(port('base'))||E(port('outNode'))).toBe(false)
    expect(ground(port('base'))||ground(port('outNode'))).toBe(false)
    expect(C(gm[0])).toBe(true)
    const [r1,r2]=resistor('rpi'),[c1,c2]=resistor('load')
    expect(B(r1)&&E(r2)&&C(c1)&&ground(c2)).toBe(true)
    expect(ground(gm[1])).toBe(mode===12)
    if(mode===12)expect(find('re')).toBeNull()
    else{
      const [a,b]=resistor('re')
      expect(E(a)&&ground(b)&&!E(b)).toBe(true)
    }
    if(mode===11){
      expect(find('cpi')).toBeNull()
      expect(find('cmu')).toBeNull()
    }else{
      const [a,b]=cap('cpi'),[u,v]=cap('cmu')
      expect(B(a)&&E(b)&&B(u)&&C(v)).toBe(true)
    }
    if(mode===13){
      const [a,b]=resistor('ro'),[u,v]=resistor('rl')
      expect(C(a)&&E(b)&&!ground(b)).toBe(true)
      expect(C(u)&&ground(v)&&!E(v)).toBe(true)
      expect(a[0]).not.toBe(u[0])
      expect(c1[0]).not.toBe(u[0])
    }else{
      expect(find('rl')).toBeNull()
      expect(find('ro')).toBeNull()
    }
  }
})

it('共射三种等效图在中英文各停点保留整图，图上关系、现象、讲解和回执一致',()=>{
  for(const mode of [11,12,13])for(const zh of [true,false]){
    const p={mode},marks=bjtguide.moments(p,6)
    expect(marks.map(m=>m.key)).toEqual(['start','drive','middle','reverse','end'])
    expect(bjtguide.given!(p,zh)).toContain(mode===11?'RE':'Cμ')
    for(const {t,key} of marks){
      const root=board(mode,t,zh),s=bjtguide.spec.sample(p,t,zh)
      for(const [i,id] of [[0,'view'],[2,'rule'],[3,'effect']] as const){
        expect(root.querySelector(`[data-spot=${id}]`)?.textContent).toBe(s.metrics[i]!.value)
      }
      expect(s.note).toBe(bjtguide.feedback!(p,t,zh))
      expect(root.querySelector('[data-spot=gm]')?.getAttribute('data-name')).toContain('C → E')
      if(mode!==11){
        for(const id of ['cpi','cmu','gm']){
          const symbol=root.querySelector(`g[data-spot=${id}]`)
          expect(symbol).toBeTruthy()
          expect(root.querySelector(`text[data-spot=${id}]`)?.getAttribute('data-name')).toBe(symbol!.getAttribute('data-name'))
        }
      }
      if(key==='middle')expect(s.metrics[2]!.value).toBe('im = gm·vπ')
      if(key==='drive')expect(s.metrics[2]!.value).toBe(mode===12?'vπ = vb':'vπ = vb − ve')
      if(key==='reverse'&&mode!==11)expect(s.metrics[2]!.value).toBe('vμ = vb − vc')
      if(key==='end'&&mode===13)expect(s.metrics[2]!.value).toBe('RC ∥ RL')
    }
  }
})
