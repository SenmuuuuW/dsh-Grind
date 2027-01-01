/**
 * 说到有形状的东西（怎么接的线、往哪边的力、哪一枝哪一杈），学习者眼前有没有那样东西。
 * 表格、对照和几行字说得清有几条支路，说不清它们怎么接在一起，不算。换了一道题，图也得换成那一道的。
 *
 * 只看得出「像是该有」，所以只问导师一次；它觉得不用，原样再送一次就行。
 */
import type { Element } from './check.js'
import { SIGHTS } from './seen.js'
import { stepActions } from './types.js'
import type { SegmentKind, Step } from './types.js'

const WORDS_ONLY: ReadonlySet<string> = new Set<Element['type']>(['table', 'versus', 'brace', 'timeline'])

interface Shape { readonly what: string; readonly words: RegExp; readonly with: string }
/** 同一句里说到两样不一样的，才算在说它的样子。只提一嘴名字的不算。 */
const SHAPES: readonly Shape[] = [
  { what: 'how a circuit is connected', with: 'chalk circuit', words: /支路|节点|并接|并联|串联|回路|接地|电池|电源|负载|内阻|电阻|电容|二极管|运放|集电极|基极|发射极|\b(?:branch(?:es)?|node|loop|battery|resistor|capacitor|in parallel|in series|internal resistance|load)\b/gi },
  { what: 'which way the forces point', with: 'chalk incline or motion, or a scene with a ware (cyclist, car, cart, person, boat) and an arrow for each force', words: /斜面|斜坡|支持力|压力|托力|推力|牵引力|阻力|摩擦力|拉力|张力|弹力|惯性力|浮力|电梯|体重秤|测力计|弹簧|滑轮|重力|分力|合力|受力|重心|力矩|力臂|转轴|支点|\b(?:incline|ramp|elevator|bathroom scale|spring scale|normal force|thrust|drag force|friction|tension|pulley|weight|net force|components?|cent(?:er|re) of (?:mass|gravity)|torque|lever arm|pivot)\b/gi },
  { what: 'what hangs below what', with: 'chalk tree or graph, or a diagram', words: /子树|左孩子|右孩子|父结点|根结点|叶子|中序|前序|后序|后继|前驱|邻接点?|入度|出度|\b(?:subtree|left child|right child|parent node|root node|leaf|in-?order|successor|predecessor|adjacent)\b/gi },
  { what: 'where the lines and points lie', with: 'plane, chalk geometry or solid', words: /三角形|四边形|圆心|半径|切线|对角线|垂足|平行线|棱|法向量|夹角|外接圆|内切圆|中垂线|\b(?:triangle|circle|radius|tangent line|diagonal|perpendicular|normal vector|midpoint)\b/gi },
  { what: 'where the rays go', with: 'chalk optics or ray', words: /透镜|光线|光心|焦点|像距|物距|焦距|入射角|折射角|反射角|法线|实像|虚像|\b(?:lens|rays?|focal point|image distance|object distance|incident|refracted|virtual image)\b/gi },
  { what: 'what the turned body looks like', with: 'chalk solid, kind revolve', words: /旋转体|旋转一周|轴(?:旋转|转一圈)|圆盘|圆环|垫圈|截面|切片|薄片|外半径|内半径|\b(?:solid of revolution|revolved?|rotated about|disk method|washers?|cross-sections?|outer radius|inner radius)\b/gi },
  { what: 'how the curves run', with: 'plot with curve and area', words: /曲线|抛物线|图像|交点|围成|阴影|斜率|开口|极大值|极小值|拐点|渐近线|\b(?:curves?|parabola|intersections?|enclosed|slope|maximum|minimum|inflection|asymptote)\b/gi },
  { what: 'how a number moves from round to round', with: 'plot with fn "through(0,1, 1,2, 2,4, …)", the numbers of the table joined in order', words: /翻(?:了?一|上?一)?倍|加倍|减半|[上猛飞]涨|涨[到法成]|增长|衰减|下降|降[到为成回]|回落|越来越[快慢大小高低多少]|每(?:过完?|经过)?一?[个轮次年天代步][^，。；]{0,8}?(?:加|减|乘|涨|少)|指数|\b(?:doubl(?:es?|ing)|halv(?:es?|ing)|grows?|growth|decays?|drops? to|rises? to|climbs?|exponential(?:ly)?|(?:each|every|per) (?:round|year|step|day|epoch))\b/gi },
  { what: 'which piece of memory lands where', with: 'a diagram with this address split in two and an arrow through the table to its frame, or physics addressmap with these numbers', words: /页号|页表|页框|物理块|块号|页内偏移|逻辑地址|物理地址|虚拟地址|段表|段号|缓存行|组索引|栈顶|栈底|栈帧|堆区|\b(?:page (?:number|table)|frame(?: number)?|page offset|(?:logical|physical|virtual) address|cache line|stack (?:frame|pointer))\b/gi },
  { what: 'who runs when', with: 'chalk flow with these arrivals and running times', words: /到达时间|运行时间|等待时间|周转时间|先来先服务|短作业优先|时间片轮转|抢占|甘特图|\b(?:arrival time|burst time|waiting time|turnaround|first[- ]come|shortest job|round[- ]robin|preempt\w*|gantt)\b/gi },
  { what: 'which state leads to which', with: 'a diagram: one box per state, one named arrow per event', words: /就绪态?|运行态|阻塞态?|挂起|唤醒|状态转换|状态图|状态机|次态|\b(?:ready state|running state|blocked|suspended|state (?:diagram|machine|transition)|next state)\b/gi },
  { what: 'how the atoms are joined', with: 'chalk chemistry, molecule or a picture', words: /苯环|单键|双键|三键|羟基|羧基|氨基|醛基|手性碳|中心原子|孤对电子|键角|离去基团|亲核试剂|碳正离子|\b(?:double bond|single bond|triple bond|hydroxyl|carboxyl|chiral carbon|central atom|lone pairs?|bond angle|leaving group|nucleophile|carbocation)\b/gi },
  { what: 'how the whole group splits into parts', with: 'a diagram: the whole group on top, one arrow to each part, its count in value', words: /患病率|真有病|没有?病|健康人|灵敏度|特异度|误报|漏报|[真假]阳性|[真假]阴性|报阳性|先验概率|后验概率|\b(?:prevalence|sensitivity|specificity|(?:false|true) (?:positives?|negatives?)|prior|posterior)\b/gi },
  { what: 'how the apparatus is put together', with: 'a scene made of ware parts, whose liquid changes colour or level as you speak', words: /指示剂|酚酞|石蕊|甲基橙|无色|粉红|褪色|变色|烧瓶|锥形瓶|烧杯|试管|量筒|冷凝管|温度计|水银球|支管|酒精灯|滴定管|漏斗|集气瓶|洗气瓶|导管|水槽|盐桥|电解槽|\b(?:flask|beaker|test tube|condenser|thermometer|burette|funnel|salt bridge|delivery tube)\b/gi },
  { what: 'where the parts of the cell are', with: 'a diagram, a scene or a picture', words: /细胞膜|细胞核|细胞壁|线粒体|叶绿体|染色体|染色单体|着丝[粒点]|纺锤[体丝]|赤道板|高尔基体|内质网|核糖体|突触|囊泡|\b(?:cell membrane|nucleus|mitochondri\w+|chloroplasts?|chromosomes?|chromatids?|centromeres?|spindle|golgi|ribosomes?|synap\w+|vesicles?)\b/gi },
]
/** 绕 $x$ 轴旋转：去掉算式以后「轴旋转」还连着。 */
const plain = (text: string): string => text.replace(/\s*\$[^$]*\$\s*/g, ' ')
/** 这一步学习者听到的和看到的字。算式不看，里面的字母认不出是什么。 */
function wordsIn(step: Step): string {
  return [step.say, ...stepActions(step).flatMap((action) => (
    action.type === 'write' ? [action.text]
      : action.type === 'table' ? [action.label ?? '', ...action.rows.map((row) => row.join(' '))]
        : action.type === 'ask' ? [action.question, ...(action.options ?? [])] : []))].map(plain).join('\n')
}
const kinds = (text: string, words: RegExp): Set<string> => new Set([...text.matchAll(words)].map(([one]) => one.toLowerCase()))

