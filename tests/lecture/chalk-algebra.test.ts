import {describe,expect,it} from 'vitest'
import type {Chalk,Inquiry,Part} from '../../src/model/lecture/chalk/types.js'
import {engine,conflict} from '../../src/model/lecture/chalk/algebra.js'
import {factor,instantiate,lesson,testValues} from '../../src/model/lecture/chalk/algebra-solve.js'
import {apply,inverse} from '../../src/model/lecture/chalk/algebra-rows.js'
import {action,branch,preview,update} from '../../src/model/lecture/chalk/algebra-edit.js'
import {calculation,resultText} from '../../src/model/lecture/chalk/algebra-format.js'
import {num,repr} from '../../src/model/lecture/chalk/algebra-q.js'

function scene(parts:Part[],at=0):Chalk{return {type:'chalk',domain:'algebra',parts,at,id:'work'}}
function question(text:string,previous?:Chalk,context=''):Inquiry{
  return {id:'new',zh:/[\u4e00-\u9fff]/.test(text),text,context,previous}
}
function build(q:Inquiry){
  const p=engine.plan(q)
  expect(p?.steps.length,q.text+' '+p?.why).toBeGreaterThan(0)
  expect(p!.steps.length).toBeLessThanOrEqual(5)
  let now=q.previous
  const history:Chalk[]=[]
  for(const step of p!.steps){
    now=step.do.type==='chalk'?step.do:preview(now!,step.do)
    expect(engine.check(now),q.text).toEqual([])
    expect(conflict(q,now),q.text).toBeUndefined()
    expect(JSON.parse(JSON.stringify(now))).toMatchObject({type:'chalk'})
    history.push(now)
  }
  return history
}
const first=(text:string)=>build(question(text))[0]!
const last=(text:string,prev?:Chalk)=>build(question(text,prev)).at(-1)!
const prompt='高斯消元：2x+y+z=5、4x−6y=−2、−2x+7y+2z=9'
const numbers=(s:Chalk)=>lesson(s).now.map(row=>row.map(repr))
const matrix=(rows:number[][])=>scene(rows.map((a,i)=>({id:'a'+i,kind:'row',a})))

