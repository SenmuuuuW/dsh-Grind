import {renderToStaticMarkup} from 'react-dom/server'
import {describe,expect,it} from 'vitest'
import {Position} from '../../src/client/lecture/labs/paper.js'
import {views} from '../../src/client/lecture/labs/signalguide.js'
import {models} from '../../src/model/lecture/labs/signalguide.js'
import {qualitative} from '../../src/model/lecture/labs/signalguide-guide.js'
import {examples} from '../../tools/lessons/labs/signalguide.js'

const name='signalguide'
function guide(mode:number,t:number,zh=true,compact=false){
  const Scene=views.signalguide
  return renderToStaticMarkup(<svg><Scene uid="s" name={name} p={{mode}} t={t} zh={zh} compact={compact}/></svg>)
}
describe('八种定性图只给接法与机理',()=>{
  it('只接受模式，单独首屏有图，不填元件参数或预测数值',()=>{
    const g=models.signalguide
    expect(g.spec.controls.map(c=>c.key)).toEqual(['mode'])
    expect(g.spec.controls[0]!.choices).toHaveLength(8)
    expect(g.study.forecast).toBeUndefined()
    for(let mode=0;mode<=7;mode++)for(const zh of [true,false])for(const compact of [true,false]){
      for(const t of [1,3,5]){
        const frame=guide(mode,t,zh,compact)
        expect(frame).toContain(zh?'示意':'Schematic')
        expect(frame).toContain('data-wiring')
        expect(frame).not.toMatch(/NaN|Infinity|undefined|\d\s*(kΩ|V\b|mA|Hz)/)
        const read=g.spec.sample({mode},t,zh)
        expect(read.metrics.every(m=>typeof m.value==='string')).toBe(true)
      }
    }
  })
  it('检查两种接法的正负端，反馈总回到相减端，扰动方向可反转',()=>{
    expect(guide(2,1)).toContain('data-source="via-rin-to-minus"')
    expect(guide(2,1)).toContain('data-plus="ground"')
    expect(guide(2,1)).toContain('data-current="to-output"')
    expect(guide(4,1)).toContain('data-plus="source"')
    expect(guide(4,1)).toContain('data-current="from-output"')
    for(const mode of [2,3,4])expect(guide(mode,5)).toContain('data-feedback="minus"')
    expect(guide(3,1)).toContain('data-sum="minus"')
    expect(qualitative(3,1,true).route).toContain('e ↓')
    expect(qualitative(3,5,false).route).toContain('e ↑')
  })
  it('跟随器直连负端，单位增益。两种比例放大的定性传输线方向相反',()=>{
    for(const t of [1,3,5])for(const compact of [false,true]){
      const wire=guide(6,t,true,compact)
      expect(wire).toContain('data-wiring="follower"')
      expect(wire).toContain('data-plus="source"')
      expect(wire).toContain('data-feedback="minus" data-return="wire"')
      expect(wire).not.toMatch(/data-current=|Rin|Rf|Rg|虚地|data-plus="ground"/)
      expect(wire).toContain('uₒ = uᵢ')
      expect(wire).toContain('data-unity="true"')
      for(const mode of [2,4,6]){
        const html=guide(mode,t,true,compact)
        const line=html.match(/data-linear="" d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/)!
        expect(Number(line[3])).toBeGreaterThan(Number(line[1]))
        // The SVG coordinate system points down.
        expect(Math.sign(Number(line[4])-Number(line[2]))).toBe(mode===2?1:-1)
        expect(html.includes('data-return="rf"')).toBe(mode!==6)
      }
    }
  })
  it('理想二极管正向只沿纵轴，反向只沿横轴，原点无电流，两段均无漏电',()=>{
    for(const t of [1,3,5])for(const compact of [false,true]){
      const html=guide(7,t,true,compact)
      expect(html).toContain('data-curve="ideal-diode"')
      expect(html).not.toMatch(/leakage|漏电|击穿|0\.7 V/)
      expect(html).toMatch(/data-branch="blocking" d="M[\d.]+ [\d.]+H[\d.]+"/)
      expect(html).toMatch(/data-branch="conducting" d="M[\d.]+ [\d.]+V[\d.]+"/)
      expect(html.includes('data-current="forward"')).toBe(t===1)
      expect(html.includes('data-current="none"')).toBe(t!==1)
      expect(qualitative(7,t,true).result).toBe(t===1?'uD = 0, iD > 0':t===3?'uD = 0, iD = 0':'uD < 0, iD = 0')
    }
  })
  it('反向漏电、理想半波截止、桥式换对和负载方向分开',()=>{
    expect(guide(0,5)).toContain('data-current="leakage"')
    expect(guide(1,5)).toContain('data-current="none"')
    expect(guide(1,1)).toContain('data-path="anode-to-cathode"')
    for(const [time,legs] of [[1,['1','2']],[3,[]],[5,['3','4']]] as const){
      const svg=guide(5,time)
      expect([...svg.matchAll(/data-leg="(\d)" data-live="true"/g)].map(m=>m[1])).toEqual(legs)
      expect(svg.includes('data-load="down"')).toBe(legs.length>0)
    }
  })
})

