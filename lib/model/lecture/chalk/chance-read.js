import { countCue } from './chance-count.js';
import { fail, parse, values } from './chance-mass.js';
export const number = String.raw `[+-]?(?:\d+\s*\/\s*\d+|(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d{1,2})?)(?:\s*%)?`;
export const regex = (s, flags = 'gi') => new RegExp(s, flags);
export const numbers = (s) => [...s.matchAll(regex(number))].map(m => parse(m[0]));
export const clean = (s) => s.replace(/^\s*[\[({]\s*|\s*[\])}]\s*$/g, '').trim();
export const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const split = (s) => clean(s).split(/\s*[,;]\s*|\s+/).map(x => x.trim()).filter(Boolean);
export const parseVector = (s) => split(s.replace(/\s*\/\s*/g, '/').replace(/\s*%/g, '%')).map(parse);
const numerals = '零一二三四五六七八九';
function integer(s) {
    const t = s.replace(/两/g, '二');
    if (t === '一百')
        return 100;
    if (!t.includes('十'))
        return Number([...t].map(c => numerals.indexOf(c)).join(''));
    const [a, b] = t.split('十');
    return (a ? numerals.indexOf(a) : 1) * 10 + (b ? numerals.indexOf(b) : 0);
}
export function normalize(raw) {
    return raw.replace(/[，、；：（）＋－−％【】｛｝｜]/g, c => ({ '，': ',', '、': ',', '；': ';', '：': ':', '（': '(', '）': ')', '＋': '+', '－': '-', '−': '-', '％': '%', '【': '[', '】': ']', '｛': '{', '｝': '}', '｜': '|' })[c])
        .replace(/[０-９]/g, d => String(d.charCodeAt(0) - 65248)).replace(/[\u200B\u200C\u200D]/g, '')
        .replace(/\\(?:mid|vert)\b/g, '|').replace(/\\cap\b/g, '∩').replace(/\\cup\b/g, '∪').replace(/\\Omega\b/g, 'Ω')
        .replace(/\\(?:bar|overline)\s*\{([^{}]+)\}/g, '¬$1').replace(/\\(?:d?frac)\s*\{(\d+)\}\s*\{(\d+)\}/g, '$1/$2')
        .replace(/\\(?:Pr|mathbb\{P\})/g, 'P').replace(/\\%/g, '%').replace(/\\(?:left|right)\b/g, '')
        .replace(/百分之(一百|[零一二两三四五六七八九十]{1,3}|\d+(?:\.\d+)?)/g, (_, s) => (/^\d/.test(s) ? s : integer(s)) + '%')
        .replace(/([零一二两三四五六七八九十]{1,3})成/g, (_, n) => String(integer(n) * 10) + '%')
        .replace(/([零一二两三四五六七八九十]{1,3})(?=\s*(?:个|颗|枚|只|张|件|台|次|种|条|袋|盒|色|面|副|骰|球|样本点))/g, (_, n, offset, s) => n === '零' && s[offset + 1] === '件' ? n : String(integer(n)))
        .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?=[\s-]*(?:fair |independent |ordinary )?(?:die|dice|coin|boxes|bags|objects|cards|items|sided|balls))/gi, s => String('zero one two three four five six seven eight nine ten eleven twelve'.split(' ').indexOf(s.toLowerCase())))
        .replace(/\b(?:a) (?:fair )?die\b/gi, '1 fair die')
        .replace(/\\([{}])/g, '$1').trim();
}
export function expression(body) {
    const trimmed = clean(body).replace(/\s+given\s+|条件下/gi, '|').replace(/\s+(?:and|intersect|intersection)\s+|&|且|同时|交集/gi, '∩').replace(/\s+or\s+|或|并集/gi, '∪');
    const s = /^[A-Z]{2}$/.test(trimmed) && !/^(?:TP|FP|TN|FN)$/.test(trimmed) ? trimmed[0] + '∩' + trimmed[1] : trimmed;
    const parts = s.split(/([|∪∩])/).map(v => v.trim());
    if (parts.length > 3 || !parts[0] || parts.length === 3 && !parts[2])
        fail('请用一个事件或两个事件的一种关系。Use one or two events.');
    return { x: parts[0], y: parts[2], op: parts[1] === '|' ? 'conditional' : parts[1] === '∩' ? 'joint' : parts[1] === '∪' ? 'union' : 'event' };
}
export function formulas(raw) {
    const re = regex(String.raw `(?<![a-zA-Z])P(?:r)?\s*\(([^()]{1,75})\)(?:\s*(?:=|为|是|:|is)\s*(${number}))?`);
    return [...raw.matchAll(re)].map(m => ({ ...expression(m[1]), at: m.index, end: m.index + m[0].length, supply: m[2] ? parse(m[2]) : undefined }));
}
export const blank = (s, from, to) => s.slice(0, from) + ' '.repeat(to - from) + s.slice(to);
export function withoutFormulas(s, forms) {
    for (const f of forms)
        s = blank(s, f.at, f.end);
    return s;
}
export const negated = (s) => /^[¬!~非]|^not\s+|(?:的?补集|ᶜ)$|(?:\^\{?c\}?|['′])$/i.test(s) && !/^[Cc]$/.test(s);
export const positive = (s) => s.replace(/^(?:[¬!~非]\s*|not\s+)/i, '').replace(/(?:\^\{?[Cc]\}?|['′]|的?补集|ᶜ)$/, '').trim();
const brief = (s) => s.replace(/^(?:来自|属于|是|为|在|已知|from )/i, '').replace(/(?:箱|厂|车间|袋|生产线|组|球|盒|类|色)$/, '');
export function matchName(raw, events) {
    const first = raw.trim();
    const exact = events.findIndex(e => e.name === first);
    if (exact !== -1 && events.some((e, i) => i !== exact && e.name === first))
        fail('事件名称重复，不能确定指哪一个。Ambiguous event name.');
    if (exact >= 0)
        return { id: events[exact].id, not: false };
    const text = positive(first), options = events.filter(e => e.name.toLowerCase() === text.toLowerCase());
    if (options.length === 1)
        return { id: options[0].id, not: negated(first) };
    const short = events.filter(e => brief(e.name).toLowerCase() === brief(text).toLowerCase() && brief(text));
    if (short.length === 1)
        return { id: short[0].id, not: negated(first) };
    fail('找不到事件“' + first + '”或名称重复。Please name an unambiguous event.');
}
export function askFrom(exp, events, id = 'question') {
    const t = matchName(exp.x, events), g = exp.y ? matchName(exp.y, events) : undefined;
    return { kind: 'ask', id, target: t.id, op: exp.op, ...g ? { given: g.id } : {}, ...t.not ? { not: true } : {}, ...g?.not ? { notGiven: true } : {} };
}
export const namedRows = (names, table, probability) => names.map((name, i) => ({
    id: 'r' + (i + 1), kind: 'row', name, [probability ? 'joint' : 'counts']: values(table[i]),
}));
export const namedCols = (cols) => cols.map((name, i) => ({ id: 'c' + (i + 1), kind: 'col', name }));
export const requests = (parts) => parts.filter(p => ['point', 'event', 'row', 'col'].includes(p.kind))
    .map(p => ({ name: String(p.name ?? p.id), id: p.id }));
export const excluded = /连续(?:型|随机变量|分布)|概率密度|条件密度|联合密度|贝叶斯(?:网络|优化|回归|更新|推断|共轭)|高斯|朴素贝叶斯|隐马尔|马尔可夫|状态转移|条件期望|蒙特卡[洛罗]|期望损失|卡尔曼|图结构|模糊逻辑|梯度|大语言模型|后词|语料|随机森林|只讲定义|不要图|不必画|不需要图|不用画|不画图|只要文字|现实调查|真实人群|疾病|患病|阳性|阴性|病毒|医院|检测病|患者|癌症|医学|临床|positive predictive value|medical|disease|diagnos|cancer|infection|patient|continuous|conditional density|Bayesian (?:regression|network|optimization|inference|updat)|naive bayes|markov|no diagram|without (?:a )?chart/i;
export const topic = /概率树|分支概率|probability tree|条件概率|贝叶斯(?:公式|法则|定理)?|全概率|先验概率|后验概率|样本空间|频数表|联合概率|交叉表|列联表|独立事件|事件(?:独立|的独立)|相互独立|基率谬误|条件频率|离散概率|混淆矩阵|精确率(?:和|与|、)召回率|召回率(?:和|与|、)精确率|confusion matrix|precision and recall|sample space|contingency table|joint probability|conditional probability|bayes(?:ian probability|['’]?s?)?\b|total probability|independent events|base.rate fallacy|prior probability|posterior probability/i;
export const change = /翻倍|减半|加倍|换成|改为|改成|调成|调到|设为|变成|换个|改到|调整|增至|减到|如果|反过来|反一下|反着|互换|对调|调换|换条件|换个条件|反向(?!传播)|加上|删掉|去掉|改问|改看|只看|再问|再看|反过来|reverse|other way|swap|replace|change|what if|instead|switch|now given|set .+ to|double|halve/i;
export function score(q) {
    if (!q.text.trim() || q.text.length > 2400 || excluded.test(q.text))
        return 0;
    if (/不要图|不用画|不需要图|只讲定义|no diagram|without (?:a )?chart/i.test(q.context))
        return 0;
    const s = normalize(q.text);
    if (!topic.test(s) && /多项式|函数\s*P\s*\(|\bP\s*\(\s*[xy]\s*\)\s*=.{0,60}[xy²³^]|polynomial|permutation/i.test(s))
        return 0;
    if (/大数定律|频率(?:会|是否|逐渐)?(?:稳定|收敛|趋近|接近)|中心极限定理|正态近似|law of large numbers|central limit theorem|monte carlo/i.test(s))
        return 0;
    if (!topic.test(s) && !/已知|给定|given\b/i.test(s) && /(?:骰|硬币|coins?|dice\b|die\b)/i.test(s) && /(?:[3-9]|\d{2,})\s*(?:次|times)/i.test(s))
        return 0;
    const formula = /(?<![a-zA-Z])P(?:r)?\s*\([^()]{1,75}\)/i.test(s);
    const cases = /次品|不良率|合格率|瑕疵|误报|漏报|召回率|精确率|两袋|放回|replacement|红球|白球|蓝球|confusion matrix|defect|false alarm|precision|recall|base rate|prior probability|posterior probability/i.test(s);
    if (q.previous?.domain === 'chance') {
        const local = /放回|replacement|基率|检出|误报|漏报|漏检|报错率|命中率|先验|后验|召回率|精确率|准确率|给定|补集|交集|并集|独立吗|改问|反过来|倒过来|反一下|对调|互换|调换|换条件|把条件|只看|reverse|other way|swap|prior|sensitivity|recall|precision|false alarm|condition|complement|union|intersection/i.test(s);
        const axis = q.previous.parts.some(p => p.axis !== undefined) && /点数|和(?:改|变|是|等于)|和为|正面|反面|偶数|奇数|sum|face/i.test(s);
        const named = q.previous.parts.some(p => {
            if (!['point', 'event', 'row', 'col'].includes(p.kind))
                return false;
            const term = String(p.name ?? p.id).replace(/^(?:第 [12] 次|First|Second) · /, '');
            if (!term || term.length > 32)
                return false;
            if (/^[A-Za-z0-9_-]+$/.test(term))
                return regex('(?<![a-zA-Z0-9_])' + escape(term) + '(?![a-zA-Z0-9_])', 'i').test(s);
            const short = term.replace(/(?:盒|厂|仓|袋|球|组|件)$/, '');
            return s.includes(term) || !!short && s.includes(short);
        });
        if (!topic.test(s) && !formula && !local && !axis && /导数|积分|电路|电阻|边权|排序|二叉树|邻接|图结构|节点|电流|电压|三角函数|抛物线|加速度|摩擦力/.test(s))
            return 0;
        if (formula || local || axis || named && (change.test(s) || /加入|移除|呢[？?]?$|已知|正好|改到|可能性|概率|占多少/.test(s)))
            return 4;
    }
    if (topic.test(s) || formula && /[|∩∪]|P\s*\(.+\).+P\s*\(|=[\d. ]/i.test(s))
        return 4;
    if (excluded.test(q.context))
        return 0;
    if (countCue(s))
        return 4;
    if (cases && /(?:概率|比例|占|抽|来自|已知|多少|混淆矩阵|probability|given|from|TP\b|chance|rate)/i.test(s))
        return 4;
    if (/(?:掷|扔|投|摇|骰子?|硬币|dice|coin|die\b)/i.test(s) && /概率|点数|和为|已知|样本|条件|given|probability/i.test(s))
        return 4;
    if (/混淆矩阵/.test(s) && /\b(?:TP|FP|FN|TN)\b|精确率|召回率/i.test(s))
        return 4;
    if ((cases || formula || /已知|多少|正好|反过来|表格/.test(s)) && topic.test(q.context))
        return 2;
    return 0;
}
//# sourceMappingURL=chance-read.js.map