describe('exact rows and readings',()=>{
  it('really removes 4x first, keeps the RHS and gets the original solution only at the end',()=>{
    const history=build(question(prompt))
    const one=lesson(history[0]!),final=lesson(history.at(-1)!)
    expect(one.at).toBe(1)
    expect(one.step!.op).toMatchObject({col:0,row:1,from:0,kind:'add',k:num(-2)})
    expect(one.now[1]!.map(repr)).toEqual(['0','-8','-2','-12'])
    expect(calculation(one.step!,3)).toBe('−2 − 2 × 5 = −12')
    expect(one.step!.before[1]!.map(repr)).toEqual(['4','-6','0','-2'])
    const info=engine.study(history[0]!,true)
    expect(info.caption).toContain('主元')
    expect(info.facts.join('')).not.toContain('x = 1')
    expect(final.solution?.origin.map(repr)).toEqual(['1','1','2'])
    expect(final.echelonAt).toBe(3)
    expect(final.steps[2]!.after[2]!.map(repr)).toEqual(['0','0','1','2'])
    expect(final.finished).toBe(true)
    for(const step of final.steps)expect(apply(step.after,inverse(step.op))).toEqual(step.before)
    for(let at=0;at<=final.end;at++){
      const frame={...final.scene,at}
      expect(lesson(JSON.parse(JSON.stringify(frame))).now).toEqual(lesson(frame).now)
    }
  })
  it('uses exact rationals, including decimals, cancelling coefficients and terms on both sides',()=>{
    const l=lesson(last('解线性方程组 0.5x + y = 8, x/3−(2y−1) = 2x + 1/7'))
    expect(l.solution!.origin.map(repr)).toEqual(['-159/7','271/14'])
    expect(l.moved).toBe(true)
    expect(lesson(last(String.raw`解方程组 \frac{x+y}{2}=3, x-y=4`)).solution!.origin.map(repr)).toEqual(['5','1'])
    const near=lesson(last('x+y=2, x+1.000000000000000001y = 2.000000000000000001'))
    expect(near.solution!.origin.map(repr)).toEqual(['1','1'])
    const collapsed=lesson(last('线性方程组 x−x=0, y=2'))
    expect(collapsed.solution).toMatchObject({free:[0],kind:'infinite'})
    expect(resultText(collapsed,1)).toBe('y = 2')
  })
  it('moves a valid pivot into a zero slot and handles rectangular matrices and leading zero columns',()=>{
    const m=lesson(first('线性方程组 0x+2y=4，3x+y=5'))
    expect(m.step!.op.kind).toBe('swap')
    expect(m.now[0]!.map(repr)).toEqual(['3','1','5'])
    expect(m.solution!.origin.map(repr)).toEqual(['1','2'])
    const rank=lesson(last('求秩 [[0,0,0,0],[0,1,2,3],[0,2,4,6]]'))
    expect(rank.solution).toMatchObject({kind:'rank',rank:1,pivots:[1]})
    expect(lesson(matrix([[0,0],[0,0]])).solution!.rank).toBe(0)
    const reduced=lesson(last('rref of [[0,2,4],[1,-2,3]]'))
    expect(reduced.last.map(r=>r.map(repr))).toEqual([['1','0','7'],['0','1','2']])
  })
  it('distinguishes a free variable from a contradiction and checks against the original equations',()=>{
    const family=last('线性方程组 x+2y−z=7,2x+4y−2z=14')
    const l=lesson(family),s=l.solution!
    expect(s).toMatchObject({kind:'infinite',rank:1,augmented:1,free:[1,2]})
    expect(resultText(l,0)).toBe('x = 7−2y+z')
    for(const coefficients of [['0','0'],['1/3','7'],['-8','2/5']]){
      const candidate=instantiate(s,coefficients.map(num))
      expect(testValues(l,candidate).every(v=>v.ok)).toBe(true)
    }
    const impossible=last('把第二行的右边改成 15',family)
    expect(lesson(impossible).solution).toMatchObject({kind:'none',rank:1,augmented:2})
    expect(lesson(impossible).now[1]!.map(repr)).toEqual(['0','0','0','1'])
    const trial=lesson(last('验算 (7,0,0)',impossible))
    expect(trial.trialCheck!.map(v=>v.ok)).toEqual([true,false])
    expect(engine.study(trial.scene,true).caption).toContain('第 2 行')
    expect(lesson(family).solution!.kind).toBe('infinite')
  })
  it('keeps a deterministic pivot profile and inverse for several different shapes',()=>{
    for(const [rows,cols] of [[2,3],[4,3],[3,3],[6,6],[5,6],[6,2]] as const){
      const solution=Array.from({length:cols},(_,i)=>i-2)
      const data=Array.from({length:rows},(_,i)=>Array.from({length:cols},(_,j)=>(7*(i+1)*(j+1)+3*j)%11-5))
      const m=lesson(scene(data.map((a,i)=>({id:'r'+i,kind:'row',a,b:a.reduce((s,c,j)=>s+c*solution[j]!,0)}))))
      expect(m.solution!.kind).not.toBe('none')
      expect(testValues(m,solution.map(num)).every(row=>row.ok)).toBe(true)
      expect(m.pivots.every((v,j)=>!j||m.pivots[j-1]!<v)).toBe(true)
      for(const step of m.steps)expect(apply(step.after,inverse(step.op))).toEqual(step.before)
      for(const [i,col] of m.pivots.entries()){
        expect(m.last.map(row=>repr(row[col]!))).toEqual(m.last.map((_,k)=>k===i?'1':'0'))
      }
    }
  })
})

