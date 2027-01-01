import {describe,it,expect} from 'vitest'
import {bus,writePlan,linesAt,writeAt,wireState} from '../../src/model/lecture/labs/sysarch-iic.js'
const p={address:80,target:80,data:165,accept:1,fast:0}

describe('iicwrite · open-drain single-byte write',()=>{
  it('encodes a 7-bit address MSB first and distinguishes the line level from the driver',()=>{
    const a=writePlan(p)
    expect(a.bits.map(b=>b.value).join('')).toBe('10100000'+'0'+'10100101'+'0')
    expect(writeAt(p,0)).toMatchObject({sda:1,scl:1,samples:0})
    expect(writeAt(p,6)).toMatchObject({sda:0,scl:1,samples:0})
    expect(writeAt(p,90)).toMatchObject({wire:'0xA0',samples:8,master:true,device:false,sda:0,scl:1})
    expect(writeAt(p,94)).toMatchObject({samples:8,master:false,device:true,sda:0,scl:0})
    expect(wireState(writeAt(p,94),true)).toBe('地址应答位')
    expect(writeAt(p,99.999)).toMatchObject({addrAck:'—',samples:8,device:true,sda:0,scl:1})
    expect(wireState(writeAt(p,100),true)).toBe('地址 ACK')
    expect(writeAt(p,100)).toMatchObject({addrAck:'ACK',samples:9,master:false,device:true,sda:0,scl:1})
    expect(writeAt(p,180)).toMatchObject({payload:'0xA5',samples:17,sda:1,scl:1})
    expect(writeAt(p,190)).toMatchObject({dataAck:'ACK',samples:18,accepted:1,master:false,device:true,sda:0})
    expect(writeAt(p,198)).toMatchObject({samples:18,sda:0,scl:1,master:true})
    expect(writeAt(p,204)).toMatchObject({samples:18,sda:1,scl:1})
  })
  it('stops at an address NACK, but clocks and rejects the data byte for a data NACK',()=>{
    const absent={...p,target:81},refuse={...p,accept:0}
    expect(writeAt(absent,100)).toMatchObject({addrAck:'NACK',samples:9,master:false,device:false,sda:1})
    expect(writeAt(absent,120)).toMatchObject({payload:'—',dataAck:'—',accepted:0,samples:9})
    expect(bus.moments(absent,bus.spec.duration(absent)).map(m=>m.key)).not.toContain('reply')
    expect(writeAt(refuse,190)).toMatchObject({payload:'0xA5',dataAck:'NACK',samples:18,accepted:0,sda:1})
    expect(writeAt({...p,fast:1},25)).toMatchObject({samples:9,addrAck:'ACK',time:25})
  })
  it('keeps data stable throughout high SCL except START and STOP and samples actual SDA',()=>{
    for(const address of [8,80,119])for(const target of [address,50])for(const data of [0,1,127,128,254,255])
    for(const accept of [0,1])for(const fast of [0,1]){
      const q={...p,address,target,data,accept,fast},a=writePlan(q)
      const edges:number[]=[]
      for(let k=1;k<=a.end;k++){
        const prev=linesAt(a,k-1),now=linesAt(a,k)
        if(now.scl&&prev.scl&&now.sda!==prev.sda)edges.push(k)
        if(now.master&&now.device||now.sda!==Number(!now.master&&!now.device))throw new Error('SDA ownership')
      }
      expect(edges).toEqual([6,a.stopAt])
      expect(a.bits.every(b=>b.value===linesAt(a,b.sample).sda&&linesAt(a,b.sample).scl===1)).toBe(true)
      expect(writeAt(q,a.end*a.unit).accepted).toBe(address===target?accept:0)
    }
  })
})
