import {renderToStaticMarkup} from 'react-dom/server'
import {describe,expect,it} from 'vitest'
import {View} from '../../src/client/lecture/chalk/signal.js'
import {engine,focusProduct} from '../../src/model/lecture/chalk/signal.js'
import {columns,products,solve} from '../../src/model/lecture/chalk/signal-solve.js'
import {indexAt} from '../../src/model/lecture/chalk/signal-network.js'
import type {Chalk,ChalkViewProps} from '../../src/model/lecture/chalk/types.js'

function scene(x:number[],h:number[],x0=0,h0=0,at=0):Chalk{
  return {id:'samples',type:'chalk',domain:'signal',at,focus:['y'],parts:[
    {id:'x',kind:'seq',start:x0,values:x},{id:'h',kind:'seq',start:h0,values:h},
    {id:'y',kind:'conv',inputs:['x','h']},
  ]}
}
const problem=scene([1,4,-2],[3,1],0,0,2)
const draw=(s:Chalk,props:Partial<ChalkViewProps>={})=>
  renderToStaticMarkup(<View scene={s} hidden={false} narrow zh {...props}/>)
const viewPairs={hidden:true,preview:'pairs'} as const
function focused(s:Chalk,k:number,j:number){
  const d=focusProduct(s,k,j)
  return {...s,at:d.at,focus:d.focus,parts:s.parts.map(p=>({...p,...d.set!.find(v=>v.id===p.id)}))}
}

