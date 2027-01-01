import { abs, eq, neg, nonzero, one, pretty } from './algebra-q.js';
export const pair = (zh) => (cn, en) => zh ? cn : en;
const minus = (tex) => tex ? '-' : '−';
const times = (tex) => tex ? '\\cdot ' : ' × ';
export function val(q, tex = false, wrap = false) {
    if (!tex)
        return wrap && q.n < 0n ? '(' + pretty(q) + ')' : pretty(q);
    const v = q.d === 1n ? String(q.n) : (q.n < 0n ? '-' : '') + '\\frac{' + abs(q).n + '}{' + q.d + '}';
    return wrap && q.n < 0n ? '(' + v + ')' : v;
}
export function variable(name, tex = false) {
    return tex ? name.replace(/([a-zA-Z])(\d+)/, '$1_{$2}') : name;
}
export function r(i, tex = false) { return tex ? 'R_{' + (i + 1) + '}' : 'R' + (i + 1); }
function term(q, name, leading, tex) {
    if (!nonzero(q))
        return '';
    const sign = q.n < 0n ? minus(tex) : leading ? '' : '+', k = abs(q);
    const mag = eq(k, one) && name ? '' : val(k, tex);
    return sign + mag + variable(name, tex);
}
export function linear(row, names, tex = false, constant) {
    let s = constant ? term(constant, '', true, tex) : '';
    for (const [i, name] of names.entries())
        s += term(row[i], name, !s, tex);
    return s || '0';
}
export function equationText(row, names, tex = false) {
    return linear(row, names, tex) + ' = ' + val(row[names.length], tex);
}
export function opText(op, tex = false) {
    const rr = r(op.row, tex), src = r(op.from, tex), arrow = tex ? '\\leftarrow ' : ' ← ';
    if (op.kind === 'swap')
        return rr + (tex ? '\\leftrightarrow ' : ' ↔ ') + src;
    if (op.kind === 'scale')
        return rr + arrow + term(op.k, rr, true, tex);
    const k = nonzero(op.k) ? term(op.k, src, false, tex) : '+0' + src;
    return rr + arrow + rr + k;
}
export function calculation(step, col, tex = false) {
    const { op, before, after } = step;
    const a = before[op.row][col], b = before[op.from][col], y = after[op.row][col];
    if (op.kind === 'swap')
        return val(a, tex) + (tex ? '\\longrightarrow ' : ' → ') + val(y, tex);
    if (op.kind === 'scale')
        return val(op.k, tex) + times(tex) + val(a, tex, true) + ' = ' + val(y, tex);
    const sign = op.k.n < 0n ? minus(tex) : '+';
    const factor = eq(abs(op.k), one) ? '' : val(abs(op.k), tex) + times(tex);
    return val(a, tex) + ' ' + sign + ' ' + factor + val(b, tex, true) + ' = ' + val(y, tex);
}
export function resultText(l, j, tex = false) {
    const solution = l.solution;
    const values = solution.directions.map(d => d[j]), free = solution.free.map(i => l.names[i]);
    return variable(l.names[j], tex) + ' = ' + linear(values, free, tex, solution.origin[j]);
}
export function substitution(row, values, tex = false) {
    let text = '';
    for (const [j, x] of values.entries()) {
        const coefficient = row[j];
        if (!nonzero(coefficient))
            continue;
        const sign = coefficient.n < 0n ? minus(tex) : text ? '+' : '';
        const prefix = eq(abs(coefficient), one) ? '' : val(abs(coefficient), tex) + times(tex);
        text += sign + prefix + val(x, tex, !!text || !!prefix || !!sign);
    }
    return text || '0';
}
export function rearrange(row, names) {
    const j = row.slice(0, names.length).findIndex(nonzero);
    if (j < 0 || !eq(row[j], one))
        return equationText(row, names);
    return names[j] + ' = ' + linear(row.slice(j + 1, names.length).map(neg), names.slice(j + 1), false, row[names.length]);
}
//# sourceMappingURL=algebra-format.js.map