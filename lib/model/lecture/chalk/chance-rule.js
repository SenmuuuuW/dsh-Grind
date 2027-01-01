import { fail } from './chance-mass.js';
/** A closed set of comparisons on the 1-based position of a point, row or column. */
const axes = ['single', 'first', 'second', 'sum', 'one', 'either', 'both', 'pair'];
const tests = ['eq', 'gt', 'lt', 'ge', 'le', 'even', 'odd', 'prime', 'same', 'different'];
export const quantitative = (test) => ['eq', 'gt', 'lt', 'ge', 'le'].includes(test);
const isAxis = (x) => axes.some(t => t === x);
const isTest = (x) => tests.some(t => t === x);
export function parseRule(part) {
    const { axis, test, cut = 0 } = part;
    if (!isAxis(axis) || !isTest(test))
        fail('请用内置的点数比较。Use a supported finite event rule.');
    if (typeof cut !== 'number' || !Number.isInteger(cut) || cut < 0 || cut > 10000 || quantitative(test) && part.cut === undefined)
        fail('点数阈值必须是 0 到 10000 的整数。Use an integer threshold from 0 to 10000.');
    if ((axis === 'pair') !== (test === 'same' || test === 'different'))
        fail('比较两次结果是否相同要选 pair。Use pair for matching or different faces.');
    return { axis, test, cut };
}
export function axisTitle(axis, zh) {
    return zh ? { single: '点数', first: '第 1 个', second: '第 2 个', sum: '和', one: '恰有 1 个', either: '至少 1 个', both: '两个都', pair: '两次' }[axis]
        : { single: 'Face', first: 'First', second: 'Second', sum: 'Sum', one: 'Exactly one', either: 'At least one', both: 'Both', pair: 'Both' }[axis];
}
export function comparison(test, zh) {
    return { eq: '=', gt: '>', lt: '<', ge: '≥', le: '≤', even: zh ? '偶数' : 'even', odd: zh ? '奇数' : 'odd',
        prime: zh ? '质数' : 'prime', same: zh ? '相同' : 'same', different: zh ? '不同' : 'different' }[test];
}
function name(rule, coin, zh) {
    const { axis, test, cut } = rule;
    if (axis === 'pair')
        return test === 'same' ? zh ? '两次相同' : 'Same outcomes' : zh ? '两次不同' : 'Different outcomes';
    const what = coin ? zh ? cut === 1 ? '正面' : '反面' : cut === 1 ? 'heads' : 'tails' : comparison(test, zh) + (quantitative(test) ? ' ' + cut : '');
    const prefix = axisTitle(axis, zh);
    if (coin && !zh && (axis === 'one' || axis === 'either'))
        return prefix + ' ' + (cut === 1 ? 'head' : 'tail');
    if (coin)
        return axis === 'single' ? (zh ? '出现 ' : 'Outcome ') + what : prefix + (zh ? '为' : ' ') + what;
    if (!quantitative(test) && axis === 'single')
        return what;
    if (zh && ['both', 'either', 'one'].includes(axis) && (test === 'eq' || !quantitative(test)))
        return prefix + '是' + (test === 'eq' ? ' ' + cut : what);
    if (!zh && ['both', 'either', 'one'].includes(axis) && test === 'eq')
        return prefix + (axis === 'both' ? ' are ' : ' is ') + cut;
    return prefix + ' ' + what;
}
function meets(n, test, value) {
    switch (test) {
        case 'eq': return n === value;
        case 'gt': return n > value;
        case 'lt': return n < value;
        case 'ge': return n >= value;
        case 'le': return n <= value;
        case 'even': return n % 2 === 0;
        case 'odd': return n % 2 === 1;
        case 'prime': {
            if (n < 2)
                return false;
            for (let i = 2; i * i <= n; i++)
                if (n % i === 0)
                    return false;
            return true;
        }
        default: return false;
    }
}
export function ruleMask(rule, x, y) {
    const { axis, test, cut } = rule;
    if (axis === 'pair')
        return test === 'same' ? x === y : x !== y;
    if (axis === 'sum')
        return meets(x + y, test, cut);
    const a = meets(x, test, cut), b = meets(y, test, cut);
    return axis === 'either' ? a || b : axis === 'one' ? a !== b : axis === 'both' ? a && b : axis === 'second' ? b : a;
}
export function ordinalEvent(p, s) {
    const rule = parseRule(p);
    if (s.mode !== 'uniform' || p.name !== undefined || p.members !== undefined || p.prob !== undefined
        || (rule.axis === 'single') === !!s.rows.length || s.rows.length !== s.cols.length)
        fail('点数事件要求依次编号、等可能的点或方阵，不另写名称或成员。Use ordered, equally likely outcomes or a square table.');
    if (p.coin !== undefined && typeof p.coin !== 'boolean' || p.english !== undefined && typeof p.english !== 'boolean')
        fail('coin、english 请用布尔值。Use boolean flags.');
    if (p.coin && (s.rows.length || s.atoms.length) !== 2 || p.coin && rule.axis !== 'pair' && (rule.axis === 'sum' || rule.test !== 'eq' || ![1, 2].includes(rule.cut)))
        fail('正反面比较限两种结果。Coins have two faces.');
    return { id: p.id, name: name(rule, !!p.coin, !p.english), kind: 'event',
        mask: s.atoms.map((atom, i) => ruleMask(rule, (atom.row ?? i) + 1, (atom.col ?? 0) + 1)) };
}
//# sourceMappingURL=chance-rule.js.map