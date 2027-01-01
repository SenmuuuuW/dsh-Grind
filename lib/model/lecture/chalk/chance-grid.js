import { complement, eq, fail, mul, normalized, one, ratio, read, sum, zero } from './chance-mass.js';
import { distinct, exists, list, nameOf, oneOf } from './chance-shape.js';
export function columns(rowParts, colParts) {
    if (!rowParts.length || !colParts.length || rowParts.length > 12 || colParts.length > 12)
        fail('交叉表的行和列各需 1–12 个。Use 1–12 rows and 1–12 columns.');
    const rows = rowParts.map(nameOf), cols = colParts.map(nameOf);
    distinct(rows);
    distinct(cols);
    const atoms = [], branches = [];
    const priors = [], rest = rowParts.filter(p => p.rest === true);
    if (rest.length > 1)
        fail('只能有一行分到剩余的份额。At most one row can take the remainder.');
    let mode;
    for (const p of rowParts) {
        const what = oneOf(p, ['counts', 'joint', 'rates', 'hit', 'uniform', 'units']);
        if (what === 'uniform' && p.uniform !== true)
            fail('等可能要明确用 uniform:true。Use uniform:true for equally likely cells.');
        const style = what === 'uniform' ? 'uniform' : what === 'counts' ? 'count' : what === 'joint' ? 'joint' : 'tree';
        if (mode && mode !== style)
            fail('各行要用相同数据格式。Do not mix counts, joint probabilities and conditional branches.');
        mode = style;
        if (style === 'tree') {
            if (p.rest !== undefined && typeof p.rest !== 'boolean')
                fail('rest 只能用布尔值。Use true or false for rest.');
            if (p.rest === true && exists(p.prior))
                fail(p.id + ' 不能同时给 prior 和 rest。Choose prior or rest.');
            priors.push(p.rest === true ? zero : read(p.prior, p.id + '.prior'));
        }
        else if (exists(p.prior) || exists(p.rest))
            fail(p.id + ' 频数或联合概率已经给出，不另写 prior。Counts and joint probabilities already set the row totals.');
    }
    if (mode === 'tree') {
        if (rest.length) {
            const other = complement(sum(priors));
            if (other.n < 0n)
                fail('各组基率已经超过 100%。The given priors exceed 100%.');
            priors[rowParts.indexOf(rest[0])] = other;
        }
        normalized(priors, '先验比例');
    }
    for (const [i, p] of rowParts.entries()) {
        const r = rows[i];
        let amounts;
        if (mode === 'tree') {
            let rates, units;
            if (exists(p.units)) {
                units = list(p.units, cols.length, p.id + '.units', 'count');
                const total = sum(units);
                if (!total.n)
                    fail('被选中的来源不能为空。Each source must contain at least one object.');
                rates = units.map(v => ratio(v, total));
            }
            else if (exists(p.hit)) {
                if (cols.length !== 2)
                    fail('hit 只可用于两列，指第一列在本行内的比例。hit requires two columns and refers to the first.');
                const h = read(p.hit, p.id + '.hit');
                rates = [h, complement(h)];
            }
            else
                rates = list(p.rates, cols.length, p.id + '.rates');
            normalized(rates, r.name);
            const prior = priors[i];
            branches.push({ ...r, prior, rates, units });
            amounts = rates.map(c => mul(prior, c));
        }
        else
            amounts = mode === 'uniform' ? cols.map(() => one) : mode === 'count' ? list(p.counts, cols.length, p.id + '.counts', 'count') : list(p.joint, cols.length, p.id + '.joint');
        for (const [j, mass] of amounts.entries()) {
            const c = cols[j];
            atoms.push({ id: r.id + ':' + c.id, part: r.id, name: r.name + ' · ' + c.name, row: i, col: j, mass });
        }
    }
    if (mode === 'joint' || mode === 'tree') {
        if (!eq(sum(atoms.map(t => t.mass)), one))
            fail('联合概率表的所有格相加应为 1。The whole joint table must sum to 1.');
    }
    const events = [
        ...rows.map((r, i) => ({ ...r, kind: 'row', mask: atoms.map(p => p.row === i) })),
        ...cols.map((c, j) => ({ ...c, kind: 'col', mask: atoms.map(p => p.col === j) })),
    ];
    return { mode: mode, atoms, events, rows, cols, branches };
}
//# sourceMappingURL=chance-grid.js.map