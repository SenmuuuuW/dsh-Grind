/** 曲线绕轴转一整圈得到的实体。一条曲线转出实心的，两条曲线之间转出空心的。
 * 半径、截面和体积都从导师给的式子算，不收现成的数。 */
import {compileExpr} from '../expr.js'
import type {Part} from './types.js'

export const cells=256
export interface Revolved{
  from:number;to:number
  /** 沿轴走到 x，外半径和内半径。 */
  radii:(x:number)=>[number,number]
  /** 主曲线带正负号的高度，画曲线用。 */
  curves:((x:number)=>number)[]
  /** 等分点上半径的平方。光线求交每个像素要查几十次。 */
  outer:Float64Array;inner:Float64Array;hollow:boolean;max:number
}
const bare=(v:unknown)=>String(v).replace(/^\s*[a-z]\s*(?:\(\s*[a-z]\s*\))?\s*=/i,'').trim()
export const formulas=(p:Part):string[]=>[p.fn,p.inner].filter(v=>v!==undefined).map(bare)

export function revolved(p:Part):Revolved{
  const {from,to}=p
  if(typeof from!=='number'||typeof to!=='number'||!(to>from)||!Number.isFinite(to-from))
    throw Error('revolve 要给 from < to / give from < to along the axis')
  if(p.fn===undefined)throw Error('revolve 要给曲线 fn / give the curve as fn')
  const curves=formulas(p).map(compileExpr),f=curves[0]!,g=curves[1]
  const radii=(x:number):[number,number]=>{
    const a=f(x),b=g?.(x)??0
    // 两条曲线分在轴的两边时，转出来中间是实的
    return [Math.max(Math.abs(a),Math.abs(b)),a*b>0?Math.min(Math.abs(a),Math.abs(b)):0]
  }
  const outer=new Float64Array(cells+1),inner=new Float64Array(cells+1)
  let max=0,hollow=false
  for(let i=0;i<=cells;i++){
    const [r,q]=radii(from+(to-from)*i/cells)
    if(!Number.isFinite(r)||r>1e8)throw Error('曲线在这一段上要处处有有限的值 / the curve must be finite on this interval')
    outer[i]=r*r;inner[i]=q*q;max=Math.max(max,r);hollow||=q>1e-9
  }
  if(max<1e-9)throw Error('曲线贴着轴，转不出立体 / the curve lies on the axis')
  return {from,to,radii,curves,outer,inner,hollow,max}
}
/** 辛普森求和。曲线在端点有竖直切线（√x）时，被积的是半径的平方，仍然光滑。 */
function integral(f:(x:number)=>number,a:number,b:number,n=600){
  const h=(b-a)/n
  let sum=f(a)+f(b)
  for(let i=1;i<n;i++)sum+=(i%2?4:2)*f(a+i*h)
  return sum*h/3
}
const ring=(s:Revolved)=>(x:number)=>{const [r,q]=s.radii(x);return r*r-q*q}
/** 体积除以 π。 */
export const turnedVolume=(s:Revolved)=>integral(ring(s),s.from,s.to)
/** 过轴的截面：上下两半一样。 */
export const axialArea=(s:Revolved)=>2*integral(x=>{const [r,q]=s.radii(x);return r-q},s.from,s.to)