describe('the written convolution follows x[k], including zero extension',()=>{
  it('shows a full worked alignment, with a real zero product and the same numerical answer',()=>{
    const t=solve(problem),p=t.byId.get('y')!
    expect(products(t,p,t.at).map(a=>a.term)).toEqual([4,-6])
    expect(columns(t,p).map(a=>[a.k,a.j,a.term,a.padded])).toEqual([[0,2,0,true],[1,1,4,false],[2,0,-6,false]])
    const html=draw(problem,{edit:()=>{}})
    expect(html).toContain('aria-label="h[2] = 0 · 超出范围，补零"')
    expect(html).not.toContain('data-chalk-id="h" data-sample="2"')
    expect(html).toContain('data-chalk-id="h" data-sample="1"')
    expect(html).toContain('x[0] × h[2] = 0')
    expect(html).toContain('x[1] × h[1] = 4')
    expect(html).toContain('x[2] × h[0] = -6')
    expect(html).toContain('y[2] = −2')
    expect(html).toContain('拖动下方竖线')
    expect(draw(JSON.parse(JSON.stringify(problem)) as Chalk,{edit:()=>{}})).toBe(html)
  })
  it('separates raw prediction, pair preview and revealed products, including accessible labels',()=>{
    const raw=draw(problem,{hidden:true})
    expect(raw).toContain('y[2] = ?')
    expect(raw).not.toMatch(/data-overlap|data-pair|data-padding|h\[2\] =|1×0|4×1|−2\)×3/)
    const pre=draw(problem,viewPairs)
    expect(pre.match(/data-pair="[^"]+"/g)).toEqual(['data-pair="0,2"','data-pair="1,1"','data-pair="2,0"'])
    expect(pre).toContain('补零')
    expect(pre).toContain('1×0')
    expect(pre).toContain('4×1')
    expect(pre).toContain('(−2)×3')
    expect(pre.match(/>\?<\/text>/g)).toHaveLength(3)
    expect(pre).toContain('y[2] = ?')
    expect(pre).not.toMatch(/x\[\d\] × h\[\d\] =|y\[2\] = [^?]|y · n =|−6|>-6</)
  })
  it('keeps native zeros editable and distinct from padding, with signed starts and moving endpoints',()=>{
    const s=scene([6,2,8,-7],[3,0],-2,1,1)
    const pre=draw(s,{...viewPairs,zh:false})
    expect(pre).toContain('h[2] = 0"')
    expect(pre).not.toContain('data-padding="2"')
    expect(pre).toContain('h[-1] = 0 · outside range, zero padded')
    expect(pre).toContain('data-padding="0" data-k="0"')
    const next=draw({...s,at:2},viewPairs)
    expect(next).toContain('data-padding="3" data-k="-2"')
    expect(next).not.toContain('data-padding="-1"')
    expect(next).toContain('data-pair="-1,2"')
  })
  it('lets a teacher focus a padded second input, without changing the source values',()=>{
    const s=focused(problem,0,2)
    expect(engine.check(s)).toEqual([])
    expect(draw(s,viewPairs)).toContain('data-pair="0,2" data-current-pair="true" data-padded="true"')
    expect(draw({...s,at:1})).not.toContain('data-current-pair')
    expect(engine.study(s,true).caption).toContain('h[2] 超出')
    expect(engine.study(s,true).facts.join(' ')).toContain('x[0] × h[2] = 0')
    expect(s.parts[1]!.values).toEqual([3,1])
    const reply=engine.plan({text:'y[2] 里 x[0] 和 h[2] 为什么配对？',previous:problem,id:'q',context:'卷积',zh:true})
    expect(reply?.why).toBeUndefined()
    expect(reply?.steps[0]?.do).toMatchObject({type:'revise',at:2,set:[{id:'y',column:[0,2]}]})
    expect(reply?.steps[0]?.say).toContain('补 0')
  })
  it('bounds each column by the original first input and this pair’s finite output',()=>{
    const wide={...problem,parts:[...problem.parts,{id:'clock',kind:'time',steps:20}]}
    for(const [k,j] of [[0,-1],[0,4],[-1,2],[3,-2],[.5,1.5],[0,Number.MAX_SAFE_INTEGER],[0,1e12],[0,NaN]] as const){
      expect(()=>focusProduct(wide,k,j)).toThrow()
      const raw={...wide,parts:wide.parts.map(p=>p.id==='y'?{...p,column:[k,j]}:p)}
      expect(engine.check(raw)).not.toEqual([])
    }
    expect(()=>focusProduct(problem,2,-2)).not.toThrow()
    expect(engine.plan({text:'y[1] 中 x[0] 和 h[2] 为什么相乘？',previous:problem,id:'q',context:'卷积',zh:true})?.steps).toEqual([])
  })
  it('preserves every original overlap and sum over different lengths, origins and output frames',()=>{
    for(let u=1;u<=6;u++)for(let v=1;v<=6;v++){
      const t=solve(scene(Array.from({length:u},(_,i)=>i-2),Array.from({length:v},(_,j)=>1-j),v-5,4-u))
      const p=t.byId.get('y')!
      for(let at=0;at<=t.end;at++){
        const list=columns(t,p,at)
        expect(list).toHaveLength(u)
        expect(list.every(a=>a.k+a.j===indexAt(t,at))).toBe(true)
        expect(list.filter(a=>!a.padded).map(({k,left,right,term})=>({k,left,right,term}))).toEqual(products(t,p,at))
        expect(list.reduce((sum,a)=>sum+a.term,0)).toBe(t.atWire('y',at))
      }
    }
  })
  it('keeps far-away signed indices finite, scrollable and available in the tutor facts',()=>{
    const long=scene(Array.from({length:80},(_,k)=>k-30),[30,12,0],-999999,999998)
    const s=focused(long,-999940,999940)
    const html=draw(s,viewPairs)
    expect(html).toContain('左右滑动')
    expect(html).toContain('data-pair="-999940,999940" data-current-pair="true"')
    expect(html).not.toMatch(/NaN|Infinity|undefined/)
    expect(engine.study(s,true).facts.join(' ')).toContain('x[-999940] × h[999940] = 0')
    const tail=engine.study({...long,at:81},true).facts.join(' ')
    expect(tail).toContain('x[-999920] × h[1000000] = 0')
    expect(tail).toContain('79 列补零')
  })
})
