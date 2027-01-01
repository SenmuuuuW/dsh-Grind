/** 预览用的几块白板，把每一种画法都过一遍。跟真课一样先过一遍规则检查，写错了预览直接报错。 */
import { checkSteps } from '../../src/model/lecture/check.js'
import type { Segment, Step } from '../../src/model/lecture/types.js'

const board = (title: string, steps: Step[], seq = 1): Segment => {
  const issues = checkSteps({ kind: 'lesson', steps, onBoard: new Map(), checkTex: () => null })
  if (issues.length) throw new Error(`${title}: ${JSON.stringify(issues)}`)
  return { v: 1, id: `seg-${seq}`, sessionId: 's-now', seq, kind: "lesson" as const, title, steps, createdAt: new Date().toISOString() }
}

const VECTORS = [
  board('把两支箭头拼成新的箭头', [
    { say: '先看两支箭头。u 往右两格往上一格，v 往左一格往上两格。', do: { type: 'plane', id: 'p1', vectors: [{ name: 'u', x: 2, y: 1 }, { name: 'v', x: -1, y: 2 }], label: '两支箭头' } },
    { say: '把它们的倍数加起来，就叫线性组合。', do: { type: 'write', id: 'n1', style: 'key', text: '**线性组合**：把几支箭头各自拉长几倍，再首尾接起来\n$$\\vec{w} = a\\,\\vec{u} + b\\,\\vec{v}$$' } },
    { say: '比如 u 取两倍，v 取一倍，它们接起来落在这里。', do: { type: 'vector', target: 'p1', name: 'w', combo: [{ of: 'u', by: 2 }, { of: 'v', by: 1 }], label: '$2u+v$' } },
    { say: '用数字写一遍，每一行各算各的。', do: { type: 'derive', id: 'd1', lines: [
      { tex: '2\\begin{pmatrix}2\\\\1\\end{pmatrix}+\\begin{pmatrix}-1\\\\2\\end{pmatrix}', why: '先把式子摆好' },
      { tex: '=\\begin{pmatrix}4\\\\2\\end{pmatrix}+\\begin{pmatrix}-1\\\\2\\end{pmatrix}', why: '每个分量都乘 2' },
      { tex: '=\\begin{pmatrix}3\\\\4\\end{pmatrix}', why: '上面加上面，下面加下面' },
    ] } },
    { say: '有一个地方很容易错。', do: { type: 'write', id: 'n2', style: 'careful', text: '倍数可以是负数。$-2u$ 是掉过头来再拉长，不是「不能乘」。' } },
    { say: '轮到你了。', do: { type: 'ask', question: '已知 $u=(2,1)$，$v=(-1,2)$，那么 $u - 2v$ 是多少？', options: ['$(4,-3)$', '$(0,5)$', '$(3,-1)$'] } },
  ]),
]
const MATRIX = [
  board('矩阵把整个平面推歪', [
    { say: '矩阵不只是一堆数，它会把整个平面一起推动。', do: { type: 'plane', id: 'p1', square: true, vectors: [{ name: 'i', x: 1, y: 0 }, { name: 'j', x: 0, y: 1 }] } },
    { say: '第一列说的是 i 去了哪里，第二列说的是 j 去了哪里。', do: { type: 'write', id: 'n1', text: '矩阵的**每一列**，就是一支基准箭头的新家：\n$$A=\\begin{pmatrix}2&1\\\\0&1.5\\end{pmatrix}$$' } },
    { say: '看，整个网格跟着倒过去了，中间那块方格也变大了。', do: { type: 'transform', target: 'p1', matrix: [2, 1, 0, 1.5], label: '乘上 $A$' } },
    { say: '面积变成了几倍，就是行列式。', do: { type: 'write', id: 'n2', style: 'key', text: '**行列式**说的是面积变成几倍\n$$\\det A = 2\\times 1.5 - 1\\times 0 = 3$$' } },
    { say: '解方程组的时候，把数字写成一张表来消。', do: { type: 'table', id: 't1', style: 'augmented', rows: [['1', '2', '5'], ['3', '4', '6']], label: '第二行减去第一行的 3 倍' } },
    { say: '盯住第二行。', do: { type: 'light', target: 't1', row: 2 } },
    { say: '减去三倍的第一行，前面就变成了零。', do: { type: 'fill', target: 't1', row: 2, values: ['0', '-2', '-9'] } },
  ]),
]
const CURVE = [
  board('割线怎样变成切线', [
    { say: '这是时间和路程的关系。', do: { type: 'plot', id: 'g1', fn: 'x^2', xMin: 0, xMax: 3, label: '$s = t^2$' } },
    { say: '在一这个点上，贴着曲线放一根直尺。', do: { type: 'point', target: 'g1', x: 1, tangent: true } },
    { say: '点往右走，直尺越来越陡，说明越跑越快。', do: { type: 'point', target: 'g1', x: 2, tangent: true, label: '更快了' } },
    { say: '写成式子。', do: { type: 'derive', id: 'd1', lines: [
      { tex: '\\frac{(t+h)^2-t^2}{h}', why: '一小段时间里的平均速度' }, { tex: '=\\frac{2th+h^2}{h}', why: '展开，$t^2$ 抵消' }, { tex: '=2t+h \\;\\to\\; 2t', why: '让 $h$ 越来越小' },
    ] } },
    { say: '再把速度也画上来。', do: { type: 'curve', target: 'g1', fn: '2*x', label: '速度 $2t$' } },
    { say: '这一块面积，就是走过的路。', do: { type: 'area', target: 'g1', from: 0, to: 1, label: '路程' } },
  ]),
]
/** 上限是一条线，实际做到多少是一个点：点能离开线。 */
const LIMIT = [
  board('工人和机器', [
    { say: '一共就这么多人手。多种一点粮，就少造几台机器。', do: { type: 'plot', id: 'g1', fn: '20 - 0.8*x', xMin: 0, xMax: 25, label: '人手用满时的上限', xLabel: '小麦（斤）', yLabel: '机器（台）' } },
    { say: '现在有人闲着。粮有 10 斤，机器只有 8 台。', do: { type: 'point', target: 'g1', name: 'now', x: 10, y: 8, label: '有人闲着' } },
    { say: '人都用上，10 斤粮最多配 12 台。', do: { type: 'point', target: 'g1', name: 'full', x: 10, y: 12, label: '刚好用满' } },
    { say: '16 台，眼下做不到。', do: { type: 'point', target: 'g1', name: 'far', x: 10, y: 16, label: '做不到' } },
    { say: '记一句。', do: { type: 'write', id: 'n1', style: 'key', text: '**线**是上限，**点**是现在真的做到多少。' } },
    { say: '粮还是 10 斤，把闲着的人叫去造机器，你拖拖看，最多能造几台。' },
  ]),
]
const FACTS = [
  board('几件事放在一起比', [
    { say: '先看先后顺序。', do: { type: 'timeline', id: 'l1', events: [{ when: '1687', what: '牛顿写出三条运动定律' }, { when: '1865', what: '麦克斯韦把电和磁写成一组方程' }, { when: '1905', what: '爱因斯坦提出 $E=mc^2$' }] } },
    { say: '再把几种显卡的速度放在一起。', do: { type: 'bars', id: 'b1', label: '每秒能搬多少数据', unit: ' GB/s', items: [{ label: '普通内存', value: 80 }, { label: '显存', value: 1000 }, { label: '芯片里的缓存', value: 5200 }] } },
    { say: '用表格对一下差别。', do: { type: 'table', id: 't1', rows: [['', '列表', '元组'], ['能不能改', '能', '不能'], ['写法', '`[1, 2]`', '`(1, 2)`'], ['什么时候用', '东西会变多变少', '几个值固定在一起']] } },
    { say: '看这一行。', do: { type: 'light', target: 't1', row: 1 } },
    { say: '举个例子。', do: { type: 'write', id: 'n1', style: 'example', text: '购物车会加会减，用**列表**；一个点的坐标用**元组**。' } },
  ]),
]
/** 箭头上写了字的图，都是真模型写过的。 */
const EDGES = [
  board('谁挡住了谁', [
    { say: '宇航员绕到了靠太阳的那一边。', do: { type: 'diagram', id: 'd0', nodes: [{ id: 'sun', label: '太阳', row: 0, col: 0, value: '发出阳光' }, { id: 'moon', label: '月球', row: 0, col: 2, value: '朝太阳的左半边亮' }, { id: 'man', label: '宇航员', row: 1, col: 1, value: '在靠太阳的一边看' }], edges: [{ from: 'sun', to: 'moon', label: '照亮左半边' }, { from: 'man', to: 'moon', label: '正对亮面，看见整个亮圆面' }] } },
    { say: '月食的时候，地球挡在中间。', do: { type: 'diagram', id: 'd1', nodes: [{ id: 'sun', label: '太阳', row: 0, col: 0, value: '发出阳光' }, { id: 'earth', label: '地球', row: 0, col: 1, value: '挡在中间' }, { id: 'moon', label: '月亮', row: 0, col: 2, value: '走进地影' }], edges: [{ from: 'sun', to: 'earth', label: '阳光送到这里' }, { from: 'earth', to: 'moon', label: '地球的影子' }] } },
    { say: '记住这个顺序。', do: { type: 'write', id: 'n1', style: 'key', text: '月食：太阳 → **地球** → 月亮' } },
    { say: '月亮的光是反射来的。', do: { type: 'diagram', id: 'd2', nodes: [{ id: 'sun', label: '太阳', row: 0, col: 0, value: '发出阳光' }, { id: 'moon', label: '月亮', row: 0, col: 2, value: '反射阳光' }, { id: 'earth', label: '地球', row: 1, col: 2, value: '我们在这里' }], edges: [{ from: 'sun', to: 'moon', label: '阳光' }, { from: 'moon', to: 'earth', label: '反射光' }] } },
    { say: '新月的时候，暗面朝着我们。', do: { type: 'diagram', id: 'd3', nodes: [{ id: 'sun', label: '太阳', row: 0, col: 0, value: '发出阳光' }, { id: 'moon', label: '月球', row: 0, col: 1, value: '在太阳和地球中间' }, { id: 'earth', label: '地球', row: 0, col: 2, value: '我们在这里' }], edges: [{ from: 'sun', to: 'moon', label: '照亮朝太阳的一面' }, { from: 'moon', to: 'earth', label: '暗面朝着我们' }] } },
    { say: '取数据要来回两趟。', do: { type: 'diagram', id: 'd4', nodes: [{ id: 'cpu', label: 'CPU', row: 0, col: 0 }, { id: 'ram', label: '内存', row: 0, col: 1 }], edges: [{ from: 'cpu', to: 'ram', label: '地址' }, { from: 'ram', to: 'cpu', label: '数据' }] } },
  ]),
]
/** 方块在箭头上走，箭头上本来就写着字：知乎上有人截到过两样字叠在一起。 */
const MOVES = [
  board('同步复制：等复制完再确认', [
    { say: '应用写进主库，主库再复制给从库。', do: { type: 'diagram', id: 'm0', nodes: [{ id: 'app', label: '应用', row: 0, col: 0, value: '确认写入、发出读取' }, { id: 'main', label: '主库', row: 1, col: 0, value: '唯一接收写入' }, { id: 'copy', label: '从库', row: 1, col: 1, value: '只读副本' }], edges: [{ from: 'app', to: 'main', label: '写' }, { from: 'main', to: 'copy', label: '复制' }, { from: 'copy', to: 'app', label: '读' }] } },
    { say: '这一步正在复制。', do: { type: 'send', target: 'm0', from: 'main', to: 'copy', label: '复制中' } },
  ]),
  board('写进去', [
    { say: '还是这张图。', do: { type: 'diagram', id: 'm1', nodes: [{ id: 'app', label: '应用', row: 0, col: 0, value: '确认写入、发出读取' }, { id: 'main', label: '主库', row: 1, col: 0, value: '唯一接收写入' }, { id: 'copy', label: '从库', row: 1, col: 1, value: '只读副本' }], edges: [{ from: 'app', to: 'main', label: '写' }, { from: 'main', to: 'copy', label: '复制' }, { from: 'copy', to: 'app', label: '读' }] } },
    { say: '应用把新的预约写进主库。', do: { type: 'send', target: 'm1', from: 'app', to: 'main', label: '新的预约' } },
  ], 2),
  board('两趟', [
    { say: '取数据要来回两趟。', do: { type: 'diagram', id: 'm2', nodes: [{ id: 'cpu', label: 'CPU', row: 0, col: 0 }, { id: 'ram', label: '内存', row: 0, col: 1 }], edges: [{ from: 'cpu', to: 'ram', label: '地址' }, { from: 'ram', to: 'cpu', label: '数据' }] } },
    { say: '数据回来了。', do: { type: 'send', target: 'm2', from: 'ram', to: 'cpu', label: '第 7 格里的数' } },
  ], 3),
]
/** 贴照片的两段：一张方的一张宽的。预览里照片用现成的画代替，想看真照片就给 `PICTURES`（见 `serve.mjs`）。 */
const PHOTO = [
  board('红细胞为什么长成这样', [
    { say: '先看看它真正的样子：中间薄、边上厚，像一个没挖穿的面包圈。', do: { type: 'picture', id: 'f1', pick: 'p84a58b8f69-960x960', label: '血管里的红细胞' } },
    { say: '这个形状让表面积变大了。', do: { type: 'write', id: 'n1', style: 'key', text: '中间**凹进去**，同样的体积就有更大的表面，氧气进出更快。' } },
    { say: '还有一个好处，它能对折着挤过很细的血管。', do: { type: 'write', id: 'n2', text: '- 红细胞直径约 $7\\,\\mu m$\n- 最细的血管只有约 $5\\,\\mu m$' } },
    { say: '猜一猜，如果它是个圆球会怎样？', do: { type: 'ask', question: '同样体积的**圆球**，表面积会怎样？', options: ['更大', '更小', '一样大'] } },
  ]),
  board('两千年前的一支军队', [
    { say: '这是秦始皇陵旁边挖出来的兵马俑，一排一排站着。', do: { type: 'picture', id: 'f2', pick: 'p5472d16f3a-960x636', label: '一号坑里的兵马俑' } },
    { say: '按时间排一下。', do: { type: 'timeline', id: 'l1', events: [{ when: '前 246', what: '开始修陵墓' }, { when: '前 210', what: '秦始皇去世' }, { when: '1974', what: '农民打井时发现' }] } },
  ], 2),
]
const LIVE = [
  board('水分子长什么样', [
    { say: '水分子只有三个原子，两个氢各自连着氧。', do: { type: 'write', id: 'n1', text: '- 一个**氧**（O）\n- 两个**氢**（H）' } },
    { say: '两个氢没有站成一条直线，中间的夹角是 104.5 度。', do: { type: 'molecule', id: 'water', formula: 'H2O', guess: '两个氢原子会站在氧的哪边？你来摆摆看。' } },
    { say: '挤它们的是这两团没成键的电子。', do: { type: 'adjust', target: 'water', show: ['angle', 'pairs'] } },
    { say: '二氧化碳就是直的。', do: { type: 'molecule', id: 'co2', formula: 'CO2', show: ['angle', 'charge'] } },
  ]),
  board('两个灯泡会多亮', [
    { say: '先只接一个灯泡。', do: { type: 'circuit', id: 'one', wiring: 'series', volts: 6, ohms: [20], label: '只接一个灯泡' } },
    { say: '两个串在一条路上，电流只剩一半，都暗了。', do: { type: 'circuit', id: 'two', wiring: 'series', volts: 6, ohms: [20, 20], label: '两个灯泡', guess: '再串进来一个一样的，它们会多亮？' } },
    { say: '换成并联就又亮回来了。', do: { type: 'adjust', target: 'two', wiring: 'parallel' } },
  ], 2),
  board('光进水里会拐弯', [
    { say: '吸管插进水里，看着像折了。', do: { type: 'write', id: 'n2', text: '吸管没断，是**光拐了弯**' } },
    { say: '光一进水就往虚线那边靠。', do: { type: 'ray', id: 'ray', from: 'air', to: 'water', angle: 50, guess: '一束光斜着射进水里，进去以后它会往哪走？' } },
    { say: '从水里往外照，太斜了就出不去。', do: { type: 'adjust', target: 'ray', from: 'water', to: 'air', angle: 60 } },
  ], 3),
]

