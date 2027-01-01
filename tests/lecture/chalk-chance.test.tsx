import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { engine, conflict } from '../../src/model/lecture/chalk/chance.js'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'
import { evaluate } from '../../src/model/lecture/chalk/chance-model.js'
import { exact, sum, one, eq, parse, pct } from '../../src/model/lecture/chalk/chance-mass.js'
import { membership, patchScene, prior, rates, replaceProbability, resolved, swap } from '../../src/model/lecture/chalk/chance-change.js'
import { View } from '../../src/client/lecture/chalk/chance.js'

const input=(text:string,previous?:Chalk,zh=true):Inquiry=>({text,previous,zh,id:'source',context:''})
const make=(parts:Part[]):Chalk=>({type:'chalk',domain:'chance',id:'demo',parts})
const plan=(text:string,prev?:Chalk,zh=true)=>{
  const p=engine.plan(input(text,prev,zh))
  if(!p?.steps.length)throw Error(p?.why||text)
  return p.steps
}
const initial=(text:string,zh=true)=>{
  const d=plan(text,undefined,zh)[0]!.do
  if(d.type!=='chalk')throw Error('expected chalk')
  expect(engine.check(d)).toEqual([])
  return d
}
function next(old:Chalk,text:string) {
  const r=plan(text,old)[0]!.do
  if(r.type!=='revise'||r.target!==old.id)throw Error('expected revise')
  const parts=old.parts.map(p=>({...p,...r.set?.find(t=>t.id===p.id)}))
  const scene={...old,parts,vars:r.vars??old.vars,at:r.at}
  expect(engine.check(resolved(scene))).toEqual([])
  return scene
}
const result=(s:Chalk)=>exact(evaluate(resolved(s)).answer!)
const markup=(scene:Chalk,hidden:boolean)=>renderToStaticMarkup(<View scene={scene} zh={true} narrow={true} hidden={hidden} edit={()=>{}} predict={()=>{}}/>)
const alert='零件的瑕疵率为 2%，检出率 90%，误报率 3%。收到报警，零件真有瑕疵的概率是多少？'
const two='掷两颗公平骰子，已知和为8，至少有一颗是5的概率是多少？'
const draws='袋里有4个红球和3个蓝球，不放回抽两次。已知第1次是红球，第2次是蓝球的概率是多少？'

