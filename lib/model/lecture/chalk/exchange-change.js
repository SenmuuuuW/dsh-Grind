import { assemble, key } from './exchange-input.js';
import { eq, fail, literal, ONE, sub, ZERO } from './exchange-number.js';
export function resolve(scene) {
    const lookup = new Map(scene.vars?.map(v => ['$' + v.name, v.value]));
    if (!lookup.size)
        return scene;
    const parts = scene.parts.map(p => {
        const copy = { ...p };
        for (const [field, v] of Object.entries(p))
            if (typeof v === 'string' && lookup.has(v))
                copy[field] = lookup.get(v);
        return copy;
    });
    return { ...scene, parts };
}
export function revise(scene, patch) {
    const vars = (patch.vars ?? scene.vars)?.map(v => ({ ...v }));
    const changes = [], numbers = new Map();
    for (const entry of patch.set ?? []) {
        const before = scene.parts.find(p => p.id === entry.id);
        if (!before)
            fail('要修改的对象不存在。Unknown part.');
        const change = { id: entry.id };
        for (const [field, next] of Object.entries(entry)) {
            if (field === 'id')
                continue;
            const previous = before[field];
            const knob = typeof previous === 'string' && previous.startsWith('$') ? vars?.find(v => v.name === previous.slice(1)) : undefined;
            if (knob) {
                if (typeof next !== 'number' || next < knob.min || next > knob.max || numbers.has(knob.name) && numbers.get(knob.name) !== next)
                    fail('这个值不符合共享变量的范围或其他绑定。Check slider bounds and shared variable bindings.');
                knob.value = next;
                numbers.set(knob.name, next);
            }
            else
                change[field] = next;
        }
        if (Object.keys(change).length > 1)
            changes.push(change);
    }
    const parts = scene.parts.filter(p => !patch.drop?.includes(p.id)).map(p => ({ ...p, ...changes.find(c => c.id === p.id) }));
    parts.push(...patch.add ?? []);
    const next = resolve({ ...scene, parts, vars });
    assemble(next);
    const op = { type: 'revise', target: scene.id, ...patch };
    if (changes.length)
        op.set = changes;
    else
        delete op.set;
    if (numbers.size)
        op.vars = vars;
    return { op, next };
}
export const update = (id, fields) => ({ set: [{ id, ...fields }], focus: [id] });
export function transfer(a, i, j, rate) {
    if (i === j)
        fail('留下的比例由转出总和决定。Change outgoing shares to adjust the remainder.');
    if (rate.n < 0n || rate.n > rate.d)
        fail('转移比例要在 0 到 1 之间。Use a rate from 0 to 1.');
    const existing = a.byPair.get(key(i, j));
    if (existing)
        return update(existing.id, { rate: literal(rate) });
    const used = new Set([...a.states.map(s => s.id), ...a.moves.map(e => e.id), a.runId]);
    let seq = 0;
    while (used.has('edge' + seq))
        seq++;
    const edge = { kind: 'move', id: 'edge' + seq, from: a.states[i].id, to: a.states[j].id, rate: literal(rate) };
    return { add: [edge], focus: [edge.id] };
}
export function remove(a, i, j) {
    const move = a.byPair.get(key(i, j));
    if (!move)
        fail('这里没有这条转移。That transfer does not exist.');
    return { drop: [move.id], focus: [a.states[i].id] };
}
export function reverse(a, i, j) {
    const m = a.byPair.get(key(i, j)), back = a.byPair.get(key(j, i));
    if (!m)
        fail('请先选中已有的一条转移。Select an existing transfer.');
    const src = a.states[i].id, dst = a.states[j].id;
    const set = [{ id: m.id, from: dst, to: src }];
    if (back)
        set.push({ id: back.id, from: src, to: dst });
    return { set, focus: [m.id] };
}
export function initialPatch(a, index, amount, partner) {
    if (a.onlySteady)
        fail('求平稳分布没有指定初值。No initial distribution was given.');
    const group = a.states[index];
    const set = [{ id: group.id, amount: literal(amount) }];
    if (a.probability) {
        const counter = partner ?? (a.states.length === 2 ? 1 - index : undefined);
        if (counter === undefined || counter === index)
            fail('请同时指定从哪个状态挪，或给出新的完整初始分布。Specify a counterpart or provide a new initial vector.');
        const other = a.states[counter];
        const newValue = sub(other.amount, sub(amount, group.amount));
        if (newValue.n < 0n)
            fail('另一边没有足够的概率。The other state has insufficient probability.');
        set.push({ id: other.id, amount: literal(newValue) });
    }
    return { set, focus: [group.id] };
}
export function vectorPatch(a, values) {
    if (values.length !== a.states.length)
        fail('请逐个给出起点，0 也要写。Give one initial amount per state, including zeros.');
    const set = a.states.map((s, i) => ({ id: s.id, amount: literal(values[i]) }));
    if (a.onlySteady)
        set.push({ id: a.runId, steps: 8 });
    return { set, focus: [] };
}
export function pointPatch(a, id) {
    const point = a.states.map(s => s.id === id ? a.total : ZERO);
    if (!a.states.some(s => s.id === id) || a.probability && !eq(a.total, ONE))
        fail('请明确初始状态。Specify the initial state.');
    return vectorPatch(a, point);
}
//# sourceMappingURL=exchange-change.js.map