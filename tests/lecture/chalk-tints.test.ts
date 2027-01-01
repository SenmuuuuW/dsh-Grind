/** 几何图的颜色：不止一个圆、直线或多边形时分得开，作图的弧退到后面。 */
import { describe, expect, it } from 'vitest'
import { tints } from '../../src/client/lecture/chalk/math-tints.js'
import { geometryFor } from '../../src/model/lecture/chalk/math-geometry.js'
import type { Part } from '../../src/model/lecture/chalk/types.js'

const point=(id:string,x:number,y:number):Part=>({id,kind:'point',x,y})
const circle=(id:string,center:string,r:number):Part=>({id,kind:'circle',center,r})
const looks=(parts:Part[])=>tints(geometryFor({type:'chalk',domain:'math',id:'g',parts},true))
const pens=(parts:Part[])=>{const {of}=looks(parts);return (...ids:string[])=>ids.map(id=>of.get(id)!.c+(of.get(id)!.dash??''))}
const uv:Part={id:'uv',kind:'line',from:'U',to:'V'}
// 群友截图那张：过 P 作圆 O 的切线
const tangent=[point('O',0,0),point('P',8,0),circle('c','O',3),{id:'OP',kind:'segment',from:'O',to:'P'},circle('a','O',5),circle('b','P',5),point('U',4,3),point('V',4,-3),uv,
  {id:'M',kind:'mid',from:'O',to:'P'},{id:'m',kind:'circle',center:'M',through:'O'}] as Part[]

describe('几何图的颜色',()=>{
  it('过圆外一点作切线：主圆、中垂线、辅助圆三种颜色，两段弧是灰虚线，虚线半径不叠在 OP 上',()=>{
    const {of,many,arcPoints}=looks(tangent)
    expect(new Set(['c','uv','m'].map(id=>of.get(id)!.c)).size).toBe(3)
    for(const id of ['a','b'])expect(of.get(id)).toMatchObject({arc:true,fill:false,radius:false})
    expect([...of.values()].filter(t=>t.fill||t.radius)).toEqual([of.get('c')])
    expect(of.get('c')!.radius).toBe(false)
    expect(many).toBe(true)
    expect([...arcPoints]).toEqual(['U','V'])
    // 导师把交点取过整，也认得出是弧
    const rough=tangent.map(p=>p.id==='a'||p.id==='b'?{...p,r:4.8}:p.id==='U'?{...p,y:2.65}:p.id==='V'?{...p,y:-2.65}:p)
    expect(looks(rough).of.get('a')!.arc).toBe(true)
  })
  it('题目给的两个等圆和公共弦所在直线，不当成作图的弧',()=>{
    const {of}=looks([point('O',-4,0),point('P',4,0),circle('a','O',5),circle('b','P',5),point('U',0,3),point('V',0,-3),uv])
    expect([...of.values()].some(t=>t.arc)).toBe(false)
    expect(new Set([...of.values()].map(t=>t.c)).size).toBe(3)
    expect([of.get('a')!.fill,of.get('b')!.fill]).toEqual([false,false])
  })
  it('只有一个圆，和原来一样；后面再添，前面的不变色',()=>{
    const one=[point('O',0,0),circle('c','O',2)]
    expect(looks(one)).toMatchObject({many:false})
    expect(looks(one).of.get('c')).toMatchObject({fill:true,radius:true})
    expect(pens([...one,circle('d','O',4)])('c')).toEqual(pens(one)('c'))
  })
  it('弦图里四个一样的三角形同色，中间的正方形另一种；三种颜色用完，再加虚线分',()=>{
    const four=[[0,0,4,0,4,3],[7,0,7,4,4,4],[7,7,3,7,3,4],[0,7,0,3,3,3]].flatMap(([a,b,c,d,e,f],i)=>[point('A'+i,a!,b!),point('B'+i,c!,d!),point('C'+i,e!,f!),{id:'t'+i,kind:'polygon',points:['A'+i,'B'+i,'C'+i]} as Part])
    const pen=pens([...four,circle('c','A0',2)])
    expect(new Set(pen('t0','t1','t2','t3')).size).toBe(1)
    expect(pen('c')).not.toEqual(pen('t0'))
    const rings=[1,2,3,4,5].map(r=>circle('r'+r,'O',r))
    expect(new Set(pens([point('O',0,0),...rings])(...rings.map(r=>r.id))).size).toBe(5)
  })
})
