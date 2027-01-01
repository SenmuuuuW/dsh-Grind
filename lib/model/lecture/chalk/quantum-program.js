import { checkParts, frame, invalid, limit, num, planck, units, word, boltzmann } from './quantum-base.js';
export const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
export const mult = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
export const sum = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (v) => Math.hypot(...v);
export function normalize(v) {
    const l = length(v);
    if (!Number.isFinite(l) || l <= 0)
        invalid('方向向量不能为零 / nonzero direction required');
    return [v[0] / l, v[1] / l, v[2] / l];
}
export function trig(deg) {
    const quadrant = deg / 90;
    if (Number.isInteger(quadrant)) {
        const n = (quadrant % 4 + 4) % 4;
        return [[1, 0, -1, 0][n], [0, 1, 0, -1][n]];
    }
    const rad = deg % 360 * Math.PI / 180;
    return [Math.cos(rad), Math.sin(rad)];
}
export function direction(p, defaultAxis) {
    const axis = p.axis;
    if (axis !== undefined && (p.theta !== undefined || p.phi !== undefined))
        invalid(`${p.id} 请只用 axis 或 θ、φ / choose one axis convention`);
    if (axis === undefined && p.theta !== undefined) {
        const [ct, st] = trig(limit(p, 'theta', 0, 180)), [cf, sf] = trig(limit(p, 'phi', -1e9, 1e9, 0));
        return normalize([st * cf, st * sf, ct]);
    }
    if (axis === undefined && p.phi === undefined && defaultAxis)
        return defaultAxis;
    if (Array.isArray(axis) && axis.length === 3 && axis.every(x => typeof x === 'number' && Number.isFinite(x)))
        return normalize(axis);
    if (typeof axis === 'string' && /^[+-]?[xyz]$/i.test(axis)) {
        const match = axis.slice(-1).toLowerCase();
        return mult(match === 'x' ? X : match === 'y' ? Y : Z, axis.startsWith('-') ? -1 : 1);
    }
    return invalid(`${p.id} 需要 x/y/z、三维方向或 θ、φ 的角度 / axis or polar angles required`);
}
const allowed = {
    spin: 'axis theta phi length', path: 'port', order: 'ids', trials: 'count seed',
    rotate: 'axis theta phi angle steps', evolve: 'axis theta phi time freq omega gap unit steps',
    phase: 'angle arm steps', splitter: 'reflectance inverse',
    measure: 'axis theta phi keep', dephase: 'axis theta phi visibility',
};
/** H=(ℏω/2) n·σ, so a positive angular frequency is right-handed rotation about n. */
function evolution(p) {
    const time = limit(p, 'time', 0, 1e12);
    if ([p.freq, p.omega, p.gap].filter(x => x !== undefined).length !== 1)
        invalid(`${p.id} 只给一项：freq (Hz)、omega (rad/s) 或 gap + unit / one frequency or gap required`);
    if (p.unit !== undefined && p.gap === undefined)
        invalid('频率用 Hz、角频率用 rad/s。unit 只配 gap / unit only for gap');
    let hz = 0;
    if (p.freq !== undefined)
        hz = num(p, 'freq');
    else if (p.omega !== undefined)
        hz = num(p, 'omega') / (2 * Math.PI);
    else {
        const u = word(p, 'unit', [...units.keys()].filter(k => !['ε', 'J/mol', 'kJ/mol'].includes(k)));
        hz = limit(p, 'gap', 0, 1e12) * units.get(u) * boltzmann / planck;
    }
    const angle = 360 * time * hz;
    if (!Number.isFinite(angle) || Math.abs(angle) > 3.6e8)
        invalid('请缩短演化时长，最多 10⁶ 圈 / shorten the evolution interval');
    return angle;
}
function operation(p, start, path) {
    const k = p.kind;
    let axis = Z, angle = 0, visibility = 1, keep = 0, ticks = 1;
    if (path && (k === 'rotate' || k === 'evolve'))
        invalid('光路请用分束器、移相器或路径测量 / use optical components on a path');
    if (!path && (k === 'splitter' || k === 'phase'))
        invalid('自旋请用 rotate 或 evolve / use rotations for spin');
    if (k === 'rotate' || k === 'evolve' || k === 'phase') {
        if (k === 'phase')
            angle = limit(p, 'angle', -3.6e8, 3.6e8) * (word(p, 'arm', ['A', 'B'], 'B') === 'A' ? -1 : 1);
        else {
            axis = direction(p);
            angle = k === 'evolve' ? evolution(p) : limit(p, 'angle', -3.6e8, 3.6e8);
        }
        const ticksAuto = Math.max(1, Math.min(36, Math.ceil(Math.abs(angle) / 10)));
        ticks = limit(p, 'steps', 1, 120, ticksAuto, true);
    }
    else if (k === 'splitter') {
        if (p.inverse !== undefined && typeof p.inverse !== 'boolean')
            invalid('inverse 必须是布尔值 / boolean required');
        const r = limit(p, 'reflectance', 0, 1);
        axis = X;
        // Symmetric lossless splitter U = √(1−R) I + i√R σ_x. An inverse uses the opposite sign.
        angle = (p.inverse ? 1 : -1) * (r === .5 ? 90 : 360 / Math.PI * Math.asin(Math.sqrt(r)));
    }
    else if (k === 'measure' || k === 'dephase') {
        if (path && (p.axis !== undefined || p.theta !== undefined || p.phi !== undefined))
            invalid('光路的测量或退相位沿 A/B 路径基，不另设自旋轴 / path basis is fixed');
        axis = path ? Z : direction(p);
        if (k === 'measure') {
            const branch = word(p, 'keep', ['both', 'plus', 'minus'], 'both');
            keep = branch === 'plus' ? 1 : branch === 'minus' ? -1 : 0;
        }
        else
            visibility = limit(p, 'visibility', 0, 1);
    }
    else
        invalid(`${p.id} 不是变换 / not an operation`);
    return { p, axis, angle, visibility, keep, start, finish: start + ticks };
}
export function compile(scene) {
    checkParts(scene, allowed);
    const origin = scene.parts.filter(p => p.kind === 'spin' || p.kind === 'path');
    const order = scene.parts.filter(p => p.kind === 'order');
    const sampling = scene.parts.filter(p => p.kind === 'trials');
    if (origin.length !== 1 || order.length > 1 || sampling.length > 1)
        invalid('需要一个 spin 或 path 初态，至多一个 order 和 trials / one source, at most one order and trials');
    const initial = origin[0], route = order[0], trials = sampling[0];
    const path = initial.kind === 'path';
    const root = path ? (word(initial, 'port', ['A', 'B']) === 'A' ? Z : mult(Z, -1)) :
        mult(direction(initial), limit(initial, 'length', 0, 1, 1));
    const parts = scene.parts.filter(p => p !== initial && p !== route && p !== trials);
    if (parts.length > 16)
        invalid('一次最多 16 个操作 / up to 16 operations');
    const ids = route ? route.ids : parts.map(p => p.id);
    if (!Array.isArray(ids) || ids.length !== parts.length || new Set(ids).size !== ids.length ||
        ids.some(x => typeof x !== 'string' || !parts.some(p => p.id === x)))
        invalid('order.ids 需要按顺序列出所有操作，一次一个，不含初态和 trials / list each operation id once');
    const ops = [];
    for (const id of ids) {
        const p = parts.find(x => x.id === id);
        ops.push(operation(p, ops.at(-1)?.finish ?? 0, path));
    }
    if (trials && ops.at(-1)?.p.kind !== 'measure')
        invalid('重复试验前请把测量放在最后 / trials require a final measurement');
    const seed = trials ? limit(trials, 'seed', 0, 4294967295, 17, true) : 0;
    const count = trials ? limit(trials, 'count', 1, 4096, undefined, true) : 0;
    const stageEnd = ops.at(-1)?.finish ?? 0;
    const end = stageEnd + Math.min(64, count);
    if (end > 512)
        invalid('演示过程超过 512 格，请减少 steps / reduce animation steps');
    return { initial, type: path ? 'path' : 'spin', root, route, trials, seed, count, ops, stageEnd, end, at: frame(scene, end) };
}
//# sourceMappingURL=quantum-program.js.map