import { eq, exact, fail, ONE, plus } from './exchange-number.js';
export const number = String.raw `[+-]?(?:\d+\s*\/\s*\d+|(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(?:\s*%)?`;
export const label = String.raw `(?:[A-Za-z_][\w-]{0,27}|\d{1,3}|[\u3400-\u9fff]{1,15}?)`;
export const direction = String.raw `(?:→|转移到|迁移到|流向|迁往|转向|迁至|转入|转到|移到|迁到|搬到|送到|流入|移向|迁回|回到|流到|去往|到|去|至|\bto\b)`;
export const invitation = String.raw `\s*(?:\)|\])?\s*(?:的)?(?:迁移概率|转移概率|转移率|概率|比例|迁移率|rate|probability)?\s*(?:占|为|是|有|=|:|is|with|has)?\s*`;
const digit = '零一二三四五六七八九';
function han(s) {
    const n = s.replace(/两/g, '二');
    if (n === '一百')
        return '100';
    if (!n.includes('十'))
        return [...n].map(t => digit.indexOf(t)).join('');
    const [a, b] = n.split('十');
    return String(10 * (a ? digit.indexOf(a) : 1) + (b ? digit.indexOf(b) : 0));
}
export function normal(input) {
    return input.replace(/[，、；：（）＋－−％【】]/g, c => ({ '，': ',', '、': ',', '；': ';', '：': ':', '（': '(', '）': ')', '＋': '+', '－': '-', '−': '-', '％': '%', '【': '[', '】': ']' })[c])
        .replace(/[０-９]/g, d => String(d.charCodeAt(0) - 65248)).replace(/[\u200B\u200C\u200D]/g, '')
        .replace(/\\(?:rightarrow|to)\b|--?>|⇒|⟶|=>/g, '→')
        .replace(/\\(?:d?frac)\{(\d+)\}\{(\d+)\}/g, '$1/$2').replace(/\\%/g, '%')
        .replace(/\\begin\{[bp]?matrix\}/g, '[').replace(/\\end\{[bp]?matrix\}/g, ']').replace(/\\\\/g, ';').replace(/&/g, ',')
        .replace(/百分之(一百|[零一二两三四五六七八九十]{1,3}|\d+(?:\.\d+)?)/g, (_, n) => (/^\d/.test(n) ? n : han(n)) + '%')
        .replace(/([零一二两三四五六七八九十]{1,3})(?=\s*(?:个|座|期|步|轮|次|年|月|天|周|状态|种状态|城市|地区|岛屿))/g, (_, n) => han(n))
        .replace(/(每(?:个)?(?:日|天|年|月|轮|周|步|期))\s*1次/g, '$1')
        .replace(/第\s*(\d+)\s*(?:个)?状态/g, 'S$1')
        .replace(/\b(two|three|four|five|six|seven|eight)\b(?=[\s-]*states?\b)/gi, s => String('zero one two three four five six seven eight'.split(' ').indexOf(s.toLowerCase())))
        .replace(/P\s*\(\s*([a-z]\d*|\d+|[甲乙丙丁])\s*,\s*([a-z]\d*|\d+|[甲乙丙丁])\s*\)/gi, '$1→$2')
        .replace(/\bP[_ ]?([A-Z])([A-Z])\s*=/g, '$1→$2=')
        .trim();
}
export const scalar = (s) => exact(s.replace(/\s+/g, ''));
export function vector(s) {
    const clean = s.trim().replace(/\s*\/\s*/g, '/').replace(/\s*%/g, '%');
    const terms = clean.split(/\s*,\s*|\s+/);
    if (!clean || terms.length > 8)
        fail('请写清 2 到 8 个状态对应的数。Give one value per state.');
    return terms.map(scalar);
}
export const extent = (m) => ({ a: m.index, b: m.index + m[0].length });
export function mask(text, exclusions) {
    const chars = text.split('');
    for (const { a, b } of exclusions)
        chars.fill(' ', a, b);
    return chars.join('');
}
export function matrix(text) {
    const arr = text.match(/(?:\[\s*\[[\d.,+\-/%\sEe]+\](?:\s*,?\s*\[[\d.,+\-/%\sEe]+\])+\s*\]|\(\s*\([\d.,+\-/%\sEe]+\)(?:\s*,?\s*\([\d.,+\-/%\sEe]+\))+\s*\)|[\[(][\d.,+\-/%\sEe]+(?:;[\d.,+\-/%\sEe]+)+[\])])/);
    if (!arr)
        return;
    const rows = arr[0].slice(1, -1).replace(/[\])]\s*,?\s*[\[(]/g, ';').replace(/[[\]()]/g, '').split(';').map(vector);
    if (rows.length < 2 || rows.length > 8 || rows.some(r => r.length !== rows.length))
        fail('转移矩阵应为 2 到 8 阶方阵。Use a square transition matrix with 2–8 rows.');
    const column = /每列(?:之)?和|按列(?:给出|表示|归一)|列(?:为|是|表示)起|列随机|column[- ]stochastic|each column sums|columns? (?:are|as) (?:the )?(?:starting|origin)/i.test(text);
    const m = column ? rows.map((_, i) => rows.map(r => r[i])) : rows;
    if (m.some(r => r.some(v => v.n < 0n) || !eq(plus(r), ONE)))
        fail('从同一状态出发的概率应非负且和为 1。默认按行读取，列随机矩阵请说明。Each source must have nonnegative shares summing to 1. State if columns are origins.');
    return { m, span: extent(arr), column };
}
export function starting(text) {
    const m = text.match(/(?:初始(?:状态|人数|位置)?(?:概率|比例)?(?:分布|向量|数|值)?|初值|最初|起始(?:分布|状态|比例)?|开始|[xvπp]\s*(?:_?0|[₀]|\(\s*0\s*\))|initial(?:\s+(?:state|probability|distribution|vector)){0,2}|start(?:s|ing)?(?: with| from)?)\s*(?:为|是|=|:|is)?\s*[\[(]([\d.,+\-/%\sEe]+)[\])]/i);
    if (m)
        return { values: vector(m[1]), span: extent(m) };
}
export function stateNames(text) {
    const m = text.match(new RegExp(String.raw `(?:状态顺序(?:是|为)?|状态(?!转移|概率|数|变|分布)(?:分别)?(?:为|有)?|分别是|states?|in order)\s*[:=]?\s*[\[(]?\s*(${label}(?:\s*,\s*${label})+)\s*[\])]?(?=$|[，。.\s,;]|初|转|每)`, 'i'));
    if (!m)
        return;
    return { names: m[1].split(/\s*,\s*/), span: extent(m) };
}
const chronology = String.raw `(?:个月|月|期|年|周|天|轮|步|次|days?|weeks?|months?|years?|periods?|steps?|rounds?)`;
export const periodPattern = new RegExp(String.raw `(?<![\d.])(\d+)\s*(${chronology})(?:(?![a-z])|(?<=[\u3400-\u9fff]))`, 'gi');
export function timeUnit(raw) {
    if (/年|years?|annually/i.test(raw))
        return 'year';
    if (/月|months?/i.test(raw))
        return 'month';
    if (/天|日|days?|daily/i.test(raw))
        return 'day';
    if (/周|weeks?/i.test(raw))
        return 'week';
    if (/轮|rounds?/i.test(raw))
        return 'turn';
    if (/期|periods?/i.test(raw))
        return 'period';
    return 'step';
}
export function periods(text) {
    if (/-\s*\d+\s*(?:期|步|次|轮|年|月)|\d+\.\d+\s*(?:期|步|次|轮|年|月)/.test(text))
        fail('期数要用非负整数。Use whole, nonnegative steps.');
    const times = [...text.matchAll(periodPattern)];
    const periods = times.filter(m => Number(m[1]) !== 0);
    const counts = [...new Set(periods.map(m => Number(m[1])))];
    if (counts.length > 1)
        fail('请先指定一个观察期数。Specify a single horizon.');
    const match = periods[0] ?? times[0];
    const unitText = text.match(new RegExp(String.raw `(?:每(?:个)?|per |every |each )(${chronology})|monthly|weekly|daily|annually`, 'i'))?.[0];
    const next = /下(?:1个|1|一个|一)?(?:期|月|年|步|轮)|下个月|明年|明天|next (?:step|period|month|day|year)/i.test(text);
    if (match && unitText && timeUnit(match[0]) !== timeUnit(unitText) && !/期|轮|步|period|step|round/i.test(match[0]))
        fail('转移率与期数的时间单位不一致。Use the same time unit for rates and periods.');
    return { count: counts[0] ?? (next ? 1 : match && /第\s*0/.test(text) ? 0 : undefined),
        unit: unitText ? timeUnit(unitText) : match ? timeUnit(match[0]) : undefined, spans: times.map(extent) };
}
//# sourceMappingURL=exchange-read.js.map