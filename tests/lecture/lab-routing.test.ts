import { it, expect } from 'vitest'
import { studies } from '../../src/model/lecture/physics/registry.js'
import { branches } from '../../src/model/lecture/labs/topic-groups.js'
import { modelLine } from '../../src/host/lecture/physics.js'
import { matches,selectModels } from '../../src/model/lecture/physics/choose.js'

it('每个实验都能从一个分支找到。导师拿到一行完整条件，没有整科目录',()=>{
  const ids=Object.values(branches).flatMap(o=>Object.values(o).flatMap(row=>row.split(' ')))
  expect(ids.sort()).toEqual(Object.keys(studies).sort())
  for(const id of ids) expect(modelLine(id).length,id).toBeLessThan(950)
  for(const word of ['工作进程','客栈','市场','微信群','环境','技术栈','客栈管理系统','运动会的进程'])
    expect(matches(word),word).toEqual([])
})

it('混合课题优先按讲的内容匹配，口语问法保留区别条件',()=>{
  const questions={
    greedy:'贪心找零，换一套面值呢',parity:'编码、校验与检错',packet:'波包与不确定性',forceddrive:'受迫共振与相位',
    bernoulli:'伯努利与连续性方程',kineticbox:'速率分布与压强，粒子模拟',cubeplane:'拖动截面切立方体',hilbert:'函数当向量，正交投影与希尔伯特空间',
    pidcontrol:'控制论里的 PID',radiation:'E、B 同步传播与偏振',expanding:'膨胀与红移',windowed:'频谱图与窗口长短',
    modules:'依赖、耦合与接口',bezout:'Bézout 定理',haar:'Haar 小波',zetawaves:'ζ 函数零点',
  }
  for(const [id,name] of Object.entries(questions)){
    for(const ask of [name,'请给我解释一下'+name+'？',name+'是什么意思？'])expect(matches(ask)[0],ask).toBe(id)
  }
  expect(matches('速率分布与压强，粒子模拟')).not.toContain('pressure')
  expect(matches('请给我讲讲 Linux 的进程 PID')).not.toContain('pidcontrol')
  expect(matches('数论里的 Bézout 定理')).not.toContain('bezout')
  expect(matches('伯努利试验与概率')).not.toContain('bernoulli')
  expect(matches('What is a work in progress?')).toEqual([])
  expect(matches('What is a linked list?')[0]).toBe('linked')
})

it('同名短问题在不同课程里先查语境，空白板不按课名塞实验',()=>{
  const cases=[
    ['熵','热力学','entropy'],['熵','信息论','huffman'],['压强','分子动理论','kineticbox'],
    ['半衰期','核物理','daughter'],['半衰期','化学动力学','firstorder'],['动量','数值优化','stationary'],
    ['色散','深水波','groupwave'],['时钟','数字逻辑','latchclock'],['角动量','转动惯量','spinwork'],
    ['damping','differential equations','damping'],['queue','data structures','lifo'],['调度','操作系统','scheduling'],
  ] as const
  for(const [ask,course,id] of cases){
    expect(selectModels([ask],[course]),course+' '+ask).toEqual([id])
    expect(selectModels([],[course])).toEqual([])
  }
  expect(selectModels(['熵'],['热力学与信息论'])).toEqual([])
  expect(selectModels(['时钟'],['操作系统'])).toEqual([])
  expect(selectModels(['工作进程'],['操作系统'])).toEqual([])
})

it('短词只在意思明确时配，尤其别把物理器材和数学术语错读成编程',()=>{
  const cases=[
    ['小根堆','heap'],['写前日志','writelog'],['lambda 演算','capture'],['flip-flop','latchclock'],
    ['全纯函数','conformal'],['傅立叶变换','pulsewidth'],['等高线与梯度','gradient'],
    ['电容器','dielectric'],['电容器充电','rcflow'],['施特恩盖拉赫实验','spinpath'],
    ['史瓦西半径','blackhole'],['倒易晶格','bragg'],['P 波和 S 波','seismic'],
    ['滑动窗口','tcpwindow','传输层'],['多态','dispatch','面向对象'],['GC','garbage','内存管理'],
    ['DP','stairs','算法'],['模型检查','reachability','形式化方法'],['回滚','canary','灰度部署'],
    ['协变','variance','泛型'],['等高线','gradient','多元微积分'],['理想','residues','环论'],
    ['变分原理','variation','量子力学'],['L1 点','lagrange','地月系统'],
  ] as const
  for(const [term,name,course] of cases) expect(selectModels([term],[course]),term).toEqual([name])
  for(const [text,course] of [
    ['空间复杂度的英文怎么读','算法'],['唐朝的四季服饰','历史'],['卷积神经网络的就业前景','人工智能'],
    ['Fitts as a surname','English'],['全纯函数的英文怎么拼写','数学'],
    ['多态','遗传学'],['滑动窗口','数组算法'],['协变','相对论'],['理想','职业规划'],['回滚','数据库事务'],
  ])expect(selectModels([text],[course]),text).toEqual([])
})
