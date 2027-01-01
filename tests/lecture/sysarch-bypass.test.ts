import {describe,expect,it} from 'vitest'
import {bypassAt,bypassPlan,bypassStage} from '../../src/model/lecture/labs/sysarch-bypass.js'

const p={first:7,second:12,imm:3,load:0,dest:0,forward:1}

describe('bypassmux · fixed instruction stream',()=>{
  it('keeps the ID snapshot, two competing writers and architectural x2 separate',()=>{
    expect(bypassAt(p,4)).toMatchObject({x1:0,x2:0,selected:null})
    expect(bypassAt(p,5)).toMatchObject({mem:{n:12},wb:{n:7},x1:7,latch:0,selected:'EX/MEM',operand:12,x2:0,sum:15})
    expect(bypassAt(p,6.9999)).toMatchObject({x1:12,latch:0,x2:0,probe:5})
    expect(bypassAt(p,7)).toMatchObject({x2:15,stalls:0})
    expect(bypassAt({...p,dest:1},5)).toMatchObject({selected:'MEM/WB',operand:7,sum:10})
  })

  it('never forwards the address or the stale older value for a pending load',()=>{
    const q={...p,load:1}
    expect(bypassAt(q,4)).toMatchObject({hold:true,stalls:0})
    expect(bypassAt(q,5)).toMatchObject({bubble:true,selected:null,operand:undefined,stalls:1,wb:{n:7},mem:{load:true}})
    expect(bypassAt(q,6)).toMatchObject({bubble:false,selected:'MEM/WB',operand:12,latch:7})
    expect(bypassAt({...q,dest:1},5)).toMatchObject({bubble:false,selected:'MEM/WB',operand:7,stalls:0})
  })

  it('matches sequential execution with and without bypass, including equal and negative values',()=>{
    for(const forward of [0,1])for(const dest of [0,1])for(const load of [0,1])for(const second of [-10,0,7,25]){
      const q={...p,forward,dest,load,second},plan=bypassPlan(q)
      const stalls=forward?(dest?0:load):(dest?1:2)
      expect(plan.end).toBe(7+stalls)
      expect(bypassAt(q,plan.end)).toMatchObject({x2:(dest?7:second)+3,stalls,selected:!forward?'ID/EX':dest||load?'MEM/WB':'EX/MEM'})
      expect(bypassStage(2,plan.ex-1,plan.ex)).toBe('ID')
      expect(bypassStage(2,plan.ex,plan.ex)).toBe('EX')
      expect(bypassStage(2,plan.end,plan.ex)).toBe('W')
    }
  })
})
