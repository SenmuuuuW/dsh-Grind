/** 预览用的一门课：假的接口照着真规则记账，点下去会真的往前走。`kind` 是从哪一步开始看。 */
import { addLessons } from '../../src/model/course/add.js'
import { courseView } from '../../src/model/course/guide.js'
import { lessonKey, localDay } from '../../src/model/course/types.js'
import type { Course, CourseKind, CourseView, PlanLesson, Quiz } from '../../src/model/course/types.js'
import type { Work } from '../../src/model/course/work.js'
import type { LectureView } from '../../src/model/lecture/types.js'
import { LESSON_RULES } from '../../src/model/rules.js'

const now = new Date().toISOString()
const at = (days: number): string => localDay(new Date(Date.now() + days * 86_400_000))
const lesson = (id: string, title: string, goal: string, points: string[], day: number, minutes = 20, kind: PlanLesson['kind'] = 'lesson', unit?: string): PlanLesson => ({ id, kind, title, goal, points, day, minutes, ...(unit ? { unit } : {}) })
const LESSONS = [
  lesson('l1', '先看看哪里会丢分', '知道自己最该补哪几块', ['极限', '求导', '应用题各两三道'], 1, 15, 'test'),
  lesson('l2', '极限到底在问什么', '能说清楚「无限接近」是什么意思，会判断左右极限', ['左极限和右极限', '无穷小比大小', '什么时候不存在'], 1, 25),
  lesson('l3', '平均速度', '能用两点算出平均变化率，知道它在图上是哪条线', ['割线', '时间间隔越来越小', '和瞬时速度的差别'], 1, 20),
  lesson('l4', '求导的几条规则', '看到常见函数能直接写出导数', ['乘法法则', '链式法则', '最容易漏的那一步'], 2, 30),
  lesson('l5', '用导数找最大最小值', '能把应用题写成函数再求最值', ['列式子', '找驻点', '检查端点'], 2, 30),
  lesson('l6', '模拟考', '按真题的样子走一遍', ['全部内容'], 3, 40, 'test'),
]
/** 二十节的长课。`units` 为真时导师写了单元名；为假时像以前排的课那样没有，单元靠测试来分。 */
const LONG = (units: boolean): PlanLesson[] => {
  const plan: [string, [string, string[], ('test' | undefined)?][]][] = [
    ['向量和方程组', [['向量：有方向的量', ['箭头和坐标', '相加', '拉长缩短', '线性组合']], ['点积和夹角', ['点积怎么算', '垂直就是零', '投影']], ['方程组的两种看法', ['按行看：直线相交', '按列看：凑出一个向量']], ['消元法', ['主元', '行变换', '没有解的样子']], ['阶段测验一：向量和方程组', ['前面四节'], 'test']]],
    ['矩阵和空间', [['矩阵就是一次变换', ['每一列去了哪', '旋转和剪切', '两次变换相乘']], ['逆矩阵', ['倒着走回去', '什么时候回不去']], ['行列式', ['面积放大了多少', '等于零意味着压扁', '符号和翻面']], ['子空间和基', ['张成', '线性无关', '维数']], ['秩', ['列空间', '零空间', '维数加起来不变']], ['阶段测验二：矩阵和空间', ['前面五节'], 'test']]],
    ['正交和特征值', [['投影和最小二乘', ['离得最近的点', '拟合一条直线']], ['正交基', ['Gram–Schmidt', '正交矩阵']], ['特征值和特征向量', ['方向不变的向量', '特征方程', '怎么求']], ['对角化', ['换一组坐标看', '矩阵的很多次方']], ['阶段测验三：正交和特征值', ['前面四节'], 'test']]],
    ['奇异值分解', [['对称矩阵和二次型', ['总能对角化', '正定']], ['奇异值分解', ['转、拉、再转', '$A = U\\Sigma V^{\\top}$ 怎么读']], ['用它压缩一张图', ['只留最大的几个', '丢了什么']], ['综合测验：从方程组到奇异值分解', ['整门课'], 'test']]],
  ]
  let no = 0
  return plan.flatMap(([unit, list]) => list.map(([title, points, kind]) => { no += 1; return lesson(`l${no}`, title, kind ? '看看这几节哪里还没拿稳' : `能用自己的话讲清楚「${title}」，并算对一道小题`, points, no * 2 - 1, kind ? 30 : 35, kind ?? 'lesson', units ? unit : undefined) }))
}
/** 一整门大学的课：九个单元，各单元不一样长。 */
const BIG = (): PlanLesson[] => {
  const units: [string, string[]][] = [
    ['线性方程组（Systems of linear equations）', ['方程组的几何意义', '高斯消元', '简化行阶梯形', '秩与解的结构']], ['向量与矩阵（Vectors and matrices）', ['向量与线性组合', '矩阵乘法', '逆矩阵', '初等矩阵', 'LU 分解']],
    ['行列式（Determinants）', ['行列式与面积', '行列式的计算']], ['向量空间（Vector spaces）', ['子空间', '张成与线性无关', '基与维数', '列空间与零空间', '秩—零化度定理', '坐标变换']], ['线性映射（Linear maps）', ['线性映射与矩阵', '核与像', '相似矩阵']],
    ['特征值与特征向量（Eigenvalues and eigenvectors）', ['特征方程', '对角化', '矩阵的幂', '复特征值', '马尔可夫矩阵']], ['正交性（Orthogonality）', ['内积与正交', '正交投影', '格拉姆–施密特正交化', '最小二乘', 'QR 分解']], ['二次型（Quadratic forms）', ['对称矩阵与谱定理', '正定矩阵']], ['奇异值分解（Singular value decomposition）', ['奇异值', '低秩近似', '主成分分析']],
  ]
  let no = 0
  return units.flatMap(([unit, titles]) => [...titles, `${unit.split('（')[0]!}检测`].map((title, i, all) => { no += 1; const test = i === all.length - 1; return lesson(`l${no}`, title, `能自己算对一道「${title}」的小题`, test ? ['这个单元'] : ['一个新名字', '怎么算', '哪里容易错'], no, test ? 12 : 10, test ? 'test' : 'lesson', unit) }))
}
const quiz = (lessonId: string, no: number, answers: Quiz['answers']): Quiz => ({
  v: 1, sessionId: 's-now', lessonId, no, createdAt: now, answers,
  questions: [
    { question: '一辆车 2 小时走了 100 公里，中间堵了半小时。它的平均速度是多少？', options: ['50 公里/小时', '40 公里/小时', '说不出来，因为中间停过', '66 公里/小时'], right: 0, point: 1, why: '平均速度只看总路程和总时间，中间停没停都算在里面。常见的错是把堵车的半小时扣掉。' },
    { question: '函数 $f(x) = x^2$ 从 $x = 1$ 到 $x = 3$ 的平均变化率是？', options: ['2', '4', '8', '$\\frac{9}{2}$'], right: 1, point: 1, why: '$\\frac{9 - 1}{3 - 1} = 4$。只算 9 − 1 就停下，会得到 8。' },
    { question: '把两个时间点越靠越近，割线会变成什么？', options: ['水平线', '还是割线，不会变', '那一点的切线', '曲线本身'], right: 2, point: 2, why: '割线的斜率是平均速度，极限位置就是切线，斜率是瞬时速度。' },
    { question: '下面哪种情况里，平均速度等于每一刻的速度？', options: ['一直加速', '匀速', '先快后慢', '来回跑一圈'], right: 1, point: 3, why: '匀速时每一刻都一样快，平均下来还是它。' },
  ],
})

