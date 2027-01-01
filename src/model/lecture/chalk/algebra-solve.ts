import type {Chalk} from './types.js'
import {add,div,dot,eq,mul,neg,nonzero,one,sub,zero,type Q} from './algebra-q.js'
import {read,resolve,type Problem} from './algebra-read.js'
import {contradiction,walk,type Matrix,type Step,type Walk} from './algebra-rows.js'

export interface Result{
  kind:'rank'|'none'|'unique'|'infinite'
  rank:number;augmented:number;pivots:number[];free:number[]
  inconsistent:number;origin:Q[];directions:Q[][]
}
export interface TestRow{lhs:Q;rhs:Q;ok:boolean}
export function testValues(p:Problem,values:Q[]):TestRow[]{
  return p.original.map(row=>{
    const lhs=dot(row,values),rhs=row[p.n]!
    return {lhs,rhs,ok:eq(lhs,rhs)}
  })
}

/** Solve from the echelon rows. For dependent variables solve once with
 * all parameters zero and once for each free direction with a zero RHS. */
function result(p:Problem,work:Walk):Result{
  const {last}=work,pivots=work.pivots.filter(x=>x<p.n)
  const rank=pivots.length,inconsistent=last.findIndex(row=>contradiction(row,p.n))
  const free=Array.from({length:p.n},(_,i)=>i).filter(v=>!pivots.includes(v))
  const common={pivots,rank,free,inconsistent,augmented:rank+Number(inconsistent>=0)}
  if(!p.system||inconsistent>=0)return {...common,kind:p.system?'none':'rank',origin:[],directions:[]}
  function back(direction=-1){
    const v=p.names.map((_,j)=>j===direction?one:zero)
    for(let i=rank-1;i>=0;i--){
      const row=last[i]!,col=pivots[i]!,right=direction===-1?row[p.n]!:zero
      v[col]=div(sub(right,dot(row,v)),row[col]!)
    }
    if(!p.original.every(row=>eq(dot(row,v),direction===-1?row[p.n]!:zero)))
      throw Error('回代与原式不符 / solution failed substitution')
    return v
  }
  return {...common,kind:free.length?'infinite':'unique',origin:back(),directions:free.map(j=>back(j))}
}
export function instantiate(solution:Result,values:Q[]):Q[]{
  if(values.length!==solution.directions.length||!solution.origin.length)
    throw Error('请按自由变量的个数赋值 / assign one value per free variable')
  return solution.origin.map((c,j)=>values.reduce((s,q,i)=>add(s,mul(q,solution.directions[i]![j]!)),c))
}
export interface Lesson extends Problem,Walk{
  scene:Chalk;at:number;end:number;now:Matrix;step:Step|undefined
  solution:Result|undefined;finished:boolean;trialCheck:TestRow[]|undefined
  prediction:Quiz|undefined
}
export interface Quiz {value:Q;col:number;row:number;step:Step|undefined}
function quiz(p:Problem,work:Walk,at:number,solution:Result|undefined):Quiz|undefined{
  if(p.ask==='rank')return solution?{value:{n:BigInt(solution.rank),d:1n},col:-1,row:-1,step:undefined}:undefined
  const step=work.steps[Math.max(0,at-1)]
  if(!step)return
  const {op,after,before}=step,row=op.row
  const changed=(j:number)=>!eq(before[row]![j]!,after[row]![j]!)
  let col=p.system&&changed(p.n)?p.n:after[row]!.findIndex((v,j)=>changed(j)&&nonzero(v))
  if(col<0)col=after[row]!.findIndex((_,j)=>changed(j))
  if(col<0)return
  return {col,row,step,value:after[row]![col]!}
}
export function lesson(s:Chalk):Lesson{
  const scene=resolve(s),problem=read(scene)
  const {original,n,ops,mode,values}=problem
  const work=walk(original,n,ops,mode)
  const solution=mode==='manual'?undefined:result(problem,work)
  const end=work.steps.length+(solution?1:0),at=scene.at??end
  if(!Number.isInteger(at)||at<0||at>end)throw Error(`at 取 0–${end} / choose a frame within 0–${end}`)
  const finished=!!solution&&at===end
  const step=work.steps[at-1],now=step?.after??(finished?work.last:original)
  const trialCheck=values?testValues(problem,values):undefined
  const prediction=quiz(problem,work,at,solution)
  return {...problem,...work,at,end,scene,step,now,solution,finished,trialCheck,prediction}
}
export function factor(row:Q[],source:Q[],col:number){
  const pivot=source[col]!
  if(!nonzero(pivot))throw Error('用来消元的系数是 0。换一行，或改选别的列 / choose a nonzero pivot')
  const a=row[col]!
  if(!nonzero(a))throw Error('这个位置已经是 0 / the entry is already zero')
  return neg(div(a,pivot))
}
