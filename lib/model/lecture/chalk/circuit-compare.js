/** Compare electrical facts, not SVG coordinates or arbitrary node names.
 * A partial construction is allowed. A contradiction must have evidence on
 * both sides; in particular an absent component is not yet a wrong value.
 */
import { net, ohmic, supply } from './circuit-net.js';
const same = (a, b) => a === b || Number.isFinite(a) && Number.isFinite(b) &&
    Math.abs(a - b) <= 1e-10 * Math.max(Math.abs(a), Math.abs(b));
function group(n) {
    const ids = new Map(n.nodes.map((id, i) => [id, i]));
    for (const e of n.edges) {
        if (e.kind !== 'wire' && e.kind !== 'ammeter' && !(e.kind === 'switch' && e.closed))
            continue;
        const from = ids.get(e.a), to = ids.get(e.b);
        for (const [id, k] of ids)
            if (k === from)
                ids.set(id, to);
    }
    return (x) => ids.get(x);
}
// For a complete single-supply resistive circuit, also compare each load
// across the input pins. R1 ∥ (R2 + R3) has no parallel resistor pair.
function input(n) {
    const sources = n.edges.filter(p => supply(p) || p.kind === 'current');
    if (sources.length === 1 && !n.amp && !n.cap && !n.diode)
        return sources[0];
}
function parallelPairs(n, names, pins) {
    const roots = group(n), rs = n.edges.filter(ohmic);
    if (pins)
        rs.push(pins);
    const tag = (e) => e === pins ? '@input' : names.has(e.id.toLowerCase()) ? e.id.toLowerCase() : '';
    const pairs = [];
    for (const [i, p] of rs.entries())
        for (const q of rs.slice(i + 1)) {
            const a = roots(p.a), b = roots(p.b), x = roots(q.a), y = roots(q.b);
            if (!(a === x && b === y || a === y && b === x))
                continue;
            // The supply's voltage is checked separately; compare resistances only.
            const other = q === pins ? p.value : q.value;
            pairs.push({ key: [tag(p), tag(q)].sort().join('/'), lo: Math.min(p.value, other), hi: Math.max(p.value, other) });
        }
    return pairs.sort((p, q) => p.key.localeCompare(q.key) || p.lo - q.lo || p.hi - q.hi);
}
function sameParallels(a, b, explicit, revision) {
    // Arbitrary drawing labels carry no identity. A resistor explicitly
    // named by the learner keeps its role even if another has the same value.
    const known = new Set(a.edges.filter(ohmic).map(p => p.id.toLowerCase()));
    const names = new Set(b.edges.filter(ohmic).map(p => p.id.toLowerCase()).filter(k => known.has(k) && (revision || explicit.has(k))));
    const pinA = input(a), pinB = input(b);
    const left = parallelPairs(a, names, pinB && pinA), right = parallelPairs(b, names, pinA && pinB);
    return left.length === right.length && left.every((pair, i) => {
        const other = right[i];
        return pair.key === other.key && same(pair.lo, other.lo) && same(pair.hi, other.hi);
    });
}
export function discrepancy(question, expected, actual) {
    const a = net(expected), b = net(actual);
    const zh = question.zh;
    const revision = !!question.previous && question.previous.id === expected.id;
    const explicit = new Set((question.text + ' ' + question.context).match(/[a-zA-Z][\da-zA-Z]*/g)?.map(id => id.toLowerCase()));
    const terms = (k) => ohmic(k) ? 'resistor' : k.kind;
    const checkKinds = ['resistor', 'source', 'current', 'capacitor', 'diode', 'opamp', 'switch'];
    for (const kind of checkKinds) {
        const given = a.edges.filter(p => terms(p) === kind);
        const seen = b.edges.filter(p => terms(p) === kind);
        if (!given.length)
            continue;
        const bag = [...given];
        for (const p of seen) {
            const id = p.id.toLowerCase();
            const named = (revision || explicit.has(id)) && given.find(x => x.id.toLowerCase() === id);
            if (named && !same(p.value, named.value))
                return zh ? `${p.id} 的数值与原题不同。` : `${p.id} has a different value from the question.`;
            const at = bag.findIndex(x => same(x.value, p.value));
            if (at < 0 && seen.length <= given.length)
                return zh ? `${p.id} 的数值或单位和题目不符。` : `Check the value or unit on ${p.id}.`;
            if (at >= 0)
                bag.splice(at, 1);
            if (kind === 'switch' && (named || given.length === 1) && p.closed !== (named || given[0]).closed)
                return zh ? '开关通断状态与原题不同。' : 'The switch is in the wrong state.';
        }
    }
    if (a.amp && b.amp) {
        if (Number.isFinite(a.amp.low) && (!same(a.amp.low, b.amp.low) || !same(a.amp.high, b.amp.high)))
            return zh ? '输出上下限与原题不符。' : 'Output limits differ from the question.';
        const pos = (n, e) => {
            const root = group(n);
            if (root(e.plus) === root(n.ground))
                return false;
            if (n.edges.some(v => supply(v) && root(v.a) === root(e.plus) && root(v.b) === root(n.ground)))
                return true;
            return undefined;
        };
        const x = pos(a, a.amp), y = pos(b, b.amp);
        if (x !== undefined && y !== undefined && x !== y)
            return zh ? '输入的同相和反相接法颠倒了。' : 'The inverting and non-inverting inputs were swapped.';
        const feedback = (n, e) => {
            const root = group(n);
            return n.edges.filter(ohmic).find(r => root(r.a) === root(e.a) && root(r.b) === root(e.minus) || root(r.b) === root(e.a) && root(r.a) === root(e.minus));
        };
        const f = feedback(a, a.amp), g = feedback(b, b.amp);
        if (f && g && !same(f.value, g.value))
            return zh ? '反馈支路的阻值与原题不同。' : 'The feedback resistor has the wrong value.';
    }
    if (a.cap && b.cap && !same(a.cap.initial, b.cap.initial))
        return zh ? '请沿用题给的电容初始电压。' : 'Preserve the initial capacitor voltage.';
    const ra = a.edges.filter(ohmic), rb = b.edges.filter(ohmic);
    if (ra.length === rb.length && ra.length >= 2 && !sameParallels(a, b, explicit, revision) &&
        !b.edges.some(p => p.kind === 'switch' && !p.closed))
        return zh ? '这些电阻的串并联关系与题目不同。' : 'The series and parallel groups do not match the question.';
    return undefined;
}
//# sourceMappingURL=circuit-compare.js.map