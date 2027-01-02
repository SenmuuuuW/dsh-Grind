/** 实验按「学科 → 分支」摆放。哪个实验归哪个分支只登记在 `topic-groups.ts`，这里只管怎么分到书架上、叫什么名字。 */
import { branches } from '../../src/model/lecture/labs/topic-groups.js'
import { studies } from '../../src/model/lecture/physics/registry.js'
import { topics } from '../lessons/labs/cases.js'
import type { Pair } from '../lessons/labs/cases.js'

type Subjects = typeof branches
type BranchOf<S extends keyof Subjects> = keyof Subjects[S]

/** 少登记一个分支，类型检查就过不去。 */
const NAMES: { readonly [S in keyof Subjects]: Readonly<Record<BranchOf<S>, Pair>> } = {
  computing: {
    structures: ['数据结构', 'Data structures'], theory: ['计算理论', 'Theory'], appliedAI: ['视觉、语音和推荐', 'Vision, speech, ranking'],
    cpu: ['处理器', 'Processors'], os: ['操作系统', 'Operating systems'], digital: ['数的表示', 'Bits and numbers'],
    graph: ['图和搜索', 'Graphs and search'], programming: ['编程语言', 'Programming'], algorithms: ['算法', 'Algorithms'],
    compiler: ['编译器', 'Compilers'], database: ['数据库', 'Databases'], memory: ['内存', 'Memory'],
    distributed: ['分布式', 'Distributed systems'], security: ['安全', 'Security'], networks: ['网络', 'Networks'],
    learning: ['机器学习', 'Machine learning'], graphics: ['图形学', 'Graphics'], quality: ['软件工程', 'Software engineering'],
    intersections: ['交叉应用', 'Crossovers'], interaction: ['人机交互', 'Interaction'],
  },
  engineering: {
    structures: ['受力和传动', 'Structures'], signals: ['信号', 'Signals'], control: ['控制', 'Control'], drives: ['电机驱动', 'Motors and drives'],
    devices: ['半导体器件', 'Semiconductors'], foundry: ['芯片工艺', 'Chip making'], electrical: ['三相电', 'Three-phase power'],
    electronics: ['电路', 'Circuits'], cad: ['制图', 'Drawing and CAD'], power: ['电网', 'Power grid'],
    embedded: ['单片机', 'Embedded'], transport: ['传输', 'Transport'],
  },
  mathematics: {
    algebra: ['抽象代数', 'Abstract algebra'], analysis: ['分析', 'Analysis'], flows: ['动力系统', 'Dynamical systems'],
    differential: ['多元微积分和微分方程', 'Multivariable, ODEs'], calculus: ['微积分', 'Calculus'], geometry: ['几何和函数', 'Geometry, functions'],
    fourier: ['傅里叶和小波', 'Fourier, wavelets'], linear: ['线性代数', 'Linear algebra'], probability: ['概率统计', 'Probability, statistics'],
    discrete: ['离散数学', 'Discrete maths'], numerics: ['数值和优化', 'Numerics, optimization'], applications: ['应用', 'Applications'],
    numbers: ['数论', 'Number theory'], topology: ['拓扑', 'Topology'], algebraicGeometry: ['代数几何', 'Algebraic geometry'],
    logic: ['逻辑和集合', 'Logic and sets'], categories: ['范畴论', 'Categories'],
  },
  physics: {
    interdisciplinary: ['交叉物理', 'Crossovers'], qft: ['粒子和场', 'Particles and fields'], crystals: ['凝聚态', 'Condensed matter'],
    astrophysics: ['天体物理', 'Astrophysics'], nuclear: ['原子核', 'Nuclear'], atomic: ['原子和量子信息', 'Atoms and qubits'],
    statmech: ['统计物理', 'Statistical physics'], relativity: ['广义相对论', 'Gravity'], photonics: ['光子学', 'Photonics'],
    continuum: ['连续介质', 'Continua'], mechanics: ['力学', 'Mechanics'], analytical: ['分析力学', 'Analytical mechanics'],
    dynamics: ['转动和能量', 'Rotation and energy'], fluids: ['流体', 'Fluids'], thermal: ['热学', 'Heat'], waves: ['波和声', 'Waves and sound'],
    quantum: ['量子力学', 'Quantum mechanics'], optics: ['光学', 'Optics'], spacetime: ['狭义相对论', 'Special relativity'],
    electric: ['电路和电场', 'Circuits, charge'], fields: ['电磁', 'Electromagnetism'],
  },
  chemistry: { chemistry: ['化学', 'Chemistry'] },
  biochemistry: { molecules: ['生物分子', 'Biomolecules'], metabolism: ['能量代谢', 'Metabolism'] },
  biology: { biology: ['生物', 'Biology'] },
  economics: { economics: ['经济金融', 'Economics'] },
  earth: { earth: ['地理天文', 'Earth and sky'] },
  history: { history: ['历史', 'History'] },
  language: { language: ['语言', 'Language'] },
  music: { music: ['音乐', 'Music'] },
}

