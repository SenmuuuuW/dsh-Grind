/**
 * Two independently validated pictures. Named variables belong to the pair, so dragging a
 * shared input changes both. Only a single, dimension-checked, forward numerical link is
 * allowed; no recursion, interpolation between clocks or hidden mutation of the source.
 */
import { engineOf } from './registry.js';
const fail = (s) => { throw Error(s); };
const short = (v) => typeof v === 'string' && v.length <= 40 ? v : '';
function keys(p, names) {
    const extra = Object.keys(p).filter(k => !names.includes(k) && !['id', 'kind'].includes(k));
    if (extra.length)
        fail('Check fields on ' + p.id + ': ' + extra.join(', '));
}
export function panes(scene, zh, validate = false) {
    const specs = scene.parts.filter(p => p.kind === 'pane');
    const links = scene.parts.filter(p => p.kind === 'feed');
    if (specs.length !== 2 || links.length > 1)
        fail('Use two panes and at most one forward feed');
    const [a, b] = specs;
    const groups = new Map([[a.id, []], [b.id, []]]);
    for (const p of scene.parts) {
        if (p.kind === 'pane' || p.kind === 'feed')
            continue;
        const { pane, ...body } = p;
        const list = groups.get(pane === undefined ? a.id : String(pane));
        if (!list)
            throw Error(p.id + ' needs an existing pane');
        list.push(body);
    }
    const make = (spec) => {
        keys(spec, ['use', 'title', 'focus']);
        const domain = spec.use;
        const engine = domain !== 'linked' && engineOf(domain);
        if (!engine)
            throw Error('Use an existing subject in each pane, without nested linked views.');
        const parts = groups.get(spec.id);
        const names = new Set(parts.map(p => p.id));
        if (!parts.length)
            fail('Cannot show an empty pane: ' + spec.id);
        const focused = scene.focus?.filter(id => names.has(id));
        const focus = focused?.length ? focused : typeof spec.focus === 'string' && names.has(spec.focus) ? [spec.focus] : [];
        if (spec.focus !== undefined && !names.has(String(spec.focus)))
            fail('Unresolved focus in ' + spec.id);
        const side = { type: 'chalk', domain, id: spec.id, parts, focus, vars: scene.vars };
        if (validate) {
            const errors = engine.check(side);
            if (errors.length)
                throw Error(spec.id + ' · ' + errors.slice(0, 3).join(', '));
        }
        let study = engine.study(side, zh);
        const end = study.end ?? 0;
        if (end && scene.at !== undefined) {
            if (scene.at < 0 || scene.at > end)
                fail('Time is outside the span of ' + spec.id);
            side.at = scene.at;
            study = engine.study(side, zh);
        }
        return { key: spec.id, title: short(spec.title), scene: side, study };
    };
    const left = make(a);
    const link = links[0];
    if (link) {
        keys(link, ['from', 'to', 'field', 'unit', 'law']);
        const out = left.study.prediction;
        if (!out || out.choices || !Number.isFinite(out.value) || out.unit !== (link.unit || undefined))
            throw Error('Feed requires a unique numerical reading in its original units. No implicit unit conversion.');
        if (link.from !== a.id || b.use !== 'math' || typeof link.field !== 'string' || !/^[a-df-wyz]$/.test(link.field))
            fail('Feed a left reading only into a named scalar coefficient on a right-hand curve.');
        const curve = groups.get(b.id).find(p => p.kind === 'curve' && p.id === link.to);
        if (!curve || typeof curve.fn !== 'string' || !curve.fn.match(/[a-zA-Z]+/g)?.includes(String(link.field)) || curve[String(link.field)] !== undefined)
            throw Error('The curve must use this coefficient and leave it unset. Its value comes from the first pane.');
        if (left.study.end)
            fail('A changing source needs a shared parameter or a snapshot, not a constant rate.');
        curve[String(link.field)] = out.value;
    }
    const right = make(b);
    const x = left.study.end ?? 0, y = right.study.end ?? 0;
    if (x && y && x !== y)
        fail('Synchronized views must use the same step count.');
    return { left, right, link, end: Math.max(x, y) };
}
//# sourceMappingURL=linked-panels.js.map