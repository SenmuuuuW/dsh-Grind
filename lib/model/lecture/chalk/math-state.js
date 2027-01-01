import { compareKeys, pointName } from './math-region-key.js';
import { captionFor } from './math-caption.js';
import { field, numberStr as n } from './math-expression.js';
import { curveKinds, curvesFor } from './math-curves.js';
import { geoKinds, geometryFor } from './math-geometry.js';
import { dataKinds, dataFor } from './math-data.js';
const allKinds = new Set([...curveKinds, ...geoKinds, ...dataKinds, 'sweep']);
const formats = {
    curve: 'fn xMin xMax xLabel yLabel', shift: 'of dx dy sx sy', vertex: 'f', probe: 'f x', tangent: 'f x', secant: 'f x h', integral: 'f g from to unsigned slices enclosed split stage cursor', cross: 'f g adaptive',
    point: 'x y', peak: 'from to t height', segment: 'from to', line: 'from to', polygon: 'points', mid: 'from to t', foot: 'point from to', circle: 'center r through',
    orbit: 'center r through circle angle', meet: 'a b', center: 'points mode', vector: 'x y from to', combine: 'u v a b op', angle: 'at from to',
    matrix: 'a b c d on', series: 'values unit', scatter: 'x values unit xLabel yLabel', summary: 'of show', sweep: 'on field name from to steps'
};
const properties = new Map(Object.entries(formats).map(([k, f]) => [k, new Set(f.split(' '))]));
function timeline(scene) {
    const movers = scene.parts.filter(p => p.kind === 'sweep');
    const slots = new Set();
    let end = 0;
    for (const p of movers) {
        const steps = field(p.steps, 'steps', 48);
        if (!Number.isInteger(steps) || steps < 1)
            throw Error('Use 1–48 equal time steps');
        if (end && end !== steps)
            throw Error('Synchronized sweeps need the same step count');
        end = steps;
        field(p.from, p.id + '.from');
        field(p.to, p.id + '.to');
        if (p.name !== undefined) {
            if (p.on !== undefined || p.field !== undefined || !scene.vars?.some(v => v.name === p.name))
                throw Error('Missing sweep variable ' + p.name);
        }
        else {
            const obj = scene.parts.find(q => q.id === p.on && q.kind !== 'sweep');
            if (!obj || typeof p.field !== 'string' || typeof obj[p.field] !== 'number')
                throw Error('Choose a numeric field to sweep');
        }
        const key = p.name !== undefined ? 'var:' + p.name : String(p.on) + '.' + String(p.field);
        if (slots.has(key))
            throw Error('Two sweeps write ' + key);
        slots.add(key);
    }
    const at = scene.at ?? end;
    if (!Number.isInteger(at) || at < 0 || at > end)
        throw Error('Time index must be between 0 and ' + end);
    return { end, at, movers };
}
function apply(scene, t, at) {
    if (!t.movers.length)
        return scene;
    const norm = { ...scene, parts: scene.parts.map(p => ({ ...p })), vars: scene.vars?.map(v => ({ ...v })) };
    for (const p of t.movers) {
        const a = p.from, b = p.to;
        const value = at === t.end ? b : a + (b - a) * (at / t.end);
        if (p.name !== undefined) {
            const knob = norm.vars.find(v => v.name === p.name);
            if (value < knob.min || value > knob.max)
                throw Error('Sweep exceeds ' + knob.name + ' range');
            knob.value = value;
        }
        else
            norm.parts.find(q => q.id === p.on)[String(p.field)] = value;
    }
    return norm;
}
function inspect(scene, zh) {
    return { scene, ...curvesFor(scene, zh), geo: geometryFor(scene, zh), data: dataFor(scene, zh) };
}
export function mathState(scene, zh) {
    const t = timeline(scene);
    return { ...inspect(apply(scene, t, t.at), zh), end: t.end };
}
export function factsFor(a, zh) {
    const facts = new Map(), answers = new Map();
    for (const f of a.plots) {
        const p = f.part, vars = f.params.map(k => k + ' = ' + n(Number(p[k] ?? a.scene.vars?.find(v => v.name === k)?.value))).join(', ');
        facts.set(p.id, p.id + '(x) = ' + String(p.fn) + ' · x ∈ [' + n(f.lo) + ', ' + n(f.hi) + ']' + (vars ? ' · ' + vars : ''));
    }
    const keys = compareKeys(a.marks);
    for (const m of a.marks) {
        const key = keys.get(m);
        const ids = key && m.roots?.map((_, i) => pointName(key, i)).join(', ');
        facts.set(m.part.id, ids ? ids + ' · ' + m.note : m.note);
        if (m.value !== undefined)
            answers.set(m.part.id, { label: m.label, value: m.value });
    }
    for (const g of a.geo) {
        facts.set(g.part.id, g.note);
        if (g.value !== undefined && g.caption)
            answers.set(g.part.id, { label: g.caption, value: g.value });
    }
    for (const s of a.data) {
        const p = s.part;
        const label = p.label ?? p.id;
        facts.set(p.id, label + ' · ' + s.values.map((v, i) => s.x ? '(' + n(s.x[i]) + ', ' + n(v) + ')' : n(v)).join(', ') + (p.unit ? ' ' + p.unit : ''));
        for (const stat of s.stats) {
            const unit = unitFor(p, stat.part);
            facts.set(stat.part.id, stat.note + (unit ? ' ' + unit : ''));
            answers.set(stat.part.id, { label: stat.label, value: stat.value, unit });
        }
    }
    const order = a.scene.parts.map(p => p.id).filter(id => facts.has(id));
    const selected = a.scene.focus?.filter(id => facts.has(id)).at(-1) ?? order.at(-1);
    const caption = captionFor(a, selected, zh);
    const prediction = selected ? answers.get(selected) : undefined;
    return { facts: order.map(id => facts.get(id)), caption, end: a.end, prediction };
}
export function unitFor(p, stat) {
    if (!p.unit || stat.show === 'correlation' || stat.show === 'fit')
        return;
    return String(p.unit) + (['sample', 'variance'].includes(String(stat.show)) ? '²' : '');
}
export function validateMath(scene) {
    const issues = [];
    const ids = new Set();
    for (const p of scene.parts) {
        if (ids.has(p.id))
            issues.push('Duplicate object ' + p.id);
        ids.add(p.id);
        if (!allKinds.has(p.kind)) {
            issues.push('Unknown math kind ' + p.kind);
            continue;
        }
        for (const [k, v] of Object.entries(p)) {
            if (k === 'kind' || k === 'id')
                continue;
            if (['label', 'unit', 'xLabel', 'yLabel'].includes(k) && (typeof v !== 'string' || v.length > 56))
                issues.push('Use a short label on ' + p.id);
            if (k !== 'label' && !properties.get(p.kind)?.has(k) && !(p.kind === 'curve' && /^[a-df-wyz]$/.test(k)))
                issues.push('Unknown property ' + p.id + '.' + k);
        }
    }
    if (!scene.parts.some(p => p.kind !== 'sweep'))
        issues.push('Add a visible mathematical object');
    if (issues.length)
        return issues;
    try {
        const t = timeline(scene);
        for (let i = 0; i <= t.end; i++) {
            const state = inspect(apply(scene, t, i), true);
            if (scene.guess && i === t.at && !factsFor({ ...state, end: t.end }, true).prediction)
                throw Error('Focus the prediction on a numeric measurement, e.g. a slope or a mean');
        }
    }
    catch (e) {
        return [e instanceof Error ? e.message : 'Invalid math scene'];
    }
    return [];
}
//# sourceMappingURL=math-state.js.map