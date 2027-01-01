import { arg, conjugate, divide, finite, invalid, mag, minus, neg, one, plus, tau, tidy, times, zero } from './phasor-complex.js';
import { angleAt, conductor, frequencyMax, frequencyMin, open, setup } from './phasor-net.js';
import { Matrix, Singular } from './phasor-linear.js';
export function impedance(e, omega) {
    switch (e.kind) {
        case 'resistor': return [e.value, 0];
        case 'inductor': return [0, omega * e.value];
        case 'capacitor': return [0, -1 / (omega * e.value)];
        default: return zero;
    }
}
export function admittance(e, omega) {
    switch (e.kind) {
        case 'resistor': return [1 / e.value, 0];
        case 'inductor': return [0, -1 / (omega * e.value)];
        case 'capacitor': return [0, omega * e.value];
        default: return zero;
    }
}
export function reading(v, i) {
    const power = tidy(times(v, conjugate(i)));
    return { v, i, power, lead: arg(conjugate(power)) };
}
function output(e, drive) {
    return e.kind === 'current' ? reading(neg(drive.v), drive.i) : reading(drive.v, neg(drive.i));
}
export function branchAt(net, point, e) {
    return e === net.source ? point.output : point.branch.get(e.id);
}
export function inputRatio(net, point) {
    if (net.sources.length !== 1)
        return;
    const { v, i } = point.output;
    return mag(i) ? tidy(divide(v, i)) : mag(v) ? 'open' : undefined;
}
/** Sum real and imaginary parts independently so a large reactive term cannot erase a small resistance. */
function total(values) {
    let v = zero, scale = 0;
    for (const a of values) {
        v = plus(v, a);
        scale += Math.abs(a[1]);
    }
    return [v[0], Math.abs(v[1]) <= scale * Number.EPSILON * 6 ? 0 : v[1]];
}
function equivalent(g, omega) {
    if (g.kind === 'one') {
        const z = open(g.e) ? null : impedance(g.e, omega);
        const y = conductor(g.e) ? null : admittance(g.e, omega);
        return { group: g, children: [], z, y };
    }
    const children = g.children.map(c => equivalent(c, omega));
    const serial = g.kind === 'series';
    const values = children.map(item => serial ? item.z : item.y);
    const singular = values.filter(x => !x).length;
    if (singular > 1)
        throw new Singular(); // indeterminate series voltages or parallel currents
    const combined = singular ? null : total(values);
    const inverse = combined === null ? zero : mag(combined) === 0 ? null : divide(one, combined);
    return { group: g, children, z: serial ? combined : inverse, y: serial ? inverse : combined };
}
/** A zero and a pole are distinct. For example, R + (L ∥ C) at tank resonance
 * has zero source current but nonzero current in *both* tank branches. */
