/** Repair the external spelling of an edit only when the ownership is
 * unambiguous. No numbers, units, topology, animation times or guesses are
 * inferred here. The normal per-step validation still owns those. */
import { bindCue } from './semantic-position.js';
import { noteElement } from '../../model/lecture/elements.js';
function referenced(a) {
    return [...a.set?.map(p => p.id) ?? [], ...a.drop ?? [], ...a.focus ?? []];
}
function targetOf(known, reserved, a) {
    const own = known.get(a.target);
    if (own?.type === 'chalk')
        return own;
    if (own || reserved.has(a.target))
        return;
    // An id repeated as both target and changed part is a common level error.
    // Refuse arbitrary names and collisions even if only one drawing is recent.
    const names = referenced(a);
    if (!names.includes(a.target) || a.add?.length || a.vars || a.at !== undefined || a.track !== undefined)
        return;
    const candidates = [...known.values()].filter((e) => e.type === 'chalk' && e.parts.some(p => p.id === a.target));
    const only = candidates[0];
    return candidates.length === 1 && only && names.every(id => only.parts.some(p => p.id === id)) ? only : undefined;
}
function normal(scene, a) {
    const changes = a.set?.map(p => {
        // Repeating an identical kind is redundant. A changed kind is an error.
        if (!p.kind || scene.parts.find(x => x.id === p.id)?.kind !== p.kind)
            return p;
        const { kind: _type, ...fields } = p;
        return fields;
    });
    if (scene.id === a.target && !changes?.some((p, i) => p !== a.set?.[i]))
        return a;
    return { ...a, target: scene.id, ...(changes ? { set: changes } : {}) };
}
export function resolveEdits(steps, onBoard, reserved, cues = new Map()) {
    const details = [];
    if (!cues.size && !steps.some(s => s.do?.type === 'revise'))
        return { steps, details };
    const known = new Map(onBoard);
    const ids = new Set([...reserved, ...steps.flatMap(s => s.do && 'id' in s.do ? [s.do.id] : [])]);
    const missing = new Set(cues.keys());
    const out = steps.map((step, index) => {
        let a = step.do;
        if (!a)
            return step;
        if (a.type === 'revise') {
            const base = targetOf(known, ids, a);
            if (base)
                a = normal(base, a);
            if (a !== step.do)
                details.push('Step ' + (index + 1) + ' uses target "' + a.target + '". Inside set, identify the part by id and supply changed fields only.');
        }
        const cue = cues.get(index);
        if (cue && (a.type === 'chalk' || a.type === 'revise')) {
            // 图本身还画不出来时先按写的数放着，让后面的检查去说哪里不对
            const at = bindCue(a, known, cue, step.say) ?? (cue.value === undefined ? undefined : Math.round(cue.value));
            if (at !== undefined) {
                a = { ...a, at };
                missing.delete(index);
                if (cue.value === undefined)
                    details.push('Step ' + (index + 1) + ': ' + cue.name + ' is frame ' + at + '.');
            }
        }
        if (a.type === 'cross' && !a.snippet)
            known.delete(a.target);
        else if (a.type === 'chalk' || a.type === 'revise')
            noteElement(known, a);
        return a === step.do ? step : { ...step, do: a };
    });
    if (missing.size)
        throw new Error('rejected, nothing was shown to the learner. Fix the items below:\n' + [...missing].map(i => '- step ' + (i + 1) + ' do.at: No such event on this drawing. Use a valid frame, start, end, visit:n (BFS/DFS) or settle:n (Dijkstra).').join('\n'));
    return { steps: out, details };
}
//# sourceMappingURL=board-references.js.map