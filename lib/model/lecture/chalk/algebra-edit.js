import { approx, eq, num, repr } from './algebra-q.js';
import { equationText } from './algebra-format.js';
import { serial } from './algebra-linear.js';
import { operation, readOp } from './algebra-rows.js';
import { lesson } from './algebra-solve.js';
export function preview(scene, p) {
    const rows = scene.parts.filter(part => !p.drop?.includes(part.id));
    const parts = rows.map(v => ({ ...v, ...p.set?.find(q => q.id === v.id) }));
    return { ...scene, parts: parts.concat(p.add ?? []), vars: p.vars ?? scene.vars, at: p.at ?? scene.at,
        guess: undefined, focus: p.focus ?? scene.focus };
}
export function fresh(l) {
    const seen = new Set(l.scene.parts.map(p => p.id));
    return (stem) => {
        let name = stem, index = 2;
        while (seen.has(name))
            name = stem + '_' + index++;
        seen.add(name);
        return name;
    };
}
export function move(l, at) {
    const index = l.steps[at - 1]?.op.row;
    return { at, focus: index === undefined ? [] : [l.rows[index].id], ...l.trial ? { drop: [l.trial.id] } : {} };
}
/** Branch from the frame the learner is actually looking at. Persist only
 * the operations that led there, not the yet-unseen automatic suffix. */
export function branch(l, op) {
    const id = fresh(l), at = Math.min(l.at, l.steps.length);
    const add = l.steps.slice(l.ops.length, at).map((s, i) => operation(s.op, id('step' + (l.ops.length + i + 1))));
    const drop = l.ops.slice(at).map(p => p.id);
    if (l.trial)
        drop.push(l.trial.id);
    add.push(operation(op, id('next' + (at + 1))));
    return { at: at + 1, add, ...drop.length ? { drop } : {}, focus: [l.rows[op.row].id] };
}
export function action(l, kind, row, from, k) {
    const part = { kind, id: 'action', row: row + 1 };
    if (kind !== 'scale')
        part.from = from + 1;
    if (kind !== 'swap')
        part.k = repr(num(k));
    const op = readOp(part, l.now);
    return branch(l, op);
}
export function attempt(l, values) {
    const v = serial(values);
    if (!l.system || v.length !== l.n)
        throw Error(`按 ${l.names.join(', ')} 的顺序各给 1 个数 / supply one value per unknown`);
    const id = l.trial?.id ?? fresh(l)('trial');
    const focus = [id];
    return l.trial ? { set: [{ id, values: v }], focus } : { add: [{ id, kind: 'trial', values: v }], focus };
}
export function update(l, raw, i, j, value) {
    const displayed = l.rows[i];
    const row = raw.parts.find(v => v.id === displayed?.id);
    if (!row || j < 0 || j >= l.original[0].length)
        throw Error('请检查原式行列号 / select an original entry');
    const patch = { focus: [row.id], ...l.trial ? { drop: [l.trial.id] } : {} };
    const set = [], val = repr(value);
    if (row.kind === 'equation') {
        const v = l.original[i].slice();
        v[j] = value;
        set.push({ id: row.id, text: equationText(v, l.names).replaceAll('−', '-') });
        // If the last occurrence cancels, keep the column and variable order.
        if (!l.setup)
            patch.add = [{ kind: 'setup', id: fresh(l)('labels'), names: l.names }];
        else if (!l.setup.names)
            set.push({ id: l.setup.id, names: l.names });
    }
    else {
        const rawV = j === l.n ? row.b : Array.isArray(row.a) ? row.a[j] : undefined;
        if (typeof rawV === 'string' && rawV.startsWith('$') && raw.vars) {
            const v = approx(value);
            if (!eq(num(v), value))
                throw Error('共享参数不能精确存这个分数 / this fraction needs an exact literal');
            patch.vars = raw.vars.map(x => x.name === rawV.slice(1) ?
                { ...x, value: v, min: Math.min(v, x.min), max: Math.max(v, x.max) } : x);
        }
        else if (j === l.n) {
            const v = approx(value);
            set.push({ id: row.id, b: typeof rawV === 'number' && Math.abs(v) <= Number.MAX_SAFE_INTEGER && Math.abs(v) >= 1e-18 && eq(num(v), value) ? v :
                    value.n === 0n && typeof rawV === 'number' ? 0 : val });
        }
        else if (Array.isArray(row.a))
            set.push({ id: row.id, a: row.a.map((x, t) => j === t ? val : String(x)) });
    }
    if (set.length)
        patch.set = set;
    const changed = lesson(preview(raw, { ...patch, at: 0 }));
    patch.at = l.finished ? changed.end : Math.min(l.at, changed.end);
    return patch;
}
//# sourceMappingURL=algebra-edit.js.map