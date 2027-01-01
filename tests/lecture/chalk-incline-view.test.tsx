import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { View } from '../../src/client/lecture/chalk/incline.js'
import { tilt } from '../../src/client/lecture/chalk/incline-drawing.js'
import { engine } from '../../src/model/lecture/chalk/incline.js'
import { read } from '../../src/model/lecture/chalk/incline-model.js'
import { preview } from '../../src/model/lecture/chalk/incline-revise.js'
import type { Chalk, ChalkViewProps } from '../../src/model/lecture/chalk/types.js'

const base:Chalk={type:'chalk',domain:engine.domain,id:'ramp',guess:'能否停住？',at:70,parts:[
  {id:'incline',kind:'plane',tan:.75,g:10,mu:.25,static:.5},
  {id:'box',kind:'block',speed:8,m:2},
]}
const html=(scene:Chalk,props:Partial<ChalkViewProps>={})=>renderToStaticMarkup(createElement(View,{scene,zh:true,hidden:false,narrow:true,...props}))

describe('incline in a classroom card',()=>{
  it('does not leak the answer or future trace to the DOM or accessibility tree before guessing',()=>{
    const a=html(base,{hidden:true,edit:()=>undefined})
    const b=html({...base,at:240},{hidden:true})
    expect(a).toBe(b)
    expect(a).toContain('μs = 0.5')
    expect(a).not.toMatch(/回滑|滑回|上限|重力分量|保持静止|沿坡位移|受力|零速|2\.4142|slider|input|<details|<summary/)
    expect(engine.study(base,true).prediction?.choices).toHaveLength(3)
    expect(engine.study(base,true).prediction?.value).toBe(1)
    expect(html({...base,at:240},{guess:0})).toContain('你的预测')
  })
  it('switches the velocity and friction direction, with an explicit test for rest at the apex',()=>{
    const one=html(base)
    expect(one).toContain('4 N 朝下')
    expect(one).toContain('−8 m/s²')
    const zero=html({...base,at:120})
    expect(zero).toContain('v = 0 m/s')
    expect(zero).toContain('停住需要')
    expect(zero).toContain('静摩擦上限')
    expect(zero).not.toContain('滑动摩擦力')
    expect(zero).not.toContain('a = 0')
    const two=html({...base,at:167},{edit:()=>undefined})
    expect(two).toContain('4 N 朝上')
    expect(two).toContain('−4 m/s²')
    expect(two).toContain('aria-label="拖动斜面倾角"')
    expect(two).toContain('aria-label="沿坡速度与时间"')
    expect(two).toContain('data-chalk-id="box"')
    expect(two).toContain('data-chalk-id="incline"')
  })
  it('does not present a position or a clock in seconds for a normalized comparison',()=>{
    const s=preview(base,{drop:['box'],add:[{id:'box',kind:'block'}]})
    const page=html(s)
    expect(page).toContain('每千克受力')
    expect(page).toContain('2 N/kg')
    expect(page).not.toMatch(/t = |沿坡位移|质量 =|沿坡速度与时间/)
    expect(html(s,{zh:false})).toContain('Forces per kg')
  })
  it('updates an old ratio along with a moved angular handle and can reach the threshold',()=>{
    const s=preview(base,tilt(read(base),0))
    expect(read(s)).toMatchObject({angle:0,sin:0,tan:0,decision:'stay'})
    const next=preview(s,tilt(read(s),Math.atan(.5)*180/Math.PI))
    expect(read(next).decision).toBe('stay')
    expect(html({...next,at:240})).toContain('实际静摩擦力')
    const high=preview(next,tilt(read(next),89.9))
    expect(read(high).decision).toBe('slide')
    expect(html(high)).not.toMatch(/NaN|Infinity/)
    expect(html({...next,parts:[]})).toContain('role="alert"')
  })
})