type Key = { [S in keyof Subjects]: `${S}.${BranchOf<S> & string}` }[keyof Subjects]
const AI: readonly Key[] = ['computing.learning', 'computing.appliedAI']
/** 同一科里，先学到的排前面；没写的跟在后面。 */
const FIRST: readonly Key[] = [
  'mathematics.geometry', 'mathematics.calculus', 'mathematics.linear', 'mathematics.probability', 'mathematics.differential', 'mathematics.discrete', 'mathematics.logic',
  'physics.mechanics', 'physics.fields', 'physics.electric', 'physics.thermal', 'physics.waves', 'physics.optics', 'physics.fluids',
  'computing.algorithms', 'computing.structures', 'computing.programming', 'computing.networks', 'computing.os', 'computing.cpu', 'computing.learning',
  'engineering.electronics', 'engineering.structures', 'engineering.drives', 'engineering.cad',
]

export interface Lab { readonly key: string; readonly title: Pair; readonly why: Pair }
export interface Branch { readonly key: string; readonly name: Pair; readonly labs: readonly Lab[] }
/** `cover`：拿这个词去挑封面，用的是主页那一套画。 */
export interface Subject { readonly key: string; readonly name: Pair; readonly cover: string; readonly branches: readonly Branch[]; readonly count: number }

const labOf = (key: string): Lab => ({ key, title: topics[key]!, why: [studies[key]!.why, studies[key]!.whyEn] })
const all = new Map<string, Branch>(Object.entries(branches).flatMap(([subject, rows]) => Object.entries(rows as Record<string, string>).map(([branch, row]): [string, Branch] => {
  const key = `${subject}.${branch}`
  return [key, { key, name: (NAMES as Record<string, Record<string, Pair>>)[subject]![branch]!, labs: row.split(' ').filter((lab) => lab in topics).map(labOf) }]
})))
const rank = ({ key }: Branch): number => { const at = (FIRST as readonly string[]).indexOf(key); return at < 0 ? FIRST.length : at }
const shelf = (key: string, name: Pair, cover: string, has: (branch: string) => boolean): Subject => {
  const rows = [...all.values()].filter((branch) => has(branch.key) && branch.labs.length > 0).sort((a, b) => rank(a) - rank(b))
  return { key, name, cover, branches: rows, count: rows.reduce((sum, { labs }) => sum + labs.length, 0) }
}
const isAI = (key: string): boolean => (AI as readonly string[]).includes(key)
const from = (...subjects: (keyof Subjects)[]) => (key: string): boolean => subjects.some((subject) => key.startsWith(`${subject}.`))

export const SUBJECTS: readonly Subject[] = [
  shelf('math', ['数学', 'Mathematics'], '数学', from('mathematics')),
  shelf('physics', ['物理', 'Physics'], '物理', from('physics')),
  shelf('computing', ['计算机', 'Computing'], '编程', (key) => from('computing')(key) && !isAI(key)),
  shelf('ai', ['人工智能', 'AI'], '人工智能', isAI),
  shelf('engineering', ['电路和工程', 'Engineering'], '电路', from('engineering')),
  shelf('life', ['化学和生物', 'Chemistry and biology'], '生物', from('chemistry', 'biochemistry', 'biology')),
  shelf('society', ['经济、地理和人文', 'Economics, earth, humanities'], '地理', from('economics', 'earth', 'history', 'language', 'music')),
]
/** 书架上从头到尾的次序，「上一个」「下一个」照这个翻。 */
export const LABS: readonly Lab[] = SUBJECTS.flatMap((subject) => subject.branches.flatMap(({ labs }) => labs))
export const labAt = (key: string): number => LABS.findIndex((lab) => lab.key === key)

const missing = Object.keys(topics).filter((key) => labAt(key) < 0)
if (missing.length > 0) console.warn('这些实验还没登记到 topic-groups.ts，书架上找不到：', missing)
