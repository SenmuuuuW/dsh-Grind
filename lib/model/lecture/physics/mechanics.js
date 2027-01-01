import { sinRad, cosRad } from './angles.js';
import { domain, gravity } from './controls.js';
const G = gravity.initial;
const DEG = Math.PI / 180;
const control = (key, label, en, min, max, step, initial, unit) => ({ key, label, en, min, max, step, initial, unit });
const metric = (label, en, value, unit) => ({ label, en, value, unit });
const mass = domain(control('mass', '质量', 'Mass', 0.05, 20, 0.25, 1, 'kg'), 0.01, 1000, 'positive mass in kg');
export function projectileAt(p, t) {
    const { speed = 18, angle = 40, height = 3, gravity: g = G } = p;
    const vx = angle === 90 ? 0 : speed * cosRad(angle * DEG);
    const vy0 = speed * sinRad(angle * DEG);
    const flight = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * height)) / g;
    const time = Math.min(t, flight);
    const y = time === flight ? 0 : height + vy0 * time - g * time * time / 2;
    return { x: vx * time, y, vx, vy: vy0 - g * time, height, flight, range: vx * flight, peak: height + vy0 * vy0 / (2 * g) };
}
/** 保留旧课 6 s 的画面。新量级的刹车若更晚停住，时间轴要够长，分成 6 格。 */
export function motionSpan(p) {
    const { v0, a, turn } = motionAt(p, 0);
    if (turn <= 6 || (Math.abs(v0) <= 6 && Math.abs(a) <= 3))
        return 6;
    const end = 6 * Math.ceil(turn / 4);
    return Number.isSafeInteger(end) ? end : 6;
}
export function motionAt(p, t) {
    const { speed: v0 = -4, acceleration: a = 2 } = p;
    const v = v0 + a * t;
    const x = v0 * t + a * t * t / 2;
    const turn = a === 0 ? 0 : -v0 / a;
    const distance = v0 * v < 0 ? Math.abs(v0 * turn / 2) * 2 + Math.sign(v) * x : Math.abs(x);
    return { x, v, distance, a, v0, turn };
}
export const RAMP_LENGTH = 5;
/** 设最大静摩擦系数和动摩擦系数相同。从静止释放，不允许摩擦力把物块拉上坡。 */
export function inclineAt(p, t) {
    const { angle = 30, friction: mu = 0.25, mass: m = 1 } = p;
    const theta = angle * DEG;
    const weight = m * (p.gravity ?? G);
    const normal = weight * cosRad(theta);
    const drive = weight * sinRad(theta);
    const still = drive <= mu * normal + 1e-12;
    const friction = still ? drive : mu * normal;
    const a = (drive - friction) / m;
    const duration = still ? 3 : Math.sqrt(2 * RAMP_LENGTH / a);
    const time = Math.min(t, duration);
    return { theta, weight, normal, friction, drive, a, duration, still, v: a * time, x: a * time * time / 2 };
}
export function springAt(p, t) {
    const { stiffness: k = 16, mass: m = 1, amplitude: A = 0.7 } = p;
    const omega = Math.sqrt(k / m);
    const x = A * cosRad(omega * t);
    const v = -A * omega * sinRad(omega * t);
    return { x, v, force: -k * x, kinetic: m * v * v / 2, potential: k * x * x / 2, period: 2 * Math.PI / omega, A };
}
/** 碰撞用时忽略，第二辆车起初静止。x1、x2 分别以两车接触时各自的位置为零。 */
export function collisionAt(p, t) {
    const { mass1: a = 1, mass2: b = 1.5, speed: u = 3, restitution: e = 0.8 } = p;
    const hit = 2 / u;
    const dt = t - hit;
    const v1 = dt < 0 ? u : u * (a - e * b) / (a + b);
    const v2 = dt < 0 ? 0 : u * (1 + e) * a / (a + b);
    const initial = a * u * u / 2;
    const kinetic = (a * v1 * v1 + b * v2 * v2) / 2;
    return { hit, u, x1: dt * v1, x2: dt * v2, v1, v2, momentum: a * v1 + b * v2, kinetic, initial };
}
/** 单摆有限摆幅。周期用算术几何平均数求完整椭圆积分，摆角用无量纲方程 θ″ = −sin θ 积分。 */
export function pendulumPeriod(p) {
    const { angle = 35, length = 1.5, gravity: g = G } = p;
    let a = 1, b = Math.cos(angle * DEG / 2);
    for (let i = 0; i < 5; i++)
        [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
    return 2 * Math.PI * Math.sqrt(length / g) / a;
}
export function pendulumAt(p, t) {
    const { angle = 35, length = 1.5, gravity: g = G } = p;
    const period = pendulumPeriod(p);
    // 只积分从右端到最低点这四分之一周期，另三段按摆动的对称性还原。
    const phase = (t % period) / period;
    const half = Math.min(phase, 1 - phase);
    const tau = Math.min(half, 0.5 - half) * period * Math.sqrt(g / length);
    const n = Math.max(1, Math.ceil(tau * 40));
    const h = tau / n;
    let theta = angle * DEG, w = 0;
    for (let i = 0; i < n; i++) {
        const b1 = -Math.sin(theta);
        const v2 = w + b1 * h / 2, b2 = -Math.sin(theta + w * h / 2);
        const v3 = w + b2 * h / 2, b3 = -Math.sin(theta + v2 * h / 2);
        const v4 = w + b3 * h, b4 = -Math.sin(theta + v3 * h);
        theta += h / 6 * (w + 2 * v2 + 2 * v3 + v4);
        w += h / 6 * (b1 + 2 * b2 + 2 * b3 + b4);
    }
    if (Math.abs(half - 0.25) < 1e-12)
        theta = 0;
    else if (half > 0.25)
        theta = -theta;
    const v = (phase > 0.5 ? -w : w) * Math.sqrt(g * length);
    return { theta, angle: theta / DEG, limit: angle * DEG, v, period, length };
}
export function circularAt(p, t) {
    const { radius: r = 2, speed: v = 3, mass: m = 1 } = p;
    const omega = v / r;
    const theta = omega * t;
    const a = v * v / r;
    return { theta, v, r, vx: -v * Math.sin(theta), vy: v * Math.cos(theta), a, force: m * a, period: 2 * Math.PI / omega };
}
/** 阿特伍德机。两边从静止、等高释放，左 A 朝下为正。各移 1 m 时结束展示。 */
export function pulleyAt(p, t) {
    const { mass1: m1 = 2, mass2: m2 = 1, gravity: g = G } = p;
    const a = (m1 - m2) * g / (m1 + m2);
    const tension = 2 * m1 * m2 * g / (m1 + m2);
    const duration = a === 0 ? 3 : Math.sqrt(2 / Math.abs(a));
    const time = Math.min(t, duration);
    const x = a * time * time / 2;
    // 轮上半圈的绳长固定，只有两段竖直的绳子一长一短。
    return { m1, m2, weight1: m1 * g, weight2: m2 * g, tension, a, x, v: a * time,
        length1: 1.75 + x, length2: 1.75 - x, duration };
}
export const mechanics = {
    projectile: {
        title: '抛体运动与自由落体', en: 'Projectile motion and free fall',
        predictAt: 'landing', focuses: ['x', 'y', 'vx', 'vy'],
        controls: [
            domain(control('speed', '初速', 'Launch speed', 0, 32, 1, 18, 'm/s'), 0, 150, 'near-surface flight without air drag'),
            { ...control('angle', '仰角', 'Launch angle', 0, 90, 1, 40, '°'),
                limit: 'horizontal or upward launch to the right, measured from horizontal' },
            domain(control('height', '初始高度', 'Initial height', 0, 50, 0.1, 3, 'm'), 0, 500, 'level ground with approximately constant gravity'), gravity,
            domain(control('mass', '小球质量', 'Ball mass', 0.05, 20, 0.1, 0.2, 'kg'), 0.01, 1000, 'positive mass in kg'),
        ],
        duration: (p) => projectileAt(p, 0).flight || 0.1, speed: 0.8,
        sample(p, t, zh) {
            const { x, y, vx, vy, flight } = projectileAt(p, t);
            const note = flight === 0 ? (zh ? '小球已经触地。调高初始高度，或给它向上的初速度。' : 'Already on the ground. Raise the launch point or give the ball an upward velocity.')
                : vx === 0 ? (zh ? '忽略空气阻力。水平方向没有速度，小球沿竖直线运动。' : 'With no air drag or horizontal velocity, the path is vertical.')
                    : (zh ? '忽略空气阻力。最高点只有竖直速度为 0，水平速度不变。' : 'Without drag, only the vertical velocity vanishes at the top.');
            return { metrics: [metric('水平位移', 'Horizontal', x, 'm'), metric('高度', 'Height', y, 'm'), metric('竖直速度', 'Vertical v', vy, 'm/s'),
                    metric('重力', 'Weight', (p.mass ?? 0.2) * (p.gravity ?? G), 'N'), metric('水平速度', 'Horizontal v', vx, 'm/s')],
                formula: 'x = v₀t cos θ    ·    y = h + v₀t sin θ − gt²/2', note };
        },
    },
    motion: {
        predictAt: 'end', title: '匀变速直线运动', en: 'Constant acceleration',
        controls: [
            domain(control('speed', '初速度', 'Initial velocity', -6, 6, 0.5, -4, 'm/s'), -200, 200),
            domain(control('acceleration', '加速度', 'Acceleration', -3, 3, 0.25, 2, 'm/s²'), -100, 100),
        ],
        duration: motionSpan,
        sample(p, t, zh) {
            const { x, v, distance } = motionAt(p, t);
            return { metrics: [metric('位移', 'Displacement', x, 'm'), metric('速度', 'Velocity', v, 'm/s'), metric('路程', 'Distance', distance, 'm')],
                formula: 'v = v₀ + at    ·    x = v₀t + at²/2',
                note: zh ? '向右为正。刹车题算到速度为 0 即止。若加速度不变，速度过 0 后会反向。上下两块面积相减是位移，相加是路程。' : 'Right is positive. For braking, stop at zero velocity. Continued acceleration would reverse the motion. Subtract the area below zero for displacement, add both for distance.' };
        },
    },
    incline: {
        title: '斜面受力与重力分解', en: 'Forces on an incline, weight resolved',
        controls: [
            domain(control('angle', '倾角', 'Slope angle', 10, 55, 1, 30, '°'), 0, 90, 'slope measured from the horizontal with contact maintained'),
            domain(control('friction', '摩擦系数', 'Friction μ', 0, 1, 0.05, 0.25, ''), 0, 2, 'use a nonnegative coefficient for both static and sliding friction'),
            mass,
            gravity,
        ],
        duration: (p) => inclineAt(p, 0).duration, speed: 0.6,
        sample(p, t, zh) {
            const { a, friction, normal, still } = inclineAt(p, t);
            return { metrics: [metric('沿坡加速度', 'Acceleration', a, 'm/s²'), metric('摩擦力', 'Friction', friction, 'N'), metric('支持力', 'Normal', normal, 'N')],
                formula: still ? 'f = mg sin θ ≤ μN    ·    a = 0' : 'N = mg cos θ    ·    a = g(sin θ − μ cos θ)',
                note: still ? (zh ? '从静止释放，静摩擦力恰好抵消下滑分力，不一定达到 μN。' : 'At rest, friction balances the downhill force and may be less than μN.')
                    : (zh ? '设动、静摩擦系数相同。加大质量，沿坡合力增大，加速度不变。' : 'Assume equal static and kinetic μ. A heavier block has more net force but the same acceleration.') };
        },
    },
    spring: {
        title: '弹簧振子', en: 'Spring oscillator',
        predictAt: 'compressed', focuses: ['x', 'v', 'force', 'kinetic', 'potential'],
        controls: [
            domain(control('stiffness', '劲度系数', 'Stiffness', 4, 200, 1, 16, 'N/m'), 0.1, 10000, 'a positive spring constant in the linear regime'),
            mass,
            domain(control('amplitude', '振幅', 'Amplitude', 0.1, 1, 0.05, 0.7, 'm'), 0.001, 5, 'a nonzero displacement in the linear regime'),
        ],
        duration: (p) => springAt(p, 0).period, loop: true, speed: 0.6,
        sample(p, t, zh) {
            const { x, v, force, period, kinetic, potential } = springAt(p, t);
            return { metrics: [metric('位移', 'Displacement', x, 'm'), metric('回复力', 'Force', force, 'N'), metric('周期', 'Period', period, 's'),
                    metric('速度', 'Velocity', v, 'm/s'), metric('动能', 'Kinetic energy', kinetic, 'J'), metric('弹性势能', 'Spring energy', potential, 'J')],
                formula: 'F = −kx    ·    T = 2π√(m/k)',
                note: zh ? '水平面无摩擦。经过平衡位置时回复力为 0，速度大小却达到最大。' : 'On a frictionless track, speed peaks where the restoring force is zero.' };
        },
    },
    collision: {
        predictAt: 'after', title: '一维碰撞', en: 'One-dimensional collision',
        controls: [domain(control('mass1', '甲车质量', 'Mass A', 0.05, 20, 0.25, 1, 'kg'), 0.01, 1000, 'positive mass in kg'), domain(control('mass2', '乙车质量', 'Mass B', 0.05, 20, 0.25, 1.5, 'kg'), 0.01, 1000, 'positive mass in kg'),
            domain(control('speed', '甲车初速', 'Initial A', 1, 6, 0.25, 3, 'm/s'), 0.01, 100, 'cart A must approach stationary cart B'),
            { ...control('restitution', '恢复系数', 'Restitution e', 0, 1, 0.05, 0.8, ''),
                limit: 'passive impact, separating speed cannot exceed approach speed' },
        ],
        duration: (p) => collisionAt(p, 0).hit * 2, speed: 0.5,
        sample(p, t, zh) {
            const { v1, v2, momentum } = collisionAt(p, t);
            return { metrics: [metric('甲车速度', 'Velocity A', v1, 'm/s'), metric('乙车速度', 'Velocity B', v2, 'm/s'), metric('总动量', 'Momentum', momentum, 'kg·m/s')],
                formula: 'm₁u = m₁v₁′ + m₂v₂′    ·    v₂′ − v₁′ = eu',
                note: zh ? '乙车起初静止，水平外力为 0。碰撞前后总动量相等。把 e 调到 1，动能也守恒。' : 'B starts at rest. No horizontal external force acts. Momentum is conserved. At e = 1 so is kinetic energy.' };
        },
    },
    pendulum: {
        title: '单摆', en: 'Simple pendulum',
        controls: [
            domain(control('length', '摆长', 'Length', 0.4, 3, 0.1, 1.5, 'm'), 0.01, 100, 'positive string length'),
            domain(control('angle', '初始摆角', 'Initial angle', 5, 70, 5, 35, '°'), 0.1, 90, 'a taut string released from rest needs an angle no larger than 90 degrees'),
            gravity,
        ],
        duration: pendulumPeriod, loop: true, speed: 0.75,
        sample(p, t, zh) {
            const { angle, period, v } = pendulumAt(p, t);
            return { metrics: [metric('摆角', 'Angle', angle, '°'), metric('速率', 'Speed', Math.abs(v), 'm/s'), metric('周期', 'Period', period, 's')],
                formula: zh ? 'θ″ = −(g/L) sin θ    ·    小角度时 T ≈ 2π√(L/g)' : 'θ″ = −(g/L) sin θ    ·    Small angles: T ≈ 2π√(L/g)',
                note: zh ? '无阻力，从右端静止释放。保持摆长不变，试试把摆角从 5° 调到 70°，周期会变长。' : 'Released at rest on the right without drag. At fixed length, compare the periods at 5° and 70°.' };
        },
    },
    circular: {
        title: '匀速圆周运动', en: 'Uniform circular motion',
        controls: [
            domain(control('radius', '半径', 'Radius', 0.5, 3, 0.1, 2, 'm'), 0.01, 1000, 'positive radius'),
            domain(control('speed', '速率', 'Speed', 1, 5, 0.25, 3, 'm/s'), 0.01, 200, 'nonzero uniform speed'),
            mass,
        ],
        duration: (p) => circularAt(p, 0).period, loop: true, speed: 0.55,
        sample(p, t, zh) {
            const { v, a, force } = circularAt(p, t);
            return { metrics: [metric('速率', 'Speed', v, 'm/s'), metric('向心加速度', 'Acceleration', a, 'm/s²'), metric('向心力', 'Inward force', force, 'N')],
                formula: 'a = v²/r    ·    F = mv²/r',
                note: zh ? '速度沿切线，加速度指向圆心。速度方向一直在变，大小保持不变。' : 'Velocity is tangent to the path. Inward acceleration changes its direction without changing its magnitude.' };
        },
    },
    pulley: {
        title: '定滑轮与阿特伍德机', en: 'Fixed pulley · Atwood machine',
        controls: [
            domain(control('mass1', '左侧质量 A', 'Left mass A', 0.05, 20, 0.25, 2, 'kg'), 0.01, 1000, 'positive mass in kg'),
            domain(control('mass2', '右侧质量 B', 'Right mass B', 0.05, 20, 0.25, 1, 'kg'), 0.01, 1000, 'positive mass in kg'), gravity,
        ],
        duration: (p) => pulleyAt(p, 0).duration, speed: 0.4,
        sample(p, t, zh) {
            const { x, a, tension } = pulleyAt(p, t);
            const note = a === 0
                ? (zh ? '理想定滑轮，轻绳不伸长。两物等重，各自的重力与张力平衡，从静止释放就保持静止。'
                    : 'Ideal pulley, light inextensible rope. Each weight balances the tension. Released from rest, both stay still.')
                : (zh ? '理想定滑轮，轻绳不伸长。A 向下为正。两端张力相同，较重的一端下落多少，另一端就上升多少。'
                    : 'Ideal pulley, light inextensible rope. Down is positive for A. Tension is equal on both sides. The lighter mass rises as far as the heavier one falls.');
            return { metrics: [metric('A 的位移', 'Displacement A', x, 'm'), metric('A 的加速度', 'Acceleration A', a, 'm/s²'), metric('绳的张力', 'Tension', tension, 'N')],
                formula: 'a = (m₁ − m₂)g / (m₁ + m₂)    ·    T = m₁(g − a) = m₂(g + a)', note };
        },
    },
};
//# sourceMappingURL=mechanics.js.map