function simple(n, hz) {
    const e = n.source, loadTree = equivalent(n.tree, tau * hz);
    const branch = new Map();
    const node = new Map();
    const test = e.kind === 'port' ? !loadTree.y ? 'A' : 'V' : undefined;
    const driveI = e.kind === 'current' || test === 'A';
    const known = test ? one : e.amplitude;
    const response = driveI ? loadTree.z : loadTree.y;
    if (response === null)
        return { hz, problem: !mag(known) ? 'indeterminate' : driveI ? 'open' : 'short' };
    const unknown = times(known, response);
    const load = reading(driveI ? unknown : known, driveI ? known : unknown);
    branch.set(e.id, e.kind === 'current' ? reading(neg(load.v), load.i) : reading(load.v, neg(load.i)));
    function visit(item, v, i, low) {
        const group = item.group;
        if (group.kind === 'one') {
            branch.set(group.e.id, group.e.a === group.a ? reading(v, i) : reading(neg(v), neg(i)));
        }
        else if (group.kind === 'series') {
            let at = low;
            for (const child of [...item.children].reverse()) {
                const drop = child.z === null ? v : times(i, child.z);
                visit(child, drop, i, at);
                at = plus(at, drop);
            }
        }
        else {
            for (const child of item.children)
                visit(child, v, child.y === null ? i : times(v, child.y), low);
        }
        node.set(group.b, low);
        node.set(group.a, plus(low, v));
    }
    visit(loadTree, load.v, load.i, zero);
    return { hz, output: load, node, branch, test };
}
/** Arbitrary connected linear network. Stamp each branch once, using a → b as its positive current. */
function general(net, hz, test) {
    const omega = tau * hz;
    const names = net.nodes.filter(name => name !== net.low);
    const pin = (s) => names.indexOf(s);
    const voltages = net.edges.filter(p => p.kind === 'source' || p.kind === 'port' && test === 'V' || conductor(p));
    const size = names.length + voltages.length;
    const matrix = new Matrix(size);
    const index = (e) => names.length + voltages.indexOf(e);
    const current = (e) => e.kind === 'current' ? e.amplitude : e.kind === 'port' && test === 'A' ? neg(one) : undefined;
    for (const e of net.edges) {
        const a = pin(e.a), b = pin(e.b);
        if (open(e))
            continue;
        const i = current(e);
        if (i) {
            matrix.rhs(a, neg(i));
            matrix.rhs(b, i);
        }
        else if (voltages.includes(e)) {
            const k = index(e);
            matrix.stamp(a, k, one);
            matrix.stamp(b, k, neg(one));
            matrix.stamp(k, a, one);
            matrix.stamp(k, b, neg(one));
            matrix.rhs(k, e.kind === 'port' ? one : e.amplitude);
        }
        else {
            const y = admittance(e, omega);
            matrix.stamp(a, a, y);
            matrix.stamp(b, b, y);
            matrix.stamp(a, b, neg(y));
            matrix.stamp(b, a, neg(y));
        }
    }
    const x = matrix.solve();
    const node = new Map([[net.low, zero]]);
    names.forEach((s, j) => node.set(s, x[j]));
    const branch = new Map();
    for (const e of net.edges) {
        const va = node.get(e.a), vb = node.get(e.b);
        const difference = minus(va, vb);
        // A balanced bridge subtracts two computed node voltages. Do not assign
        // a phase to a cancellation smaller than their floating-point roundoff.
        const measured = mag(difference) <= Math.max(mag(va), mag(vb)) * 16 * Number.EPSILON ? zero : difference;
        const v = voltages.includes(e) ? e.kind === 'port' ? one : e.amplitude : measured;
        const i = current(e) ?? (open(e) ? zero : voltages.includes(e) ? x[index(e)] : times(v, admittance(e, omega)));
        if (voltages.includes(e) && mag(minus(v, minus(va, vb))) > Math.max(mag(v), mag(va), mag(vb)) * 1e-8)
            throw new Singular();
        branch.set(e.id, reading(v, i));
    }
    // Recheck Kirchhoff independently after eliminating the unknowns. Extremely ill-conditioned
    // requests must not put a plausible but inconsistent answer on the board.
    let scale = 0;
    for (const { i } of branch.values())
        scale += mag(i);
    for (const name of net.nodes) {
        let residual = zero, local = 0;
        for (const e of net.edges) {
            if (e.a !== name && e.b !== name)
                continue;
            const i = branch.get(e.id).i;
            local += mag(i);
            residual = plus(residual, e.a === name ? i : neg(i));
        }
        if (mag(residual) > local * 1e-8 + scale * Number.EPSILON * 64)
            throw new Singular();
    }
    return { hz, node, branch, output: output(net.source, branch.get(net.source.id)), test };
}
export function response(net, hz = net.hz) {
    if (!finite(hz) || hz < frequencyMin || hz > frequencyMax)
        invalid('频率超出计算范围 / frequency outside supported range');
    let r;
    if (net.tree) {
        try {
            r = simple(net, hz);
        }
        catch (e) {
            if (!(e instanceof Singular))
                throw e;
        }
    }
    else {
        const tries = net.source.kind === 'port' ? ['V', 'A'] : [undefined];
        for (const test of tries) {
            try {
                r = general(net, hz, test);
                break;
            }
            catch (e) {
                if (!(e instanceof Singular))
                    throw e;
            }
        }
    }
    if (!r)
        return { hz, problem: 'indeterminate' };
    if ('branch' in r && net.reference !== net.low) {
        const ref = r.node.get(net.reference);
        for (const [node, v] of r.node)
            r.node.set(node, minus(v, ref));
    }
    if ('branch' in r)
        for (const v of r.branch.values()) {
            if (![...v.v, ...v.i, ...v.power].every(finite))
                return { hz, problem: 'indeterminate' };
        }
    return r;
}
export function solve(s) {
    const net = setup(s), state = response(net), degrees = angleAt(net);
    return { net, state, degrees, time: net.start + net.at / net.end / net.hz };
}
export function diagnosis(net, f, zh) {
    if (f.problem === 'short') {
        if (net.resonance)
            return zh ? '串联 LC 的电抗恰好抵消。无电阻时，非零电压源不能维持有限的正弦稳态电流。' : 'At ideal series resonance a nonzero voltage drive has no finite sinusoidal steady-state current.';
        return zh ? '负载等效阻抗为零，理想电压源无法维持有限电流。' : 'The load impedance is zero. An ideal voltage source cannot sustain a finite current.';
    }
    if (f.problem === 'open') {
        if (net.resonance)
            return zh ? '并联 LC 的电纳恰好抵消。没有电阻支路时，非零电流源不能维持有限的正弦稳态电压。' : 'At ideal parallel resonance a nonzero current drive has no finite sinusoidal steady-state voltage.';
        return zh ? '负载等效导纳为零，理想电流源无法维持有限电压。' : 'The load admittance is zero. An ideal current source cannot sustain a finite voltage.';
    }
    return zh ? '这组连接没有可确定的有限稳态解。检查悬空节点、互相冲突的理想源或无损谐振。' : 'No reliable unique steady state. Check floating nodes, ideal sources and lossless resonance.';
}
//# sourceMappingURL=phasor-solve.js.map