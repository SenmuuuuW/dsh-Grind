/** 只复用课堂题卡和题图。单文件模式只记住自带题的选项编号，不读宿主数据。 */
import { useEffect, useRef, useState } from 'react'
import { QuestionCard } from '../../../src/client/course/question-card.js'
import { COURSE_STYLES } from '../../../src/client/course/styles.js'
import { QuestionFigure } from '../../../src/client/circuit/question.js'
import type { QuizItem } from '../../../src/model/course/types.js'
import { copyCircuit } from '../../../src/model/circuit/plan.js'
import { quiz, type Problem } from './quiz.js'

export const circuitStyle=COURSE_STYLES+`
.dt2-samples .dt2-course { height:auto; flex:1; }
.dt2-circuit-practice .dt2-cq { padding:26px 26px 20px; }
.dt2-circuit-practice .dt2-quiz-card { box-shadow: 0 0 0 1px var(--dt2-line), 0 7px 36px -16px rgba(31,53,110,.12); }
.dt2-circuit-practice .dt2-dc { margin-block:1px; }
.dt2-circuit-practice .dt2-grill-q { font-size:19px; }
.dt2-circuit-links { display:flex; gap:12px; align-items:center; justify-content:space-between; flex-wrap:wrap; font-size:14px; padding:12px 5px 0; color:var(--dt2-muted); }
.dt2-circuit-links a,.dt2-circuit-links button,.dt2-circuit-item a { font-size:14px; color:var(--dt2-accent-ink); text-decoration:none; }
.dt2-circuit-links a:hover,.dt2-circuit-item a:hover { text-decoration:underline; }
.dt2-circuit-links button { background:none; border:0; cursor:pointer; padding:0; }
.dt2-circuit-practice small { margin:4px 0 0; color:var(--dt2-muted); line-height:1.55; }
.dt2-circuit-practice .dt2-circuit-list { display:flex; width:100%; max-width:720px; flex-direction:column; gap:18px; margin-inline:auto; padding:22px 26px 44px; }
.dt2-circuit-list h2,.dt2-circuit-list h3 { font-size:17px; margin:0; font-weight:600; line-height:1.5; text-wrap:pretty; }
.dt2-circuit-list h2 { font-size:22px; }
.dt2-circuit-item { background:var(--dt2-raised); border:1px solid var(--dt2-line); padding:18px; border-radius:18px; font-size:15px; line-height:1.65; }
.dt2-circuit-item > p { margin:14px 0 0; }
.dt2-circuit-item > small { display:block; margin:0 0 6px; }
.dt2-circuit-item > p > s { color:var(--dt2-muted); margin-inline-end:8px; }
.dt2-circuit-practice .dt2-grill-top > a { color:var(--dt2-accent-ink); text-decoration:none; margin-left:auto; }
@media(max-width:640px) {
 /* 独立电路课一次只有一张实验和一条题设。自己试时不在改后的数上方悬着半行旧题，回板书原位恢复。 */
 .dt2-samples .dt2-wb-group:has(.dt2-lab[data-lesson=try]) .dt2-wb-group-head,
 .dt2-samples .dt2-wb-group:has(.dt2-lab[data-lesson=try]) .dt2-wb-item:has(.dt2-wb-note) { display:none; }
 .dt2-circuit-practice .dt2-cq, .dt2-circuit-practice .dt2-circuit-list { padding:12px; }
 .dt2-circuit-practice .dt2-quiz-card { padding:18px 15px 14px; border-radius:19px; gap:9px; }
 .dt2-circuit-practice .dt2-grill-q { font-size:17px; }
 .dt2-circuit-practice .dt2-circuit-item { padding:14px; }
}
`
const keyOf=(extra:boolean)=>extra?'grind.offline.academy-quiz.1':'grind.offline.circuit-quiz.1'
type Picks=Record<number,number|null>
const memory=new Map<string,Picks>()
function fetchPicks(storageKey:string,all:Problem[]){
  // file: 页面在部分浏览器里不能写本地存储。换一道题时仍可用本页内存。
  const current=memory.get(storageKey)
  if(current)return current
  try{
    const saved=JSON.parse(window.localStorage.getItem(storageKey)??'{}') as Picks
    const out:Picks={}
    all.forEach((q,i)=>{
      const v=saved[i]
      if(v===null||(v!==undefined&&Number.isInteger(v)&&v>=0&&v<q.options.length))out[i]=v
    })
    return out
  }catch{return {} as Picks}
}
function store(storageKey:string,picks:Picks){
  memory.set(storageKey,picks)
  try{window.localStorage.setItem(storageKey,JSON.stringify(picks));return true}catch{return false}
}
export function quizRoute(hash:string,count=quiz().length){
  return /^q[1-9]\d*$/.test(hash)&&Number(hash.slice(1))<=count
}
export function Practice({zh,review,bank}:{zh:boolean;review:boolean;bank?:Problem[]|undefined}){
  const pick=(cn:string,en:string)=>zh?cn:en
  const all=bank??quiz(), storageKey=keyOf(!!bank)
  const [picks,save]=useState(()=>fetchPicks(storageKey,all))
  const [saved,status]=useState(true)
  const ref=useRef<HTMLDivElement>(null)
  const lang=zh?0:1,hash=location.hash.slice(1)
  const [at,go]=useState(()=>quizRoute(hash,all.length)?Number(hash.slice(1))-1:Math.max(0,all.findIndex((_,i)=>!(i in picks))))
  const [wrong,filter]=useState(true)
  const q=all[at]!,chosen=picks[at],answers=chosen!==undefined
  const item:QuizItem={question:q.ask[lang],options:q.options.map(p=>p[lang]),
    ...(q.lab&&{lab:q.lab}),
    ...(q.circuit&&{circuit:copyCircuit(q.circuit,!answers)}),
    ...(answers&&{chosen,right:q.right,why:q.why[lang]})}
  const completed=all.map((_,i)=>i).filter(i=>i in picks)
  const missed=completed.filter(i=>picks[i]!==all[i]!.right)
  const list=wrong&&missed.length?missed:completed
  useEffect(()=>{if(ref.current)ref.current.scrollTop=0},[review,at,wrong])
  function change(next:Picks){save(next);status(store(storageKey,next))}
  function retry(i:number){
    const next={...picks};delete next[i];change(next)
    if(review)location.hash='q'+(i+1)
    else ref.current?.scrollTo({top:0})
  }
  function advance(){
    if(at+1===all.length){location.hash='review';return}
    if(quizRoute(hash,all.length))location.hash='q'+(at+2)
    else go(at+1)
  }
  return <div className="dt2-course dt2-circuit-practice" ref={ref}>
    {review?<div className="dt2-circuit-list">
      <h2>{pick('原题与错题','Review answers')}</h2>
      {!completed.length?<p>{pick('做完一道题，就能在这里重新看图。','Answer a question to review the original circuit here.')}</p>:<>
        <nav className="dt2-circuit-links">
          <span>{pick(`答了 ${completed.length} 题，${missed.length} 题可以再看一遍。`,`${completed.length} answered · ${missed.length} to revisit.`)}</span>
          {!!missed.length&&<button type="button" onClick={()=>filter(!wrong)}>{wrong?pick('看全部','All answers'):pick('只看错题','Missed only')}</button>}
        </nav>
        {list.map(i=>{
          const p=all[i]!,guess=picks[i]!
          return <article key={i} className="dt2-circuit-item" data-review-item={i+1}>
            <small>{pick(`第 ${i+1} 题`,`Question ${i+1}`)}</small>
            <h3>{p.ask[lang]}</h3>
            <QuestionFigure circuit={p.circuit} lab={p.lab} compact/>
            <p>{guess!==null&&guess!==p.right&&<s>{p.options[guess]![lang]}</s>}<b>{p.options[p.right]![lang]}</b>　{p.why[lang]}</p>
            <div className="dt2-circuit-links">
              <button onClick={()=>retry(i)} type="button">{pick('重做这题','Retry')}</button>
              {(p.circuit||p.lab)&&<a href={'#'+p.show}>{pick('看课堂演示','See the lesson')} →</a>}
            </div>
          </article>
        })}
      </>}
      <div className="dt2-circuit-links">
        <a href="#quiz">{pick('回到小测','Back to quiz')}</a>
        {!!completed.length&&<button type="button" onClick={()=>{change({});location.hash='q1'}}>{pick('清空这次练习并重做','Clear these answers and restart')}</button>}
      </div>
      <small>{pick('只在本机保存这次练习选过的选项，不连接 DSH。','Only the options you chose for this quiz are kept on this device. No DSH connection.')}</small>
    </div>:<section className="dt2-cq" data-dt2-course="quiz">
      <QuestionCard key={at} item={item} at={at} total={all.length} busy={false} failed={false}
        from={completed.length?<a href="#review">{pick('回顾','Review')}</a>:undefined}
        onPick={choice=>{if(!Array.isArray(choice))change({...picks,[at]:choice})}} onNext={advance}/>
      <nav className="dt2-circuit-links">
        {at>0?<a href={'#q'+at}>← {pick('上一题','Previous')}</a>:<span/>}
        {answers&&<button type="button" onClick={()=>retry(at)}>{pick('重做这题','Retry')}</button>}
        <a href={'#'+q.show}>{bank?pick('看同类例题','Related lesson'):pick('去课堂动手','Open workbench')} →</a>
      </nav>
      {!saved&&<small>{pick('浏览器没有开启本地存储。关闭页面后这次答题会消失。','Local storage is unavailable. Choices will be lost when the page closes.')}</small>}
    </section>}
  </div>
}
