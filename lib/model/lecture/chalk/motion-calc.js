/** Piecewise exact translation, textbook point fields and planar refraction.
 * Coordinates in metres, +x right and +y up. A ray angle is measured from the normal.
 * OpenStax University Physics I sections 5.7, 6.2; II sections 5.3, 5.5, 11.2; III sections 1.3–1.4.
 */
import { bookish, readable } from './readable.js';
export const rad = Math.PI / 180;
export const fieldK = 8.9875517923; // vacuum E in N/C for q in nC and distance in metres
export const mag = (v) => Math.hypot(v.x, v.y);
export const plus = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const scale = (v, n) => ({ x: v.x * n, y: v.y * n });
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const zero = { x: 0, y: 0 };
export const sum = (a) => a.reduce(plus, zero);
export const unit = (angle) => {
    const z = angle * rad;
    const clean = (v) => Math.abs(v) < 1e-14 ? 0 : v;
    return { x: clean(Math.cos(z)), y: clean(Math.sin(z)) };
};
export const fmt = (n) => String(readable(n)).replace(/^-/, '−');
export const pair = (p) => '(' + fmt(p.x) + ', ' + fmt(p.y) + ')';
export const n = (item, key, otherwise = 0) => typeof item[key] === 'number' ? item[key] : otherwise;
export const pos = (p) => ({ x: n(p, 'x'), y: n(p, 'y') });
export const degree = (v) => Math.atan2(v.y, v.x) / rad;
const perpendicular = (v) => ({ x: -v.y, y: v.x });
export const clockOf = (s) => s.parts.find(p => p.kind === 'clock');
export const level = (s) => {
    const clock = clockOf(s);
    const steps = clock ? n(clock, 'steps', 120) : 120;
    return Math.min(steps, s.at ?? steps) / steps;
};
export const where = (s) => s.parts.find(p => p.kind === 'body') ? 'body' : s.parts.find(p => p.kind === 'ray') ? 'ray' : 'probe';
export const vector = (p) => p.value !== undefined ? scale(unit(n(p, 'angle')), n(p, 'value')) : { x: n(p, 'fx'), y: n(p, 'fy') };
function advance(base, a, t) {
    return { r: plus(plus(base.r, scale(base.v, t)), scale(a, t * t / 2)), v: plus(base.v, scale(a, t)) };
}
function forces(body, list, state, zh) {
    // A title can include the starting load. The arrow reads the instantaneous
    // load, so reusing that suffix after a drag could show two different values.
    const each = list.map((f, i) => {
        const label = String(f.label ?? '').replace(/\s*(?:[:：=]\s*)?[+\-−]?(?:\d+(?:\.\d*)?|\.\d+)\s*(?:N|牛顿|牛|newtons?)\s*$/i, '').trim();
        return { ...vector(f), id: f.id, label: label || (bookish(f.id) ? f.id : list.length > 1 ? 'F' + (i + 1) : 'F') };
    });
    const m = n(body, 'm', 1), g = n(body, 'g');
    if (g)
        each.push({ id: body.id, label: zh ? '重力' : 'Weight', x: 0, y: -g * m });
    let net = sum(each), normal = 0, friction = 0, hold = false;
    const tangent = unit(n(body, 'slope'));
    if (body.slope !== undefined) {
        const up = perpendicular(tangent);
        normal = -dot(net, up);
        const eps = 1e-12 * mag(net);
        if (normal < -eps)
            throw Error(zh ? '拉力使物体离开了接触面，不能继续按贴面运动算。' : 'Contact is lost. Remove the surface constraint.');
        normal = Math.max(0, normal);
        const v = dot(state.v, tangent);
        let drive = dot(net, tangent);
        if (Math.abs(drive) <= eps)
            drive = 0;
        if (normal)
            each.push({ id: body.id, label: zh ? '支持力' : 'Normal', ...scale(up, normal) });
        const stat = n(body, 'static', n(body, 'mu')) * normal;
        hold = v === 0 && Math.abs(drive) <= stat + eps;
        friction = hold ? -drive : -Math.sign(v || drive) * n(body, 'mu') * normal;
        if (friction)
            each.push({ id: body.id, label: zh ? '摩擦力' : 'Friction', ...scale(tangent, friction) });
        net = scale(tangent, drive + friction);
    }
    return { net, forces: each, hold, normal, friction, acceleration: scale(net, 1 / m) };
}
/** Integrate exactly at every switch time, including the instant at which sliding stops. */
export function motionAt(s, body, t, zh = true) {
    const start = pos(body);
    const direction = unit(n(body, 'slope'));
    const velocity = body.speed !== undefined ? scale(direction, n(body, 'speed')) : { x: n(body, 'vx'), y: n(body, 'vy') };
    const external = s.parts.filter(p => p.kind === 'force' && p.on === body.id);
    const transitions = external.flatMap(f => [n(f, 'start'), n(f, 'end')]);
    // A decimal switch time can be one ulp above duration * (step / steps).
    const event = transitions.find(x => x > 0 && Math.abs(x - t) <= 4 * Number.EPSILON * Math.max(x, t));
    if (event !== undefined)
        t = event;
    const events = transitions.filter(v => v > 0 && v < t);
    const times = [0, ...new Set(events.sort((a, b) => a - b)), t];
    let base = { r: start, v: velocity };
    const at = (time) => external.filter(f => n(f, 'start') <= time && n(f, 'end', Infinity) > time);
    for (let i = 1; i < times.length; i++) {
        const a = times[i - 1], dt = times[i] - a;
        const current = at(a);
        const f = forces(body, current, base, zh);
        const v = dot(base.v, direction), acc = dot(f.acceleration, direction);
        const stop = body.slope !== undefined && v * acc < 0 ? -v / acc : Infinity;
        if (stop <= dt) {
            base = { ...advance(base, f.acceleration, stop), v: zero };
            base = advance(base, forces(body, current, base, zh).acceleration, dt - stop);
        }
        else
            base = advance(base, f.acceleration, dt);
    }
    return { t, start, position: base.r, velocity: base.v, ...forces(body, at(t), base, zh) };
}
export const coulomb = (probe) => probe ? n(probe, 'k', fieldK * 1e9) : fieldK * 1e9;
// https://openstax.org/books/university-physics-volume-2/pages/5-4-electric-field
// E(P) = Σ k q_i (P − X_i) / |P − X_i|³. Convert nC once, not metres.
export function fieldAt(s, point, probe = s.parts.find(p => p.kind === 'probe')) {
    const k = coulomb(probe) / 1e9;
    return s.parts.filter(p => p.kind === 'charge' || p.kind === 'uniform').map(p => {
        if (p.kind === 'uniform')
            return { id: p.id, label: p.id, x: n(p, 'ex'), y: n(p, 'ey') };
        const r = plus(point, scale(pos(p), -1));
        const length = mag(r);
        if (length < 1e-9)
            throw new Error('测点与点电荷重合或过近。Move the probe farther from the charge.');
        return { id: p.id, label: p.id, ...scale(r, k * n(p, 'q') / (length ** 3)) };
    });
}
export function probeAt(s, probe) {
    const position = pos(probe), fields = fieldAt(s, position, probe);
    // Decimal positions such as 0.1 and 0.3 flank 0.2 at equal distances.
    // A few floating-point ulps must not create a direction at a null point.
    const component = (axis) => {
        const v = fields.reduce((a, f) => a + f[axis], 0);
        return Math.abs(v) <= 8 * Number.EPSILON * fields.reduce((a, f) => a + Math.abs(f[axis]), 0) ? 0 : v;
    };
    const E = { x: component('x'), y: component('y') }, B = s.parts.reduce((v, p) => p.kind === 'uniform' ? v + n(p, 'bz') : v, 0);
    const v = { x: n(probe, 'vx'), y: n(probe, 'vy') };
    const q = n(probe, 'q'); // nC × N/C → nN
    const electric = scale(E, q);
    const magnetic = scale({ x: v.y, y: -v.x }, B * q);
    return { position, fields, E, B, v, electric, magnetic, total: plus(electric, magnetic) };
}
/** Parallel planes. Positive angle points to the right. Keep the reflected leg, even at a lower layer. */
export function trace(s) {
    const ray = s.parts.find(p => p.kind === 'ray');
    const layers = s.parts.filter(p => p.kind === 'layer');
    let angle = n(ray, 'angle'), ix = 0, sign = 1, n1 = n(ray, 'n'), p = { x: 0, y: 0 };
    const first = { x: -Math.tan(angle * rad), y: 1 };
    const legs = [{ id: ray.id, start: first, stop: p, incident: angle, angle, n1, n2: n1, mode: 'incoming' }];
    for (let i = 0; i < 2 * layers.length + 1 && ix >= 0 && ix < layers.length; i++) {
        const layer = layers[ix];
        const n2 = sign > 0 ? n(layer, 'n') : ix ? n(layers[ix - 1], 'n') : n(ray, 'n');
        const sin = n1 * Math.sin(angle * rad) / n2;
        const incident = angle;
        let mode = 'transmit';
        if (Math.abs(sin) > 1 + 8e-15) {
            mode = 'reflect';
            sign = -sign;
        }
        else if (Math.abs(sin) >= 1 - 8e-15) {
            mode = 'critical';
            angle = Math.sign(sin) * 90;
        }
        else
            angle = Math.asin(sin) / rad;
        const span = sign > 0 ? n(layer, 'depth', 1) : ix ? n(layers[ix - 1], 'depth', 1) : 1;
        const tip = mode === 'critical' ? { x: p.x + Math.sign(sin) * 2, y: p.y } :
            plus(p, { x: Math.tan(angle * rad) * span, y: -span * sign });
        legs.push({ id: layer.id, start: p, stop: tip, incident, angle, n1, n2, mode });
        if (mode === 'critical')
            break;
        p = tip;
        if (mode === 'transmit')
            n1 = n2;
        ix += sign;
    }
    return legs;
}
//# sourceMappingURL=motion-calc.js.map