import {renderToStaticMarkup} from 'react-dom/server'
import {describe,expect,it} from 'vitest'
import {arrange} from '../../src/client/lecture/chalk/graph-layout.js'
import {View} from '../../src/client/lecture/chalk/graph.js'
import {conflict,engine} from '../../src/model/lecture/chalk/graph.js'
import {cell,lineName,network} from '../../src/model/lecture/chalk/graph-data.js'
import {substitute} from '../../src/model/lecture/chalk/graph-edit.js'
import {frames,pathText,visibleRoute} from '../../src/model/lecture/chalk/graph-run.js'
import type {Chalk,Inquiry,Revise} from '../../src/model/lecture/chalk/types.js'

const question=(text:string,previous?:Chalk,context=''):Inquiry=>({text,zh:true,id:'town',context,previous})
function apply(s:Chalk,d:Revise):Chalk{
  const parts=s.parts.filter(p=>!d.drop?.includes(p.id)).map(p=>({...p,...d.set?.find(t=>p.id===t.id)}))
  return {...s,parts:parts.concat(d.add??[]),at:d.at??s.at,vars:d.vars??s.vars,focus:d.focus??s.focus,guess:undefined}
}
function sequence(text:string,previous?:Chalk,context=''){
  const q=question(text,previous,context)
  expect(engine.score(q),text).toBeGreaterThan(1)
  const result=engine.plan(q)
  expect(result?.why,text).toBeUndefined()
  expect(result?.steps.length,text).toBeGreaterThan(0)
  expect(result?.steps.length).toBeLessThanOrEqual(5)
  let scene=previous
  return result!.steps.map(({do:action})=>{
    scene=action.type==='chalk'?action:apply(scene!,action)
    expect(engine.check(substitute(scene))).toEqual([])
    expect(conflict(q,substitute(scene)),text).toBeUndefined()
    expect(scene.example).not.toBe(true)
    return scene
  })
}
const run=(s:string,before?:Chalk)=>sequence(s,before).at(-1)!
const route=(s:Chalk)=>{
  const g=network(substitute(s))
  return pathText(g,frames(g,true).at(-1)!,true)
}
const links=(s:Chalk)=>{
  const g=network(substitute(s))
  return g.edges.map(e=>lineName(g,e)+(e.weighted?' '+e.weight:''))
}
const bus='公交线路：从红桥到湖滨 9 分钟，到西楼 4 分钟；从西楼到湖滨 2 分钟。求红桥到湖滨最快几分钟？'
const mixed='公交：河口A站和水塔双向通行 3 分钟，水塔到港口B站 2 分钟（单向），港口B站单向到河口A站 8 分钟。从河口A站到港口B站最快几分钟？'

