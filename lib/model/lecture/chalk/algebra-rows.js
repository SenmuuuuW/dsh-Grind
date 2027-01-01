import { add, div, eq, mul, neg, nonzero, num, one, repr } from './algebra-q.js';
export const isOp = (p) => p.kind === 'swap' || p.kind === 'scale' || p.kind === 'add';
export function keys(p, fields) {
    const set = new Set(['id', 'kind', ...fields.split(' ')]);
    for (const name of Object.keys(p))
        if (!set.has(name))
            throw Error(`${p.id} · 多余字段 ${name} / unexpected field`);
}
export function index(v, size, key) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > size)
        throw Error(`${key} 取 1–${size} 的整数 / use an integer from 1 to ${size}`);
    return v - 1;
}
export function readOp(p, a) {
    const kind = p.kind;
    if (kind !== 'scale' && kind !== 'add' && kind !== 'swap')
        throw Error('只支持三种初等行变换 / unknown row operation');
    keys(p, kind === 'scale' ? 'row k' : kind === 'swap' ? 'row from' : 'row from k');
    const row = index(p.row, a.length, 'row'), from = kind === 'scale' ? row : index(p.from, a.length, 'from');
    if (kind !== 'scale' && row === from)
        throw Error('两行要不同。只改一行的倍数请用数乘 / select distinct rows or use scale');
    const k = kind === 'swap' ? one : num(p.k);
    if (kind === 'scale' && !nonzero(k))
        throw Error('整行乘 0 会抹掉原条件，也无法还原。请选择非零倍数 / use a nonzero scale');
    const source = a[from];
    let col = -1;
    if (kind === 'add')
        col = a[row].findIndex((v, j) => nonzero(v) && !nonzero(add(v, mul(source[j], k))));
    if (col < 0)
        col = source.findIndex(nonzero);
    return { kind, row, from, k, col: Math.max(col, 0), phase: 'manual', id: p.id };
}
export function inverse(op) {
    const k = op.kind === 'add' ? neg(op.k) : op.kind === 'scale' ? div(one, op.k) : one;
    return { ...op, k, phase: 'manual' };
}
export function operation(op, id) {
    return { id, kind: op.kind, row: op.row + 1, ...op.kind === 'scale' ? {} : { from: op.from + 1 },
        ...op.kind === 'swap' ? {} : { k: repr(op.k) } };
}
export function apply(a, op) {
    const { kind, row, from, k } = op, b = a.slice();
    if (kind === 'swap') {
        b[row] = a[from];
        b[from] = a[row];
    }
    else if (kind === 'scale') {
        b[row] = a[row].map(x => mul(x, k));
    }
    else {
        b[row] = a[row].map((x, j) => add(x, mul(k, a[from][j])));
    }
    return b;
}
/** Keep the first usable pivot, so a zeroing operation can be seen right
 * away. This is exact arithmetic, not partial pivoting for floating point.
 * The default system finishes by clearing known terms from bottom to top. */
export function walk(a, n, ops, mode) {
    const steps = [], pivots = [];
    let last = a;
    function run(op) {
        const before = last;
        last = apply(before, op);
        steps.push({ before, op, after: last });
    }
    for (const p of ops)
        run(readOp(p, last));
    if (mode === 'manual')
        return { last, pivots, steps, echelonAt: steps.length };
    const cols = mode === 'rref' ? last[0].length : n;
    let r = 0;
    for (let j = 0; j < cols && r < last.length; j++) {
        const from = last.findIndex((row, i) => i >= r && nonzero(row[j]));
        if (from < 0)
            continue;
        if (from !== r)
            run({ kind: 'swap', row: r, from, k: one, col: j, phase: 'down' });
        const pivot = last[r][j];
        for (let i = r + 1; i < last.length; i++) {
            const x = last[i][j];
            if (nonzero(x))
                run({ kind: 'add', row: i, from: r, k: neg(div(x, pivot)), col: j, phase: 'down' });
        }
        pivots.push(j);
        r++;
    }
    const echelonAt = steps.length;
    const impossible = last.some(row => contradiction(row, n));
    if (mode === 'rref' || mode === 'auto' && n < last[0].length && !impossible) {
        for (let i = pivots.length - 1; i >= 0; i--) {
            for (let q = pivots.length - 1; q > i; q--) {
                const c = pivots[q], x = last[i][c];
                if (nonzero(x))
                    run({ kind: 'add', row: i, from: q, k: neg(x), col: c, phase: 'back' });
            }
            const col = pivots[i], v = last[i][col];
            if (!eq(v, one))
                run({ kind: 'scale', row: i, from: i, k: div(one, v), col, phase: 'back' });
        }
    }
    return { last, steps, pivots, echelonAt };
}
export function contradiction(row, n) {
    return row.length === n + 1 && nonzero(row[n]) && !row.slice(0, n).some(nonzero);
}
//# sourceMappingURL=algebra-rows.js.map