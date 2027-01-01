import { div, eq, neg, num, one, repr, tidy } from './algebra-q.js';
import { parseRow } from './algebra-linear.js';
import { wantsTrial } from './algebra-input.js';
import { index, inverse } from './algebra-rows.js';
import { action, attempt, branch, move, update } from './algebra-edit.js';
import { factor, lesson } from './algebra-solve.js';
import { pair } from './algebra-format.js';
import { reshape } from './algebra-structure.js';
function normal(text) {
    return tidy(text)
        .replace(/[一二两三四五六七八九十]/g, (x, k, s) => /第$/.test(s.slice(0, k)) || /^\s*[行倍列式]/.test(s.slice(k + 1)) ?
        String(x === '两' ? 2 : '零一二三四五六七八九十'.indexOf(x)) : x)
        .replace(/第\s*(\d+)\s*(?:个(?:方程|式子|等式)|条(?:等式|方程)|式子?|行)|\b(?:row|equation)\s*(\d+)|[Rr]_?(\d+)/gi, 'R$1$2$3')
        .replace(/(?:第)?\s*(\d+)\s*列/g, 'C$1')
        .replace(/第?\s*(\d+)\s*[,、与和跟]\s*R(\d+)/g, 'R$1,R$2')
        .replace(/第?\s*(\d+)\s*[,、与和跟]\s*(\d+)\s*行/g, 'R$1,R$2')
        .replace(/\brows?\s+(\d+)\s*(?:and|with|,)\s*(\d+)/gi, 'R$1,R$2')
        .replace(/(\d)\s*\/\s*(\d)/g, '$1/$2').replace(/−/g, '-').trim();
}
const amount = String.raw `[+\-]?(?:\d+(?:\.\d+)?|\.\d+)(?:/[+\-]?\d+)?`;
function namedColumn(s, l) {
    if (/右边|右侧|右端|右项|常数(?:项|列)?|等号右|rhs|right.hand side|constant/i.test(s))
        return l.system ? l.n : -1;
    const col = s.match(/C(\d+)|column\s*(\d+)/i);
    if (col)
        return index(Number(col[1] ?? col[2]), l.original[0].length, 'column');
    const vars = l.names.map((name, i) => ({ i, name })).filter(({ name }) => new RegExp('(?:^|[^A-Za-z0-9])' + name + '(?![a-zA-Z0-9])').test(s));
    if (vars.length === 1 && l.system)
        return vars[0].i;
    return -1;
}
function candidate(s, l) {
    const tuple = s.match(/[\[(]([+\-.,\d\s/、]+)[\])]/);
    if (tuple)
        return attempt(l, parseRow(tuple[1]));
    const terms = [...s.matchAll(new RegExp('([a-zA-Z]\\d{0,2})\\s*=\\s*(' + amount + ')', 'g'))];
    if (terms.length) {
        const v = l.names.map(name => terms.find(t => t[1] === name)?.[2]);
        if (terms.length === l.n && v.every(x => x))
            return attempt(l, v.map(num));
    }
    const numbers = s.match(/[+\-.,\d\s/、]+/g)?.map(v => v.trim()).filter(Boolean);
    if (numbers?.length === 1 && numbers[0] && /[,、]/.test(numbers[0]))
        return attempt(l, parseRow(numbers[0]));
}
function notation(s, l) {
    const compact = s.replace(/\s/g, '').replace(/<-|:=|←|↤/g, '=').replace(/→/g, '->');
    const m = compact.match(new RegExp('(R(\\d+)=)?R(\\d+)([+-])(' + amount + ')?\\*?R(\\d+)(?:->R(\\d+))?'));
    const row = (n) => index(+n, l.rows.length, 'row');
    if (m) {
        if (m[2] && m[2] !== m[3] || m[7] && m[7] !== m[3])
            throw Error('请保留被替换的行 / specify the row to replace');
        const k = num(m[5] ?? '1');
        return action(l, 'add', row(m[3]), row(m[6]), repr(m[4] === '-' ? neg(k) : k));
    }
    const k = compact.match(new RegExp('R(\\d+)=(' + amount + ')\\*?R(\\d+)'));
    if (k && k[1] === k[3])
        return action(l, 'scale', row(k[1]), 0, k[2]);
    return undefined;
}
export function change(q) {
    const old = q.previous;
    if (!old || old.domain !== 'algebra')
        return;
    const l = lesson(old), s = normal(q.text), t = pair(q.zh);
    const patch = (p) => ({ type: 'revise', target: old.id, ...p });
    if (wantsTrial.test(s)) {
        const a = candidate(s, l);
        if (a)
            return patch(a);
    }
    if (/逆操作|逆变换|反操作|反过来算|inverse operation/i.test(s)) {
        const step = l.steps[Math.min(l.at, l.steps.length) - 1];
        if (!step)
            throw Error(t('当前还没做行变换。', 'No operation to reverse yet.'));
        return patch(branch(l, inverse(step.op)));
    }
    if (/回到原|从头|重看原|reset|start over/i.test(s))
        return patch(move(l, 0));
    if (/上一步|撤销|退回|退一|undo|previous/i.test(s))
        return patch(move(l, Math.max(0, l.at - 1)));
    if (/下一步|继续|往下|next|continue|回代/i.test(s) && !/[Rr]\d+/.test(s))
        return patch(move(l, Math.min(l.at + 1, l.end)));
    const clean = s.replace(/[。！？!?]+$/, '').trim();
    const append = clean.match(/(?:新(?:增|添)|再加|增加|加上?|补充|添)(?:一|1)?(?:个|条|行)(?:新)?(?:方程|等式|式子|条件)?\s*[:：]?\s*(.+)$|(?:append|add (?:a|one|another))\s+(?:new )?(?:row|equation)\s*[:：]?\s*(.+)$/i);
    if (append && !/R\d+/.test(clean) && /[=\[(]/.test(clean))
        return patch(reshape(l, old, 'append', 0, (append[1] ?? append[2]).trim()));
    const replace = clean.match(/R(\d+)\s*(?:整行)?(?:改为|改成|换成|换为|变成|替换为|变为|with|to)\s*[:：]?\s*(.+)$/i);
    if (replace && /[=\[(]/.test(replace[2]) && !/R\d+/.test(replace[2]))
        return patch(reshape(l, old, 'replace', index(+replace[1], l.rows.length, 'row'), replace[2]));
    const op = notation(s, l);
    if (op)
        return patch(op);
    const rows = [...s.matchAll(/R(\d+)/g)].map(v => index(Number(v[1]), l.rows.length, 'row'));
    const [i, j] = rows, oneRow = i !== undefined && rows.length === 1, both = i !== undefined && j !== undefined;
    if (oneRow && /去掉|移除|拿掉|去除|删除|删去|删掉|不要R|drop|remove|delete/i.test(s))
        return patch(reshape(l, old, 'remove', i));
    const ns = [...s.replace(/[RC]\d+|[a-zA-Z]\d{1,2}|column\s*\d+/gi, ' ').matchAll(new RegExp(amount, 'g'))].map(m => m[0]);
    if (oneRow && /改|变|替换|换成|调成|常数|右边|变为|系数|rhs|change|set|replace|instead/i.test(s) && ns.length) {
        const col = namedColumn(s, l);
        if (col < 0 || ns.length > 2)
            throw Error(t('请点明原题里要改的行、列和新值。', 'Specify one original row, column and replacement value.'));
        if (ns.length === 2 && !eq(l.original[i][col], num(ns[0])))
            throw Error(t('旧数和原题不一致，请核对原式。', 'The old value differs from the original.'));
        const a = update(l, old, i, col, num(ns.at(-1)));
        return patch(a);
    }
    if (both && /交换|对调|互换|换位|换一下|互调|换一换|↔|⇔|swap|interchange|switch/i.test(s))
        return patch(action(l, 'swap', i, j, 0));
    if (both && /消掉|消去|消除|消元|eliminate|clear/i.test(s)) {
        const reverse = /用\s*R\d+|using\s*R\d+.*(?:clear|eliminate)/i.test(s);
        const target = reverse ? j : i, from = reverse ? i : j, col = namedColumn(s, l);
        if (col < 0)
            throw Error(t('请指出要消成 0 的列。', 'Name the column to clear.'));
        const k = factor(l.now[target], l.now[from], col);
        return patch(action(l, 'add', target, from, repr(k)));
    }
    if (both && /加|减|相加|add|subtract|minus|plus/i.test(s)) {
        const sourceFirst = /加到|加给|减到|再加到|(?:subtract|add)\s+.*R\d+.*(?:from|to)\s*R\d+/i.test(s);
        if (rows.length !== 2 || ns.length > 1)
            throw Error(t('每一步只改一行。', 'Specify a single row replacement.'));
        const target = sourceFirst ? j : i, from = sourceFirst ? i : j;
        const k = num(ns[0] ?? 1);
        return patch(action(l, 'add', target, from, repr(/减|subtract|minus/.test(s) ? neg(k) : k)));
    }
    if (oneRow && /乘|除|倍|scale|multipl|divide/i.test(s) && ns.length === 1) {
        const k = num(ns[0]);
        return patch(action(l, 'scale', i, 0, repr(/除|divide/i.test(s) ? div(one, k) : k)));
    }
    if (/交换|乘以|除以|改成|加上|减去|swap|multiply|divide|subtract/i.test(s))
        throw Error(t('请给出明确的行号和倍数。', 'Specify the row numbers and factor.'));
}
//# sourceMappingURL=algebra-change.js.map