/** 回答里又举了一个新的：「换一个新节点」「看一道没做过的新题」。 */
const ANOTHER = /换一?[个道条组]|另[一外][一]?[个道条组]|再[来看举]一?[个道条组]|新(?:的|一)?(?:例子?|节点|电路|斜面|三角形|图形?|题)|\b(?:another|a (?:new|different|second)) \w+/i

/** 一道题说的是哪种有形状的东西：同一题里说到两样才算。 */
export const shapesIn = (text: string): Pick<Shape, 'what' | 'with'> | undefined => SHAPES.find(({ words }) => kinds(plain(text), words).size >= 2)

/** 这一段少的是哪种图。不少就是 undefined。回答多半指着板上已经有的图，只管里面新举的那一个。 */
export function unpictured({ kind, steps, onBoard }: { readonly kind: SegmentKind; readonly steps: readonly Step[]; readonly onBoard: ReadonlyMap<string, Element> }): string | undefined {
  const from = kind === 'answer' ? steps.findIndex(({ say }) => ANOTHER.test(say)) : 0
  const own = from < 0 ? [] : steps.slice(from)
  if (own.length < 2) return undefined
  const typeOf = (action: ReturnType<typeof stepActions>[number]): string => ('target' in action ? onBoard.get(action.target)?.type ?? '' : action.type)
  if (own.flatMap(stepActions).some((action) => { const type = typeOf(action); return SIGHTS.has(type) && !WORDS_ONLY.has(type) })) return undefined
  const told = own.map(wordsIn)
  /** 出了题让他做的：题里的东西摆在哪，全靠他自己想，说到两样就该画出来。 */
  const asks = own.some((step) => stepActions(step).some(({ type }) => type === 'ask'))
  for (const { what, words, with: tool } of SHAPES) {
    // 至少两步在说它，或者一步里说了三样，才是这一段的正事
    const counts = told.map((text) => kinds(text, words).size)
    const first = counts.findIndex((many) => many >= 2)
    const at = first + from
    if (first < 0 || (!asks && counts.filter((many) => many >= 2).length < 2 && Math.max(...counts) < 3)) continue
    const ready = [...onBoard.values()].filter(({ type }) => SIGHTS.has(type) && !WORDS_ONLY.has(type)).map(({ id, type }) => `${id} (${type})`)
    return `step ${at + 1} speaks of ${what}, and the learner has only words, formulas or a table in front of them. A table cannot show that. Draw this very case (${tool}) with its own names and values at step ${at + 1} and speak to it${ready.length > 0 ? `, or bring back the drawing that shows exactly this case (${ready.join(', ')})` : ''}`
  }
  return undefined
}
