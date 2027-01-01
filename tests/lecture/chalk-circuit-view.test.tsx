import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import {engine} from '../../src/model/lecture/chalk/circuit.js'
import {View} from '../../src/client/lecture/chalk/circuit.js'

const html=(scene:Chalk,hidden:boolean,guess?:number)=>renderToStaticMarkup(<View scene={scene} zh narrow
  hidden={hidden} guess={guess} predict={()=>undefined}/>)
it('预测运放输出时只出现题设、接线和学生标记，隐藏无障碍读数和限幅结论',()=>{
  const board=engine.plan({text:'预测同相放大器的输出，输入 3V，Rg=5kΩ，Rf=20kΩ，电源 ±12V',context:'',id:'test',zh:true})!.steps[0]!.do as Chalk
  const before=html(board,true,1.5),after=html(board,false,1.5)
  expect(before).toContain('role="slider"')
  expect(before).toContain('1.5 V')
  expect(before).not.toMatch(/2\.4 V|data-current|V\+ ≠|15 V|输出电压 \//)
  expect(after).toContain('V+ ≠ V−')
  expect(after).toContain('2.4 V')
  expect(after).toContain('data-current')
  expect(after).toContain('菱形')
})
it('共节点接线、一般网络、五支路电桥、RC 和电表都能回放所有命名元件',()=>{
  for(const text of ['基尔霍夫定律','电桥平衡','电流表和电压表','RC电路','V1(P,0)=5V, V2(Q,0)=2V, R1(P,Q)=3Ω, R2(Q,0)=6Ω']){
    const scene=engine.plan({text,context:'',id:'demo',zh:true})!.steps[0]!.do as Chalk
    const h=html(scene,false)
    for(const p of scene.parts)expect(h).toContain('data-chalk-id="'+p.id+'"')
    expect(h).not.toMatch(/NaN|undefined|Infinity/)
    expect(html(JSON.parse(JSON.stringify(scene)) as Chalk,false)).toEqual(h)
    expect(html(scene,true)).not.toMatch(/data-current|时间 \/ s|I [0-9.]+ A/)
  }
})
