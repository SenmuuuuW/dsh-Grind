// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {views} from '../../src/client/lecture/labs/limits.js'
import type {SceneProps} from '../../src/client/lecture/labs/paper.js'
import {inference,tailTest} from '../../src/model/lecture/labs/limits-stat.js'
import {setup} from './lab-examples.js'

const View=views.testtail!
function draw(changes:Record<string,number>={},options:Partial<SceneProps>={}){
  const box=document.createElement('div')
  box.innerHTML=renderToStaticMarkup(<svg><View name="testtail" uid="demo" p={setup('testtail',changes)} t={5} zh {...options}/></svg>)
  expect(box.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
  const spot=(key:string)=>box.querySelector(`[data-spot="${key}"]`)!
  return {box,spot,name:(key:string)=>spot(key)?.getAttribute('data-name')}
}

it('讲解先数单格再求和。两步圈住同一格，蓝括线提前指向整条右尾',()=>{
  expect(inference.testtail!.art).toEqual(['statistics/token'])
  for(const compact of [false,true]){
    const exact=draw({},{t:0,focus:'exact',compact})
    const tail=draw({},{t:0,focus:'prob',compact})
    expect(exact.name('event')).toBe('恰好 9 次')
    expect(tail.name('event')).toBe('至少 9 次')
    expect(exact.box.textContent).toContain('10种')
    expect(tail.box.textContent).toContain('1种')
    expect(exact.name('result')).toBe('0.9766%')
    expect(tail.name('result')).toBe('p ≈ 1.074%')
    expect(tail.spot('tail').outerHTML).toBe(exact.spot('tail').outerHTML)
    expect(tail.spot('exact').outerHTML).toBe(exact.spot('exact').outerHTML)
    expect(tail.box.querySelector('foreignObject')!.getAttribute('data-name')).toContain('\\frac{10+1}{1024}=\\frac{11}{1024}')
    expect(draw({hits:8,misses:2},{t:0,focus:'prob',compact}).box.querySelector('foreignObject')!.getAttribute('data-name')).toContain('45+10+1')
  }
})

it('只换 α 时临界线跨过恰好一格。p 值、观测点、尾部和两排概率不动',()=>{
  for(const compact of [false,true]){
    const strict=draw({alpha:.01},{compact}),base=draw({},{compact}),loose=draw({alpha:.1},{compact})
    const pos=(v:typeof base)=>Number(v.spot('critical').querySelector('path')!.getAttribute('d')!.split(' ')[0]!.slice(1))
    const pitch=Number(base.spot('bar0-1').querySelector('rect')!.getAttribute('x'))-Number(base.spot('bar0-0').querySelector('rect')!.getAttribute('x'))
    expect(pos(strict)-pos(base)).toBeCloseTo(pitch,10)
    expect(pos(base)-pos(loose)).toBeCloseTo(pitch,10)
    expect(strict.name('decision')).toContain('未拒绝')
    expect(base.name('region')).toContain('9 次')
    expect(loose.name('region')).toContain('8 次')
    for(const other of [strict,loose]){
      for(const key of ['exact','tail','result'])expect(other.spot(key).outerHTML).toBe(base.spot(key).outerHTML)
      for(const j of [0,1])for(let i=0;i<=10;i++){
        const key='bar'+j+'-'+i
        expect(other.spot(key).firstElementChild!.outerHTML).toBe(base.spot(key).firstElementChild!.outerHTML)
      }
    }
  }
})

it('分箱不把门槛两侧混为一谈。两排同尺，斜线部分的高度之和对应各自的错误率',()=>{
  for(const alpha of [.01,.05,.1,56/1024]){
    const changes={hits:58,misses:42,alternate:.6,alpha}
    const a=tailTest(setup('testtail',changes),2.5)
    const {box,name}=draw(changes,{t:2.5,zh:false,compact:true})
    const sum=(j:number,index:number)=>Array.from(box.querySelectorAll(`[data-spot^="bar${j}-"] rect:nth-child(${index})`))
      .reduce((s,c)=>s+Number(c.getAttribute('height')),0)
    expect(sum(0,1)).toBeCloseTo(sum(1,1),10)
    for(const j of [0,1])expect(sum(j,2)/sum(j,1)).toBeCloseTo(j?a.type2:a.type1,12)
    expect(name('false')).toBe(`Sim ${a.mistakes}/50`)
    expect(name('miss')).toBe(`Sim ${a.missed}/50`)
  }
})

it('零样本、空拒绝域、极小正数和确实为零分开处理',()=>{
  expect(draw({hits:0,misses:0}).box.textContent).toContain('没有数据')
  const empty=draw({nullRate:1})
  expect(empty.name('region')).toBe('无拒绝域')
  expect(empty.spot('critical')).toBeNull()
  expect(empty.name('two')).toBe('仍在原假设内')
  expect(draw({nullRate:0,alternate:1}).name('result')).toBe('p = 0%')
  expect(draw({hits:100,misses:0}).name('result')).toContain('7.889e-29%')
  const tiny=draw({hits:2000,misses:0,alternate:.999})
  expect(tiny.name('result')).toBe('p < 1e−298%')
  expect(tiny.name('two')).toContain('< 1e−298%')
  expect(draw({hits:2000,misses:0,alternate:1}).name('two')).toBe('漏掉 0%')
})

it('自己试可以在开头选次数并改门槛。等于 α 也拒绝，换了上界不再数等可能排法',()=>{
  const options={trying:true,t:0,compact:true}
  const at=draw({hits:8,misses:2,alpha:56/1024},options)
  expect(at.name('decision')).toBe('α = 5.469% · 拒绝 H₀')
  expect(at.name('region')).toContain('8 次')
  expect(at.box.textContent).toContain('45种')
  const changed=draw({nullRate:.7},options)
  expect(changed.box.textContent).not.toContain('种')
  expect(changed.name('result')).not.toBe('p ≈ 1.074%')
  expect(draw({hits:1,misses:1999}).name('result')).toBe('p > 99.99%')
})

it('开头改对照概率时提示播放后看下排。短尾逐个加柱顶数字，长尾用总数',()=>{
  const options={trying:true,t:0,compact:true}
  const small=draw({hits:8,misses:2,alternate:.37},options)
  expect(small.box.textContent).toContain('播放后看下排，正面概率 0.37')
  expect(small.box.querySelector('foreignObject')!.getAttribute('data-name')).toContain('45+10+1')
  const long=draw({hits:7,misses:3,alternate:1},{...options,zh:false})
  expect(long.box.textContent).toContain('Play to see the lower row at 1')
  expect(long.box.querySelector('foreignObject')!.getAttribute('data-name')).toContain('\\frac{176}{1024}')
  expect(draw({hits:10,misses:0},options).box.querySelector('foreignObject')!.getAttribute('data-name')).toBe('p=\\frac{1}{1024}')
})
