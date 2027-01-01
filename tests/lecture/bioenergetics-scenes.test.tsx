import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Position } from '../../src/client/lecture/labs/paper.js'
import { views } from '../../src/client/lecture/labs/bioenergetics.js'
import { models } from '../../src/model/lecture/labs/bioenergetics.js'
import { glycolysisAt } from '../../src/model/lecture/labs/bioenergetics-transfer.js'

type Params = Record<string,number>
function draw(name:string,p:Params,t:number,waiting=false,zh=true,compact=true,paired=false){
  const Scene=views[name]!,lab=models[name]!,forecast=lab.study.forecast!
  const marker={axis:{...forecast.scale(p),unit:forecast.unit},phase:'choose' as const,timed:false,label:forecast.en,describe:String}
  const h=lab.study.pairHeight
  return renderToStaticMarkup(<svg><Position.Provider value={waiting?marker:null}>
    <Scene {...{name,p,t,zh,uid:'print',compact,paired}} {...(paired&&h?{pairHeight:h}:{})}/>
  </Position.Provider></svg>)
}
describe('课堂原图',()=>{
  it.each(Object.keys(models))('%s 中英文、双栏不出现无效坐标，预测等候时拒绝末帧透题',name=>{
    const spec=models[name]!.spec
    for(const preset of ['initial','max','min'] as const){
      const p=Object.fromEntries(spec.controls.map(c=>[c.key,c[preset]]))
      const end=spec.duration(p)
      expect(draw(name,p,end,true)).toBe(draw(name,p,0,true))
      expect(draw(name,p,end,true)).not.toMatch(/data-result=|data-answer=/)
      expect(draw(name,p,end,true)).not.toBe(draw(name,p,end))
      for(const compact of [true,false]){
        for(const t of [0,.5,end/2,end-.125,end]){
          const html=draw(name,p,t,false,!compact,compact,compact)
          expect(html).not.toMatch(/NaN|Infinity|undefined|object Object/)
          expect(html).toContain('data-energy=')
        }
      }
    }
  })
  it('正反向与平衡由整组自由能决定。分开时只判断目标反应',()=>{
    const p={cost:13.8,hydrolysis:-30.5,linked:1}
    expect(draw('atpcoupling',p,4)).not.toContain('data-result=')
    expect(draw('atpcoupling',p,6)).toContain('data-result="−16.7"')
    expect(draw('atpcoupling',p,6)).toContain('G6P')
    expect(draw('atpcoupling',{...p,cost:30.5},6)).toContain('⇌')
    expect(draw('atpcoupling',{...p,cost:31},6)).toContain('逆向有利')
    expect(draw('atpcoupling',{...p,linked:0},6)).toContain('data-result="+13.8"')
  })
  it.each([1,2,3])('%i 个葡萄糖每个停点可数碳和磷酸基，产生与投入分列',glucose=>{
    for(let t=0;t<=6;t++){
      const html=draw('glycolysis',{glucose},t)
      const a=glycolysisAt({glucose},t)
      expect(html.match(/data-carbon=/g)).toHaveLength(6*glucose)
      expect((html.match(/data-phosphate=/g)??[])).toHaveLength(a.phosphate)
      expect(html.match(/data-counter="ATP" data-count="\d+"/g)).toEqual([
        `data-counter="ATP" data-count="${a.used}"`,`data-counter="ATP" data-count="${a.made}"`,
      ])
      expect(html).toContain(`data-counter="NADH" data-count="${a.nadh}"`)
    }
  })
})

it.each([1,0])('循环入口 %i，整段只画两枚菱形，第一圈 CO₂ 的碳不带菱形',entry=>{
  for(let t=0;t<=7;t+=.25) {
    const html=draw('citriccycle',{entry},t)
    const ring=Number(t>=3)+Number(t>=4)
    expect(html.match(/data-carbon=/g)).toHaveLength(6+entry)
    expect(html.match(/data-carbon="marked"/g)).toHaveLength(2)
    expect(html).not.toContain('data-origin="acetyl" data-released')
    expect(html.match(/data-origin="oxaloacetate" data-released="true"/g)??[]).toHaveLength(ring)
    expect(html.match(/data-origin="pyruvate" data-released="true"/g)??[]).toHaveLength(entry&&t>=1?1:0)
    const coords=[...html.matchAll(/transform="translate\(([^)]+)\) scale\([^)]+\)" data-carbon=/g)].map(m=>m[1])
    expect(new Set(coords).size).toBe(6+entry)
    const points=coords.map(row=>row!.split(' ').map(Number))
    for(const [i,pt] of points.entries()){
      for(const other of points.slice(i+1)){
        expect(Math.hypot(pt[0]!-other[0]!,pt[1]!-other[1]!),`t=${t}${pt}/${other}`).toBeGreaterThan(20)
      }
    }
  }
})

it.each([0,1])('入口 %i，逐停点数电子、成水质子和移动到两侧的 H⁺',donor=>{
  const moved=donor===0?10:6
  for(const back of [0,1,4,6]){
    const p={donor,back}
    for(const [t,inFlight,chemical] of [[0,2,0],[2.25,2,0],[4,2,2],[5,2,2],[5.5,0,0],[8.5,0,0]] as const){
      const html=draw('respchain',p,t)
      expect(html.match(/data-electron=/g)??[]).toHaveLength(inFlight)
      expect(html.match(/data-chemical=/g)??[]).toHaveLength(chemical)
      expect(html.includes('data-flow="I"')).toBe(donor===0)
      expect(html).not.toContain('data-flow="II"')
      if(t>=5.5){
        const returned=t===5.5?0:back
        expect(html.match(/data-side="matrix"/g)??[]).toHaveLength(returned)
        expect(html.match(/data-side="ims"/g)??[]).toHaveLength(moved-returned)
        expect(html.match(/data-ion="H\+"/g)).toHaveLength(moved)
        expect(html).toContain(`data-synthase="${returned*45}"`)
        expect(html).toContain('data-acceptor="water"')
        expect(html.includes('data-flow="return"')).toBe(returned!==0)
      }
    }
  }
})

it.each([0,1])('c 环型号 %i，双轴同角度。紧密结合的 ATP 始终在池外',ring=>{
  const p={ring,turns:3}
  for(let k=0;k<=9;k++){
    const html=draw('atprotor',p,2*k)
    const n=ring?10:8
    expect(html.match(/data-c-subunit=/g)).toHaveLength(n)
    expect(html.match(new RegExp(`data-axis="${120*k}"`,'g'))).toHaveLength(2)
    expect(html.match(/data-pocket=/g)).toHaveLength(3)
    expect([0,1,2].map(i=>html.match(new RegExp(`data-pocket="${i}" data-state="([OLT])"`))?.[1])).toEqual(
      [['O','T','L'],['L','O','T'],['T','L','O']][k%3])
    expect(html.match(/data-ticket="ATP"/g)).toHaveLength(1)
    expect(html.match(/data-release=/g)??[]).toHaveLength(k)
    const pool=html.split('data-pool="through"')[1]!.split('data-pool="atp"')[0]!
    expect(pool.match(/data-ion="H\+"/g)??[]).toHaveLength(n*Math.floor(k/3))
  }
})
