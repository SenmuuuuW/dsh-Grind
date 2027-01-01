import {describe,expect,it} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import type {Chalk,Part} from '../../src/model/lecture/chalk/types.js'
import {world,type Point} from '../../src/model/lecture/chalk/solid-space.js'
import {frameOf} from '../../src/model/lecture/chalk/solid-section.js'
import {View} from '../../src/client/lecture/chalk/solid.js'
import {emptyHit,ray,type Mode} from '../../src/client/lecture/chalk/solid-ray.js'
import {paint,fitWorld,initial} from '../../src/client/lecture/chalk/solid-paint.js'
import {top,front,left,rotate} from '../../src/client/lecture/labs/drafting-camera.js'

const board=(...parts:Part[]):Chalk=>({id:'C',domain:'solid',type:'chalk',parts})
const block={id:'A',kind:'box',w:24,d:20,h:12},bore={id:'B',kind:'hole',r:4,of:'A'}
const section={id:'S',kind:'slice',axis:'y',pos:0}
const cube=board({id:'A',kind:'cube',size:6},{id:'S',kind:'slice',normal:[1,1,1],pos:0})
function hit(s:Chalk,point:Point,eye:Point=top.eye,mode:Mode='body'){
  const h=emptyHit()
  ray(world(s),eye,mode)(...point,h)
  return h
}
describe('同一三维几何上旋转、拾取和剖切',()=>{
  it('深度决定遮挡。贯穿孔露出背景，盲孔看到有真实深度的孔底，另一侧仍然封闭',()=>{
    const a=board(block,bore),b=board(block,{...bore,depth:9})
    expect(hit(a,[0,0,0]).id).toBe(-1)
    expect(hit(b,[0,0,0])).toMatchObject({id:1,depth:-3,surface:'wall',nz:1})
    expect(hit(b,[0,0,0],[0,0,-1])).toMatchObject({id:0,depth:6})
    const sphere={id:'C',kind:'sphere',r:2,z:9}
    expect(hit(board(block,sphere),[0,0,0])).toMatchObject({id:1,depth:11})
    expect(hit(board(sphere,block),[0,0,0])).toMatchObject({id:0,depth:11})
    expect(hit(board(block,sphere),[0,0,0],[0,0,-1]).id).toBe(0)
  })
  it('正对剖面时中间没有材料。斜看仍能看见真正的后壁，不能把后壁涂成剖面',()=>{
    const shape=board(block,bore,section)
    const eye:Point=[0,1,0]
    expect(hit(shape,[0,0,0],eye)).toMatchObject({id:1,surface:'wall',depth:-4})
    expect(hit(shape,[0,0,0],eye,'face').id).toBe(-1)
    expect(hit(shape,[7,0,0],eye,'face').surface).toBe('cut')
    expect(hit(shape,[7,0,0],eye).surface).toBe('cut')
    expect(hit(shape,[7,0,0],front.eye).surface).toBe('outer')
  })
  it('真轴测的圆锥母线与斜剖立方体有可重算的深度',()=>{
    const cone=board({id:'T',kind:'cone',r:6,h:12})
    expect(hit(cone,[3,0,0]).depth).toBeCloseTo(0)
    expect(hit(cone,[0,0,0],left.eye).depth).toBeCloseTo(3)
    expect(hit(cone,[0,0,4],front.eye).depth).toBeCloseTo(1)
    const eye=frameOf(world(cube).plane!.eye).eye
    expect(hit(cube,[0,0,0],eye)).toMatchObject({surface:'cut',depth:0})
    expect(hit(cube,[0,0,0],eye,'view').depth).toBeCloseTo(Math.sqrt(27))
  })
  it('同一帧像素一致，换视角真实重算，猜之前展示完整实体而非被切掉一半的答案',()=>{
    const w=world(cube)
    function render(angle:number,hidden=false){
      const c=rotate(initial(w),angle,1,2),f=fitWorld(w,c,120,92)
      const pixels=new Uint8ClampedArray(120*92*4)
      paint(w,f,'body',[],pixels,120,92,false,false,hidden)
      return pixels
    }
    const a=render(0),rendered=render(0)
    expect(a.some(v=>v>0)).toBeTruthy()
    expect(a.every((v,i)=>v===rendered[i])).toBe(true)
    const b=render(25),c=render(0,true)
    expect(a.some((v,i)=>v!==b[i])).toBe(true)
    expect(a.some((v,i)=>v!==c[i])).toBe(true)
  })
  it('预测界面不显示截面、读数或改题控件。正视图同源，3 个方向保持第一角法顺序',()=>{
    const html=(scene:Chalk,hidden:boolean)=>renderToStaticMarkup(<View {...{scene,hidden}} zh narrow edit={()=>{}}/>)
    const before=html(cube,true),after=html(cube,false)
    expect(before).not.toContain('6 边形')
    expect(before).not.toContain('46.8')
    expect(before).not.toContain('aria-label="移动切面"')
    expect(after).toContain('6 边形')
    expect(after).toContain('46.8')
    expect(after).toContain('data-chalk-id="A"')
    expect(after).toContain('aria-label="移动切面"')
    const views=html(board(block,bore,{id:'V',kind:'views'}),false)
    expect(views.match(/<canvas/g)).toHaveLength(4)
    expect(views.indexOf('主视图')).toBeLessThan(views.indexOf('左视图'))
    expect(views.indexOf('左视图')).toBeLessThan(views.indexOf('俯视图'))
  })
})
