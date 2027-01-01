import {describe,it,expect} from 'vitest'
import {bitAt,clockAt,clockTrace} from '../../src/model/lecture/labs/sysarch-clock.js'

const p={head:0,reference:15,dirty:8,request:0,write:0}

describe('clockpage · four fixed page frames',()=>{
  it('clears R without changing D, revisits A and saves it before overwriting the frame',()=>{
    const frames=clockTrace(p)
    expect(frames[2]).toMatchObject({event:'clear',r:7,d:8,resident:'ABCD',hand:0,seen:'A'})
    expect(frames.slice(-4)).toMatchObject([
      {event:'select',r:0,d:8,resident:'ABCD',hand:4,victim:'A',written:'',seen:'ABCDA'},
      {event:'save',r:0,d:0,resident:'ABCD',hand:4,written:'A'},
      {event:'load',r:0,d:0,resident:'EBCD',hand:5},
      {event:'retry',r:8,d:0,resident:'EBCD',hand:5},
    ])
    expect(clockAt(p,8.5).position).toBe(3.5)
    expect(clockAt(p,9).position).toBe(4)
  })
  it('chooses a clean B on the second check and handles a write hit without moving',()=>{
    const q={...p,reference:11}
    expect(clockTrace(q).at(-1)).toMatchObject({seen:'AB',victim:'B',written:'',r:7,d:8,hand:2,resident:'AECD'})
    expect(clockTrace({...q,write:1,request:3})).toMatchObject([{event:'start'},
      {event:'hit',at:2,seen:'',victim:'',written:'',r:11,d:10,hand:0,resident:'ABCD'}])
  })
  it('cross-checks all initial bit patterns, pointer positions, hit and miss requests and both access types',()=>{
    for(let head=0;head<4;head++)for(let reference=0;reference<=15;reference++)for(let dirty=0;dirty<=15;dirty++)
    for(let write=0;write<=1;write++)for(let request=0;request<=4;request++){
      const q={reference,dirty,head,request,write},frames=clockTrace(q),a=frames.at(-1)!
      const order=[0,1,2,3].map(i=>(head+i)%4)
      const i=request?request-1:order.find(j=>!(reference&bitAt(j)))??head
      const checks=request?0:reference===15?5:order.indexOf(i)+1
      const r=order.slice(0,Math.max(0,checks-1)).reduce((n,j)=>n&~bitAt(j),reference)|bitAt(i)
      const d=write?dirty|bitAt(i):request?dirty:dirty&~bitAt(i)
      if(a.r!==r||a.d!==d||a.seen.length!==checks||a.hand%4!==(request?head:(i+1)%4)||
        a.victim!==(request?'':'ABCD'[i])||!!a.written!==(!request&&!!(dirty&bitAt(i)))||a.page!==a.resident[i])
        throw new Error(JSON.stringify({q,frames}))
    }
  })
})