/** 名字照大家平时叫的写：token 就写 token，说中文的才带英文名。 */
const NAMES = [
  board('模型一次读多长', [
    { say: '模型不是一个字一个字地读，它读的是一小块一小块。', do: { type: 'write', id: 'nm1', text: '「出门记得带伞」→ 出门 / 记得 / 带 / 伞' } },
    { say: '这样的一小块，叫 token。', do: { type: 'term', id: 'nm2', word: 'token', def: '模型读写文字时的最小单位：可以是一个字、一个词，或者一个词的一部分。' } },
    { say: '把错的程度一点点改小的办法，叫梯度下降，英文是 gradient descent。', do: { type: 'term', id: 'nm3', word: '梯度下降', en: 'gradient descent', def: '沿着让误差变小最快的方向，一小步一小步地改参数。' } },
  ]),
]

/** 圈在推导、术语卡、大括号、对比上：公式里的一截、上标、分数、换行的长句。 */
const RINGS = [
  board('配方法解一元二次方程', [
    { say: '两边开平方，会得到两个数。', do: { type: 'derive', id: 'r1', lines: [
      { tex: 'x^2+6x=40', why: '把常数移到右边' }, { tex: '(x+3)^2=49', why: '两边都加 9，凑成平方' }, { tex: 'x+3=\\pm 7', why: '49 有两个平方根' }, { tex: 'x=\\frac{-6\\pm 14}{2}', why: '再把 3 移过去' },
    ] } },
    { say: '这里是平方。', do: { type: 'mark', target: 'r1', snippet: '(x+3)^2', style: 'highlight' } },
    { say: '正负两个都要。', do: { type: 'mark', target: 'r1', snippet: '\\pm 7', style: 'circle', note: '两个都要' } },
    { say: '分数整个圈起来。', do: { type: 'mark', target: 'r1', snippet: '\\frac{-6\\pm 14}{2}', style: 'circle' } },
    { say: '要约是什么。', do: { type: 'term', id: 'r2', word: '要约', en: 'offer', def: '希望和他人订立合同的意思表示，内容具体确定，并且表明一经受要约人承诺，要约人就受这个意思表示约束，不能随便反悔。', tex: 'P(A \\mid B)' } },
    { say: '内容要具体。', do: { type: 'mark', target: 'r2', snippet: '内容具体确定', style: 'underline', note: '第一问' } },
    { say: '这一句很长。', do: { type: 'mark', target: 'r2', snippet: '一经受要约人承诺，要约人就受这个意思表示约束', style: 'highlight' } },
  ]),
  board('用索引还是全表扫描', [
    { say: '两种走法。', do: { type: 'versus', id: 'r3', left: { title: '用索引', points: ['只读 4 页', '按字符串排好了顺序'] }, right: { title: '全表扫描', points: ['读 10,000 页', '每行先转成数字再比，所以树的顺序用不上'] } } },
    { say: '这一步把顺序弄没了。', do: { type: 'mark', target: 'r3', snippet: '每行先转成数字', style: 'circle', note: '顺序没了' } },
    { say: '牛排几分熟。', do: { type: 'brace', id: 'r4', title: '牛排熟度', items: [{ label: 'rare', note: '一分熟，中心是红的' }, { label: 'medium rare', note: '三分熟，中心红粉色' }, { label: 'well done', note: '全熟，不见粉色' }] } },
    { say: '记住这一个。', do: { type: 'mark', target: 'r4', snippet: 'medium rare', style: 'circle', note: '最常点的' } },
  ], 2),
]

export const BOARDS: Readonly<Record<string, Segment[]>> = { rings: RINGS, live: LIVE, names: NAMES,  photo: PHOTO, edges: EDGES, moves: MOVES, vectors: VECTORS, matrix: MATRIX, curve: CURVE, limit: LIMIT, facts: FACTS }
