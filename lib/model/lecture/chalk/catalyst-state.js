export const domain = 'catalyst';
export const frames = 120;
export const times = { ms: .001, s: 1, min: 60, h: 3600 };
const keys = {
    reaction: ['from', 'to', 'kf', 'kr', 'K', 'unit', 'order'],
    catalyst: ['of', 'factor', 'side'],
    mixture: ['of', 'initial', 'time', 'unit'],
    profile: ['of', 'left', 'right', 'peak', 'via', 'unit']
};
const invalid = (x) => { throw Error(x); };
function number(p, key, lo, hi) {
    const value = p[key];
    if (value === undefined)
        return;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < lo || value > hi)
        return invalid(p.id + '.' + key + ' requires a number in [' + lo + ', ' + hi + ']');
    return value;
}
const rateUnit = (s) => {
    if (s === undefined)
        return;
    if (typeof s !== 'string' || !Object.hasOwn(times, s))
        return invalid('Use ms, s, min or h for the time unit');
    return s;
};
const label = (v) => {
    if (typeof v !== 'string' || !v.trim() || v !== v.trim() || v.length > 26 || !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} _()′'·-]*$/u.test(v) || /^\d/.test(v))
        return invalid('Use a distinct name of 1–26 letters, e.g. A or substrate');
    return v;
};
export function close(a, b) {
    return a === b || Math.abs(a - b) <= Number.EPSILON * 32 * Math.max(Math.abs(a), Math.abs(b));
}
const orderOf = (n) => n === 0 ? 'same' : n > 0 ? 'up' : 'down';
function explicit(p) {
    const read = (name) => number(p, name, -1e8, 1e8) ?? invalid('Specify both endpoints and both transition levels');
    const left = read('left'), right = read('right'), peak = read('peak'), via = read('via');
    const unit = p.unit;
    if (unit !== 'kJ/mol' && unit !== 'J/mol')
        return invalid('Use kJ/mol or J/mol for all four relative free energy levels');
    if (via <= Math.max(left, right))
        return invalid('Both transition levels must lie above both endpoints');
    if (via > peak)
        return invalid('The catalyzed barrier cannot be higher in this comparison');
    return { left, right, peak, via, unit };
}
/** Relative drawing coordinates only. Without four values this drawing has
 * no energy scale. In particular no rate is inferred from a pixel height. */
function schematic(order, compare, factor) {
    const left = order === 'up' ? 0 : order === 'same' ? 0 : 1;
    const right = order === 'up' ? 1 : 0;
    const high = Math.max(left, right);
    return { left, right, peak: high + 3, via: high + (!compare || factor === 1 ? 3 : 1.42) };
}
export function recipe(scene) {
    const seen = new Set();
    for (const p of scene.parts) {
        if (!Object.hasOwn(keys, p.kind))
            return invalid('Unsupported reaction part ' + p.kind);
        if (seen.has(p.id))
            return invalid('Duplicate reaction part id');
        seen.add(p.id);
        for (const key of Object.keys(p))
            if (key !== 'id' && key !== 'kind' && !keys[p.kind].includes(key))
                return invalid('Unknown field ' + p.id + '.' + key);
    }
    const parts = (kind) => {
        const found = scene.parts.filter(p => p.kind === kind);
        if (found.length > 1)
            return invalid('Use one ' + kind + ' per comparison');
        return found[0];
    };
    const r = parts('reaction') ?? invalid('Add a reversible reaction');
    const cat = parts('catalyst');
    const mix = parts('mixture'), energies = parts('profile');
    if (energies && !cat)
        return invalid('A two-path energy comparison needs an explicit catalyst');
    for (const p of [cat, mix, energies])
        if (p && p.of !== r.id)
            return invalid(p.id + ' must reference ' + r.id);
    const from = label(r.from), to = label(r.to);
    if (from === to)
        return invalid('Use different names for the two states');
    const kf = number(r, 'kf', 1e-12, 1e8), kr = number(r, 'kr', 1e-12, 1e8);
    const factor = cat && number(cat, 'factor', 1, 1e6), given = number(r, 'K', 1e-12, 1e12);
    const unit = rateUnit(r.unit), clock = rateUnit(mix?.unit) ?? unit;
    const initial = mix && number(mix, 'initial', 0, 1), duration = mix && number(mix, 'time', 0, 1e8);
    if (mix && initial === undefined && duration === undefined)
        return invalid('Specify an initial product fraction or an observation time');
    if (duration !== undefined && clock && !unit && (kf || kr))
        return invalid('The rates need a time unit before comparing with the clock');
    const side = cat?.side ?? 'both';
    if (side !== 'both' && side !== 'forward' && side !== 'reverse')
        return invalid('Use forward, reverse or both');
    const K = kf && kr ? kf / kr : given;
    if (K !== undefined && (K > 1e12 || K < 1e-12))
        return invalid('Use a ratio between 10⁻¹² and 10¹²');
    if (given && K && !close(K, given))
        return invalid('K must equal kf / kr in this one-to-one model');
    const levels = energies ? explicit(energies) : undefined;
    const trend = K !== undefined ? orderOf(close(K, 1) ? 0 : 1 - K) : undefined;
    const measured = levels ? orderOf(levels.right - levels.left) : undefined;
    const order = trend ?? measured ?? r.order ?? 'down';
    if (order !== 'down' && order !== 'same' && order !== 'up')
        return invalid('Use down, same or up for the product level');
    if ([r.order, measured].some(v => v !== undefined && v !== order))
        return invalid('At fixed temperature the sign of ΔG° must agree with −ln K');
    if (levels && factor !== undefined && ((factor === 1) !== (levels.via === levels.peak)))
        return invalid('Check the common rate multiplier against the lowered barrier');
    return { r, cat, mix, energies, from, to, side, order, profile: levels ?? schematic(order, !!cat, factor),
        illustrated: trend === undefined && measured === undefined && r.order === undefined,
        kf, kr, factor, K, initial, duration, unit, clock };
}
/** Closed, ideal two-state model, A ⇌ B. Both directions are first order.
 * b' = kf(1−b)−kr b. Multiplying both constants by m leaves the fixed point
 * unchanged. Use expm1 near t=0 and the surviving fraction at large t. */
