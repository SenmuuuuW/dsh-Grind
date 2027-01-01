import { fail } from './chance-mass.js';
const conditions = /概率|可能性|几率|有多大|占多|比例|几成|百分之|精确率|召回率|P\s*\(/i;
const requests = /(?:已知|拿(?:到了?|出)|随机(?:选|取|挑|抽)|抽(?:到了?|取|出)|挑(?:到了?|出)|选(?:到了?|出)|随(?:机|便)|只看|只从|如果|现在|求|问|给定|从(?:所有|全部)|在所有|P\s*\()/i;
const unclear = '请明确给出两组的数量、各组命中的数量，以及要从哪一组里数。Specify the group sizes, matching counts and condition.';
const impossible = '各格的件数与小计不一致，或出现了负数。Check the counts against their margins.';
const guessed = /(?:我|你|他)(?:自己|刚才|觉得|怎么|以为|好像|是不是|却|明明|会|总|可能|就|想|猜|竟然|也|还|老|居然|的答案|算)*?(?:猜|算|觉得|以为|认为|估计|得出|想的是|的答案)|难道|是不是|会不会|应该是/;
export const withoutGuess = (s) => s.split(guessed, 1)[0];
export const countWords = (s) => s.replace(/\s/g, '')
    .replace(/报(?:了|过|出|着)?警|警报|报出来/g, '报警')
    .replace(/(?:没有?|未|不)(?:被)?(?=报警|标记|选中|拦截|抽中|录取|检出|命中|通过|中奖|入选|退货|返修|加急)/g, '未')
    .replace(/瑕疵品/g, '有瑕疵').replace(/没(?:有)?瑕疵/g, '无瑕疵')
    .replace(/缺陷品/g, '有缺陷').replace(/没(?:有)?缺陷/g, '无缺陷')
    .replace(/不合格品/g, '不合格').replace(/合格品/g, '合格');
const classes = [
    ['不合格', '合格'], ['次品', '正品'], ['次品', '良品'], ['不良品', '良品'], ['有缺陷', '无缺陷'],
    ['有瑕疵', '无瑕疵'], ['坏件', '好件'], ['垃圾邮件', '正常邮件'], ['红签', '蓝签'], ['红牌', '蓝牌'],
];
function axes(s) {
    const cols = ['报警', '标记', '拦截', '抽中', '选中', '命中', '检出', '录取', '通过', '中奖', '入选', '退货', '返修', '加急'].filter(x => s.includes(x));
    if (cols.length !== 1)
        return;
    const col = cols[0];
    const explicit = classes.find(([a, b]) => s.includes(a) && s.replaceAll(a, '').includes(b));
    const named = [...new Set(s.match(/(?:[甲乙丙丁东西南北ABCD])(?:组|仓库?|班|厂|车间|生产线|箱|类|队|批)/g))];
    const rows = explicit ?? (named.length === 2 ? named : classes.find(([a]) => s.includes(a)));
    if (!rows || named.length > 2 || named.length === 1 && !explicit)
        return;
    return { rows, cols: [col, '未' + col] };
}
export function countCue(text) {
    if (!conditions.test(text) || !/\d+\s*(?:件|张|个|封|批|台|份|只|箱|枚|颗|条|人|辆|包|次)/.test(text))
        return false;
    const s = countWords(withoutGuess(text));
    return !!axes(s) && !s.includes('%');
}
// Consume the longest whole label once. “合格” inside “不合格” is not a second group.
function mentions(s, labels) {
    const list = [...labels].sort((a, b) => b.name.length - a.name.length);
    const found = [];
    for (let i = 0; i < s.length; i++) {
        const item = list.find(v => v.name && s.startsWith(v.name, i));
        if (item) {
            found.push(item);
            i += item.name.length - 1;
        }
    }
    return found;
}
export function askedCounts(text, rows, cols) {
    const s = countWords(withoutGuess(text));
    const formula = s.match(/P\(([^|()]+)\|([^|()]+)\)/i);
    const labels = [...rows, ...cols];
    const names = formula ? [labels.find(r => r.name === formula[2]), labels.find(r => r.name === formula[1])] : mentions(s, labels);
    const [g, t] = names;
    if (names.length !== 2 || !g || !t || rows.includes(g) === rows.includes(t))
        return;
    if (!formula && !/已知|给定|拿到|抽到|随机|从|只看|里面|当中|其中|中的|里的|里[有,]|之中|前提|情况下|条件下/.test(s))
        return;
    // “不合格占所有报警的几成” names the target first.
    const flip = !formula && s.indexOf('占') > s.indexOf(g.name) && s.indexOf('占') < s.lastIndexOf(t.name);
    return flip ? { target: g.id, given: t.id } : { target: t.id, given: g.id };
}
// Four cells, two row totals, two column totals and the grand total.
// Infer a count only when exactly one term is missing from an equality.
function complete(values) {
    const sums = [[0, 1, 4], [2, 3, 5], [0, 2, 6], [1, 3, 7], [4, 5, 8], [6, 7, 8]];
    for (let round = 0; round < 9; round++) {
        let changed = false;
        for (const [i, j, k] of sums) {
            const a = values[i], b = values[j], c = values[k];
            if (a !== undefined && b !== undefined) {
                if (c !== undefined && c !== a + b)
                    fail(impossible);
                if (c === undefined) {
                    values[k] = a + b;
                    changed = true;
                }
            }
            else if (c !== undefined && a !== undefined) {
                values[j] = c - a;
                changed = true;
            }
            else if (c !== undefined && b !== undefined) {
                values[i] = c - b;
                changed = true;
            }
        }
        if (!changed)
            break;
    }
    if (values.some(x => x !== undefined && (!Number.isSafeInteger(x) || x < 0)))
        fail(impossible);
    if (values.includes(undefined))
        fail(unclear);
    return values;
}
export function countMaterial(text, zh) {
    if (!countCue(text))
        return;
    const s = countWords(withoutGuess(text)).replace(/^(?:已知|给定)(?=[^,;。？!?！]{0,18}\d)/, '');
    const axesFound = axes(s);
    const rows = axesFound.rows.map((name, i) => ({ name, id: 'r' + (i + 1) }));
    const cols = axesFound.cols.map((name, i) => ({ name, id: 'c' + (i + 1) }));
    const labels = [...rows, ...cols];
    const data = Array(9).fill(undefined);
    const statements = s.replace(/(?<=\d[件张个封台份只箱枚颗条人辆包次])(?:里|中)(?=(?:面)?(?:有|其中|将|报|只|被|\d))/g, ',其中')
        .split(/[,;。？?!！\n]/).filter(Boolean);
    let condition = '', last = -1, unit = '';
    for (const line of statements) {
        const qualifier = !/\d/.test(line) && /(?:里面|之中|当中|中的|那一组|中|里)$/.test(line) && mentions(line, labels).length === 1;
        if (condition || qualifier || requests.test(line) && !/(一共|总共|共有)\d/.test(line) || conditions.test(line)) {
            condition += line + ',';
            continue;
        }
        const nums = [...line.matchAll(/\d+/g)];
        if (!nums.length)
            continue;
        if (nums.length !== 1 || /[-+%./≈约]|不到|至少|至多|超过|不超过|最多|大于|小于|[百千万亿]|不多于|以上|以下/.test(line))
            fail(unclear);
        const value = Number(nums[0][0]), measure = line.match(/\d+([件张个封台份只箱枚颗条人辆包次])/i)?.[1];
        if (measure && unit && measure !== unit)
            fail(unclear);
        if (measure)
            unit = measure;
        const found = mentions(line, labels);
        const r = rows.filter(x => found.includes(x)), c = cols.filter(x => found.includes(x));
        if (r.length > 1 || c.length > 1)
            fail(unclear);
        let i = rows.indexOf(r[0]), j = cols.indexOf(c[0]);
        if (i === -1 && j !== -1 && last !== -1 && /^其中/.test(line))
            i = last;
        if (i < 0 && j !== -1 && /另|还有|也|又|再|其中|剩下/.test(line))
            fail(unclear);
        if (i < 0 && j < 0 && !/(?:共|有|计|批|总|全部|样本|厂|件|封|张|台)/.test(line))
            fail(unclear);
        const index = i < 0 ? j < 0 ? 8 : 6 + j : j < 0 ? 4 + i : 2 * i + j;
        if (data[index] !== undefined && data[index] !== value)
            fail(impossible);
        data[index] = value;
        last = i;
    }
    const q = askedCounts(condition, rows, cols);
    if (!q)
        fail(unclear);
    const values = complete(data);
    return { parts: [...cols.map(c => ({ ...c, kind: 'col' })), ...rows.map((r, i) => ({ ...r, kind: 'row', counts: values.slice(i * 2, i * 2 + 2) })),
            { kind: 'ask', id: 'question', op: 'conditional', ...q, ...unit ? { unit } : {} }],
        intro: zh ? '每个对象只落在一格。先看清这次是从哪一行或哪一列里选。' : 'Each item belongs to one cell. Which row or column are we selecting from? ' };
}
//# sourceMappingURL=chance-count.js.map