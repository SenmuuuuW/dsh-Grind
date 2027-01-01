import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Drawing } from '../src/client/circuit/drawing.js'
import { QuestionFigure } from '../src/client/circuit/question.js'
import { AC_PATH, COMMON_EMITTER } from '../src/host/lecture/demo-guidance.js'
import { plainNames } from '../src/client/circuit/paper.js'
import { litLeads } from '../src/model/circuit/drawn.js'
import { checkDrawing, diagramFacts } from '../src/model/circuit/lesson.js'
import { layout } from '../src/model/circuit/plan.js'
import type { Circuit } from '../src/model/circuit/plan.js'
import { circuitProblems, questionCircuit, workFigureProblems } from '../src/model/circuit/quiz.js'
import { BoardCircuitSchema, CircuitSchema } from '../src/model/circuit/schema.js'
import { solveDC } from '../src/model/circuit/solve.js'

const check = (circuit: Circuit, trace?: string): string[] => checkDrawing({ type: 'schematic', id: 'ce', circuit, ...(trace ? { trace } : {}) })
const without = (id: string): Circuit => ({ ...COMMON_EMITTER, parts: COMMON_EMITTER.parts.filter((p) => p.id !== id) })

describe('只画接线的电路图', () => {
  it('给导师照抄的两张都能画，也都收得下', () => {
    for (const circuit of [COMMON_EMITTER, AC_PATH]) {
      expect(BoardCircuitSchema.safeParse(circuit).success).toBe(true)
      expect(check(circuit)).toEqual([])
    }
    expect(check(COMMON_EMITTER, 'C1-Q1-C2')).toEqual([])
  })
  it('不假装算得出读数，也不进小测的题库', () => {
    expect(solveDC(COMMON_EMITTER).ok).toBe(false)
    expect(diagramFacts(COMMON_EMITTER)).toMatch(/Q1 npn .*supply VCC=D1.*no values are computed/)
    expect(CircuitSchema.safeParse(COMMON_EMITTER).success).toBe(false)
  })
  it('线头悬空、三极管摆错、名字对不上，都说清哪里不对', () => {
    // 拿掉 C2，输出端就没接东西了
    expect(check(without('C2')).join()).toMatch(/nothing is connected at E2/)
    expect(check({ ...COMMON_EMITTER, ends: COMMON_EMITTER.ends!.filter(({ name }) => name !== 'vi') }).join()).toMatch(/Loose ends at A3/)
    const skew = COMMON_EMITTER.parts.map((p) => (p.id === 'Q1' ? { ...p, c: 'D5' } : p))
    expect(check({ ...COMMON_EMITTER, parts: skew }).join()).toMatch(/one empty row between them/)
    expect(check(COMMON_EMITTER, 'C9').join()).toMatch(/C9 is not in this drawing/)
  })
  it('穿过三极管身子的线退回去', () => {
    expect(check({ ...COMMON_EMITTER, wires: [...COMMON_EMITTER.wires!, 'C3-E3', 'E3-E4'] }).join()).toMatch(/inside|crosses|overlaps/)
  })
  it('图上名字的下标都放低，地和电源端画出来', () => {
    const html = renderToStaticMarkup(<Drawing circuit={COMMON_EMITTER} pins={[]} />)
    expect(html.match(/data-end="ground"/g)).toHaveLength(2)
    expect(html).toMatch(/V<tspan[^>]*>CC<\/tspan>|<tspan[^>]*>V<\/tspan><tspan[^>]*>CC<\/tspan>/)
    expect(html).not.toMatch(/textLength/)
  })
})

it('小测和课后题也能带放大电路的图：报了一堆元件值却没图的退回，图上印了答案的也退回',()=>{
  const question='某分压偏置共射级 $R_1=82\\,\\mathrm{k}\\Omega$、$R_2=18\\,\\mathrm{k}\\Omega$，集电极电阻 $R_C=2.2\\,\\mathrm{k}\\Omega$，$r_\\pi$ 是多少？'
  const q={question,options:['1.67 kΩ','6 kΩ'],answer:'1.67 kΩ'}
  expect(circuitProblems(q)).toHaveLength(1)
  expect(circuitProblems({...q,circuit:COMMON_EMITTER})).toEqual([])
  expect(circuitProblems({...q,circuit:{...COMMON_EMITTER,hide:'R1'}})).toEqual([])
  expect(circuitProblems({...q,circuit:{...COMMON_EMITTER,parts:COMMON_EMITTER.parts.map(p=>p.id==='Q1'?{...p,note:'rπ=1.67 kΩ'}:p)}}).join()).toContain('prints the answer')
  expect(circuitProblems({...q,question:'共射级的输出为什么和输入反相？'})).toEqual([])
  expect(workFigureProblems(question)).toHaveLength(1)
  expect(workFigureProblems(question,COMMON_EMITTER)).toEqual([])
  expect(questionCircuit({...COMMON_EMITTER,hide:'R1'})).not.toHaveProperty('hide')
  const html=renderToStaticMarkup(<QuestionFigure circuit={COMMON_EMITTER} answered />)
  expect(html).toContain('data-dc-mode="question"')
  expect(html).not.toContain('自己试试')
})

it('点亮一圈时，中间的导线也亮，收得拢；没走到的不亮',()=>{
  const bridge:Circuit={
    parts:[{id:'D1',kind:'diode',a:'A3',b:'A1'},{id:'D2',kind:'diode',a:'D3',b:'D1'},{id:'D3',kind:'diode',a:'A5',b:'A3'},{id:'D4',kind:'diode',a:'D5',b:'D3'},
      {id:'VIN',kind:'ac',a:'A3',b:'D3'},{id:'RL',kind:'resistor',a:'F1',b:'F5',note:'负载'}],
    wires:['A1-F1','A5-F5'],
  }
  const g=layout(bridge)
  if(!g.ok)throw new Error(g.issue[1])
  const on=(names:string[])=>[...litLeads(bridge,g.leads,names)].map(i=>g.leads[i]!.a+g.leads[i]!.b).sort()
  expect(on(['VIN','D1','RL','D4'])).toEqual(['A1D1','D1F1','D5F5'])
  expect(on(['VIN','D2','RL','D3'])).toEqual(['A5D5','D1F1','D5F5'])
  expect(on(['D1'])).toEqual([])
  const html=renderToStaticMarkup(<Drawing circuit={bridge} emphasis={['VIN','D1','RL','D4']} along />)
  expect(html.match(/data-lead="\d+" stroke="var\(--dc-warm\)"/g)).toHaveLength(3)
})

it('第二张、第三张图里给每样都添的编号不写出来，和式子里的名字对得上',()=>{
  const named=(...ids:string[])=>[...plainNames({parts:ids.map((id,i)=>({id,kind:'resistor',a:'A'+(i+1),b:'B'+(i+1)}))})].map(([a,b])=>a+'>'+b).join()
  expect(named('U3','Rf3','Rg3')).toBe('U3>U,Rf3>Rf,Rg3>Rg')
  expect(named('Rb1','Rb2','Rc')).toBe('')
  expect(named('Rb2','Re2','R1')).toBe('')
  expect(named('R3','R4')).toBe('')
})