describe('chalk · finite probability',()=>{
  it('starts with an example only for a concept and keeps each frame attached to one table',()=>{
    for(const title of ['条件概率','贝叶斯公式','离散样本空间','全概率','独立事件','混淆矩阵','Sample space','Bayes’ theorem']){
      const steps=plan(title,undefined,!/^[A-Z]/.test(title))
      const first=steps[0]!.do as Chalk
      expect(first.example).toBe(true)
      expect(first.at).toBe(0)
      expect(steps.map(t=>t.do.at)).toEqual([0,1,2,3])
      expect(steps.slice(1).every(t=>t.do.type==='revise'&&t.do.target===first.id)).toBe(true)
      expect(engine.study(first,true).caption).toBeTruthy()
      expect(engine.check(first)).toEqual([])
    }
    expect(result(initial('条件概率'))).toBe('2/3')
    expect(result(initial('全概率公式'))).toBe('2/5')
  })
  it('changes the denominator while preserving the same intersection and original scene',()=>{
    const s=initial('列联表 行[东仓,南仓] 列[快,慢] 频数 [[8,3],[5,7]]，求 P(东仓|快)')
    expect(s.example).toBeUndefined()
    const original=JSON.stringify(s)
    const reversed=next(s,'反过来问呢？')
    expect(result(s)).toBe('8/13')
    expect(result(reversed)).toBe('8/11')
    const changed=next(reversed,'把东仓快改成12个')
    expect(result(changed)).toBe('4/5')
    expect(result(next(changed,'换成 P(南仓|快)'))).toBe('5/17')
    expect(JSON.stringify(s)).toEqual(original)
    expect(engine.score(input('电阻改成7欧呢？',s))).toBe(0)
    expect(engine.score(input('边权改为9',s))).toBe(0)
  })
  it('uses all source contributions with exact fractions and disallows negative remainders',()=>{
    const s=initial('甲、乙、丙三条产线产量占比50%、30%、20%，次品率分别2%、3%、6%，随机抽到次品来自丙的概率？')
    const a=evaluate(s)
    expect(result(s)).toBe('12/31')
    expect(exact(a.denom)).toBe('31/1000')
    expect(eq(sum(a.atoms.map(t=>t.mass)),one)).toBe(true)
    const t=patchScene(s,prior(a,s,'r1',parse('60%'),'r3')).scene
    expect(result(t)).toBe('2/9')
    const reordered=initial('甲乙两家工厂分别生产 60% 和 40%，乙、甲的次品率分别 1% 和 3%。抽到次品来自甲概率？')
    expect(result(reordered)).toBe('9/11')
    expect(()=>prior(a,s,'r1',parse('90%'),'r3')).toThrow()
    expect(()=>prior(a,s,'r1',parse('60%'))).toThrow()
  })
  it('resolves base-rate edits and complements without breaking a shared variable',()=>{
    const s=initial(alert)
    expect(result(s)).toBe('30/79')
    const bound={...s,vars:[{name:'base',min:0,max:1,step:.05,value:.02}],parts:s.parts.map(p=>p.id==='r1'?{...p,prior:'$base'}:p)}
    const t=next(bound,'把基率改成5%')
    expect(t.vars?.[0]?.value).toBe(.05)
    expect(t.parts.find(p=>p.id==='r1')!.prior).toBe('$base')
    expect(result(t)).toBe('30/49')
    const u=next(t,'误报率减半')
    expect(result(u)).toBe('60/79')
    expect(result(next(u,'改问 P(报警|瑕疵)'))).toBe('9/10')
    expect(pct(evaluate(resolved(t)).branches[1]!.prior)).toBe('95%')
  })
  it('keeps sample weights, arbitrary membership, complements and unions distinct',()=>{
    const s=initial('样本空间 Ω={甲,乙,丙,丁}，权重 [1,2,3,4]，A={甲,乙},B={乙,丙}，求 P(A|B)')
    expect(result(s)).toBe('2/5')
    expect(result(next(s,'改问 P(A∪B)'))).toBe('3/5')
    expect(result(next(s,'改问 P(非A|B)'))).toBe('3/5')
    const t=patchScene(s,[membership(evaluate(s),'e1',2)]).scene
    expect(result(t)).toBe('1')
    expect(result(next(s,'把丙加入A'))).toBe('1')
    expect(()=>initial('样本空间 Ω={甲,乙,丙,丁}，A={甲,乙},B={乙,丙}，求 P(A|B)')).toThrow()
  })
  it('recomputes an ordered grid from the predicate, including impossible conditions',()=>{
    const s=initial(two)
    expect(result(s)).toBe('2/5')
    expect(evaluate(s).atoms.length).toBe(36)
    expect(result(next(s,'把和改为9呢？'))).toBe('1/2')
    const impossible=next(s,'和改成13')
    expect(evaluate(impossible).issue).toBe('zero')
    expect(engine.study(impossible,true).prediction).toBeUndefined()
    expect(result(initial('Two fair dice, given the sum is 8, what is the probability at least one is 5?',false))).toBe('2/5')
    expect(result(initial('A fair coin is flipped twice. Given at least one head, what is the probability of both heads?',false))).toBe('1/3')
    expect(result(initial('抛两枚公平硬币，已知至少一枚正面朝上，求两枚都正面朝上的概率'))).toBe('1/3')
  })
  it('draws ordered labelled pairs from real stocks, with and without replacement',()=>{
    const s=initial(draws),t=next(s,'换成有放回呢？')
    expect(result(initial('袋里有 4 个红球和 3 个蓝球，不放回抽两次。已知第 1 次是红球，第 2 次是蓝球的概率是多少？'))).toBe('1/2')
    expect(evaluate(s).atoms.map(t=>exact(t.mass))).toEqual(['12','12','12','6'])
    expect(exact(evaluate(s).total)).toBe('42')
    expect(result(s)).toBe('1/2')
    expect(exact(evaluate(t).total)).toBe('49')
    expect(result(t)).toBe('3/7')
    expect(result(initial('袋中有5个红球2个白球，不放回抽2次。已知第一次红，第二次不是白球的概率？'))).toBe('2/3')
    expect(result(next(t,'把红球改成5个'))).toBe('3/8')
    expect(result(initial('盒中6个红球、4个白球，不放回抽两次，同色概率？'))).toBe('7/15')
  })
  it('distinguishes equal-source selection from pooling unequal boxes',()=>{
    const objects='甲袋 4 红 2 蓝，乙袋 1 红 3 蓝'
    const s=initial(objects+'，均匀选1个袋子，摸出红球。求来自甲袋的概率。')
    expect(result(s)).toBe('8/11')
    expect(result(initial('甲袋有2红3白，乙袋有1红4白，先以20%概率选乙袋，80%选甲袋，再摸到红球，它来自甲袋的概率？'))).toBe('8/9')
    expect(result(next(s,'甲袋红球改为3个'))).toBe('12/17')
    expect(result(initial(objects+'，混合后摸出红球，求来自甲袋的概率。'))).toBe('4/5')
    expect(()=>initial(objects+'，抽到红球，求来自甲袋的概率。')).toThrow()
  })
  it('uses stated independence, tests independence exactly and refuses invented overlaps',()=>{
    expect(result(initial('A与B相互独立，P(A)=.2,P(B)=.3，求至少一个发生的概率'))).toBe('11/25')
    expect(result(initial('A和B相互独立，P(A)=0.4，P(B)=0.3，求P(A∩B)'))).toBe('3/25')
    expect(evaluate(initial('P(A)=0.4，P(B)=0.3，P(A∩B)=0.12，判断是否独立')).independent).toBe(true)
    expect(evaluate(initial('P(A)=0.4，P(B)=0.3，P(A∩B)=0.119999999，判断是否独立')).independent).toBe(false)
    for(const s of ['P(A)=0.2，P(B)=0.6，求P(A|B)','P(A)=.3，P(B)=.4，判断独立','P(A)=.8，P(B)=.7，P(A∩B)=.3，求P(A|B)'])expect(()=>initial(s)).toThrow()
  })
  it('preserves missing marginals and distinguishes an empty denominator from probability 0',()=>{
    const s=initial('P(A∩B)=0.1，P(B)=0.25，求P(A|B)')
    expect(result(s)).toBe('2/5')
    expect(evaluate(next(s,'反过来呢')).issue).toBe('unknown')
    const t=initial('P(A)=0.4，P(B)=0，P(A∩B)=0，求P(A|B)')
    expect(evaluate(t).issue).toBe('zero')
    expect(result(patchScene(t,[swap(evaluate(t))]).scene)).toBe('0')
    expect(markup({...t,at:3},false)).toContain('未定义')
    expect(engine.study(t,true).prediction).toBeUndefined()
  })
  it('derives event intersections, complements and the total probability from the stated equations',()=>{
    expect(result(initial('P(A)=.4，P(B|A)=.7，P(B|A^c)=.3，求P(A|B)'))).toBe('14/23')
    expect(result(initial('P(A)=.4，P(B|A)=.7，P(B|非A)=.3，求P(B)'))).toBe('23/50')
    expect(result(initial('P(A)=.4，P(B|A)=.7，P(B|A的补集)=.3，求P(A|B)'))).toBe('14/23')
    expect(result(initial('P(A)=.4, P(B given A)=.7 and P(B given not A)=.2. Find P(A given B).',false))).toBe('7/10')
    expect(result(initial('已知 P(A)=0.4，P(B)=0.5，P(A∩B)=0.1，求在 A 发生时 B 发生的概率？'))).toBe('1/4')
    expect(result(initial('已知 P(A)=0.4，P(B)=0.5，P(A∩B)=0.1，求 A 在 B 发生时的概率？'))).toBe('1/5')
    expect(result(initial('P(A)=.3，P(B)=.6，P(A∪B)=.7，求P(A|B)'))).toBe('1/3')
  })
  it('allows exact multi-way arrays and expected counts without simulating observations',()=>{
    const p=make([{id:'x',kind:'col'},{id:'y',kind:'col'},{id:'z',kind:'col'},
      {id:'r',kind:'row',prior:'2/5',rates:['1/2','1/3','1/6']},
      {id:'s',kind:'row',rest:true,rates:[0,.5,.5]},
      {id:'q',kind:'ask',target:'r',given:'y',total:100}])
    expect(result(p)).toBe('4/13')
    expect(markup({...p,at:3},false)).toContain('期望数')
    const updated=patchScene(p,[rates(p.parts[3]!,1,parse('1/2'),0)]).scene
    expect(result(updated)).toBe('2/5')
    const table=initial('联合概率表 行[甲,乙] 列[红,蓝] [[0.4,0.1],[0.2,0.3]], 求 P(甲|红)')
    const moved=patchScene(table,replaceProbability(table,evaluate(table),'r1:c1',parse('.5'),'r1:c2')).scene
    expect(result(moved)).toBe('5/7')
    expect(eq(sum(evaluate(moved).atoms.map(t=>t.mass)),one)).toBe(true)
  })
  it('uses the right denominator for precision and recall from one confusion matrix',()=>{
    const s=initial('混淆矩阵 TP=36 FP=8 FN=4 TN=52, 精确率')
    expect(result(s)).toBe('9/11')
    expect(result(next(s,'召回率呢？'))).toBe('9/10')
    expect(result(next(s,'改问准确率'))).toBe('22/25')
  })
  it('keeps the concrete classroom question when the spoken request only names a concept',()=>{
    const draft=engine.plan({...input('条件概率'),context:'袋子有10个球，其中4个是红球，6个是蓝球，摸出1个是红球的概率？'})
    const first=draft?.steps[0]?.do as Chalk
    expect(first?.example).toBeUndefined()
    const replacement=plan(draws,initial('条件概率'))[0]!.do
    expect(replacement.type).toBe('chalk')
    expect(result(replacement as Chalk)).toBe('1/2')
    expect(result(first)).toBe('2/5')
    const other=initial('袋中有10个球，其中4个是红球，摸出1个不是红球的概率？')
    expect(result(other)).toBe('3/5')
    expect(()=>initial('袋中共有10个球，4个红球7个绿球，摸到红球的概率？')).toThrow()
  })
  it('checks named numerical conflicts and reversed conditions, remaining conservative about unseen labels',()=>{
    const text='交叉表 行[甲,乙] 列[红,白] 频数 [[6,2],[3,9]] 求P(甲|红)'
    const s=initial(text)
    expect(conflict(input(text),s)).toBeUndefined()
    expect(conflict(input(text),next(s,'甲红改成7个'))).toContain('不同')
    expect(conflict(input(text),{...next(s,'反过来呢'),at:3})).toContain('反了')
    expect(conflict(input('P(C)=.45'),s)).toBeUndefined()
    expect(conflict(input('P(甲)=.5'),s)).toBeTruthy()
    expect(conflict(input('P(甲)=.4'),s)).toBeUndefined()
  })
  it('contains no result in hidden text, SVG, aria or active editing controls, and survives JSON round-trip',()=>{
    for(const [s,key] of [[alert,'37.9747'],['贝叶斯公式','37.5%'],['条件概率','66.6667'],[two,'40%']] as const){
      const original=initial(s),copy=JSON.parse(JSON.stringify({...original,at:3})) as Chalk
      const hidden=markup(copy,true)
      expect(hidden).not.toContain('class="ch-answer"')
      expect(hidden).not.toContain('class="ch-edit"')
      expect(hidden.replace(/<style>[\s\S]+?<\/style>/g,'')).not.toContain(key)
      expect(engine.study(copy,true)).toEqual(engine.study({...original,at:3},true))
      expect(markup(copy,false)).toContain('class="ch-answer"')
    }
  })
  it('rejects invalid inputs rather than filling an unknown quantity from an example',()=>{
    for(const q of ['一组的次品率 3%，求来自乙组的条件概率','概率表 行[A,B] 列[C,D] [[.3,.5],[.2,.01]],P(A|C)',
      'P(A)=.4，P(B|A)=.8，另有5人未登记，求P(A∩B)','条件概率给定样本容量 20 但没给频数',
      '交叉表 行[x,y] 列[u,v] [[0,0],[0,0]],P(x|u)'])expect(engine.plan(input(q))?.steps.length??0).toBe(0)
    for(const q of ['贝叶斯网络','马尔可夫状态转移','连续条件密度','多项式 P(x)=2x+1','掷10000次硬币，正面频率是否收敛？','师傅的工作压力','不要图，只讲定义，条件概率'])expect(engine.score(input(q))).toBe(0)
    for(const v of ['-1','2/0','0.333%','x+2'])expect(engine.check(make([{id:'q',kind:'point',count:v},{id:'ask',kind:'ask',target:'q'}])).length).toBeGreaterThan(0)
  })
})
