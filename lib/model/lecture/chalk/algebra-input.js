import { parseRow, serial } from './algebra-linear.js';
import { repr, tidy } from './algebra-q.js';
import { pair } from './algebra-format.js';
import { read } from './algebra-read.js';
import { equationUse } from './math-request.js';
const elimination = /高斯[·・\-—]?(?:若尔当|约旦|乔丹|约尔当)?(?:消元|消去)|消元法|消元解方程|加减消元|行消元|初等行变换|行初等变换|行变换|增广矩阵|主元(?:列|位置|行|选择|为|是|怎么)|^主元$|列主元|自由变量|阶梯(?:形|型|矩阵)|行(?:最简|简化)|gauss(?:ian)?[- ]?(?:jordan|elimination)|row[- ]?(?:reduc|equival|operation|echelon)|elementary row|augmented matrix|\brref\b|\bref form\b|pivot (?:column|row|entry)|free variable/i;
const rankCue = /求(?:它|它们|这个|该矩阵|它们各自)?的?秩(?!序)|\].{0,15}秩(?!序)|矩阵.{0,30}(?:的?秩|求秩)|(?:秩|求秩).{0,18}矩阵|矩阵秩|秩为|秩是多少|秩怎么|求秩(?:$|[\s\[：:])|^秩$|rank(?:\s+of)?\s+(?:a |the )?(?:matrix|\[)|matrix rank|rank\s*\(/i;
const systemCue = /解\s*(?:方程组\s*)?A\s*x\s*=\s*[b0]|线性方程组|二元一次(?:方程组)?|三元一次(?:方程组)?|多元一次方程|齐次方程组?|解方程组|方程组(?:无解|的解|有几组)|system of (?:linear )?equations|linear system|simultaneous equations|solve\s+Ax\s*=/i;
const augmented = /增广(?:矩阵|列|形式)?|augmented/i;
const reject = /高斯(?:面|定理|积分|光束|分布|过程|滤波|求积)|二次方程|非线性方程|矩阵乘法|行列式展开|微分方程|特征值|最小二乘|矩阵求逆|逆矩阵|列主元消元|二进制域|有限域|模\s*\d+\s*运算|nonlinear|least.squares|eigenvalue|matrix inverse|partial pivoting|gaussian distribution|differential equation/i;
export const wantsTrial = /验(?:证|算)|代入|代回|是解|是不是.{0,4}解|能满足|check|satisf(?:y|ies)|a solution/i;
const action = /为什么.{0,15}(?:常数|两边|等号|倍数|主元|消)|为什么要同时|why.{0,20}(?:right|side|pivot)|新(?:增|添)|再加|加(?:一|1)(?:条|个|行)|额外|去掉|移除|拿掉|不要第|删|改.{0,12}(?:方程|等式)|(?:方程|式子|等式).{0,8}(?:改|换|变)|append|delete|drop|remove|add (?:a|another|one)|换.{0,6}行|行.{0,14}(?:加|减|乘|除|交换|换|改|右边|系数|倍|消|和|列)|交换|常数项|右边|右端|改(?:成|为|一下)|变(?:成|为)|撤销|退回|退一|上一步|下一步|反过来|逆操作|回代|继续|还原|往下|消掉|消去|回到|主元|自由变量|列的|[Rr]\s*[_₁₂₃₄₅₆\d]|swap|row|instead|change|replace|next|undo|previous|inverse operation|continue|eliminate|back.?substitut|rhs/i;
const symbolic = /\bA\s*[xX]\s*=\s*[bB0]\b/g;
const equals = (s) => (s.match(/[=＝]/g) ?? []).length;
const fresh = (s) => equals(s) > 1 && !/[Rr][₁-₆1-6]\s*[←=]/.test(s) || /\[\s*\[|\[\s*[-+\d].{0,35};/s.test(s);
export const follow = (q) => q.previous?.domain === 'algebra' && (!fresh(q.text) || wantsTrial.test(q.text) && !/[+*]/.test(q.text)) && (action.test(q.text) || wantsTrial.test(q.text));
// The letters in \sqrt, \div and \times are not unknowns. When all equalities
// are typeset, words or point names outside them don't form a system either.
// Keep the original input intact for the linearity and completeness checks.
const operators = /\\(?:[dt]?frac|sqrt|times|cdot|div|approx|pm|mp|left|right|quad|qquad)(?![a-z])/gi;
function hasSymbol(s) {
    const formulas = s.match(/\$[^$]+\$/g)?.filter(f => equals(f) > 0).join(' ');
    const math = formulas && equals(formulas) === equals(s) ? formulas : s;
    return /[a-zＡ-Ｚａ-ｚ]/i.test(math.replace(operators, ' '));
}
function direct(s) {
    if (equationUse(s) === 'curve')
        return false;
    return elimination.test(s) || rankCue.test(s) || systemCue.test(s) ||
        equals(s) >= 2 && hasSymbol(s) && /(?:[+\-−＋－]|方程|solve)/i.test(s) && !/(?:rpm|[Ω°℃]|(?:sin|cos|tan|exp|log)\s*[\[(]|行波|横波|驻波|波函数|切线|割线|卷积|采样|序列|振幅|时序|门电路|频率|频谱|[a-z]\s*\[\s*[a-z]|convol|tangent|secant|samples?|voltage|frequency|导数|积分|斜率|直线|函数|交点|相交|斜截|[fg]\(|抛物线|运动|轨迹|电路|转速|速度|曲线|plot|derivative|intersection)/i.test(s);
}
export function score(q) {
    const s = q.text, c = q.context;
    if (equationUse(s) === 'curve' || reject.test(s) || /不(?:要图|用画|画图)|只要文字|no (?:drawing|picture)/i.test(s))
        return 0;
    if (/电阻|电流|电路|电场|电荷|磁场|磁感应强度|[Ω℃]|齿轮|radians|resistor|circuit|piston|electric field|magnetic field|point charge/i.test(s) && !elimination.test(s) && !systemCue.test(s))
        return 0;
    if (follow(q))
        return 6;
    if (direct(s))
        return fresh(s) || elimination.test(s) || rankCue.test(s) ? 5 : 4;
    if (direct(c) && !reject.test(c) && (/[\d=＝]/.test(s) || action.test(s) || /系数|未知量|解集/.test(s)))
        return 3;
    return 0;
}
export function question(q) {
    const { text: s, context: c } = q;
    if (follow(q) || !c || reject.test(c))
        return s;
    if (fresh(c) && !fresh(s) && (direct(c) || direct(s)))
        return c + (c.includes(s) ? '' : '。' + s.replace(symbolic, '').replace(/[^。；]*=[^。；]*/g, ''));
    if (!direct(s) && direct(c))
        return c.includes(s) ? c : c + '。' + s;
    return s;
}
const shape = /(\d+)\s*(?:by|×|x)\s*(\d+)/i;
const symbolicOnly = (s) => s.replace(symbolic, '').replace(/主元(?:位置)?(?:不?能|不?可以)?(?:等于|为|是|取)\s*0|zero pivot/gi, '').replace(/[23]\s*元一次|([23])\s*(?:by|×|x)\s*\1/gi, '');
export function hasInput(s) {
    return /[=＝\d⁰¹²³⁴⁵⁶⁷⁸⁹\[［]|\\begin/.test(symbolicOnly(s));
}
const nonlinear = '请保留非线性项，改用普通板书 / do not drop nonlinear terms';
// A power of an unknown in an equation is a definite conflict with a
// submitted linear board. Do not treat it as an incomplete student prompt.
export function powerConflict(raw) {
    const variablePower = /(?<![a-z\\])(?:[a-z](?:_?\{?[\d₀-₉]{1,2}\}?)?|\([^()=]*[a-z][^()=]*\))\s*(?:[²³⁴⁵⁶⁷⁸⁹]|[＾^]\s*\{?\s*(?:[2-9]|1\d|-\d))/i;
    if (raw.replace(operators, ' ').split(/[,，;；。!？?\n]/).some(s => equals(s) && variablePower.test(s)))
        return nonlinear;
}
function cleaned(raw) {
    if (/[⁰¹²³⁴⁵⁶⁷⁸⁹^]/.test(raw))
        throw Error(nonlinear);
    return tidy(raw.replace(/\\\\/g, ';')).replace(/\\(?:left|right)\b|\$|\\[{}]/g, '')
        .replace(/\\begin\{(?:[bpBvV]?matrix|array)\}(?:\{[crl| ]+\})?/g, '[')
        .replace(/\\end\{(?:[bpBvV]?matrix|array)\}/g, ']')
        .replace(/\\(?:begin|end)\{(?:cases|aligned|align\*?|split)\}/g, '')
        .replace(/\\\\|\r?\n/g, ';').replace(/&/g, ' ').replace(/\\(?:mid|vert)\b/g, '|')
        .replace(/\\(?:[()])/g, '').replace(/\\[ \t]/g, ' ')
        .replace(/[{}]/g, '').replace(/[\t ]+/g, ' ').trim();
}
const piece = /\[\s*(?:\[[^\[\]]+\]\s*[,;]?\s*)+\]|\[[^\[\]]+\]/g;
function blocks(s) {
    return [...s.matchAll(piece)].map(m => {
        const body = m[0].slice(1, -1).trim();
        return body.startsWith('[') ? [...body.matchAll(/\[([^\[\]]+)\]/g)].flatMap(a => a[1].split(';').map(row => row.trim())) :
            body.split(';').map(t => t.trim());
    });
}
function rowsFromMatrix(s, bar) {
    const bad = () => { throw Error('请给完整的矩阵，行之间用分号，增广列前用 | / separate rows with semicolons and use | before the RHS'); };
    let grid = blocks(s);
    if (!grid.length && /矩阵|matrix|rank|求秩/i.test(s) && s.includes(';')) {
        const body = s.match(/(?:矩阵|matrix|rank|求秩)\s*(?:[a-z]\s*)?(?:为|是|[:=])?\s*([\d\s./,+\-|;]+)/i)?.[1];
        if (body)
            grid = [body.trim().split(';')];
    }
    const outside = s.replace(piece, '').replace(symbolic, '');
    const size = outside.match(shape);
    const names = outside.replace(shape, '');
    if (!grid.length)
        return;
    if (grid.length > 1 && grid.every(g => g.length === 1) && !/\bb\s*[=:]|右[边端]|常数列/i.test(names))
        grid = [grid.flat()];
    if (grid.length > 2)
        return bad();
    if (/\d|\b(?:[bc-z])\s*=|未知参数/i.test(names.replace(/\bb\s*=/ig, '')) &&
        !/^\s*(?:求)?\s*(?:\d+\s*[×x]\s*\d+)?\s*(?:矩阵|matrix|rank)\s*$/i.test(names))
        return bad();
    const a = grid[0], b = grid[1], bars = a.map(v => v.includes('|'));
    if (bars.some(Boolean) && !bars.every(Boolean) || bars.some(Boolean) && b)
        return bad();
    if (b && !/\bb\s*[=:]|右[边端]|常数列/i.test(names))
        return bad();
    const rhs = b?.flatMap(v => parseRow(v));
    if (rhs && rhs.length !== a.length)
        return bad();
    const augmented = bar || bars[0];
    const result = a.map((raw, i) => {
        const id = 'R' + (i + 1);
        const [left, right, ...extra] = raw.split('|');
        if (extra.length)
            return bad();
        const xs = parseRow(left);
        if (right !== undefined) {
            const v = parseRow(right);
            if (v.length !== 1)
                return bad();
            return { id, kind: 'row', a: serial(xs), b: repr(v[0]) };
        }
        const constant = rhs?.[i] ?? (augmented ? xs.pop() : undefined);
        return { id, kind: 'row', a: serial(xs), ...constant ? { b: repr(constant) } : {} };
    });
    if (size) {
        const width = result[0].a.length + Number(augmented && !rhs);
        if (result.length !== Number(size[1]) || width !== Number(size[2]))
            bad();
    }
    return result;
}
function rowsFromEquations(s) {
    const chunks = s.replace(symbolic, '').replace(/(?<=[A-Za-z])\.(?=\s)/g, ';').replace(/(?:\s+and\s+|并且|还有|以及|和|与|且|、)/gi, ';')
        .replace(/(=\s*[+\-]?(?:\d+(?:\.\d+)?|\.\d+)(?:\/\d+)?)\s+(?=[+\-]?(?:\d+(?:\.\d+)?)?[a-zA-Z][a-zA-Z0-9\s.+\-*/()]*=)/g, '$1;')
        .split(/[;,:!?。！？]/).map(t => t.trim()).filter(Boolean);
    const rows = [];
    for (const x of chunks) {
        if (!x.includes('=')) {
            if (/\d/.test(x) && !/(?:\d+元一次|第\s*\d+\s*行)/.test(x))
                throw Error('有数字尚未对应到等式 / not every number belongs to an equation');
            continue;
        }
        const s = x.replace(/\.$/, '').replace(/^\([1-6]\)\s*/, '')
            .replace(/^(?:[^\d()+\-*/=]*[\u4e00-\u9fff])\s*/, '')
            .replace(/^(?:[A-Za-z]{2,}(?:[\s-]+|$))+/, '')
            .replace(/\s*(?:[\u4e00-\u9fff].*|\s+[a-zA-Z]{2,}\b.*)$/, '');
        if (equals(x) !== 1 || equals(s) !== 1 || /\d/.test(x.replace(s, '')) && x.indexOf('(') !== 0)
            throw Error('请用逗号或分号分隔每条线性方程 / separate each equation with a comma or semicolon');
        rows.push({ id: 'R' + (rows.length + 1), kind: 'equation', text: s });
    }
    return rows;
}
function demo(s) {
    const rank = rankCue.test(s), bare = !systemCue.test(s) && /矩阵|matrix|row[- ]?reduc|rref|阶梯|行最简/i.test(s) && !augmented.test(s);
    function rows(data, system) {
        return data.map((v, i) => ({ id: 'R' + (i + 1), kind: 'row', a: system ? v.slice(0, -1) : v, ...system ? { b: v.at(-1) } : {} }));
    }
    const homogeneous = /(?:^|[^非])齐次|Ax\s*=\s*0|homogeneous/i.test(s);
    if (rank || bare)
        return rows(shape.test(s) && s.match(shape)?.[1] === '2' ? [[1, 2], [2, 4]] : [[1, 2, 0], [2, 4, 0], [0, 1, 1]], false);
    if (/无解|不相容|inconsistent|no solution/i.test(s) && !homogeneous)
        return rows([[1, 2, 5], [2, 4, 11]], true);
    if (/无穷|自由变量|不唯一|自由元|infinitely many|free variable/i.test(s))
        return rows([[1, 2, -1, homogeneous ? 0 : 1], [2, 4, -2, homogeneous ? 0 : 2]], true);
    if (/换行|交换|主元.{0,12}0|zero pivot|swap/i.test(s))
        return rows([[0, 2, homogeneous ? 0 : 6], [1, 1, homogeneous ? 0 : 4]], true);
    if (/(?:三|3)元|3\s*[×x]\s*3|three variables/i.test(s))
        return rows([[1, 1, 1, homogeneous ? 0 : 6], [2, -1, 1, homogeneous ? 0 : 3], [1, 2, -1, homogeneous ? 0 : 2]], true);
    if (homogeneous)
        return rows([[1, -2, 0], [3, -6, 0]], true);
    return rows([[1, 2, 7], [3, -1, 7]], true);
}
export function original(q) {
    const raw = question(q), s = cleaned(raw), t = pair(q.zh);
    const example = !hasInput(s);
    const bar = augmented.test(s) || /\\begin\{array\}\{[^}]*\|/.test(raw);
    const rows = example ? demo(s) : rowsFromMatrix(s, bar) ?? rowsFromEquations(s);
    if (!rows.length)
        throw Error(t('请给完整的系数矩阵或线性方程组。', 'Supply the coefficient matrix or the complete linear equations.'));
    const parts = [...rows];
    const ask = rankCue.test(s) ? 'rank' : 'cell';
    const mode = /行最简|最简(?:行)?阶梯|若尔当|乔丹|约旦|约尔当|\brref\b|reduced row|gauss[- ]jordan/i.test(s) ? 'rref' :
        /只(?:化|消|要).{0,5}阶梯|到阶梯形|echelon form only/i.test(s) ? 'echelon' : 'auto';
    if (mode !== 'auto' || ask === 'rank')
        parts.push({ id: 'format', kind: 'setup', mode, ask });
    const out = { type: 'chalk', domain: 'algebra', id: q.id, at: 0, parts, ...example ? { example: true } : {} };
    const p = read(out);
    if (p.n === 1 && p.original.length === 1 && !direct(s))
        throw Error(t('还缺少同一组里的其他等式。', 'Supply the remaining equations.'));
    return out;
}
//# sourceMappingURL=algebra-input.js.map