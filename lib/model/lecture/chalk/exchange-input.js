import { denominator, eq, fail, fraction, integers, ONE, plus, read, show, sub, ZERO } from './exchange-number.js';
export const maximum = { states: 8, steps: 240 };
const fields = {
    pool: ['name', 'amount'],
    move: ['from', 'to', 'rate'],
    run: ['steps', 'unit', 'measure', 'mode', 'target', 'ask'],
};
export const key = (from, to) => from + '→' + to;
function pool(p, index) {
    const name = p.name ?? p.id;
    if (typeof name !== 'string' || !name.trim() || name.length > 36)
        fail(p.id + ' 需要 1 到 36 字的状态名。Use a name up to 36 characters.');
    const amount = p.amount === undefined ? undefined : read(p.amount, p.id + '.amount');
    return { id: p.id, name: name.trim(), amount, index };
}
const state = (x, states, where) => states.find(s => s.id === x) ?? fail(where + ' 指向未定义的状态。Unknown pool.');
function move(p, states) {
    const src = state(p.from, states, p.id + '.from'), dst = state(p.to, states, p.id + '.to');
    if (src === dst)
        fail(src.name + ' 留下的比例由 1 减去转出总和自动算，不写回到自身的边。Self-transitions are the unassigned share.');
    const rate = read(p.rate, p.id + '.rate', true);
    return { id: p.id, from: src.index, to: dst.index, rate };
}
export function assemble(scene) {
    const ids = new Set();
    for (const p of scene.parts) {
        if (!Object.hasOwn(fields, p.kind))
            fail(p.id + ' 请用 pool、move 或 run。Unknown part.');
        if (ids.has(p.id))
            fail(p.id + ' 重复命名。Duplicate ID.');
        ids.add(p.id);
        const allowed = fields[p.kind];
        const invalid = Object.keys(p).filter(k => k !== 'id' && k !== 'kind' && !allowed.includes(k));
        if (invalid.length)
            fail(p.id + ' 不支持 ' + invalid.join(', ') + '。Allowed: ' + allowed.join(', ') + '.');
    }
    const states = scene.parts.filter(p => p.kind === 'pool').map(pool);
    if (states.length < 2 || states.length > maximum.states)
        fail('需要 2 到 8 个状态。Use 2–8 named pools.');
    if (new Set(states.map(s => s.name)).size !== states.length)
        fail('不同状态请用不同名字。Use distinct state names.');
    const settings = scene.parts.filter(p => p.kind === 'run');
    if (settings.length !== 1)
        fail('需要一个 run，给出共同期数 steps。Supply one run with a step count.');
    const run = settings[0], steps = run.steps, mode = run.mode ?? 'count', ask = run.ask ?? 'value', unit = run.unit, measure = run.measure;
    if (typeof steps !== 'number' || !Number.isInteger(steps) || steps < 0 || steps > maximum.steps)
        fail('steps 应为 0 到 240 的整数，初始分布在第 0 期。Use 0–240 whole steps.');
    if (mode !== 'count' && mode !== 'probability')
        fail('mode 选 count 或 probability。Use count or probability.');
    if (ask !== 'value' && ask !== 'largest' && ask !== 'limit')
        fail('ask 选 value、largest 或 limit。Use value, largest or limit.');
    if (unit !== undefined && (typeof unit !== 'string' || !unit.trim() || unit.length > 12))
        fail('unit 是每期的时间单位，最多 12 个字符。Use a short period label.');
    if (measure !== undefined && (typeof measure !== 'string' || !measure.trim() || measure.length > 15 || mode === 'probability'))
        fail('measure 只能用于数量，最多 15 字。Supply a short unit for counts only.');
    const target = run.target === undefined ? 0 : state(run.target, states, run.id + '.target').index;
    const probability = mode === 'probability';
    const onlySteady = states.every(s => !s.amount);
    if (onlySteady && !(probability && ask === 'limit' && steps === 0))
        fail('题目没给初始分布时，只能求平稳分布。用 probability、ask="limit"、steps=0。A transient needs initial amounts.');
    if (!onlySteady && states.some(s => !s.amount))
        fail('各状态的初值都要写明，包括 0。Supply every initial amount, including zero.');
    const initial = onlySteady ? undefined : states.map(s => s.amount);
    const total = initial ? plus(initial) : ONE;
    if (probability && !eq(total, ONE))
        fail('初始概率和必须正好为 1，当前为 ' + show(total) + '。Probabilities must sum to 1.');
    if (!probability && total.n <= 0n)
        fail('总量应大于 0。Use a positive total.');
    if (initial)
        denominator(initial, '初值');
    const moves = scene.parts.filter(p => p.kind === 'move').map(p => move(p, states));
    const byPair = new Map();
    const matrix = states.map(() => states.map(() => ZERO));
    for (const m of moves) {
        const k = key(m.from, m.to);
        if (byPair.has(k))
            fail('同一方向的转移只写一次。Use one transfer per ordered pair.');
        byPair.set(k, m);
        matrix[m.from][m.to] = m.rate;
    }
    const errors = [];
    matrix.forEach((row, i) => {
        const exit = plus(row);
        if (exit.n > exit.d)
            errors.push(states[i].name + ' 转出合计 ' + show(exit, true) + '，超过 100%。Outgoing shares exceed 100%.');
        row[i] = sub(ONE, exit);
    });
    if (errors.length)
        fail(errors.join(' '));
    const d = denominator(matrix.flat(), '转移率'), w = matrix.map(row => integers(row, d));
    return { states, runId: run.id, steps, target, unit, measure, probability, ask: ask, initial, total, onlySteady, moves, byPair, matrix, w, d };
}
export function maxRate(a, i, j) {
    return fraction(a.w[i][i] + a.w[i][j], a.d);
}
//# sourceMappingURL=exchange-input.js.map