/**
 * Modified nodal analysis on the named nets. A source (including the variable
 * output of an op-amp) contributes a current unknown and a voltage constraint.
 * https://qucs.sourceforge.net/tech/node14.html
 * https://ocw.mit.edu/courses/6-002-circuits-and-electronics-spring-2007/pages/lecture-notes/
 * Lectures 3, 6, 12, 19. One optional piecewise-linear element OR one state.
 */
import { net, ohmic, supply } from './circuit-net.js';
const unresolved = '接线无法唯一求解。请检查悬空节点、理想电源短接和零电阻环。 / Check floating nodes, shorts and ideal voltage loops.';
const unstable = '量级相差过大，当前精度下无法核对电流和电压。 / The network is ill conditioned.';
const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
const row = (n) => Array(n).fill(0);
/** Row equilibration and partial pivoting. Never ground a floating node to make the matrix invertible. */
function linear(rows) {
    const n = rows.length;
    const m = rows.map(r => {
        const max = Math.max(...r.slice(0, n).map(Math.abs));
        if (!max)
            throw Error(unresolved);
        return r.map(x => x / max);
    });
    for (let j = 0; j < n; j++) {
        let pivot = j;
        for (let i = j + 1; i < n; i++)
            if (Math.abs(m[i][j]) > Math.abs(m[pivot][j]))
                pivot = i;
        const head = m[pivot];
        const d = head[j];
        if (!d)
            throw Error(unresolved);
        if (Math.abs(d) < 1e-14)
            throw Error(unstable);
        m[pivot] = m[j];
        m[j] = head;
        for (let i = j + 1; i < n; i++) {
            const r = m[i], factor = r[j] / d;
            if (factor)
                for (let k = j; k <= n; k++)
                    r[k] = r[k] - factor * head[k];
        }
    }
    const x = row(n);
    for (let j = n - 1; j >= 0; j--) {
        const r = m[j];
        let v = r[n];
        for (let k = j + 1; k < n; k++)
            v -= r[k] * x[k];
        x[j] = v / r[j];
        if (!Number.isFinite(x[j]))
            throw Error(unstable);
    }
    return x;
}
/** With test=true zero the independent sources; drive the special branch by drive volts. */
function dc(n, drive, test = false) {
    const pins = n.nodes.filter(x => x !== n.ground);
    const constraints = n.edges.filter(p => supply(p) || p.kind === 'wire' || p.kind === 'ammeter' || (p.kind === 'switch' && p.closed) ||
        ((p === n.amp || p === n.cap || p === n.diode) && drive !== undefined));
    const count = pins.length + constraints.length;
    const m = Array.from({ length: count }, () => row(count + 1));
    const add = (i, j, k) => { if (i >= 0 && j >= 0)
        m[i][j] = m[i][j] + k; };
    const current = (p) => test ? 0 : p.value;
    for (const p of n.edges) {
        const a = pins.indexOf(p.a), b = pins.indexOf(p.b);
        if (ohmic(p)) {
            const g = 1 / p.value;
            add(a, a, g);
            add(a, b, -g);
            add(b, b, g);
            add(b, a, -g);
        }
        else if (p.kind === 'current') {
            add(a, count, -current(p));
            add(b, count, current(p));
        }
    }
    constraints.forEach((p, k) => {
        const a = pins.indexOf(p.a), b = pins.indexOf(p.b), idx = k + pins.length;
        add(a, idx, 1);
        add(b, idx, -1);
        add(idx, a, 1);
        add(idx, b, -1);
        add(idx, count, supply(p) ? current(p) : p === n.cap || p === n.diode || p === n.amp ? drive : 0);
    });
    const solved = linear(m);
    const potential = new Map([[n.ground, 0]]);
    pins.forEach((name, i) => potential.set(name, solved[i]));
    const branch = new Map();
    for (const p of n.edges) {
        const ai = potential.get(p.a), bi = potential.get(p.b);
        const drop = ai - bi;
        const v = Math.abs(drop) <= 8 * Number.EPSILON * Math.max(Math.abs(ai), Math.abs(bi)) ? 0 : drop;
        const j = constraints.indexOf(p);
        const i = j >= 0 ? solved[j + pins.length] : ohmic(p) ? v / p.value : p.kind === 'current' ? current(p) : 0;
        if (!Number.isFinite(i) || !Number.isFinite(v))
            throw Error(unstable);
        if (j >= 0 && Math.abs(v - m[j + pins.length][count]) > 2e-9 * Math.max(Math.abs(v), Math.abs(m[j + pins.length][count])) + 1e-13)
            throw Error(unstable);
        branch.set(p.id, { v, i });
    }
    // Branch readings must also conserve current after recovering them from the potentials.
    const scale = Math.max(...Array.from(branch.values(), q => Math.abs(q.i)));
    for (const u of n.nodes) {
        const incoming = n.edges.map(p => (p.b === u ? 1 : p.a === u ? -1 : 0) * branch.get(p.id).i);
        const tolerance = 1e-8 * sum(incoming.map(Math.abs)) + 2e-13 * scale;
        if (Math.abs(sum(incoming)) > tolerance)
            throw Error(unstable);
    }
    return { potential, branch };
}
export const chargeAt = (rc, t) => {
    const z = t / rc.tau;
    // Avoid cancellation both at switch-on and near a zero final voltage.
    return z < .5 ? rc.initial + (rc.final - rc.initial) * -Math.expm1(-z) : rc.final + (rc.initial - rc.final) * Math.exp(-z);
};
const voltage = (s, key) => s.potential.get(key);
function dynamic(n, p, at) {
    const open = dc(n);
    const test = dc(n, 1, true);
    const resistance = -1 / test.branch.get(p.id).i;
    const tau = resistance * p.value;
    if (!(tau > 0 && Number.isFinite(tau)))
        throw Error('电容两端需要有限的正等效电阻。 / A positive finite driving resistance is required.');
    const span = p.time ?? 5 * tau;
    const rc = { initial: p.initial, final: open.branch.get(p.id).v, tau, resistance, time: span * (at / 100), span };
    const v = chargeAt(rc, rc.time);
    const s = dc(n, v);
    return { ...s, net: n, rc };
}
function feedback(n, p) {
    const diff = (s) => voltage(s, p.plus) - voltage(s, p.minus);
    // Open the feedback loop at its output. A 1 V increase must REDUCE the differential input.
    const slope = diff(dc(n, 1, true));
    if (!(slope < -1e-12))
        throw Error('输出升高时 V+ − V− 没有减小，请检查负反馈接线。 / A verified negative-feedback path is required.');
    const raw = -diff(dc(n, 0)) / slope;
    // Round only accumulated floating-point error at an actual rail. Do not introduce
    // a global "small voltage = 0" floor: a microvolt can be the input of this circuit.
    const atLimit = (v) => Number.isFinite(v) && Math.abs(raw - v) <= 8 * Number.EPSILON * Math.max(Math.abs(raw), Math.abs(v));
    const ideal = atLimit(p.low) ? p.low : atLimit(p.high) ? p.high : raw;
    const rail = ideal < p.low ? 'low' : ideal > p.high ? 'high' : 'linear';
    const v = Math.min(p.high, Math.max(p.low, ideal));
    const s = dc(n, v);
    if (rail === 'linear' && Math.abs(diff(s)) > 1e-8 * Math.max(1, Math.abs(voltage(s, p.plus)), Math.abs(v)))
        throw Error(unstable);
    if (rail === 'linear') {
        // Both ideal input terminals satisfy one voltage constraint. Preserve the
        // reference (in particular, ground) instead of printing solver residue.
        if (p.minus === n.ground)
            s.potential.set(p.plus, 0);
        else
            s.potential.set(p.minus, voltage(s, p.plus));
    }
    return { ...s, net: n, amplifier: { ideal, rail } };
}
function rectify(n, d) {
    // Intersect a constant forward drop with the actual load. If a current source
    // forces conduction, a disconnected trial can be singular but the on-state valid.
    let off;
    try {
        off = dc(n);
    }
    catch (e) {
        if (!(e instanceof Error && e.message === unresolved))
            throw e;
    }
    if (off && off.branch.get(d.id).v <= d.value)
        return { ...off, net: n, conducting: false };
    const on = dc(n, d.value);
    if (on.branch.get(d.id).i < 0)
        throw Error('二极管的导通和截止条件均不满足。 / No consistent diode state.');
    return { ...on, net: n, conducting: true };
}
export function solve(scene) {
    const n = net(scene);
    if (n.amp)
        return feedback(n, n.amp);
    if (n.cap)
        return dynamic(n, n.cap, scene.at ?? 100);
    if (n.diode)
        return rectify(n, n.diode);
    const s = dc(n);
    if (n.port && !(s.branch.get(n.port.id).i < 0))
        throw Error('两端开路，没有有限的等效电阻。 / Open test port.');
    return { ...s, net: n };
}
export function read(s, p = s.net.target, q = s.net.quantity) {
    const { v, i } = s.branch.get(p.id);
    switch (q) {
        case 'voltage': return v;
        case 'current': return supply(p) ? -i : i;
        case 'power': return v * i;
        case 'resistance': return -1 / i;
        case 'tau': return s.rc.tau;
    }
}
export function validate(s) {
    try {
        const result = solve(s);
        if (!Number.isFinite(read(result)))
            return [unstable];
        return [];
    }
    catch (e) {
        return [e instanceof Error ? e.message : unresolved];
    }
}
//# sourceMappingURL=circuit-solve.js.map