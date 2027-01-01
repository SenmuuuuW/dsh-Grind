/** One planar drive. Joints are defined by intersections, never by a per-frame
 * list of coordinates. All positions share a right-handed x-right, y-up frame.
 * Distances have one unit. Angles in public fields are degrees, CCW positive. */
import { readable } from './readable.js';
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
export const perp = (a) => ({ x: -a.y, y: a.x });
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const norm = (a) => Math.hypot(a.x, a.y);
export const unit = (a) => mul(a, 1 / norm(a));
export const deg = Math.PI / 180, tau = 2 * Math.PI;
export const trim = (n) => Math.abs(n) < 4e-15 ? 0 : n;
export const radial = (theta) => ({ x: trim(Math.cos(theta)), y: trim(Math.sin(theta)) });
export const origin = { x: 0, y: 0 };
export const near = (a, b) => Math.abs(a - b) <= 1e-10 * Math.max(Math.abs(a), Math.abs(b), 1e-5);
export const pretty = (n, digits) => String(digits ? Number(trim(n).toPrecision(digits)) : readable(trim(n))).replace(/^-/, '−');
export const ticks = 120;
function invalid(p, why) { throw Error(`${p.id} · ${why}`); }
function value(p, key, fallback) {
    const v = p[key] ?? fallback;
    if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1e8)
        invalid(p, key + ' 需要有限数 / finite value required');
    return v;
}
function positive(p, key) {
    const n = value(p, key);
    if (n < 1e-6)
        invalid(p, key + ' 需要正长度 / positive length required');
    return n;
}
function branch(p) {
    const k = p.branch ?? 1;
    if (k !== 1 && k !== -1)
        invalid(p, 'branch 只能是 1 或 -1 / choose +1 or −1');
    return k;
}
const xy = (p) => ({ x: value(p, 'x', 0), y: value(p, 'y', 0) });
const hasPos = (p) => p.x !== undefined || p.y !== undefined;
const driverKeys = ['start', 'sweep', 'cw', 'rpm'];
const fields = {
    pivot: 'x y', gear: 'x y teeth module r of link mesh coax bearing', crank: 'x y base r phase',
    joint: 'a b ra rb branch', slider: 'a r base x y angle branch', point: 'a b fraction offset', trace: 'of value',
};
function checkKeys(p, driver) {
    if (!Object.hasOwn(fields, p.kind))
        invalid(p, '不支持这个运动副 / unsupported mechanism element');
    const allowed = new Set(['id', 'kind', 'label', 'unit', ...fields[p.kind].split(' '), ...driver ? driverKeys : []]);
    for (const key of Object.keys(p))
        if (!allowed.has(key))
            invalid(p, `字段 ${key} 不适用于此件 / unexpected field`);
    if (p.label !== undefined && typeof p.label !== 'string')
        invalid(p, 'label 需要名称 / label must be text');
}
function makeGear(p, parent, lane) {
    const z = p.teeth === undefined ? undefined : value(p, 'teeth');
    if (z !== undefined && (!Number.isInteger(z) || z < 3 || z > 360))
        invalid(p, '齿数须为 3–360 的整数 / 3–360 whole teeth');
    const r = p.r === undefined ? undefined : positive(p, 'r');
    const m = p.module === undefined ? undefined : positive(p, 'module');
    const link = p.of !== undefined ? p.link ?? 'mesh' : p.mesh !== undefined ? 'mesh' : p.coax !== undefined ? 'coax' : 'drive';
    if (m !== undefined && z === undefined)
        invalid(p, '模数要配齿数 / module requires a tooth count');
    if (r === undefined && z === undefined)
        invalid(p, '缺齿数或节圆半径 / supply teeth or pitch radius');
    if (link !== 'mesh' && p.bearing !== undefined)
        invalid(p, 'bearing 只用于啮合中心线 / bearing requires a mesh');
    const inferred = r !== undefined && z !== undefined ? 2 * r / z : undefined;
    const gearModule = m ?? inferred ?? (z !== undefined ? parent?.m : undefined);
    if (inferred !== undefined && m !== undefined && !near(m, inferred))
        invalid(p, '节圆直径应为模数 × 齿数 / diameter must equal module × teeth');
    // Without a module the drawing is explicitly in relative pitch units.
    const pitch = r ?? (gearModule ?? 1) * z / 2;
    const base = { part: p, id: p.id, kind: 'gear', link, lane, z, r: pitch, m: gearModule, parent };
    if (!parent)
        return { ...base, link: 'drive', p: xy(p), gain: 1, phase: 0 };
    if (link === 'coax') {
        if (hasPos(p))
            invalid(p, '同轴轮沿用轴心，不另设坐标 / coaxial gears share one centre');
        return { ...base, link: 'coax', p: parent.p, gain: parent.gain, phase: parent.phase };
    }
    const rel = (g) => g.z !== undefined && g.m === undefined;
    if (rel(parent) !== rel(base))
        invalid(p, '不能把未知模数的齿数和实际半径混算 / specify the module first');
    if (parent.m !== undefined && gearModule !== undefined && !near(parent.m, gearModule))
        invalid(p, '啮合轮模数不同 / mating gears require the same module');
    if (hasPos(p) && p.bearing !== undefined)
        invalid(p, '给中心坐标或方位角其中一种 / choose centre or bearing');
    const d = parent.r + pitch;
    const q = hasPos(p) ? xy(p) : add(parent.p, mul(radial(value(p, 'bearing', 0) * deg), d));
    const delta = sub(q, parent.p), az = Math.atan2(delta.y, delta.x);
    if (!near(norm(delta), d))
        invalid(p, `外啮合中心距应为 ${pretty(d)} / pitch circles must touch`);
    const gain = -parent.gain * parent.r / pitch;
    // At the pitch point the two fractional tooth indices must add to half
    // a tooth. The moving terms then cancel, because zA·ωA + zB·ωB = 0.
    const raw = parent.z && z ? az + Math.PI - (Math.PI - parent.z * (az - parent.phase)) / z : 0;
    const phase = z ? Math.atan2(Math.sin(raw * z), Math.cos(raw * z)) / z : 0;
    return { ...base, link: 'mesh', p: q, gain, phase };
}
function outputQuantity(node, p, rpm) {
    const defaultValue = node.kind === 'gear' ? rpm === undefined ? 'turns' : 'rpm' :
        node.kind === 'joint' ? 'angle' : node.kind === 'slider' ? 'position' : 'x';
    const what = p?.value ?? defaultValue;
    if (!p)
        return defaultValue;
    if (what === 'turns' && (node.kind === 'gear' || node.kind === 'crank'))
        return what;
    if (what === 'rpm' && rpm !== undefined && (node.kind === 'gear' || node.kind === 'crank' || node.kind === 'joint'))
        return what;
    if (what === 'angle' && (node.kind === 'gear' || node.kind === 'crank' || node.kind === 'joint'))
        return what;
    if ((what === 'position' || what === 'rate') && node.kind === 'slider')
        return what;
    if (what === 'speed' && node.kind !== 'gear' && rpm !== undefined)
        return what;
    if ((what === 'x' || what === 'y') && node.kind !== 'gear')
        return what;
    return invalid(p, '所选量不适用，速度需输入转速 / unavailable reading, speeds need rpm');
}
/** Resolve references in dependency order. A gear may feed several branches,
 * a fixed-length intersection may itself drive the next pair of links. */
