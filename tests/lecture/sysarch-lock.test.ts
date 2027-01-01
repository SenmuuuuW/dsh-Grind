import {describe,it,expect} from 'vitest'
import {lockAt,lockPlan} from '../../src/model/lecture/labs/sysarch-lock.js'

const p={critical:5,high:1,middle:2,work:4,inherit:0}

describe('prioritylock · preemptive single CPU',()=>{
  it('charges H only while blocked, splitting execution between the owner and the bystander',()=>{
    expect(lockAt(p,1)).toMatchObject({blocked:true,owner:'L',run:'L',left:{L:4},waited:0})
    expect(lockAt(p,2)).toMatchObject({run:'M',owner:'L',left:{L:3},waited:1,extra:0})
    expect(lockAt(p,4.75)).toMatchObject({run:'M',left:{L:3},waited:3.75,extra:2.75})
    expect(lockAt(p,6)).toMatchObject({run:'L',left:{L:3},extra:4})
    expect(lockAt(p,9)).toMatchObject({owner:'H',run:'H',blocked:false,waited:8,end:11})
    expect(lockAt(p,11)).toMatchObject({owner:null,run:null,waited:8})
  })
  it('borrows priority only during blocking and returns it at release',()=>{
    const q={...p,inherit:1}
    expect(lockAt(q,.999)).toMatchObject({run:'L',inherited:false})
    expect(lockAt(q,2)).toMatchObject({run:'L',owner:'L',inherited:true,left:{M:4}})
    expect(lockAt(q,5)).toMatchObject({run:'H',owner:'H',inherited:false,waited:4,extra:0,end:11})
    expect(lockAt(q,7)).toMatchObject({run:'M',owner:null})
  })
  it('orders simultaneous releases before arrivals and can idle between jobs',()=>{
    expect(lockAt({...p,critical:1,middle:1},1)).toMatchObject({run:'H',waited:0,wait:0})
    expect(lockAt({...p,critical:1,high:8,middle:9},4)).toMatchObject({run:null,blocked:false,owner:null})
    expect(lockAt({...p,high:3,middle:1,inherit:1},3)).toMatchObject({run:'L',inherited:true,wait:4,left:{M:2}})
    expect(lockAt({...p,middle:5},5)).toMatchObject({run:'H',wait:4,intrusion:0})
  })
  it('agrees with a remaining-work calculation over all 20,000 parameter sets',()=>{
    for(let critical=1;critical<=10;critical++)for(let high=1;high<=10;high++)
    for(let middle=1;middle<=10;middle++)for(let work=1;work<=10;work++)for(const inherit of [0,1]){
      const q={critical,high,middle,work,inherit}
      const doneM=Math.max(0,Math.min(work,high-middle))
      const leftL=Math.max(0,critical-(high-doneM))
      const extra=!inherit&&leftL>0&&middle<high+leftL?work-doneM:0
      const a=lockPlan(q)
      if(a.wait!==leftL+extra||a.take!==high+a.wait||a.intrusion!==extra||
        a.ticks.filter(t=>t.run).length!==critical+work+2||a.ticks.at(-1)!.owner!==null)
        throw new Error(JSON.stringify({q,leftL,extra,a}))
    }
  })
})
