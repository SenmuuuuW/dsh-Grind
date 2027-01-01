import { add, div, eq, fail, fraction, gcd, lcm, mul, ONE, plus, sub, ZERO } from './exchange-number.js';
const indices = (n) => Array.from({ length: n }, (_, i) => i);
const integerGrid = (n, m, f) => indices(n).map(i => indices(m).map(j => f(i, j)));
const diagonal = (i, j) => i === j ? 1n : 0n;
function product(a, b) {
    return integerGrid(a.length, b[0].length, (i, j) => a[i].reduce((s, x, k) => s + x * b[k][j], 0n));
}
/** Solve A X = B over rationals. Here each system is at most 8 by 8. */
function solve(a, b) {
    const rows = a.map((row, i) => [...row, ...b[i]].map(n => fraction(n)));
    for (let i = 0; i < a.length; i++) {
        const pivot = rows.findIndex((r, k) => k >= i && r[i].n !== 0n);
        if (pivot < 0)
            fail('转移方程缺少条件。Singular transition system.');
        const before = rows[i];
        rows[i] = rows[pivot];
        rows[pivot] = before;
        const v = rows[i][i];
        rows[i] = rows[i].map(x => div(x, v));
        for (let j = 0; j < a.length; j++)
            if (i !== j && rows[j][i].n !== 0n) {
                const s = rows[j][i];
                rows[j] = rows[j].map((x, k) => sub(x, mul(s, rows[i][k])));
            }
    }
    return rows.map(row => row.slice(a.length));
}
function closedClasses(w) {
    const ids = indices(w.length);
    const reaches = w.map((row, i) => row.map((x, j) => i === j || x > 0n));
    for (const k of ids)
        for (const i of ids)
            for (const j of ids)
                if (reaches[i][k] && reaches[k][j])
                    reaches[i][j] = true;
    const recurrent = [], transient = [];
    for (const i of ids) {
        const reachable = ids.filter(j => reaches[i][j]);
        if (reachable.some(j => !reaches[j][i]))
            transient.push(i);
        else if (reachable[0] === i)
            recurrent.push(reachable);
    }
    return { recurrent, transient };
}
/** Solve xP=x with sum(x)=1 on a closed communicating class. */
function equilibrium(w, d, c) {
    const a = integerGrid(c.length, c.length, (i, j) => i === 0 ? 1n : d * diagonal(i, j) - w[c[j]][c[i]]);
    const x = solve(a, c.map((_, i) => [i === 0 ? 1n : 0n]));
    return w.map((_, i) => x[c.indexOf(i)]?.[0] ?? ZERO);
}
/** Each positive edge moves a class forward one cyclic phase. */
function phases(w, c) {
    const dist = Array(w.length).fill(-1);
    const queue = [c[0]];
    dist[c[0]] = 0;
    let period = 0n;
    for (const i of queue)
        for (const j of c) {
            if (!w[i][j])
                continue;
            const step = dist[i] + 1;
            if (dist[j] === -1) {
                dist[j] = step;
                queue.push(j);
            }
            else
                period = gcd(period, BigInt(step - dist[j]));
        }
    const count = Number(period);
    return { phase: dist.map(s => s % count), count };
}
/** Arrival phase minus the arrival time is invariant inside the closed class.
 * Include every possible transient entry by summing the geometric series in Q^period.
 * This distinguishes a periodic chain from a particular distribution that still converges. */
function incoming(w, d, c, transient, x, p) {
    const { phase, count } = p;
    const byPhase = indices(count).map(r => plus(c.filter(i => phase[i] === r).map(i => x[i])));
    const m = transient.length;
    if (!m)
        return byPhase;
    const q = integerGrid(m, m, (i, j) => w[transient[i]][transient[j]]);
    let power = integerGrid(m, m, diagonal);
    let entering = integerGrid(m, count, () => 0n);
    for (let k = 0; k < count; k++) {
        const r = integerGrid(m, count, (i, j) => c.reduce((s, id) => s + (phase[id] === (j + k + 1) % count ? w[transient[i]][id] : 0n), 0n));
        const t = product(power, r);
        entering = integerGrid(m, count, (i, j) => entering[i][j] * d + t[i][j]);
        power = product(power, q);
    }
    const scale = d ** BigInt(count);
    const a = integerGrid(m, m, (i, j) => scale * diagonal(i, j) - power[i][j]);
    const absorption = solve(a, entering);
    return byPhase.map((amount, r) => transient.reduce((s, id, i) => add(s, mul(x[id], absorption[i][r])), amount));
}
function rotation(mass) {
    for (let d = 1; d < mass.length; d++)
        if (mass.every((x, i) => eq(x, mass[(i + d) % mass.length])))
            return d;
    return mass.length;
}
export function longRun(w, d, initial) {
    const { recurrent, transient } = closedClasses(w);
    const groups = recurrent.map(c => {
        const stationary = equilibrium(w, d, c);
        const phase = phases(w, c);
        const mass = initial ? incoming(w, d, c, transient, initial, phase) : [ONE];
        const oscillation = rotation(mass);
        return { members: c, stationary, period: phase.count, oscillation, total: plus(mass) };
    });
    const mean = initial ? w.map((_, i) => plus(groups.map(group => mul(group.stationary[i], group.total)))) : groups[0].stationary;
    const period = Number(groups.reduce((n, g) => lcm(n, BigInt(g.oscillation)), 1n));
    const fixed = !!initial && initial.every((q, i) => eq(q, mean[i]));
    return { groups, mean, period, fixed };
}
//# sourceMappingURL=exchange-limit.js.map