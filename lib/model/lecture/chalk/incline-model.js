import { readable } from './readable.js';
export const end = 240;
export const rad = Math.PI / 180;
export const say = (zh) => (cn, en) => zh ? cn : en;
export const num = (x, d) => String(d ? +x.toPrecision(d) : readable(x)).replace(/^-/, '−');
export const fail = (text) => { throw Error(text); };
export const why = (e) => e instanceof Error ? e.message : '请检查斜面条件 / check ramp data';
export function near(a, b) {
    return a === b || Math.abs(a - b) <= 16 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b));
}
export function diff(a, b) { return near(a, b) ? 0 : a - b; }
function allowed(p, names) {
    for (const k of Object.keys(p)) {
        if (!['id', 'kind', ...names].includes(k))
            fail(`${p.id}.${k} 不是这里的条件 / unexpected field`);
    }
}
function number(p, k, low, high) {
    const v = p[k];
    if (v === undefined)
        return;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < low || v > high)
        return fail(`${p.id}.${k} 范围 / range ${low} … ${high}`);
    return v;
}
export function grade(p) {
    const angle = number(p, 'angle', 0, 89.999999);
    const s = number(p, 'sin', 0, 1), c = number(p, 'cos', 1e-8, 1), t = number(p, 'tan', 0, 1e8);
    if (s === undefined && c === undefined && t === undefined) {
        if (angle === undefined)
            return fail('需要倾角或 sin、cos、tan 中的一个 / specify an angle or its sine, cosine or tangent');
        const a = angle * rad;
        return { angle, sin: Math.sin(a), cos: Math.cos(a), tan: Math.tan(a), approximate: false };
    }
    // Keep textbook ratios such as sin 37° = 3/5, cos 37° = 4/5. Never silently
    // replace the quoted numbers with library values computed from a rounded degree.
    const norm = Math.hypot(1, t ?? 0);
    const cos = c ?? (s !== undefined ? Math.sqrt((1 - s) * (1 + s)) : 1 / norm);
    const sin = s ?? (c !== undefined ? Math.sqrt((1 - c) * (1 + c)) : t / norm);
    if (cos < 1e-8 || sin === 1)
        return fail('斜面必须有接触压力，倾角小于 90° / use an angle below 90°');
    const a = Math.atan2(sin, cos) / rad;
    if (Math.abs(sin * sin + cos * cos - 1) > .0011 || t !== undefined && Math.abs(sin - t * cos) > 1e-8 ||
        angle !== undefined && Math.abs(a - angle) > .16)
        return fail('倾角与三角函数值对不上 / the angle and trigonometric ratios disagree');
    const approximate = (angle !== undefined && Math.abs(a - angle) > 1e-9) || Math.abs(sin * sin + cos * cos - 1) > 1e-10;
    return { angle: angle ?? a, sin, cos, tan: t ?? sin / cos, approximate };
}
function part(scene, kind) {
    return scene.parts.find(p => p.kind === kind) ?? fail('需要 plane 和 block 各 1 个 / use a plane and a block');
}
export function read(scene) {
    const plane = part(scene, 'plane'), block = part(scene, 'block');
    if (scene.parts.length !== 2 || plane.id === block.id || block.on !== undefined && block.on !== plane.id)
        fail('一块物体只在一个固定斜面上运动 / specify one block on one fixed incline');
    allowed(plane, ['angle', 'sin', 'cos', 'tan', 'mu', 'static', 'g']);
    allowed(block, ['on', 'state', 'speed', 'm', 'time', 'returns']);
    const angles = grade(plane);
    const { sin, cos } = angles;
    // 光滑（μ = 0）的坡没有静摩擦，不用再问
    const mu = number(plane, 'mu', 0, 1e4), limit = number(plane, 'static', 0, 1e4) ?? (mu === 0 ? 0 : undefined);
    if (mu !== undefined && limit !== undefined && diff(limit, mu) < 0)
        fail('这个干摩擦模型要求 μs ≥ μk ≥ 0 / this dry-friction model requires μs ≥ μk ≥ 0');
    const g = number(plane, 'g', 1e-8, 1e8), m = number(block, 'm', 1e-9, 1e10);
    const initial = number(block, 'speed', -1e8, 1e8);
    const time = number(block, 'time', 0, 1e9);
    const state = block.state ?? (initial === 0 ? 'rest' : initial !== undefined && initial < 0 ? 'down' : 'up');
    if (state !== 'up' && state !== 'down' && state !== 'rest')
        return fail('请选择 up、down 或 rest / choose up, down or rest');
    if (initial !== undefined && (state === 'rest' && initial !== 0 || state !== 'rest' && initial === 0 || state === 'up' && initial < 0))
        fail('初速度与指定运动状态矛盾 / initial velocity conflicts with the state');
    const speed = state === 'rest' ? 0 : initial === undefined ? undefined : Math.abs(initial);
    const kinetic = mu !== undefined ? mu * cos : limit === 0 ? 0 : undefined;
    const cap = limit === undefined ? undefined : limit * cos;
    const up = kinetic === undefined ? undefined : 0 - (sin + kinetic);
    const down = kinetic === undefined ? undefined : diff(kinetic, sin);
    // At rest the force needed is +mg sin θ. It need not attain the static limit.
    // If only μk is supplied, μs ≥ μk gives a lower bound, never an assumed equality.
    let decision = diff(sin, cap ?? kinetic ?? 0) <= 0 ? 'stay' : cap === undefined ? 'open' : 'slide';
    if (block.returns !== undefined) {
        if (typeof block.returns !== 'boolean' || state !== 'up')
            fail('只能为上滑物体注明是否已滑回 / returns requires a launch uphill');
        const observed = block.returns ? 'slide' : 'stay';
        if (decision !== 'open' && observed !== decision)
            fail('题示返回情况与静摩擦条件矛盾 / the stated outcome conflicts with the friction bound');
        decision = observed;
    }
    if (time !== undefined && time > 0) {
        if (speed === undefined || g === undefined && !(state === 'rest' && decision === 'stay'))
            fail('指定时刻的运动还需要初速度和 g / a timed reading needs initial speed and g');
        if (kinetic === undefined && !(state === 'rest' && decision === 'stay'))
            fail('还需要动摩擦因数 μk / specify kinetic friction for timed motion');
    }
    return { ...angles, plane, block, m, mu, limit, g, speed, decision, state, kinetic, cap, up, down, time };
}
export function solve(scene) {
    const ramp = read(scene), at = scene.at ?? end;
    if (!Number.isInteger(at) || at < 0 || at > end)
        fail('演示位置应在 0–240 / choose a frame in 0–240');
    const { state, speed: v, up, down, g, kinetic, decision, sin, time } = ramp;
    const rest = state === 'rest', climbing = state === 'up';
    const direction = climbing ? 1 : -1;
    const a0 = climbing ? up : down;
    const braking = !rest && (a0 === undefined ? climbing && sin > 0 : direction * a0 < 0);
    const stopTime = rest ? 0 : braking && v !== undefined && g !== undefined && a0 !== undefined ? v / (g * Math.abs(a0)) : undefined;
    const stopDistance = stopTime === undefined ? undefined : v * stopTime / 2;
    const returns = climbing && braking && decision === 'slide';
    const ratio = returns && down !== undefined && up !== undefined ? Math.sqrt(down / up) : undefined;
    const backSpeed = ratio !== undefined && v !== undefined ? v * ratio : undefined;
    const backTime = stopTime !== undefined && ratio !== undefined ? stopTime / ratio : undefined;
    const turn = rest ? 0 : !braking || time === 0 || time !== undefined && stopTime !== undefined && diff(time, stopTime) < 0 ?
        undefined : time !== undefined && stopTime !== undefined && near(time, stopTime) ? end : end / 2;
    let stage = state;
    let position = 0, relative;
    let t, x, velocity, extent = stopDistance;
    if (turn !== undefined && at >= turn) {
        const u = turn === end ? 0 : (at - turn) / (end - turn);
        stage = at === turn || rest && time === 0 ? 'turn' : decision === 'stay' ? 'rest' : decision === 'slide' ? 'down' : 'unknown';
        t = stopTime;
        x = stopDistance === undefined ? undefined : stopDistance * direction;
        velocity = relative = 0;
        position = rest ? 0 : direction;
        if (stage === 'unknown') {
            t = velocity = x = relative = undefined;
        }
        else if (stage === 'rest') {
            t = time === undefined ? undefined : stopTime + (time - stopTime) * u;
        }
        else if (stage === 'down') {
            const span = time === undefined ? backTime : time - stopTime;
            const elapsed = span === undefined ? undefined : u * span;
            t = elapsed === undefined || stopTime === undefined ? undefined : stopTime + elapsed;
            if (elapsed !== undefined && g !== undefined && down !== undefined) {
                velocity = elapsed * g * down;
                x = stopDistance + velocity * elapsed / 2;
            }
            else
                velocity = x = undefined;
            if (rest) {
                position = -u * u;
                relative = undefined;
            }
            else {
                const f = span !== undefined && backTime !== undefined ? span / backTime : 1;
                relative = ratio === undefined ? undefined : -ratio * u * f;
                if (relative !== undefined && v !== undefined)
                    velocity = relative * v;
                position = 1 - u * u * f * f;
                if (stopDistance !== undefined)
                    x = stopDistance * position;
            }
        }
    }
    else {
        // If v₀ is unspecified, progress is t/t_stop. Distances and times stay symbolic.
        const u = at / (turn ?? end), stopping = turn !== undefined;
        const span = stopping ? stopTime : time;
        t = span === undefined ? undefined : span * u;
        const fraction = stopping ? u : t !== undefined && stopTime ? Math.min(1, t / stopTime) : undefined;
        if (fraction !== undefined) {
            relative = direction * (1 - fraction);
            position = direction * fraction * (2 - fraction);
            velocity = v === undefined ? undefined : relative * v;
            x = stopDistance === undefined ? undefined : position * stopDistance;
        }
        else if (t !== undefined && v !== undefined && (t === 0 || g !== undefined && a0 !== undefined)) {
            velocity = direction * v + (t ? g * a0 * t : 0);
            x = (direction * v + velocity) * t / 2;
        }
        else if (a0 === 0) {
            velocity = v === undefined ? undefined : direction * v;
            relative = direction;
        }
    }
    if (time !== undefined) {
        if (turn === undefined) {
            if (v !== undefined && g !== undefined && a0 !== undefined) {
                extent = Math.abs(direction * v * time + g * a0 * time * time / 2);
                position = extent && x !== undefined ? x / extent : 0;
            }
        }
        else if (g !== undefined && down !== undefined && stopTime !== undefined && decision === 'slide') {
            extent = Math.max(stopDistance, Math.abs(stopDistance + g * down * (time - stopTime) ** 2 / 2));
            if (x !== undefined)
                position = extent ? x / extent : 0;
        }
    }
    if (x === 0)
        x = 0;
    if (velocity === 0)
        velocity = 0;
    if (at === 0 && !rest) {
        x = 0;
        relative = direction;
        velocity = v === undefined ? undefined : v * direction;
    }
    if (time !== undefined && at === end && stage !== 'unknown')
        t = time;
    if ([x, t, velocity, extent, stopTime, backTime].some(v => v !== undefined && !Number.isFinite(v)))
        fail('数量级超出可靠计算范围 / outside numerical range');
    const sliding = stage === 'up' || stage === 'down';
    const held = stage === 'rest' || stage === 'turn' && decision === 'stay';
    const friction = held ? sin : sliding && kinetic !== undefined ? (stage === 'up' ? 0 - kinetic : kinetic) : undefined;
    const acceleration = held ? 0 : sliding ? (stage === 'up' ? up : down) : undefined;
    return { ramp, at, stage, turn, position, relative, velocity, x, t, friction, acceleration, stopTime, stopDistance, backTime, backSpeed, extent };
}
//# sourceMappingURL=incline-model.js.map