describe('editing and classroom handoffs',()=>{
  it('branches from the displayed frame and recomputes the rest, including a reversal',()=>{
    const base=first(prompt),three={...base,at:3}
    const l=lesson(three),swap=action(l,'swap',1,2,0)
    const after=preview(three,swap),next=lesson(after)
    expect(next.at).toBe(4)
    expect(next.ops).toHaveLength(4)
    expect(next.now[1]).toEqual(l.now[2])
    expect(next.now[2]).toEqual(l.now[1])
    const undone=preview(after,branch(next,inverse(next.step!.op)))
    expect(lesson(undone).now).toEqual(l.now)
    expect(lesson(undone).solution!.origin).toEqual(l.solution!.origin)
    const rewind={...undone,at:1}
    const manual=last('第三行乘以 1/3',rewind)
    expect(lesson(manual).ops).toHaveLength(2)
    expect(lesson(manual).now[2]!.map(repr)).toEqual(['-2/3','7/3','2/3','3'])
    expect(lesson(three).ops).toHaveLength(0)
  })
  it('rechecks solution sets when an equation is replaced, removed or added, and explains an unchanged picture',()=>{
    const start=last('高斯消元 x+y=3,2x+2y=6')
    expect(lesson(start).solution!.kind).toBe('infinite')
    const bad=last('把第二个方程换成 2x+2y=7',start)
    expect(lesson(bad).solution!.kind).toBe('none')
    const single=last('去掉第二条等式',bad)
    expect(lesson(single).solution!.kind).toBe('infinite')
    const full=last('再加一条方程 x-y=1',single)
    expect(lesson(full).solution!.origin.map(repr)).toEqual(['2','1'])
    const shown=first(prompt)
    const why=engine.plan(question('为什么等号右边也要变？',shown))!.steps[0]!
    expect(why.do).toMatchObject({type:'revise',target:shown.id,at:1})
    expect(why.say).toContain('−2 − 2 × 5 = −12')
  })
  it('allows exact changes to the original inputs and keeps shared variables bound',()=>{
    const s:Chalk={...scene([{id:'A',kind:'row',a:['$u','1'],b:2},{id:'B',kind:'row',a:[1,1],b:'$u'}]),
      vars:[{name:'u',value:2,min:0,max:3,step:1}]}
    const edited=preview(s,update(lesson(s),s,1,2,num('3.25')))
    expect(edited.vars?.[0]).toMatchObject({value:3.25,max:3.25})
    expect(lesson(edited).original.map(row=>row.map(repr))).toEqual([['13/4','1','2'],['1','1','13/4']])
    expect(edited.parts[1]!.b).toBe('$u')
    expect(s.vars![0]!.value).toBe(2)
    const equation=last('x+y=3,x-y=1')
    const change=last('把第一行 x 的系数改为 2',equation)
    expect(lesson(change).solution!.origin.map(repr)).toEqual(['4/3','1/3'])
    const zeroed=last('把第二行 y 的系数改为0',last('把第一行 y 的系数改为0',equation))
    expect(lesson(zeroed).names).toEqual(['x','y'])
    expect(lesson(zeroed).solution!.kind).toBe('none')
  })
  it('reads new bilingual row operations without losing the preceding system',()=>{
    const start={...first(prompt),at:0}
    for(const s of ['第二行减去第一行的2倍','R2←R2-2R1','用第一行消去第二行的 x','subtract 2 times row 1 from row 2']){
      expect(numbers(last(s,start))[1]).toEqual(['0','-8','-2','-12'])
    }
    expect(numbers(last('R3=R3+1/3R1',start))[2]).toEqual(['-4/3','22/3','7/3','32/3'])
    expect(numbers(last('swap rows 1 and 3',start))[0]).toEqual(['-2','7','2','9'])
    expect(numbers(last('把第一行的2倍加到第二行',start))[1]).toEqual(['8','-4','2','8'])
    expect(numbers(last('第2行除以2',start))[1]).toEqual(['2','-3','0','-1'])
    expect(numbers(last('set row 2 rhs to 11',start))[1]![3]).toBe('11')
    expect(lesson(last('验算 x=1, y=1, z=2',start)).trialCheck!.every(x=>x.ok)).toBe(true)
    expect(numbers(last('逆操作',last('下一步',start)))).toEqual(numbers(start))
    expect(engine.plan(question('把第 2 行乘 0',start))?.why).toContain('0')
  })
  it('honours an explicit list of manual operations and never performs a hidden automatic step',()=>{
    const m=matrix([[1,2],[3,4]])
    const l=lesson({...m,at:undefined,parts:[...m.parts,{id:'setup',kind:'setup',mode:'manual'},
      {id:'op1',kind:'scale',row:1,k:'-2/3'},{id:'op2',kind:'add',row:2,from:1,k:3}]})
    expect(l.end).toBe(2)
    expect(l.solution).toBeUndefined()
    expect(l.now.map(row=>row.map(repr))).toEqual([['-2/3','-4/3'],['1','0']])
    expect(()=>factor(l.now[0]!,l.now[1]!,1)).toThrow(/0/)
  })
  it('rejects invalid widths, bad updates, missing constants and non-linear or executable inputs',()=>{
    const valid={id:'A',kind:'row',a:[1,2],b:4},other={id:'B',kind:'row',a:[2,3],b:5}
    const invalid:Part[][]=[[valid,{...other,b:undefined}],[valid,{...other,a:[1]}],[valid,{...other,id:'A'}],
      [valid,other,{id:'o',kind:'swap',row:0,from:1}],[valid,other,{id:'o',kind:'scale',row:1,k:0}],
      [valid,other,{id:'o',kind:'add',row:1,k:2,from:1}],[valid,{...other,b:'1/0'}],
      [valid,{...other,b:Number.POSITIVE_INFINITY}],[valid,{...other,b:'<button>'}]]
    for(const parts of invalid)expect(engine.check(scene(parts)).length).toBe(1)
    for(const text of ['x*y=3','x^2+y=7','x²+y=7','1/x=23','alert(1)=2','1/.0 x=4'])
      expect(engine.check(scene([{id:'x',kind:'equation',text}]))).toHaveLength(1)
    expect(engine.check({...matrix([[1,0]]),at:100})).toHaveLength(1)
  })
})