describe('给出直达关系，询问的是路径',()=>{
  it('省略同一出发站与接着走是不同的图，提问没有增加直达边',()=>{
    const s=run(bus)
    expect(links(s)).toEqual(['红桥 → 湖滨 9','红桥 → 西楼 4','西楼 → 湖滨 2'])
    expect(route(s)).toBe('红桥 → 西楼 → 湖滨 · 权重和 6 分钟')
    const chain=run('公交车从南城出发，先到书店 2 分钟，再到西湖 5 分钟，最后到公园 4 分钟。问书店到公园的最短时间。')
    expect(links(chain)).toEqual(['南城 → 书店 2','书店 → 西湖 5','西湖 → 公园 4'])
    expect(route(chain)).toBe('书店 → 西湖 → 公园 · 权重和 9 分钟')
  })
  it('并列出发站、并列到达站与中文混合标签，邻接表不提前接终点',()=>{
    const s=run('班车：甲站、乙站都能直达市政府，市政府直达北门A站和B展馆，B展馆能到新码头。乙站到新码头最少走几段？')
    expect(links(s)).toEqual(['甲站 → 市政府','乙站 → 市政府','市政府 → 北门A站','市政府 → B展馆','B展馆 → 新码头'])
    expect(route(s)).toBe('乙站 → 市政府 → B展馆 → 新码头 · 边数 3')
    const g=network(s)
    expect(g.vertices.map(v=>v.name)).toEqual(['甲站','乙站','市政府','北门A站','B展馆','新码头'])
    expect(cell(g,1,5).text).toBe('0')
    expect(cell(g,2,4).text).toBe('1')
  })
  it('输入顺序和 0 权重不丢，分开的英文多词地名保留全名',()=>{
    const s=run('公交：A到B和C分别需要4和0分钟，B到D需要1分钟，C到D需要2分钟。问A到D最快几分钟？')
    expect(route(s)).toBe('A → C → D · 权重和 2 分钟')
    expect(cell(network(s),0,2).text).toBe('0')
    const t=run('Bus network: From North Gate to Zoo takes 7 minutes, from Zoo to Pond takes 2 minutes. Fastest route from North Gate to Pond?')
    expect(route(t)).toBe('North Gate → Zoo → Pond · 权重和 9 minutes')
  })
  it('数字后缀属于站名。文字和权重黏在一起又有两种读法时，不猜站名',()=>{
    const s=run('公交：北门到T2 5分钟，T2到T3 3分钟。问北门到T3的最短路。')
    expect(links(s)).toEqual(['北门 → T2 5','T2 → T3 3'])
    expect(route(s)).toBe('北门 → T2 → T3 · 权重和 8 分钟')
    expect(engine.plan(question('公交：从广场B到剧场T21分钟，从剧场T2到新城 5分钟。'))?.why).toBeTruthy()
    for(const text of ['从楼顶自由落体到地面需要几秒','数据包从A到B传输2ms，从B到C传输5ms','一键直达官网','从电路左侧到右侧的电流','从起点匀加速到每秒20米要几秒'])
      expect(engine.score(question(text)),text).toBe(0)
  })
  it('按段保留双向和单向，允许正确子图，拒绝倒置、丢失权重和更换终点',()=>{
    const s=run(mixed),g=network(s)
    expect(links(s)).toEqual(['河口A站 — 水塔 3','水塔 → 港口B站 2','港口B站 → 河口A站 8'])
    expect(route(s)).toBe('河口A站 → 水塔 → 港口B站 · 权重和 5 分钟')
    expect(cell(g,1,0).text).toBe('3')
    expect(cell(g,2,1).text).toBe('·')
    const q=question(mixed)
    const partial={...s,parts:s.parts.filter(p=>p.kind!=='edge'||p.id===g.edges[0]!.id)}
    expect(conflict(q,partial)).toBeUndefined()
    for(const patch of [{directed:false},{to:'水塔',from:'港口B站'},{weight:7},{weight:undefined}])
      expect(conflict(q,apply(s,{type:'revise',target:s.id,set:[{id:g.edges[1]!.id,...patch}]}))).toBeTruthy()
    expect(conflict(q,apply(s,{type:'revise',target:s.id,set:[{id:g.walk!.id,to:'水塔'}]}))).toContain('终点')
  })
  it('逗号后的方向只应用在所指的这一段，目标是路程时不能改用车费',()=>{
    const s=run('公交线路：北站到南站5分钟，双向；北站到广场3分钟，单向；南站到广场1分钟，双向。问广场到北站的最短时间。')
    expect(links(s)).toEqual(['北站 — 南站 5','北站 → 广场 3','南站 — 广场 1'])
    expect(route(s)).toBe('广场 → 南站 → 北站 · 权重和 6 分钟')
    expect(engine.plan(question('公交：A到B 2元，B到C 4元。A到C最快几分钟？'))?.why).toContain('单位')
    expect(engine.plan(question('从A到C最快几分钟？',run('公交：A直达B，B直达C。')))?.why).toContain('权重')
    expect(links(run('公交站点 A、B、C、D；A站到B站，B站到C站，C站到D站。'))).toEqual(['A → B','B → C','C → D'])
    expect(links(run('甲、乙分别直达丙、丁。'))).toEqual(['甲 → 丙','乙 → 丁'])
    expect(links(run('公交：甲和乙都能直达丙和丁。'))).toEqual(['甲 → 丙','甲 → 丁','乙 → 丙','乙 → 丁'])
  })
  it('窄屏让长站名沿竖向排开，手动钉住的坐标在宽窄屏上都按原轴解释',()=>{
    const s=run('公交：从花园A站到水塔5分钟，到图书馆B站2分钟，从图书馆B站到水塔1分钟，从水塔到美术馆C站3分钟，从图书馆B站到美术馆C站8分钟。问花园A站到美术馆C站最快几分钟？')
    const g=network(s)
    const narrow=arrange(g,330)
    expect(narrow.width).toBe(330)
    for(const p of narrow.seats){
      expect(p.x-p.rx).toBeGreaterThan(0)
      expect(p.x+p.rx).toBeLessThan(narrow.width)
    }
    const pinned=apply(s,{type:'revise',target:s.id,set:[{id:'花园A站',x:24,y:10}]})
    for(const width of [330,730]){
      const box=arrange(network(pinned),width),p=box.seats[0]!
      expect((p.x-box.padX)/(box.width-box.padX*2)).toBeCloseTo(.24)
      expect((p.y-box.padY)/(box.height-box.padY*2)).toBeCloseTo(.1)
    }
  })
  it('无权不算分钟、残缺不能用 1 补、转车不能冒充边数、未给的边不替人编',()=>{
    for(const text of [
      '公交：从东门到西门 -2 分钟。','从港口到小镇的最短路径？','公交：A到B 3分钟，B到C。从A到C最快几分钟？',
      '公交：东站到西站，西站到南站，东站到南站最快多久？','公交：A到B 4分钟，B到C 2元，A到C最短路径？',
      '公交线路：甲与乙之间单向通车。','公交：甲站到乙站 2 分钟，乙站到丙站 3 分钟。从甲站到丁站的最短路径？',
      '公交：A直达B，B直达C。A到C最少换乘几次？','公交：A不能直达B，B可以直达C。',
      '公交：甲到乙和丙分别需要3分钟，乙到丙4分钟。','公交：从北门到体育馆 1 分钟，到礼堂 4 分钟。问从北门到礼堂2的最短路径。',
    ]){
      const p=engine.plan(question(text))
      expect(p?.why,text).toBeTruthy()
      expect(p?.steps,text).toEqual([])
    }
  })
  it('追问沿用上下文中的站点数据，不拿第一段的起点覆盖新起点',()=>{
    const s=sequence('从西楼到湖滨最快几分钟？',undefined,bus.split('。')[0]!).at(-1)!
    expect(route(s)).toBe('西楼 → 湖滨 · 权重和 2 分钟')
    expect(route(run('反过来从湖滨到西楼怎么走最快？',s))).toBe('')
  })
})

