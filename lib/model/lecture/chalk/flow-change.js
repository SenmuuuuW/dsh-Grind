import { edgeKey, fail } from './flow-input.js';
import { schedule } from './flow-sim.js';
export function resolved(scene) {
    const vars = new Map(scene.vars?.map(v => [v.name, v.value]));
    const parts = scene.parts.map(p => {
        const copy = { ...p };
        for (const [k, v] of Object.entries(p))
            if (typeof v === 'string' && v.startsWith('$') && vars.has(v.slice(1)))
                copy[k] = vars.get(v.slice(1));
        return copy;
    });
    return { ...scene, parts };
}
export function changeScene(old, patch) {
    const vars = (patch.vars ?? old.vars)?.map(v => ({ ...v }));
    const touched = new Map();
    const direct = [];
    for (const change of patch.set ?? []) {
        const part = old.parts.find(p => p.id === change.id);
        if (!part)
            fail('未找到要修改的对象。Unknown part.');
        const fields = { id: change.id };
        for (const [key, value] of Object.entries(change)) {
            if (key === 'id')
                continue;
            const before = part[key];
            const knob = typeof before === 'string' && before.startsWith('$') ? vars?.find(v => v.name === before.slice(1)) : undefined;
            if (knob) {
                if (typeof value !== 'number' || value < knob.min || value > knob.max || touched.has(knob.name) && touched.get(knob.name) !== value)
                    fail('超出了变量范围，或同一个共享变量需要两个值。Check variable bounds and shared inputs.');
                touched.set(knob.name, value);
                knob.value = value;
            }
            else
                fields[key] = value;
        }
        if (Object.keys(fields).length > 1)
            direct.push(fields);
    }
    const parts = old.parts.filter(p => !patch.drop?.includes(p.id)).map(p => ({ ...p, ...direct.find(c => c.id === p.id) }));
    parts.push(...patch.add ?? []);
    const next = resolved({ ...old, parts, vars });
    const op = { type: 'revise', target: old.id, ...patch };
    if (direct.length)
        op.set = direct;
    else
        delete op.set;
    if (touched.size)
        op.vars = vars;
    return { next, op, schedule: schedule(next) };
}
export const simple = (id, fields) => ({ set: [{ id, ...fields }], focus: [id] });
export function reroute(a, id, route) {
    if (!route.length)
        fail('这批任务至少经过一站。Keep at least one station.');
    const used = new Set();
    for (const g of a.batches) {
        const stops = g.id === id ? route : g.route;
        stops.slice(1).forEach((to, i) => used.add(edgeKey(stops[i], to)));
    }
    const drop = [...a.links.entries()].filter(([k]) => !used.has(k)).map(([, p]) => p.id);
    return { ...simple(id, { route }), ...drop.length ? { drop } : {} };
}
export function splitLast(a, scene, id, route) {
    const g = a.batches.find(x => x.id === id);
    if (g.count < 2 || g.cycle !== undefined || !route.length)
        fail('至少两件，且不能是同步流水。Splitting needs at least two asynchronous items.');
    if (g.order !== a.batches.length - 1)
        fail('为保持同时到达时的先后次序，只能从末批分出最后一件。Split the final batch to preserve tie order.');
    const original = scene.parts.find(p => p.id === id);
    const job = a.jobs.at(-1);
    let name = g.name + '′', key = 'split';
    while (a.batches.some(b => b.name === name))
        name += '′';
    while (scene.parts.some(p => p.id === key))
        key += '_';
    const add = { id: key, kind: 'batch', ...g.name === g.id ? {} : { name }, unit: g.unit, count: 1, route, start: a.timer.value(job.release, g.unit) };
    if (original.bytes !== undefined)
        add.bytes = original.bytes;
    if (original.bits !== undefined)
        add.bits = original.bits;
    const cut = { id: g.id, count: g.count - 1 };
    if (g.times)
        cut.arrivals = g.times.slice(0, -1);
    const patch = { add: [add], set: [cut], focus: [key] };
    const test = changeScene(scene, patch).schedule;
    const last = test.jobs.at(-1);
    if (test.jobs.length !== a.jobs.length || last.release * a.timer.base('s') !== job.release * test.timer.base('s'))
        fail('原到达时间无法精确拆分，请明确给出新批次。Specify the new batch explicitly to retain exact times.');
    return patch;
}
export function transferPatch(a, from, to, delay) {
    const old = a.links.get(edgeKey(from, to));
    if (old)
        return simple(old.id, { delay });
    const source = a.indexed.get(from);
    if (source.transit.n)
        fail('起点已有出站延时，请先修改原条件。Edit the existing delay first.');
    let id = 'transfer';
    const all = new Set([...a.links.values(), ...a.stations, ...a.batches].map(p => p.id));
    while (all.has(id))
        id += '_';
    return { add: [{ kind: 'link', id, from, to, delay, unit: a.unit }], focus: [id] };
}
//# sourceMappingURL=flow-change.js.map