describe('natural input and checking the teacher drawing',()=>{
  it('takes the given coefficients and order from compact ASCII, LaTeX, English and Chinese notices',()=>{
    const systems=[
      String.raw`解方程组 \begin{cases}2x+\frac{1}{2}y=3\\ 4x-y=7\end{cases}`,
      String.raw`RREF \begin{array}{rr|r}2&1/2&3 \\4&-1&7\end{array}`,
      '高斯消元 A=[2 1/2; 4 -1]，b=[3;7]',
      'Use Gaussian elimination. 2x + 0.5y = 3, 4x − y = 7.',
      '解增广矩阵 [2,1/2|3;4,-1|7]',
      '解方程组 2x₁＋０．５x₂＝３，４x₁−x₂＝７',
    ]
    for(const text of systems){
      const l=lesson(last(text))
      expect(l.solution?.origin.map(repr),text).toEqual(['13/8','-1/2'])
    }
    expect(lesson(last('矩阵 A = [[1,2],[2,3]]，b=[1,0]，解 Ax=b')).solution!.origin.map(repr)).toEqual(['-3','2'])
    expect(lesson(last('高斯消元，x+y=5 x-y=3')).solution!.origin.map(repr)).toEqual(['4','1'])
    expect(lesson(last(String.raw`增广矩阵 \left[\begin{array}{cc|c}1 & 2 & 3 \\ 0 & 2 & 1\end{array}\right]`)).solution!.origin.map(repr)).toEqual(['2','1/2'])
    const q=question('消元时为什么要连右边一起减？',undefined,prompt)
    const state=build(q)[0]!
    expect(lesson(state).original).toEqual(lesson(first(prompt)).original)
    const tex=String.raw`求矩阵的秩 \begin{pmatrix}1 & 2 \\ 2 & 4\end{pmatrix}`
    expect(lesson(first(tex)).solution?.rank).toBe(1)
  })
  it('starts a labelled example with a real operation, handles prediction, and never invents missing values',()=>{
    const s=first('高斯消元法')
    expect(s.example).toBe(true)
    expect(lesson(s).step?.op.kind).toBe('add')
    expect(lesson(first('高斯消元为什么主元不能为0？')).step?.op.kind).toBe('swap')
    expect(first('只写增广矩阵，x+y=5，2x+y=6').at).toBe(0)
    expect(build(question('先看第一步，'+prompt))).toHaveLength(1)
    const guess=first('先猜，'+prompt)
    expect(guess.at).toBe(1)
    expect(guess.guess).toContain('常数')
    expect(engine.study(guess,true).prediction?.value).toBe(-12)
    expect(engine.study(guess,true).caption).not.toMatch(/[−-]12/)
    for(const s of ['高斯消元 2x+y=3, 4x-y=', '矩阵的秩 [[1,2],[3]]', '高斯消元 3 5 6', '方程组 x^2+y=2, x-y=0']){
      const p=engine.plan(question(s))
      expect(p?.steps,s).toEqual([])
      expect(p?.why).toBeTruthy()
    }
  })
  it('allows partial rows and reordered unknowns, flags definite changes to the RHS and row operation',()=>{
    const q=question(prompt),s=first(prompt)
    expect(conflict(q,scene(s.parts.slice(0,1)))).toBeUndefined()
    expect(conflict(q,scene([{id:'b',kind:'equation',text:'-6y+4x=-2'}]))).toBeUndefined()
    const wrong=scene([{id:'b',kind:'equation',text:'4x-6y=2'}])
    expect(conflict(q,wrong)).toContain('常数')
    expect(conflict(q,scene([{id:'b',kind:'equation',text:'5x-6y=-2'}]))).toContain('系数')
    const old={...s,at:0}
    expect(conflict(question('R2←R2-2R1',old),last('R2←R2+2R1',old))).toContain('R2−2R1')
    for(const text of ['y=2x+1，y=−x+3，求交点','高斯分布','高斯定律','矩阵乘法','导数 f(x)=2x+2，g(x)=2x','高斯消元只要文字'])
      expect(engine.score(question(text))).toBe(0)
  })
})