/** 多选题：对的有三项。 */
const SEVERAL: Quiz['questions'][number] = { question: '罗尔定理要用到下面哪几个条件？', options: ['$f(x)$ 在闭区间 $[a, b]$ 上连续', '$f(x)$ 在开区间 $(a, b)$ 内可导', '$f\'(x)$ 处处为正', '两端函数值相等：$f(a) = f(b)$'], right: [0, 1, 3], point: 2, why: '导数处处为正时函数一直往上走，两端函数值不可能相等。常漏掉的是「在开区间内可导」，少了它，尖角的地方就没有切线。' }

/** `half` 和 `lesson` 一样是上到一半，只是这一节照以前的讲法写的。 */
export function fakeCourse(state: string, sessionId: string, topic: string, board: LectureView): { view: () => CourseView; busy: () => boolean; call: (path: string, body: Record<string, unknown>) => void } {
  const kind = state === 'half' ? 'lesson' : state === 'several' ? 'quiz' : state
  let marks: { rules?: number; kept?: number } = state === 'half' ? {} : { rules: LESSON_RULES }
  const long = kind === 'long' || kind === 'old' || kind === 'big'
  const lessons = kind === 'big' ? BIG() : long ? LONG(kind === 'long') : LESSONS
  const from = long ? 4 : ['basics', 'asked', 'planning', 'draft', 'route', 'lesson', 'quiz', 'marked', 'result', 'done'].indexOf(kind)
  const way: CourseKind = long ? 'long' : 'review'
  let course: Course = { v: 1, sessionId, kind: way, topic, locale: 'zh', createdAt: now, rounds: [], lastLesson: lessons.length }
  const asked = { id: 'r-1', askedAt: now, questions: [
    { question: '下面哪一步你能自己做完？', options: ['算 lim(x→2) (x² − 4)/(x − 2)', '求 f(x) = 3x² 的导数', '写出 y = x³ 在 x = 1 处的切线', '都还不行'], multi: true },
    { question: '卷子上最怕哪种题？', options: ['求极限的计算题', '用定义证明', '应用题', '画图和看图'] },
  ] }
  if (from >= 1) course = { ...course, basics: [{ question: '什么时候考？', answer: '明天' }, { question: '现在是什么感觉？', answer: '听过课，但一做题就错' }, { question: '想考到什么程度？', answer: '稳稳八十分' }], rounds: [asked] }
  if (from >= 2) course = { ...course, rounds: [{ ...asked, answers: ['求 f(x) = 3x² 的导数', '应用题'], answeredAt: now }] }
  if (from >= 3) course = { ...course, plan: { rev: 1, note: '你说应用题最怕，所以把找最大最小值放在第二天，先补极限和平均速度这两块地基。', by: 'tutor', lessons } }
  if (from >= 4) course = { ...course, confirmedAt: now, startOn: at(kind === 'long' ? -10 : 0), open: long ? undefined : from === 9 ? 'l6' : 'l3' }
  let quizzes: Quiz[] = from >= 4 ? [quiz('l1', 1, [0, 2, 2, null]), quiz('l2', 1, [0, 1, 2, 1])] : []
  const taught = new Set(from === 9 ? ['l2', 'l3', 'l4', 'l5'] : from >= 6 ? ['l2', 'l3'] : from >= 4 ? ['l2'] : [])
  const started = new Set([...taught, ...(from >= 5 ? ['l3'] : [])])
  if (kind === 'quiz') { const plain = quiz('l3', 1, []); quizzes.push(state === 'several' ? { ...plain, questions: [SEVERAL, ...plain.questions.slice(0, 2)] } : plain) }
  if (kind === 'marked') quizzes.push(quiz('l3', 1, [0]))
  if (kind === 'result') quizzes.push(quiz('l3', 1, [0, 2, 2, null]))
  if (from === 9) quizzes = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'].map((id) => quiz(id, 1, [0, 1, 2, id === 'l1' ? null : 1]))
  if (long) {
    quizzes = kind === 'old' ? [] : ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'].map((id, i) => quiz(id, 1, [0, i % 3 ? 1 : 2, 2, i === 3 ? null : 1]))
    for (const id of kind === 'old' ? [] : ['l1', 'l2', 'l3', 'l4', 'l6']) taught.add(id)
    for (const id of [...taught, ...(kind === 'old' ? ['l1'] : ['l7'])]) started.add(id)
  }
  const covered: LectureView = { ...board, segments: board.segments.map((segment, i) => ({ ...segment, covers: [i + 1] })) }
  const lectureOf = (id: string): LectureView | undefined => started.has(id)
    ? { ...covered, lecture: { ...board.lecture, ...marks, sessionId: lessonKey(sessionId, id), topic: lessons.find((one) => one.id === id)!.title, ...(taught.has(id) ? { finishedAt: now } : {}) } } : undefined
  const change = (next: Partial<Course>): void => { course = { ...course, ...next } }
  let [writing, given] = [false, lessons.length]
  /** 说了想多学，过几秒加上两节：说了单元名就加在那个单元里，没说就在最后加一个单元。 */
  const more = (request: string): void => {
    const plan = course.plan!
    const unit = /^「(.+)」这个单元/.exec(request)?.[1]
    const last = unit === undefined ? plan.lessons.at(-1)! : plan.lessons.filter((one) => one.unit === unit).at(-2) ?? plan.lessons[0]!
    const fresh = (unit === undefined ? ['张量与多重线性', '矩阵微积分'] : ['换两支箭头再走一遍', '五道小题']).map((title, i) => lesson(`l${(given += 1)}`, title, `能自己算对一道「${title}」的小题`, ['一个新名字', '怎么算'], last.day + i + 1, 10, 'lesson', unit ?? '往前再走一步（Further topics）'))
    const route = addLessons(plan.lessons, started, fresh, { after: last.id })
    if (typeof route !== 'string') change({ plan: { rev: plan.rev + 1, by: 'tutor', note: unit === undefined ? '在最后加了一个单元，前面的都没动。' : `「${unit}」拆细了，多了两节，别的都没动。`, lessons: route } })
    writing = false
  }
  // `result` 是刚做完小测、课后题还没写；交上去以后过几秒导师回话，第一次总说第 3 步不对，第二次说对了
  let works: Work[] = kind === 'result' ? [{ v: 1, sessionId, lessonId: 'l3', createdAt: now, question: '一辆车 $t$ 秒走了 $s=t^2$ 米。**自己写一遍**：从 $t=1$ 到 $t=1+h$ 的平均速度是多少？$h$ 越来越小的时候，它靠近哪个数？', turns: [] }] : []
  const review = (): void => { works = works.map((one) => ({ ...one, turns: one.turns.map((turn, i) => (i < one.turns.length - 1 ? turn : { ...turn, review: turn.lines.length === 0
    ? { at: now, verdict: 'stuck' as const, line: 0, say: '先别管 $h$。从 $t=1$ 到 $t=3$，走了几米、用了几秒？', before: { title: '把 $(1+h)^2$ 拆开', why: '后面每一步都要用到它，现在拆不开就会一直卡在第一步。' } }
    : one.turns.length > 1 ? { at: now, verdict: 'right' as const, say: '每一步都站得住。最后那句「靠近 2」说得很清楚。' }
      : { at: now, verdict: turn.stuck ? 'stuck' as const : 'wrong' as const, line: Math.min(3, turn.lines.length), say: '拿 $h=1$ 代进去试一下：左边是 $2^2=4$，右边是 $1+1=2$。中间少了哪一项？' } })) })); writing = false }
  return {
    view: () => courseView({ course, quizzes, works, lectureOf }),
    busy: () => writing,
    call: (path, body) => {
      if (path === '/plan/ask') { writing = true; setTimeout(() => more(String(body.request)), 4000) }
      if (path === '/work') { works = works.map((one) => ({ ...one, turns: [...one.turns, { at: now, lines: body.lines as string[], ...(body.stuck ? { stuck: true } : {}) }] })); writing = true; setTimeout(review, 4000) }
      if (path === '/work/skip') works = works.map((one) => ({ ...one, skippedAt: now }))
      if (path === '/work/bridge') works = works.map((one) => ({ ...one, bridge: body.yes ? 'yes' as const : 'no' as const }))
      if (path === '/work/switch') change({ homework: body.on as boolean })
      if (path === '/basics') change({ basics: body.answers as Course['basics'] & {}, rounds: [asked] })
      if (path === '/answers') { change({ rounds: [{ ...asked, answers: body.answers as (string | null)[], answeredAt: now }] }); setTimeout(() => change({ plan: { rev: 1, note: '先补地基，再练应用题。', by: 'tutor', lessons } }), 4000) }
      if (path === '/plan/edit') change({ plan: { ...course.plan!, rev: course.plan!.rev + 1, by: 'learner', lessons: (body.lessons as (PlanLesson & { id?: string })[]).map((one, i) => ({ ...one, id: one.id ?? `l${20 + i}` })) } })
      if (path === '/plan/confirm') change({ confirmedAt: now, startOn: at(0) })
      if (path === '/lesson') { change({ open: body.lessonId as string }); started.add(body.lessonId as string) }
      if (path === '/quiz' || (path === '/lesson' && lessons.find(({ id }) => id === body.lessonId)?.kind === 'test')) {
        const no = Math.max(0, ...quizzes.filter((one) => one.lessonId === body.lessonId).map((one) => one.no))
        if (path === '/quiz' || no === 0) setTimeout(() => quizzes.push(quiz(body.lessonId as string, no + 1, [])), 3000)
      }
      if (path === '/lesson/rest') marks = { rules: LESSON_RULES }
      if (path === '/lesson/keep') marks = { kept: LESSON_RULES }
      if (path === '/quiz/answer') quizzes = quizzes.map((one) => (one.lessonId === body.lessonId && one.no === body.no ? { ...one, answers: [...one.answers, body.choice as Quiz['answers'][number]] } : one))
    },
  }
}
