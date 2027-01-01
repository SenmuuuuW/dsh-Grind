/**
 * 公式里的记号各念什么。漏掉一个，配音就悄悄跳过它：`\neg p` 念成「p」，意思正好反了。
 * 新加记号写在这里，怎么连成话在 `aloud.ts`。
 */

/** 每个记号 [中文, 英文]。 */
export type Pair = readonly [string, string]
type Table = Readonly<Record<string, Pair>>
/** 几个写法念一样的：`\leq \le ≤`。 */
const table = (rows: readonly (readonly [string, string, string])[]): Table => Object.fromEntries(rows.flatMap(([names, zh, en]) => names.split(' ').map((name) => [name, [zh, en]])))

export const RELATIONS: Table = table([
  ['=', '等于', 'equals'], ['< \\lt', '小于', 'is less than'], ['> \\gt', '大于', 'is greater than'],
  ['\\neq \\ne ≠', '不等于', 'is not equal to'], ['\\le \\leq \\leqslant \\leqq ≤ ⩽', '小于等于', 'is at most'], ['\\ge \\geq \\geqslant \\geqq ≥ ⩾', '大于等于', 'is at least'],
  ['\\nless', '不小于', 'is not less than'], ['\\ngtr', '不大于', 'is not greater than'], ['\\nleq \\nleqslant \\nleqq', '不小于等于', 'is not at most'], ['\\ngeq \\ngeqslant \\ngeqq', '不大于等于', 'is not at least'],
  ['\\ll \\lll ≪', '远小于', 'is much less than'], ['\\gg \\ggg ≫', '远大于', 'is much greater than'],
  ['\\approx \\approxeq \\simeq \\doteq \\Doteq \\fallingdotseq \\risingdotseq \\thickapprox ≈ ≃', '约等于', 'is about'], ['\\sim \\thicksim', '约等于', 'is about'],
  ['\\lesssim \\lessapprox', '小于约等于', 'is less than or about'], ['\\gtrsim \\gtrapprox', '大于约等于', 'is greater than or about'],
  ['\\equiv', '恒等于', 'is identical to'], ['\\congruent', '同余于', 'is congruent to'], ['\\cong', '同构于', 'is isomorphic to'], ['\\samefigure', '全等于', 'is congruent to'], ['\\ncong', '不同构于', 'is not isomorphic to'],
  ['\\backsim \\backsimeq', '相似于', 'is similar to'], ['\\nsim', '不相似于', 'is not similar to'], ['\\asymp', '同阶于', 'is of the same order as'], ['\\propto \\varpropto', '正比于', 'is proportional to'],
  [':= \\coloneqq \\triangleq \\defined \\eqdef \\coloneq \\Coloneqq', '定义为', 'is defined as'], ['=: \\eqqcolon', '记作', 'is written as'], ['\\isit \\questeq', '是不是等于', 'is it equal to'], ['\\circeq \\bumpeq \\Bumpeq \\eqcirc', '约等于', 'is about'],
  ['\\to \\rightarrow \\longrightarrow →', '到', 'to'], ['\\mapsto \\longmapsto', '变成', 'maps to'], ['\\leftarrow \\longleftarrow \\gets', '变成', 'becomes'], ['\\hookrightarrow \\rightarrowtail', '嵌入到', 'embeds into'], ['\\twoheadrightarrow', '满射到', 'maps onto'],
  ['\\rightharpoonup', '弱收敛到', 'converges weakly to'], ['\\rightleftharpoons \\leftrightharpoons \\rightleftarrows \\leftrightarrows', '可逆地变成', 'reversibly becomes'], ['\\rightsquigarrow \\leadsto', '变成', 'leads to'],
  ['\\nrightarrow', '不能推出', 'does not lead to'], ['\\gives', '，生成', 'gives'], ['\\givesback', '，可逆生成', 'is in equilibrium with'],
  ['\\Rightarrow \\implies \\Longrightarrow', '所以', 'so'], ['\\nRightarrow', '推不出', 'does not imply'], ['\\Leftarrow \\impliedby \\Longleftarrow', '反推自', 'follows from'],
  ['\\iff \\Leftrightarrow \\Longleftrightarrow \\leftrightarrow \\longleftrightarrow', '等价于', 'exactly when'], ['\\nLeftrightarrow \\nleftrightarrow', '不等价于', 'is not equivalent to'],
  ['\\in \\isin', '属于', 'in'], ['\\notin', '不属于', 'not in'], ['\\ni \\owns', '里有', 'contains'], ['\\notni', '里没有', 'does not contain'],
  ['\\subset \\subseteq \\subseteqq \\sqsubseteq \\Subset \\sqsubset \\sub \\sube', '包含于', 'inside'], ['\\subsetneq \\subsetneqq \\varsubsetneq', '真包含于', 'strictly inside'], ['\\nsubseteq \\nsubseteqq', '不包含于', 'not inside'],
  ['\\supset \\supseteq \\supseteqq \\sqsupseteq \\Supset \\sqsupset \\supe', '包含', 'contains'], ['\\supsetneq \\supsetneqq \\varsupsetneq', '真包含', 'strictly contains'], ['\\nsupseteq \\nsupseteqq', '不包含', 'does not contain'],
  ['\\perp \\bot', '垂直于', 'is perpendicular to'], ['\\independent', '独立于', 'is independent of'], ['\\parallel \\shortparallel', '平行于', 'is parallel to'], ['\\nparallel \\nshortparallel', '不平行于', 'is not parallel to'], ['\\shunt', '并联', 'in parallel with'], ['\\against', '相对于', 'relative to'],
  ['\\iid', '独立同分布于', 'are i.i.d. and follow'], ['\\divides', '整除', 'divides'], ['\\nmid \\nshortmid', '不整除', 'does not divide'], ['\\mid \\given \\shortmid', '已知', 'given'], ['\\suchthat', '满足', 'such that'],
  ['\\prec', '先于', 'precedes'], ['\\preceq \\preccurlyeq \\precsim', '先于或等于', 'precedes or equals'], ['\\succ', '后于', 'succeeds'], ['\\succeq \\succcurlyeq \\succsim', '后于或等于', 'succeeds or equals'],
  ['\\vdash', '推出', 'proves'], ['\\nvdash', '推不出', 'does not prove'], ['\\models \\vDash \\Vdash', '满足', 'satisfies'], ['\\nvDash', '不满足', 'does not satisfy'], ['\\dashv', '左伴随于', 'is left adjoint to'],
  ['\\nprec \\npreceq', '不先于', 'does not precede'], ['\\nsucc \\nsucceq', '不后于', 'does not succeed'], ['\\ntriangleleft \\ntrianglelefteq \\ntriangleright \\ntrianglerighteq', '不是正规子群，属于', 'is not a normal subgroup of'], ['\\between', '介于', 'between'], ['\\pitchfork', '横截于', 'is transverse to'], ['\\updownarrow \\Updownarrow', '对应', 'corresponds to'],
  ['\\trianglelefteq \\triangleleft \\lhd \\unlhd \\vartriangleleft', '是正规子群，属于', 'is a normal subgroup of'], [':', '比', 'to'],
])
export const OPERATORS: Table = table([
  ['\\times \\cdot \\cdotp * × · \\ast', '乘', 'times'], ['\\dotted', '点乘', 'dot'], ['\\crossed', '叉乘', 'cross'], ['\\div ÷', '除以', 'divided by'], ['/', '除以', 'over'],
  ['\\cup \\Cup \\sqcup', '并', 'union'], ['\\uplus', '不交并', 'disjoint union'], ['\\cap \\Cap \\sqcap', '交', 'intersect'], ['\\setminus \\smallsetminus \\backslash', '去掉', 'minus the set'], ['\\circ', '圈', 'after'],
  ['\\land \\wedge \\curlywedge \\barwedge', '且', 'and'], ['\\lor \\vee \\curlyvee \\veebar', '或', 'or'], ['\\oplus', '异或', 'x or'], ['\\directsum \\boxplus', '直和', 'direct sum'], ['\\otimes \\boxtimes', '张量积', 'tensor'],
  ['\\odot \\bigodot \\circledcirc', '逐个相乘', 'element-wise times'], ['\\xnor', '同或', 'x nor'], ['\\nand', '与非', 'nand'], ['\\star \\bigstar', '星', 'star'], ['\\convolved \\circledast', '卷积', 'convolved with'], ['\\bmod', '模', 'mod'], ['\\ltimes \\rtimes', '半直积', 'semidirect product'],
  ['\\bullet', '乘', 'times'], ['\\ominus', '圈减', 'circled minus'], ['\\triangledown', '梯度', 'the gradient of'], ['\\amalg', '余积', 'coproduct'], ['\\bowtie \\Join', '连接', 'join'], ['\\restriction \\upharpoonright', '限制在', 'restricted to'], ['\\wr', '圈积', 'wreath product'],
])
export const SIGNS: Readonly<Record<string, { readonly one: Pair; readonly two: Pair }>> = {
  '+': { one: ['正', 'positive'], two: ['加', 'plus'] }, '-': { one: ['负', 'negative'], two: ['减', 'minus'] },
  '\\pm': { one: ['正负', 'plus or minus'], two: ['加减', 'plus or minus'] }, '\\mp': { one: ['负正', 'minus or plus'], two: ['减加', 'minus or plus'] },
}
export const NAMES: Table = table([
  ['\\pi \\varpi', '派', 'pi'], ['\\infty \\infin', '无穷大', 'infinity'], ['\\Delta', 'delta', 'delta'], ['\\varepsilon \\epsilon', 'epsilon', 'epsilon'], ['\\varphi', 'phi', 'phi'], ['\\vartheta \\thetasym', 'theta', 'theta'], ['\\varrho', 'rho', 'rho'], ['\\varsigma', 'sigma', 'sigma'], ['\\varkappa', 'kappa', 'kappa'], ['\\digamma', 'digamma', 'digamma'],
  ['\\omicron', 'o', 'o'], ['\\ell', 'l', 'l'], ['\\hbar \\hslash', 'h 拔', 'h bar'], ['\\imath', 'i', 'i'], ['\\jmath', 'j', 'j'], ['\\Pr', 'P', 'P'],
  ['\\partial', '偏', 'partial'], ['\\nabla', '梯度', 'the gradient of'], ['\\laplacian', '拉普拉斯', 'the Laplacian of'], ['\\emptyset \\varnothing \\empty', '空集', 'the empty set'],
  ['\\angle \\measuredangle', '角', 'angle'], ['\\sphericalangle', '球面角', 'spherical angle'], ['\\triangle \\vartriangle', '三角形', 'triangle'], ['\\parallelogram', '平行四边形', 'parallelogram'], ['\\circleof', '圆', 'circle'], ['\\arcof', '弧', 'arc'],
  ['\\forall', '对所有', 'for all'], ['\\exists', '存在', 'there is'], ['\\exactlyone', '存在唯一的', 'there is exactly one'], ['\\nexists', '不存在', 'there is no'], ['\\neg \\lnot', '非', 'not'], ['\\therefore', '所以', 'so'], ['\\because', '因为', 'because'],
  ['\\%', '%', '%'], ['\\$', '美元', 'dollars'], ['\\aleph \\alef', '阿列夫', 'aleph'], ['\\beth', '贝特', 'beth'], ['\\wp', 'P', 'P'], ['\\complement', '补集', 'the complement of'],
  ['\\mho', '西门子', 'siemens'], ['\\bigcirc', '圈', 'circle'], ['\\Diamond \\diamond \\lozenge \\blacklozenge', '菱形', 'diamond'], ['\\flat', '降', 'flat'], ['\\sharp', '升', 'sharp'], ['\\natural', '还原', 'natural'], ['\\clubsuit \\clubs', '梅花', 'clubs'], ['\\diamondsuit \\diamonds', '方块', 'diamonds'], ['\\heartsuit \\hearts', '红桃', 'hearts'], ['\\spadesuit \\spades', '黑桃', 'spades'], ['\\pounds \\mathsterling', '英镑', 'pounds'], ['\\yen', '元', 'yen'], ['\\S \\sect', '第', 'section'], ['\\gimel', 'gimel', 'gimel'], ['\\daleth', 'daleth', 'daleth'], ['\\diagup \\diagdown', '斜线', 'slash'],
  ['\\top', '真', 'true'], ['\\degree', '度', 'degrees'], ['\\checkmark', '对', 'check'], ['\\square \\Box', '方框', 'box'], ['\\&', '和', 'and'], ['\\dag \\dagger', '共轭转置', 'dagger'], ['\\AA', '埃', 'angstroms'],
])
/** 箭头朝上朝下：化学里是气体、沉淀，别处是增大、减小。 */
export const ARROWS: Readonly<Record<string, readonly [Pair, Pair]>> = {
  '\\uparrow': [['，气体', ', gas'], ['增大', 'goes up']], '\\Uparrow': [['，气体', ', gas'], ['增大', 'goes up']], '\\downarrow': [['，沉淀', ', precipitate'], ['减小', 'goes down']], '\\Downarrow': [['，沉淀', ', precipitate'], ['减小', 'goes down']],
  '\\nearrow': [['增大', 'goes up'], ['增大', 'goes up']], '\\searrow': [['减小', 'goes down'], ['减小', 'goes down']],
}
export const GREEK = /^\\(alpha|beta|[gG]amma|delta|epsilon|zeta|eta|[tT]heta|iota|kappa|[lL]ambda|mu|nu|xi|Xi|Pi|rho|[sS]igma|tau|[uU]psilon|[pP]hi|chi|[pP]si|[oO]mega)$/
export const FUNCTIONS: Readonly<Record<string, string>> = {
  '\\sin': 'sine', '\\cos': 'cosine', '\\tan': 'tangent', '\\cot': 'cotangent', '\\sec': 'secant', '\\csc': 'cosecant', '\\arcsin': 'arc sine', '\\arccos': 'arc cosine', '\\arctan': 'arc tangent', '\\tg': 'tangent', '\\ctg': 'cotangent', '\\arctg': 'arc tangent',
  '\\sinh': 'hyperbolic sine', '\\cosh': 'hyperbolic cosine', '\\tanh': 'hyperbolic tangent', '\\coth': 'hyperbolic cotangent', '\\sh': 'hyperbolic sine', '\\ch': 'hyperbolic cosine', '\\th': 'hyperbolic tangent',
  '\\ln': 'ln', '\\lg': 'lg', '\\log': 'log', '\\exp': 'exp', '\\hom': 'hom',
}
/** 取最大、取最小这一类，底下写着对谁取。 */
export const EXTREMES: Table = {
  '\\max': ['最大值', 'the maximum'], '\\min': ['最小值', 'the minimum'], '\\sup': ['上确界', 'the supremum'], '\\inf': ['下确界', 'the infimum'], '\\argmax': ['最大值点', 'the arg max'], '\\argmin': ['最小值点', 'the arg min'],
}
/** 念成「… 的行列式」：后面跟着的那一个先念。 */
export const MEASURES: Table = table([
  ['\\det det Det', '行列式', 'the determinant of'], ['\\dim dim', '维数', 'the dimension of'], ['\\ker ker Ker', '核', 'the kernel of'], ['\\deg deg', '次数', 'the degree of'], ['rank rk Rank', '秩', 'the rank of'], ['tr Tr trace', '迹', 'the trace of'], ['im Img', '像', 'the image of'], ['Im \\Im', '虚部', 'the imaginary part of'], ['Re \\Re', '实部', 'the real part of'],
  ['Var var', '方差', 'the variance of'], ['Cov cov', '协方差', 'the covariance of'], ['Corr corr', '相关系数', 'the correlation of'], ['\\expected', '期望', 'the expected value of'], ['\\variance', '方差', 'the variance of'], ['span Span', '张成的空间', 'the span of'], ['\\gcd gcd', '最大公约数', 'the greatest common divisor of'], ['lcm', '最小公倍数', 'the least common multiple of'],
  ['grad', '梯度', 'the gradient of'], ['div', '散度', 'the divergence of'], ['curl rot', '旋度', 'the curl of'], ['\\arg Arg arg', '辐角', 'the argument of'], ['card \\#', '元素个数', 'the number of elements of'], ['\\divergence', '散度', 'the divergence of'], ['\\curl', '旋度', 'the curl of'], ['\\indicator', '示性函数', 'the indicator of'], ['diag', '对角矩阵', 'the diagonal matrix of'],
])
/** 上下写着范围的大记号。积分另外说。 */
export const SUMS: Table = table([
  ['\\sum', '求和', 'the sum'], ['\\prod', '连乘', 'the product'], ['\\bigcup \\bigsqcup', '求并集', 'the union'], ['\\bigcap', '求交集', 'the intersection'], ['\\bigoplus', '求直和', 'the direct sum'], ['\\bigotimes', '求张量积', 'the tensor product'], ['\\coprod', '求余积', 'the coproduct'], ['\\bigwedge', '全部取且', 'the conjunction'], ['\\bigvee', '全部取或', 'the disjunction'],
])
/** 积分：不写范围时、底下只写了一块地方时怎么说。 */
export const INTEGRALS: Readonly<Record<string, readonly [Pair, Pair]>> = {
  '\\int': [['积分', 'the integral'], ['在 # 上积分', 'the integral over #']], '\\iint': [['二重积分', 'the double integral'], ['在 # 上二重积分', 'the double integral over #']], '\\iiint': [['三重积分', 'the triple integral'], ['在 # 上三重积分', 'the triple integral over #']],
  '\\oint': [['环路积分', 'the closed integral'], ['沿 # 环路积分', 'the closed integral around #']], '\\oiint': [['闭合曲面积分', 'the closed surface integral'], ['在闭合曲面 # 上积分', 'the closed surface integral over #']], '\\oiiint': [['闭合体积分', 'the closed volume integral'], ['在 # 上积分', 'the closed volume integral over #']],
}
export const LIMITS: Table = { '\\lim': ['极限', 'the limit'], '\\limsup': ['上极限', 'the upper limit'], '\\liminf': ['下极限', 'the lower limit'], '\\varlimsup': ['上极限', 'the upper limit'], '\\varliminf': ['下极限', 'the lower limit'], '\\injlim': ['归纳极限', 'the direct limit'], '\\projlim': ['投射极限', 'the inverse limit'], '\\plim': ['概率极限', 'the probability limit'] }
export const DOTS = new Set(['\\cdots', '\\ldots', '\\dots', '\\vdots', '\\ddots', '\\dotsb', '\\dotsc', '\\dotsm', '\\dotsi', '\\dotso', '\\mathellipsis', '…'])
/** 只改样子、不改意思的包装，念里面的就行。 */
export const WRAPPERS = /^\\(vec|mathbf|boldsymbol|bm|bold|underline|overrightarrow|overleftarrow|overleftrightarrow|boxed|cancel|bcancel|xcancel|sout|mathbb|Bbb|mathcal|mathscr|mathfrak|frak|mathit|mathsf|mathtt|mathnormal|mathstrut|textit|textsf|texttt|emph|mathop|mathbin|mathrel|mathord|mathopen|mathclose|mathpunct|mathinner|mathrm|text|textrm|textbf|textnormal|operatorname|pmb|fbox|hbox|mbox|smash|vcenter|raisebox|phase|utilde|underbar|llap|rlap|clap|undergroup|overgroup|underlinesegment|overlinesegment)$/
/** 里面的东西看不见，也不念。 */
export const UNSEEN = /^\\(phantom|hphantom|vphantom|color|textcolor|colorbox|hspace|hskip|kern|mkern|mskip|vspace|label|tag|ref|eqref|rule|def|newcommand)$/
/** 头上的记号。不念出来，样本均值 X̄ 就成了 X。 */
export const CAPS: Table = table([['\\bar \\overline', '拔', 'bar'], ['\\hat \\widehat', '帽', 'hat'], ['\\tilde \\widetilde', '波浪', 'tilde'], ['\\check \\widecheck', '勾', 'check'], ['\\breve', '短弧', 'breve'], ['\\mathring', '圈', 'ring'], ['\\acute', '撇', 'acute'], ['\\grave', '反撇', 'grave'], ['\\dot', '一点', 'dot'], ['\\ddot', '两点', 'double dot'], ['\\dddot', '三点', 'triple dot']])
export const OPENERS: Readonly<Record<string, string>> = {
  '(': ')', '[': ']', '\\lbrack': '\\rbrack', '\\{': '\\}', '\\lbrace': '\\rbrace', '|': '|', '\\vert': '\\vert', '\\|': '\\|', '\\Vert': '\\Vert', '\\lvert': '\\rvert', '\\lVert': '\\rVert', '\\langle': '\\rangle', '\\lang': '\\rang', '\\lfloor': '\\rfloor', '\\lceil': '\\rceil',
}

