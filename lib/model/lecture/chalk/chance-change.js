import { evaluate } from './chance-model.js';
import { add, fail, literal, read, sub, values } from './chance-mass.js';
export const valueOf = (part, k, col) => {
    if (col !== undefined) {
        const a = part[k];
        if (!Array.isArray(a) || a[col] === undefined)
            fail(part.id + ' 这一格不存在。Unknown cell.');
        return read(a[col], part.id, (k === 'counts' || k === 'units') ? 'count' : 'probability');
    }
    return read(part[k], part.id, k === 'count' ? 'count' : k === 'weight' ? 'weight' : 'probability');
};
export function resolved(s) {
    if (!s.vars?.length)
        return s;
    const vars = new Map(s.vars.map(v => ['$' + v.name, v.value]));
    const parts = s.parts.map(p => {
        const next = { ...p };
        for (const [k, x] of Object.entries(p))
            if (typeof x === 'string' && vars.has(x))
                next[k] = vars.get(x);
        return next;
    });
    return { ...s, parts };
}
export function patchScene(raw, changes) {
    const vars = raw.vars?.map(v => ({ ...v })), set = [];
    let changed = false;
    const assigned = new Map();
    for (const item of changes) {
        const part = raw.parts.find(p => p.id === item.id) ?? fail('找不到要修改的对象。Unknown part.');
        const patch = { id: item.id };
        for (const [key, value] of Object.entries(item)) {
            if (key === 'id')
                continue;
            const binding = vars?.find(v => part[key] === '$' + v.name);
            if (!binding) {
                patch[key] = value;
                continue;
            }
            if (typeof value !== 'number' || value < binding.min || value > binding.max)
                fail('要改变的值不在共享变量范围内。Check the shared variable range.');
            if (assigned.has(binding.name) && assigned.get(binding.name) !== value)
                fail('同一个共享变量收到两个不同的新值。A shared variable cannot take two different values.');
            assigned.set(binding.name, value);
            binding.value = value;
            changed = true;
        }
        if (Object.keys(patch).length > 1)
            set.push(patch);
    }
    const next = { ...raw, parts: raw.parts.map(p => set.filter(c => c.id === p.id).reduce((a, b) => ({ ...a, ...b }), p)), vars };
    const scene = resolved(next);
    evaluate(scene);
    return { scene, patch: { ...set.length ? { set } : {}, ...changed ? { vars } : {} } };
}
export function select(a, op, target, given, neg = false, negGiven = false) {
    if (op !== 'event' && !given)
        fail('再选一个条件。Select the other event.');
    return { id: a.askId, op, target, ...given ? { given } : {}, not: neg, notGiven: negGiven };
}
export function swap(a) {
    if (!a.given || a.op === 'event')
        fail('需要先选两个事件。Choose two events first.');
    return select(a, a.op, a.given.id, a.target.id, a.negateGiven, a.negate);
}
export function prior(a, s, id, q, balance) {
    const source = a.branches.find(r => r.id === id) ?? fail('找不到这条来源。Unknown source.');
    const rest = s.parts.find(p => p.kind === 'row' && p.rest === true);
    const others = a.branches.filter(r => r !== source);
    if (rest && rest.id !== id)
        return [{ id, prior: literal(q) }];
    const partner = others.find(r => r.id === balance) ?? (others.length === 1 ? others[0] : undefined);
    if (!partner)
        fail('各来源占比之和要为 1。请指定由哪一组补足差额。Choose which source takes the difference.');
    const adjusted = add(partner.prior, sub(source.prior, q));
    if (adjusted.n < 0n || adjusted.n > adjusted.d)
        fail('另一组没有这么多份额。The counterpart cannot cover this change.');
    return [...rest ? [] : [{ id, prior: literal(q) }], { id: partner.id, prior: literal(adjusted) }];
}
export function single(part, field, q, col) {
    if (col === undefined)
        return { id: part.id, [field]: literal(q) };
    const a = part[field];
    if (!Array.isArray(a) || a[col] === undefined)
        fail('找不到这一格。Unknown cell.');
    return { id: part.id, [field]: values(a.map((v, j) => col === j ? q : read(v, part.id, (field === 'counts' || field === 'units') ? 'count' : 'probability'))) };
}
export function rates(part, col, q, balance) {
    if (!Array.isArray(part.rates))
        fail('请指定组内比例。Supply branch rates.');
    const other = part.rates.length === 2 ? 1 - col : balance;
    if (other === undefined || other === col || part.rates[other] === undefined)
        fail('请指定同一行中哪一项补差额。Choose a balancing column.');
    const next = part.rates.map(x => read(x, part.id));
    const adjusted = add(next[other], sub(next[col], q));
    if (adjusted.n < 0n || adjusted.n > adjusted.d)
        fail('另一列没有这么多份额。The other column cannot cover this change.');
    next[col] = q;
    next[other] = adjusted;
    return { id: part.id, rates: values(next) };
}
export function membership(a, id, index, enabled) {
    const event = a.events.find(r => r.id === id && r.kind === 'event');
    if (a.pair || !event || !a.atoms[index])
        fail('只能改变集合中的样本点。Choose an event defined by outcomes.');
    const members = a.atoms.filter((_, i) => i === index ? enabled ?? !event.mask[i] : event.mask[i]).map(t => t.id);
    if (members.length > 128)
        fail('一个事件最多引用 128 项。Use up to 128 members.');
    return { id, members };
}
export function replaceProbability(s, a, id, q, peer) {
    const selected = a.atoms.find(t => t.id === id) ?? fail('请选择一个样本点。Select an outcome.');
    const others = a.atoms.filter(t => t !== selected);
    const partner = others.find(t => t.id === peer) ?? (others.length === 1 ? others[0] : undefined);
    if (!partner)
        fail('请指出哪个点补足差额。Choose the compensating outcome.');
    const adjusted = add(partner.mass, sub(selected.mass, q));
    if (adjusted.n < 0n || adjusted.n > adjusted.d)
        fail('另一项没有这么多份额。The counterpart cannot cover this change.');
    const parts = s.parts, first = parts.find(p => p.id === selected.part), second = parts.find(p => p.id === partner.part);
    const k = selected.col !== undefined ? 'joint' : 'prob';
    const f = single(first, k, q, selected.col);
    if (first === second)
        return [single({ ...first, ...f }, k, adjusted, partner.col)];
    return [f, single(second, k, adjusted, partner.col)];
}
//# sourceMappingURL=chance-change.js.map