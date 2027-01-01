import { revise } from './state.js';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const structural = (s) => [s.parts.map(p => Object.entries(p).filter(([k, v]) => v !== undefined).sort()), s.vars ?? [], s.at, s.track || false];
/** Transfer a copy of the changed conditions, never the client-computed answer or executable code.
 * A reordered suffix is re-added in order because it may determine tie breaking in a graph. */
export function trialEdit(before, after) {
    if (before.id !== after.id || before.domain !== after.domain || same(structural(before), structural(after)))
        return;
    const patch = { type: 'revise', target: before.id, compare: true };
    const set = [], drop = [];
    let i = 0;
    for (const a of before.parts) {
        const b = after.parts[i];
        if (!b || a.id !== b.id || a.kind !== b.kind || Object.keys(a).some(k => a[k] !== undefined && b[k] === undefined)) {
            drop.push(a.id);
            continue;
        }
        i++;
        const change = { id: a.id };
        for (const [k, v] of Object.entries(b))
            if (!same(a[k], v) && v !== undefined)
                change[k] = v;
        if (Object.keys(change).length > 1)
            set.push(change);
    }
    if (set.length)
        patch.set = set;
    if (drop.length)
        patch.drop = drop;
    if (i < after.parts.length)
        patch.add = after.parts.slice(i);
    if (after.vars || before.vars)
        patch.vars = after.vars ?? [];
    if (after.at !== undefined)
        patch.at = after.at;
    if (after.track !== before.track)
        patch.track = after.track ?? false;
    patch.focus = after.focus ?? [];
    const result = revise(before, patch);
    if (result.ok && same(structural(result.scene), structural(after)) && JSON.stringify(patch).length <= 12000)
        return patch;
}
//# sourceMappingURL=trial.js.map