/** 同一个记号的别的写法，念的时候当成右边那个。 */
export const ALIASES: Readonly<Record<string, string>> = Object.fromEntries(([
  ['rarr', '\\rightarrow'],
  ['rArr Rarr Rrightarrow', '\\Rightarrow'],
  ['larr leftarrowtail twoheadleftarrow', '\\leftarrow'],
  ['lArr Larr Lleftarrow', '\\Leftarrow'],
  ['lrarr harr leftrightsquigarrow', '\\leftrightarrow'],
  ['lrArr Lrarr hArr Harr', '\\Leftrightarrow'],
  ['uarr uArr Uarr', '\\uparrow'],
  ['darr dArr Darr', '\\downarrow'],
  ['hookleftarrow', '\\hookrightarrow'],
  ['dashrightarrow rightrightarrows multimap', '\\to'],
  ['nleftarrow nLeftarrow', '\\nrightarrow'],
  ['R real reals Reals', '\\mathbb{R}'],
  ['N natnums', '\\mathbb{N}'],
  ['Z', '\\mathbb{Z}'],
  ['cnums Complex', '\\mathbb{C}'],
  ['Bbbk', 'k'],
  ['varGamma', '\\Gamma'],
  ['varDelta', '\\Delta'],
  ['varTheta', '\\Theta'],
  ['varLambda', '\\Lambda'],
  ['varXi', '\\Xi'],
  ['varPi', '\\Pi'],
  ['varSigma', '\\Sigma'],
  ['varUpsilon', '\\Upsilon'],
  ['varPhi', '\\Phi'],
  ['varPsi', '\\Psi'],
  ['varOmega', '\\Omega'],
  ['Alpha', 'A'],
  ['Beta', 'B'],
  ['Epsilon', 'E'],
  ['Zeta', 'Z'],
  ['Eta', 'H'],
  ['Iota', 'I'],
  ['Kappa', 'K'],
  ['Mu', 'M'],
  ['Nu', 'N'],
  ['Omicron', 'O'],
  ['Rho', 'P'],
  ['Tau', 'T'],
  ['Chi', 'X'],
  ['alefsym', '\\aleph'],
  ['weierp', '\\wp'],
  ['plusmn', '\\pm'],
  ['sdot centerdot bull boxdot', '\\cdot'],
  ['exist', '\\exists'],
  ['ddagger ddag Dagger', '\\dagger'],
  ['surd', '\\sqrt'],
  ['image', '\\Im'],
  ['intop smallint', '\\int'],
  ['iiiint idotsint', '\\iiint'],
  ['varinjlim', '\\injlim'],
  ['varprojlim', '\\projlim'],
  ['biguplus', '\\bigcup'],
  ['varsubsetneqq', '\\subsetneq'],
  ['varsupsetneqq', '\\supsetneq'],
  ['lessgtr gtrless', '\\neq'],
  ['lesseqgtr lesseqqgtr eqslantless', '\\leq'],
  ['gtreqless gtreqqless eqslantgtr', '\\geq'],
  ['lessdot llless', '\\ll'],
  ['gtrdot gggtr', '\\gg'],
  ['eqsim doteqdot', '\\approx'],
  ['lneq lneqq lvertneqq lnsim lnapprox', '\\lt'],
  ['gneq gneqq gvertneqq gnsim gnapprox', '\\gt'],
  ['curlyeqprec precapprox', '\\preceq'],
  ['curlyeqsucc succapprox', '\\succeq'],
  ['precneqq precnsim precnapprox', '\\prec'],
  ['succneqq succnsim succnapprox', '\\succ'],
  ['Vvdash', '\\models'],
  ['nVDash nVdash', '\\nvDash'],
  ['colonequals coloncolonequals Coloneq', ':='],
  ['equalscolon equalscoloncolon Eqqcolon eqcolon Eqcolon', '=:'],
  ['vcentcolon ordinarycolon dblcolon coloncolon', ':'],
  ['doublecup', '\\cup'],
  ['doublecap', '\\cap'],
  ['dotplus boxplus', '+'],
  ['boxminus circleddash', '-'],
  ['oslash', '\\div'],
  ['divideontimes leftthreetimes rightthreetimes', '\\times'],
  ['And', '\\land'],
  ['doublebarwedge', '\\barwedge'],
  ['minuso', '\\ominus'],
  ['bigtriangleup blacktriangle', '\\triangle'],
  ['bigtriangledown blacktriangledown', '\\triangledown'],
  ['blacksquare', '\\square'],
  ['ddddot', '\\ddot'],
  ['dotsx varvdots textellipsis', '\\ldots'],
  ['backprime', "'"],
  ['lparen llbracket lgroup lmoustache', '('],
  ['rparen rrbracket rgroup rmoustache', ')'],
  ['lBrace', '\\{'],
  ['rBrace', '\\}'],
  ['textless', '<'],
  ['textgreater', '>'],
  ['textbar', '|'],
  ['textbardbl', '\\|'],
  ['textdegree', '^\\circ'],
  ['triangleright rhd unrhd vartriangleright trianglerighteq', '\\triangleleft'],
] as const).flatMap(([names, same]) => names.split(' ').map((name) => [name, same])))