describe('定量课堂的题设和预测',()=>{
  for(const key of ['halfrect','invamp'] as const)it(key+' 预测前保留题设，游标、箭头和答案不提前透露结果',()=>{
    const g=models[key],Scene=views[key],q=g.study.forecast!,p=examples[key]!.p!
    const axis={...q.scale(p),unit:q.unit},end=g.spec.duration(p)
    const at=g.moments(p,end).find(m=>m.key===g.spec.predictAt)!.t
    for(const zh of [true,false])for(const compact of [true,false]){
      const draw=(phase:'place'|'done',t:number)=>renderToStaticMarkup(<svg>
        <Position.Provider value={{phase,axis,label:q.en,timed:false,describe:String,set:()=>{}}}>
          <Scene uid="s" name={key} t={t} compact={compact} zh={zh} p={p}/>
        </Position.Provider></svg>)
      const before=draw('place',0),after=draw('done',at)
      expect(before).toBe(draw('place',end))
      expect(before).toContain('data-guess-axis')
      expect(before).not.toMatch(/data-answer|data-path="anode-to-cathode"|data-current="to-output"|data-current="from-output"/)
      expect(after).toContain('data-answer')
      expect(before+after).not.toMatch(/NaN|Infinity|undefined/)
    }
  })
})

describe('反相放大器的非对称传输线',()=>{
  const Scene=views.invamp,forecast=models.invamp.study.forecast!
  const p={vin:1,rin:1,rf:5,limit:3,neg:2}
  function draw(q:Record<string,number>,compact:boolean,zh:boolean,phase?:'choose'|'place'|'done'){
    const axis={...forecast.scale(q),unit:forecast.unit}
    const value=phase?{phase,axis,label:forecast.en,timed:false,describe:String,set:()=>{}}:null
    return renderToStaticMarkup(<svg><Position.Provider value={value}>
      <Scene uid="amp" name="invamp" p={q} t={6} zh={zh} compact={compact}/>
    </Position.Provider></svg>)
  }
  it('只在揭晓后显示剪平段、反相端电位和工作点，底图不靠颜色泄露状态',()=>{
    for(const compact of [true,false])for(const zh of [true,false]){
      for(const phase of ['choose','place'] as const){
        const html=draw(p,compact,zh,phase)
        expect(html).toContain('−2 V ≤ Vo ≤ +3 V')
        expect(html).toContain('data-source="via-rin-to-minus"')
        expect(html).toContain('Vo = ?')
        expect(html).not.toMatch(/data-answer|data-current|data-knee|lab-warm|−0\.6|\+0\.4|−5 V|0\.5 mA/)
      }
      const html=draw(p,compact,zh,'done')
      expect(html).toContain('Vo = −2 V')
      expect(html).toContain('V− = 0.5 V')
      expect(html).toContain(zh?'下限幅':'Lower clip')
      for(const tick of ['−0.6','+0.4','+3','−2','+1'])expect(html).toContain('>'+tick+'</text>')
      expect(html).not.toMatch(/NaN|Infinity|undefined/)
      const invalid=draw({...p,limit:0},compact,zh)
      expect(invalid).toContain('data-incomplete="upper"')
      expect(invalid).not.toMatch(/data-answer|data-transfer|Unlimited|不限幅/)
      for(const limit of [0,5]){
        const old={vin:2,rin:1,rf:5,limit}
        expect(draw(old,compact,zh)).toBe(draw({...old,neg:0},compact,zh))
      }
    }
  })
  it('两侧红线分处左上、右下，输入轴上的点与实际输出对齐，拐点与斜线相接',()=>{
    for(const compact of [true,false])for(const vin of [-1,1]){
      const html=draw({...p,vin},compact,true)
      const flat=[...html.matchAll(/<path d="M([\d.]+) ([\d.]+)H([\d.]+)" fill="none" stroke="var\(--lab-warm\)"/g)]
      expect(flat).toHaveLength(2)
      const [x1,y1,l]=flat[0]!.slice(1).map(Number) as [number,number,number]
      const [x2,y2,r]=flat[1]!.slice(1).map(Number) as [number,number,number]
      const mid=(l+r)/2
      expect(l<x1&&x1<mid&&mid<x2&&x2<r).toBe(true)
      expect((mid-x1)/(x2-mid)).toBeCloseTo(.6/.4,10)
      const straight=html.match(/data-spot="linear"[^>]*><path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/)!
      const ends=[x1,y1,x2,y2]
      ends.forEach((v,j)=>expect(+straight[j+1]!).toBeCloseTo(v,10))
      const pin=(id:string)=>html.split('data-spot="'+id+'"')[1]!.match(/<circle cx="([\d.]+)" cy="([\d.]+)"/)!.slice(1).map(Number) as [number,number]
      const [input,zero]=pin('vin'),[x,y]=pin('op')
      expect(y1<zero&&zero<y2).toBe(true)
      expect((zero-y1)/(y2-zero)).toBeCloseTo(3/2,10)
      expect(x).toBe(input)
      expect((input-mid)/(x2-mid)).toBeCloseTo(vin/.4,10)
      expect(y).toBe(vin>0?y2:y1)
    }
  })
})