describe('沿原图改路，回放时只展示当步知道的事',()=>{
  it('同一条边颠倒或改接不重建权重变量，改数仍走原绑定',()=>{
    const original=run(bus)
    const vars=[{name:'minutes',value:4,min:0,max:5,step:0.5}]
    const s=apply(original,{type:'revise',target:original.id,vars,set:[{id:'e1',weight:'$minutes'}]})
    const reversed=run('把红桥到西楼的边反过来，原权重不变',s)
    expect(reversed.parts.find(p=>p.id==='e1')).toMatchObject({from:'西楼',to:'红桥',weight:'$minutes'})
    expect(route(reversed)).toBe('红桥 → 湖滨 · 权重和 9 分钟')
    const next=run('把西楼到红桥改成红桥到西楼，耗时仍是4分钟',reversed)
    expect(next.parts.find(p=>p.id==='e1')!.weight).toBe('$minutes')
    const changed=run('把红桥到西楼的耗时改成 1.2 分钟',next)
    expect(changed.vars?.[0]?.value).toBe(1.2)
    expect(route(changed)).toBe('红桥 → 西楼 → 湖滨 · 权重和 3.2 分钟')
    expect(engine.plan(question('把红桥到西楼改成9分钟',changed))?.why).toBeTruthy()
    expect(route(s)).toBe('红桥 → 西楼 → 湖滨 · 权重和 6 分钟')
  })
  it('删除、反向增开、复制被删边的耗时、修改为双向和增加新站',()=>{
    const s=run(bus)
    const added=run('再加一条湖滨到红桥的直达线，时间和红桥到湖滨一样',s)
    expect(links(added).at(-1)).toBe('湖滨 → 红桥 9')
    const cut=run('去掉红桥到西楼的公交线，再加一条西楼到红桥的边，权重不变',added)
    expect(links(cut)).toEqual(['红桥 → 湖滨 9','西楼 → 湖滨 2','湖滨 → 红桥 9','西楼 → 红桥 4'])
    const twoWays=run('西楼到红桥这段改为双向',cut)
    expect(route(twoWays)).toBe('红桥 → 西楼 → 湖滨 · 权重和 6 分钟')
    const more=run('从西楼加一条单向边到松林，耗时5分钟',twoWays)
    expect(links(more).at(-1)).toBe('西楼 → 松林 5')
    const less=run('删去红桥到湖滨这段路',more)
    expect(links(less)).not.toContain('红桥 → 湖滨 9')
    expect(conflict(question('删去红桥到湖滨这段路',more),more)).toBeTruthy()
  })
  it('普通讲解、问能否反着走、否定修改都不会写入新边；指代需唯一',()=>{
    const s=run(bus)
    for(const text of ['先不要删掉红桥到湖滨的边','把红桥到西楼的时间和西楼到湖滨的时间加起来','反向也能走吗？','看看红桥到西楼的耗时','红桥到湖滨权重是11分钟。']){
      const draft=engine.plan(question(text,s))?.steps[0]?.do
      if(!draft)continue
      expect(draft.type).toBe('revise')
      if(draft.type==='revise')expect(links(apply(s,draft))).toEqual(links(s))
    }
    expect(engine.plan(question('把这条边反过来',s))?.why).toBeTruthy()
    const selected=run('看红桥到西楼的直达路线',s)
    expect(selected.at).toBe(s.at)
    expect(links(run('把这条边反过来',selected))[1]).toBe('西楼 → 红桥 4')
    expect(engine.plan(question('加一条从西楼到红桥的边',s))?.why).toContain('权重')
    expect(engine.plan(question('增加一条从湖滨到红桥的边，不改变其他权重',s))?.why).toBeTruthy()
    expect(engine.plan(question('把红桥到湖滨的耗时改成 2 元',s))?.why).toContain('单位')
  })
  it('揭晓前无路线信息，确实改善时用虚线，定下后用实线。每段都能点到原边',()=>{
    const steps=sequence(bus)
    const g=network(steps[0]!),trace=frames(g,true)
    expect(steps.map(s=>s.at)).toEqual([...steps.map(s=>s.at)].sort((a,b)=>a!-b!))
    const f=trace.findLastIndex(t=>t.event==='relax'&&t.arc?.to===g.target)
    const mid=steps.find(s=>s.at===f)!
    expect(mid).toBeTruthy()
    expect(visibleRoute(g,trace[f]!)?.final).toBe(false)
    expect(trace[f-1]!.distance[g.target]).toBe('9')
    expect(trace[f]!.distance[g.target]).toBe('6')
    const render=(scene:Chalk,hidden:boolean)=>renderToStaticMarkup(<View scene={scene} hidden={hidden} narrow={true} zh={true}/>)
    for(const s of [mid,steps.at(-1)!])expect(render(s,true)).not.toMatch(/data-route="|已确定|暂定路线|最短路线|d=6|6 分钟/)
    const before=render(mid,false)
    expect(before.match(/data-route="tentative"/g)).toHaveLength(2)
    expect(before).toContain('暂定路线')
    expect(before).toContain('aria-label="西楼 → 湖滨 · 2分钟"')
    const end=render(steps.at(-1)!,false)
    expect(end.match(/data-route="settled"/g)).toHaveLength(2)
    expect(end).toContain('最短路线')
    expect(end).toContain('6 分钟')
    const both=apply(steps.at(-1)!,{type:'revise',target:'town',set:[{id:g.walk!.id,view:'both'}]})
    expect(render(both,false).match(/data-route="settled"/g)).toHaveLength(6)
    expect(render(both,true)).not.toContain('data-route="')
    expect(render(JSON.parse(JSON.stringify(mid)),false)).toBe(before)
  })
})

describe('口述路线和改口',()=>{
  const park='从青竹到山庄要 8 分钟，到西阁要 3 分钟，从西阁到山庄要 2 分钟，到渡口要8分钟，从山庄到渡口要1分钟。问青竹到渡口最快几分钟？'
  const branch='公交站有甲、乙、丙、丁。从甲去乙、丙，分别要 0 分钟、4 分钟；从乙去丁需要 2 分钟，从丙去丁需要 1 分钟。从甲到丁最快多久？'
  it('地点和通行说明不占顶点，到某站要几分钟的“要”不进入站名',()=>{
    for(const scope of ['站点之间都是单行路。','所有路都是单行路。','某园区里只有这些单向路，','公园里有以下单向路：']){
      const s=run(scope+park)
      expect(network(s).vertices.map(v=>v.name)).toEqual(['青竹','山庄','西阁','渡口'])
      expect(links(s)).toEqual(['青竹 → 山庄 8','青竹 → 西阁 3','西阁 → 山庄 2','西阁 → 渡口 8','山庄 → 渡口 1'])
      expect(route(s)).toBe('青竹 → 西阁 → 山庄 → 渡口 · 权重和 6 分钟')
    }
  })
  it('名单和分别用时一一对应，同一张图过零权、反向、删除、不可达和恢复',()=>{
    const s=run(branch)
    expect(links(s)).toEqual(['甲 → 乙 0','甲 → 丙 4','乙 → 丁 2','丙 → 丁 1'])
    expect(route(s)).toBe('甲 → 乙 → 丁 · 权重和 2 分钟')
    const back=run('把顶点甲和乙之间的边说反了，应当从乙到甲。',s)
    expect(links(back)[0]).toBe('乙 → 甲 0')
    expect(route(back)).toBe('甲 → 丙 → 丁 · 权重和 5 分钟')
    const edit='把甲到丙删掉，甲还能走到丁吗？'
    const none=run(edit,back)
    expect(route(none)).toBe('')
    expect(engine.plan(question(edit,back))?.steps.at(-1)?.say).toMatch(/甲\s*到不了\s*丁/)
    const open=run('再增加一条甲到丙的边，权重是 2 分钟。',none)
    expect(route(run('甲到丁现在最快几分钟？',open))).toBe('甲 → 丙 → 丁 · 权重和 3 分钟')
    const people=run('图里有小林、小松、小云、小夏。从小林去小松和小云，分别花 3 元、5 元。小松去小夏 0 元，小云去小夏 2 元。小林到小夏哪条路线最便宜？')
    expect(route(people)).toBe('小林 → 小松 → 小夏 · 权重和 3 元')
  })
  it('纠正方向和询问方向分开，未指明两地不擅自选边',()=>{
    const s=run('某园区里只有这些单向路，'+park)
    const changed=run('山庄和西阁之间那条走反了，耗时不变。',s)
    expect(route(changed)).toBe('青竹 → 山庄 → 渡口 · 权重和 9 分钟')
    expect(links(changed)[2]).toBe('山庄 → 西阁 2')
    const right=run('刚才说反了，应该从西阁去山庄，其他不变。',changed)
    expect(links(right)).toEqual(links(s))
    expect(engine.plan(question('山庄和西阁之间那条是不是画反了？',changed))?.steps.length??0).toBe(0)
    expect(engine.plan(question('两地之间那条走反了',{...s,focus:[]}))?.why).toBeTruthy()
    const focused=run('看西阁到山庄的直达路线',s)
    expect(links(run('两地之间那条走反了',focused))).toEqual(links(changed))
  })
  it('换邻接表保留矩阵中的同一步和零权自环，同点最短路不冒充走了一圈',()=>{
    const s={...run('顶点有甲、乙、丙。甲有一条权重为0的自环，甲到乙的权重为2，乙到丙的权重为0。求甲到丙最短路径。'),at:2}
    const matrix=run('换成邻接矩阵',s)
    expect(matrix.at).toBe(2)
    expect(cell(network(matrix),0,0).text).toBe('0')
    expect(cell(network(matrix),0,2).text).toBe('·')
    for(const change of ['把邻接矩阵改成邻接表','矩阵→表']){
      const list=run(change,matrix)
      expect(network(list).view).toBe('list')
      expect(list.at).toBe(2)
      expect(links(list)).toEqual(['甲 → 甲 0','甲 → 乙 2','乙 → 丙 0'])
    }
    const self=run('公交：北门到北门 3 分钟，到西门 2 分钟。问北门到北门的最短路线？')
    expect(route(self)).toBe('北门 · 权重和 0 分钟')
    expect(engine.plan(question('从北门回到北门的最短路线？',self))?.why).toContain('回路')
  })
  it('往返和箭头可以表示读写、报文、信号、反应或赋值，只有明确问图结构才接手',()=>{
    const cpu='读一次内存要往返一次。CPU → 内存，发地址。内存 → CPU，回数据。'
    for(const [text,context] of [
      [cpu,'总线'],['x→y→z','变量赋值'],['客户端 → 服务器，服务器 → 客户端，一次往返需 5 ms','TCP协议'],
      ['SYN → SYN-ACK → ACK',''],['A → B → C','信号传输'],['2H₂ + O₂ → 2H₂O，2H₂O → 2H₂ + O₂',''],
      ['x→y，y→z','总线'],['从单词到句子要4分钟，从句子到段落要3分钟。','词汇'],
    ] as const){
      const q=question(text,undefined,context)
      expect(engine.score(q),text).toBe(0)
      expect(engine.plan(q),text).toBeUndefined()
    }
    const graph=sequence('CPU → 内存，内存 → CPU，求邻接表',undefined,'总线').at(-1)!
    expect(links(graph)).toEqual(['CPU → 内存','内存 → CPU'])
    expect(network(graph).view).toBe('list')
  })
})

it('学生只问数据结构里的图，第一步就举例连边，图像和图形不触发',()=>{
  for(const text of ['数据结构里，图怎么理解？','数据结构中，这个图为什么有用？','数据结构里，图到底怎么用？','数据结构中，图是什么？']){
    const q=question(text)
    expect(engine.score(q),text).toBeGreaterThan(1)
    const steps=engine.plan(q)?.steps
    const first=steps?.[0]?.do
    if(first?.type!=='chalk')throw Error(text)
    expect(first.example).toBe(true)
    expect(network(first).edges.length).toBeGreaterThan(0)
    expect(steps?.[0]?.say).toContain('举个例子')
    expect(steps?.slice(1).every(x=>x.do.type==='revise')).toBe(true)
  }
  expect(engine.score(question('这个图怎么理解？',undefined,'数据结构'))).toBeGreaterThan(1)
  for(const text of ['数据结构里，图像怎么理解？','数据结构中的图形是什么？','图形在数据结构里的存储','图怎么理解？'])
    expect(engine.score(question(text)),text).toBe(0)
})