/** 直接打出来的记号，换成公式里的写法。`typed.ts` 用；没换成公式、剩在话里的，念 `leftover` 给的字。 */
export const TYPED: Readonly<Record<string, string>> = {
  '∞': '\\infty', '±': '\\pm', '∓': '\\mp', '∈': '\\in', '∉': '\\notin', '∋': '\\ni', '∩': '\\cap', '∪': '\\cup', '∠': '\\angle', '△': '\\triangle', '⋅': '\\cdot', '∙': '\\cdot', '∂': '\\partial', '∫': '\\int', '∬': '\\iint', '∭': '\\iiint', '∮': '\\oint', '∯': '\\oiint', '∑': '\\sum', '∏': '\\prod', '∇': '\\nabla',
  '⊥': '\\perp', '∥': '\\parallel', '∦': '\\nparallel', '⊂': '\\subset', '⊆': '\\subseteq', '⊊': '\\subsetneq', '⊄': '\\nsubseteq', '⊈': '\\nsubseteq', '⊃': '\\supset', '⊇': '\\supseteq', '∴': '\\therefore', '∵': '\\because', '⇒': '\\Rightarrow', '⟹': '\\Rightarrow', '⇔': '\\Leftrightarrow', '⟺': '\\Leftrightarrow', '↔': '\\leftrightarrow', '⇌': '\\rightleftharpoons', '⟶': '\\to', '↦': '\\mapsto', '↑': '\\uparrow', '↓': '\\downarrow',
  '∀': '\\forall', '∃': '\\exists', '∄': '\\nexists', '¬': '\\neg', '∧': '\\land', '∨': '\\lor', '⊕': '\\oplus', '⊗': '\\otimes', '⊙': '\\odot', '∅': '\\emptyset', '∖': '\\setminus', '∘': '\\circ', '⊢': '\\vdash', '⊨': '\\models',
  '≪': '\\ll', '≫': '\\gg', '∝': '\\propto', '≡': '\\equiv', '≅': '\\cong', '≌': '\\samefigure', '∽': '\\backsim', '∼': '\\sim', '≃': '\\simeq', '≜': '\\triangleq', '≔': ':=', '∤': '\\nmid', '∣': '\\mid',
  '⌊': '\\lfloor', '⌋': '\\rfloor', '⌈': '\\lceil', '⌉': '\\rceil', '‖': '\\|', '⟨': '\\langle', '⟩': '\\rangle', '〈': '\\langle', '〉': '\\rangle', 'ℏ': '\\hbar', 'ℓ': '\\ell', 'ℵ': '\\aleph', 'ℝ': '\\mathbb{R}', 'ℕ': '\\mathbb{N}', 'ℤ': '\\mathbb{Z}', 'ℚ': '\\mathbb{Q}', 'ℂ': '\\mathbb{C}', '𝔼': '\\mathbb{E}', '▱': '\\parallelogram', '†': '^\\dagger',
  '≺': '\\prec', '≻': '\\succ', '≼': '\\preceq', '≽': '\\succeq', '⪯': '\\preceq', '⪰': '\\succeq', '≍': '\\asymp', '⋈': '\\bowtie', '⊋': '\\supsetneq', '⊉': '\\nsupseteq', '⊅': '\\nsupseteq', '⊑': '\\sqsubseteq', '⊒': '\\sqsupseteq', '≐': '\\doteq', '⊖': '\\ominus', '⊎': '\\uplus', '⋆': '\\star', '⊞': '+', '⊟': '-', '⊠': '\\otimes', '⊡': '\\cdot', '∗': '*', '⊘': '\\div', '≲': '\\lesssim', '≳': '\\gtrsim', '≦': '\\leq', '≧': '\\geq', '≮': '\\nless', '≯': '\\ngtr', '≰': '\\nleq', '≱': '\\ngeq', '≁': '\\nsim', '≇': '\\ncong', '≉': '\\not\\approx', '≢': '\\not\\equiv', '≒': '\\approx', '≟': '\\isit', '≝': '\\defined', '≙': '\\defined', '∌': '\\notni', '∍': '\\ni', '⇐': '\\Leftarrow', '⟸': '\\Leftarrow', '⟵': '\\leftarrow', '⟷': '\\leftrightarrow', '⟼': '\\mapsto', '↛': '\\nrightarrow', '⇏': '\\nRightarrow', '⇎': '\\nLeftrightarrow', '↪': '\\hookrightarrow', '⇋': '\\rightleftharpoons', '⇄': '\\rightleftharpoons', '⇆': '\\rightleftharpoons', '↗': '\\nearrow', '↘': '\\searrow', '⇀': '\\rightharpoonup', '⋃': '\\bigcup', '⋂': '\\bigcap', '⋁': '\\bigvee', '⋀': '\\bigwedge', '⨁': '\\bigoplus', '⨂': '\\bigotimes', '∐': '\\coprod', '∰': '\\oiiint', '⊬': '\\nvdash', '⊭': '\\nvDash', '⊩': '\\Vdash', '⊤': '\\top', '⟂': '\\perp', '⊲': '\\triangleleft', '⊴': '\\trianglelefteq', 'ℜ': '\\Re', 'ℑ': '\\Im', '℘': '\\wp', 'ℶ': '\\beth', '∁': '\\complement', '∡': '\\angle', '∢': '\\sphericalangle', '▽': '\\triangledown', '℧': '\\mho', '♯': '\\sharp', '♭': '\\flat', '♮': '\\natural', '∔': '+', '⊻': '\\oplus', '⊼': '\\nand', '⇑': '\\uparrow', '⇓': '\\downarrow', '⋮': '\\vdots', '⋱': '\\ddots', '⟦': '(', '⟧': ')',
}
const LEFT_OVER: Table = {
  ...Object.fromEntries(Object.entries(TYPED).flatMap(([ch, name]) => { const said = RELATIONS[name] ?? OPERATORS[name] ?? NAMES[name] ?? SIGNS[name]?.one ?? INTEGRALS[name]?.[0] ?? SUMS[name] ?? ARROWS[name]?.[1]; return said ? [[ch, said]] : [] })),
  '≤': ['小于等于', 'at most'], '≥': ['大于等于', 'at least'], '≠': ['不等于', 'not equal to'], '≈': ['约等于', 'about'], '×': ['乘', 'times'], '÷': ['除以', 'divided by'], '√': ['根号', 'the square root of'], '∛': ['三次根号', 'the cube root of'], '∣': ['，', ', '], '⊙': ['圆', 'circle'],
  'ℝ': ['R', 'R'], 'ℕ': ['N', 'N'], 'ℤ': ['Z', 'Z'], 'ℚ': ['Q', 'Q'], 'ℂ': ['C', 'C'], '⟨': ['，', ', '], '⟩': ['，', ', '], '⌊': ['，', ', '], '⌋': ['向下取整', ', rounded down'], '⌈': ['，', ', '], '⌉': ['向上取整', ', rounded up'], '‖': ['，', ', '], '⋮': ['，', ', '], '⋱': ['，', ', '], '⟦': ['', ''], '⟧': ['', ''], '→': ['，', ', '], '←': ['，', ', '], '⟶': ['，', ', '],
}
const LEFT = new RegExp(`\\s*[${Object.keys(LEFT_OVER).join('')}]\\s*`, 'gu')
/** 最后一道：话里还剩着的记号，不能原样交给语音去猜。 */
export const leftover = (text: string, zh: boolean): string => text.replace(LEFT, (all) => { const say = LEFT_OVER[all.trim()]![zh ? 0 : 1]; return /^[，,]/.test(say) ? say : ` ${say} ` })