export function instant(s, t) {
    const { kf, kr, initial, factor } = s;
    if (!kf || !kr || initial === undefined)
        return;
    if (t < 0 || !Number.isFinite(t))
        return invalid('Use a nonnegative observation time');
    const elapsed = t * (s.clock ? times[s.clock] : 1) / (s.unit ? times[s.unit] : 1);
    const total = kf + kr, equilibrium = kf / total;
    const at = (m) => {
        const rate = m * total * elapsed;
        const kept = Math.exp(-rate), moved = -Math.expm1(-rate);
        const b = close(initial, equilibrium) ? initial : initial * kept + equilibrium * moved;
        const a = close(initial, equilibrium) ? 1 - initial : (1 - initial) * kept + kr / total * moved;
        return { a, b, forward: m * kf * a, reverse: m * kr * b };
    };
    return { time: t, regular: at(1), faster: !s.cat || factor === undefined ? undefined : at(factor) };
}
/** Difference between two points of the original trajectory. Evaluating
 * expm1 on the interval avoids subtracting nearly identical fractions. */
export function intervalChange(s, start, stop) {
    const { initial, eq, kf, kr } = s;
    if (initial === undefined || eq === undefined || !kf || !kr || !s.now ||
        !Number.isFinite(start) || !Number.isFinite(stop) || start < 0 || start > stop || stop > s.now.time)
        return invalid('Choose two observed times under the same initial conditions');
    if (close(initial, eq))
        return 0;
    const k = (kf + kr) * (s.clock ? times[s.clock] : 1) / (s.unit ? times[s.unit] : 1);
    return (eq - initial) * Math.exp(-k * start) * -Math.expm1(-k * (stop - start));
}
export function solve(scene) {
    const r = recipe(scene);
    const { K, initial, kf, kr, duration } = r;
    const eq = kf && kr ? kf / (kf + kr) : K !== undefined ? K / (1 + K) : undefined;
    const end = duration && initial !== undefined && kf && kr ? frames : 0;
    const at = scene.at ?? end;
    if (!Number.isInteger(at) || at < 0 || at > end)
        return invalid('Frame must be between 0 and ' + end);
    const focus = scene.focus?.at(-1) ?? r.cat?.id ?? r.mix?.id ?? r.r.id;
    const final = duration === undefined ? undefined : instant(r, duration);
    const now = at === end ? final : instant(r, duration * at / end);
    return { ...r, at, end, eq, now, final, focus };
}
export function check(scene) {
    try {
        solve(scene);
        return [];
    }
    catch (e) {
        return [e instanceof Error ? e.message : 'Check the reaction conditions'];
    }
}
export function resolve(scene) {
    const vars = new Map(scene.vars?.map(v => [v.name, v.value]));
    return { ...scene, parts: scene.parts.map(p => {
            const out = { ...p };
            for (const [key, value] of Object.entries(p))
                if (typeof value === 'string' && value.startsWith('$') && vars.has(value.slice(1)))
                    out[key] = vars.get(value.slice(1));
            return out;
        }) };
}
//# sourceMappingURL=catalyst-state.js.map