export function machine(scene) {
    const seen = new Map(), ordered = [], visiting = new Set();
    const gears = [], links = [];
    const refs = new Map(scene.parts.map(p => [p.id, p]));
    const traces = scene.parts.filter(p => p.kind === 'trace');
    if (refs.size !== scene.parts.length)
        throw Error('零件编号重复 / duplicate part id');
    if (traces.length > 1)
        throw Error('每次追踪一个输出 / one reading at a time');
    const units = new Set(scene.parts.filter(p => p.unit !== undefined).map(p => p.unit)), length = [...units][0] ?? '';
    if (units.size > 1 || typeof length !== 'string' || !['', 'mm', 'cm', 'm', 'dm', 'in', 'ft', 'μm', 'µm'].includes(length))
        throw Error('杆长与节圆要用同一长度单位 / use one unit of length');
    const drives = [];
    let lanes = 0;
    function solve(p) {
        const known = seen.get(p.id);
        if (known)
            return known;
        if (visiting.has(p.id))
            invalid(p, '引用成环。闭合杆组请用 joint / cyclic reference, use a joint for closure');
        visiting.add(p.id);
        function ref(k) {
            const v = p[k], other = typeof v === 'string' ? refs.get(v) : undefined;
            if (!other || other.kind === 'trace')
                invalid(p, `${k} 缺少有效引用 / name an existing part`);
            return solve(other);
        }
        const base = { part: p, id: p.id };
        let n;
        if (p.kind === 'pivot')
            n = { ...base, kind: 'pivot', p: xy(p) };
        else if (p.kind === 'gear') {
            if ([p.of, p.coax, p.mesh].filter(x => x !== undefined).length > 1)
                invalid(p, '齿轮只能有一个来源 / name one parent');
            if (p.link !== undefined && (p.of === undefined || (p.link !== 'mesh' && p.link !== 'coax')))
                invalid(p, 'link 与 of 配对，取 mesh 或 coax / invalid gear relation');
            const parent = p.of !== undefined ? ref('of') : p.mesh !== undefined ? ref('mesh') : p.coax !== undefined ? ref('coax') : undefined;
            if (parent && parent.kind !== 'gear')
                invalid(p, '齿轮只能引用另一个齿轮 / expected a gear');
            n = makeGear(p, parent, p.coax !== undefined || p.link === 'coax' ? ++lanes : parent?.lane ?? 0);
            if (!parent)
                drives.push(n);
            for (const other of gears) {
                if (other.lane !== n.lane || other === parent)
                    continue;
                const distance = norm(sub(n.p, other.p));
                if (distance <= n.r + other.r || near(distance, n.r + other.r))
                    invalid(p, `和 ${other.id} 的节圆意外相交或相切，需调整方位 / unintended pitch contact`);
            }
            gears.push(n);
        }
        else if (p.kind === 'crank') {
            const center = p.base === undefined ? undefined : ref('base');
            if (center && center.kind !== 'gear' && center.kind !== 'pivot')
                invalid(p, '曲柄中心应为定铰或齿轮轴 / use a fixed pivot or a gear');
            if (center && hasPos(p))
                invalid(p, '已引用轴心，不另设位置 / centre already defined');
            n = { ...base, kind: 'crank', r: positive(p, 'r'), p: center?.p ?? xy(p), base: center,
                gain: center?.kind === 'gear' ? center.gain : 1, phase: value(p, 'phase', 0) * deg };
            if (center?.kind !== 'gear')
                drives.push(n);
            links.push(n);
        }
        else if (p.kind === 'slider') {
            const pin = p.base === undefined ? undefined : ref('base');
            if (pin && pin.kind !== 'pivot' && pin.kind !== 'gear')
                invalid(p, '导轨基准须为定铰或定轴 / use a fixed rail reference');
            n = { ...base, kind: 'slider', a: ref('a'), rail: add(pin?.p ?? origin, xy(p)), r: positive(p, 'r'), u: radial(value(p, 'angle', 0) * deg), branch: branch(p) };
            links.push(n);
        }
        else if (p.kind === 'joint' || p.kind === 'point') {
            const a = ref('a'), b = ref('b');
            if (a === b)
                invalid(p, '两个引用点必须不同 / use two distinct points');
            n = p.kind === 'joint' ? { ...base, kind: 'joint', a, b, ra: positive(p, 'ra'), rb: positive(p, 'rb'), branch: branch(p) } :
                { ...base, kind: 'point', a, b, fraction: value(p, 'fraction', .5), offset: value(p, 'offset', 0) };
            links.push(n);
        }
        else
            invalid(p, '未知机构零件 / unsupported part');
        checkKeys(p, drives.includes(n));
        if ((n.kind === 'gear' || n.kind === 'crank') && (!Number.isFinite(n.gain) || Math.abs(n.gain) > 1e5 || !Number.isFinite(n.phase)))
            invalid(p, '累计增速太高，拆成两段讲 / split this high ratio across views');
        visiting.delete(p.id);
        ordered.push(n);
        seen.set(p.id, n);
        return n;
    }
    for (const p of scene.parts)
        if (p.kind !== 'trace')
            solve(p);
    const source = drives[0];
    if (!source || drives.length !== 1)
        throw Error('需要 1 个独立输入轴，其余通过啮合、同轴或连杆连接 / use one independent drive');
    if (lanes > 5 || gears.length > 20 || links.length > 24)
        throw Error('单图最多 6 层、20 个齿轮和 24 个活动点 / split the drawing');
    const relative = gears.filter(g => g.z !== undefined && g.m === undefined);
    if (relative.length && (links.length || length || relative.length < gears.length))
        throw Error('跟尺寸一起用时，齿轮需要模数或节圆半径 / specify module or pitch radius for a dimensioned mechanism');
    const root = source.part, trace = traces[0], last = links.at(-1) ?? gears.at(-1);
    if (trace)
        checkKeys(trace, false);
    const output = trace ? seen.get(String(trace.of)) : last;
    if (!output || output.kind === 'pivot')
        throw Error('trace.of 要指向运动点或齿轮 / select a moving point or gear');
    const rpm = root.rpm === undefined ? undefined : value(root, 'rpm');
    if (root.cw !== undefined && typeof root.cw !== 'boolean')
        invalid(root, 'cw 应为布尔值 / use true or false');
    if (root.cw !== undefined && rpm !== undefined && rpm !== 0 && root.cw !== (rpm < 0))
        invalid(root, '方向与转速符号不符 / inconsistent direction');
    const turn = value(root, 'sweep', rpm === 0 ? 0 : 360);
    if (turn < 0 || turn > 36000 || rpm === 0 && turn)
        invalid(root, 'sweep 取 0–36000 度，静止时应为 0 / invalid sweep');
    const start = value(root, 'start', 0) * deg, sweep = turn * deg * (root.cw || rpm !== undefined && rpm < 0 ? -1 : 1);
    const end = sweep ? ticks : 0, at = scene.at ?? end;
    if (!Number.isInteger(at) || at < 0 || at > end)
        invalid(root, `at 只能是 0–${end} / invalid frame`);
    const quantity = outputQuantity(output, trace, rpm);
    return { ordered, byId: seen, gears, links, source, output, quantity, length, start, sweep, at, end, rpm };
}
//# sourceMappingURL=linkage-machine.js.map