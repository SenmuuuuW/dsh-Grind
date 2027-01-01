import { clamp, ctl, fmt, lab, pick, stop, tex } from './lab-kit.js';
import { decimalProduct } from './dynamicsys-decimal.js';
export const h = .1, drop = 2, finish = 6;
export function sampleClock(time) {
    const shown = fmt(time, 3), n = Number(shown);
    return n > time && Number.isInteger(n * 10) ? `t < ${shown} s` : `t = ${shown} s`;
}
// 先读测量，再用旧的积分状态发令，最后更新积分供下一拍使用。
// 从采样点到任意拍内时刻都用一阶对象的解析解。D 支路只看测量值。
export function advance(y, u, seconds) {
    return y + (u - y) * -Math.expm1(-seconds);
}
export function pidLoop(p) {
    let sample = 0, previous = 0, integral = 0;
    const L = p.limit;
    const rows = Array.from({ length: 61 }, (_, k) => {
        const time = k / 10, r = time < drop ? p.target : 0, e = r - sample;
        // 首拍只由输入常数决定，精确计算开机比例和第一次积分增量。
        // 此后用对象解析响应的浮点值回授，不向限位作容差吸附。
        const P = k === 0 ? decimalProduct(p.kp, e) : p.kp * e, I = integral, D = -p.kd * (sample - previous) / h;
        const v = P + I + D, u = clamp(v, -L, L);
        // 刚好贴住限位也不再向外积累，反向误差总能消退原来的积分。
        const held = p.guard === 1 && p.ki > 0 && ((v >= L && e > 0) || (v <= -L && e < 0));
        const row = { k, time, sample, r, e, P, I, D, v, u, held, clipped: v !== u };
        if (!held)
            integral += k === 0 ? decimalProduct(p.ki, h, e) : p.ki * h * e;
        previous = sample;
        sample = advance(sample, u, h);
        return row;
    });
    const at = (t) => {
        const time = clamp(t, 0, finish);
        // 以 0.1 s 边界本身作比较，避免把边界前的时刻吸附到下一拍。
        let k = Math.floor(time * 10);
        if (k / 10 > time)
            k--;
        else if ((k + 1) / 10 <= time)
            k++;
        const row = rows[k];
        return { ...row, t: time, y: advance(row.sample, row.u, time - row.time) };
    };
    return { rows, at };
}
const read = (p, t) => pidLoop(p).at(t);
function consequences(p, t, zh) {
    const s = read(p, t);
    if (s.held)
        return zh ? '输出已到限位，误差还指向限位外。本拍只暂停积分，原有积分值保留。' :
            'At the limit the error pushes farther out. Hold the integral for this sample without erasing it.';
    if (s.e < 0 && s.u > 0 && s.I > 0 && s.P + s.D <= 0)
        return zh ? '误差已经为负。过去攒下的积分比 P 和 D 的反向作用还大，执行器仍在正向推。' :
            'Error is negative, but stored integral outweighs the opposing P and D terms. The actuator still pushes forward.';
    if (s.e === 0 && p.ki > 0)
        return zh ? '本拍采样误差为零，积分保留原值。' : 'Sample error is zero. The integral keeps its previous value.';
    if (s.clipped && p.ki > 0)
        return s.e * s.u > 0 ?
            (zh ? '请求量超出执行器的能力。误差同向，积分还会往限位外积累。' : 'Demand exceeds the actuator limit. The error keeps building up the integral in the same direction.') :
            (zh ? '虽然还在限位上，误差反向时仍允许积分往回走。' : 'Even at a limit, error in the opposite direction is allowed to unwind the integral.');
    if (!p.ki)
        return zh ? 'Ki 为零，积分项始终为零。比较限幅前的请求 v 和真正进入对象的 u。' :
            'With Ki zero, the integral stays zero. Compare demand v with the applied input u.';
    return zh ? `这一拍请求 ${fmt(s.v)} V，实际施加 ${fmt(s.u)} V。下一拍前，输出 y 向 u 靠近。` :
        `Demand is ${fmt(s.v)} V and the applied input is ${fmt(s.u)} V. Between samples y moves toward u.`;
}
export const pidclamp = lab({
    cue: /PID.{0,20}(?:限幅|执行器|积分饱和|抗饱和|条件积分|anti[- ]?windup|clamp|saturat)|(?:抗积分饱和|积分饱和|积分限幅|条件积分|anti[- ]?windup|integrator windup)/i,
    title: ['PID 限幅与积分饱和', 'PID saturation and integrator windup'],
    why: ['目标突然归零，执行器会立即反向吗？', 'Does the actuator reverse when the target drops to zero?'],
    controls: [
        pick('guard', '积分方式', 'Integration', [['一直累加', 'Always integrate'], ['条件积分', 'Conditional']]),
        ctl('target', '初始目标', 'Initial reference', .2, 3, 1.5, .1, 'V'),
        ctl('limit', '正负限幅值', 'Symmetric limit', .2, 3, 1, .1, 'V'),
        ctl('kp', '比例系数 Kp', 'Proportional Kp', 0, 6, 2, .1),
        ctl('ki', '积分系数 Ki', 'Integral Ki', 0, 5, 2, .1, 's⁻¹'),
        ctl('kd', '微分系数 Kd', 'Derivative Kd', 0, .6, .1, .01, 's'),
    ],
    duration: finish, compare: ['guard', 0, 1], primary: 'guard',
    fields: [['u', '实际施加 u', 'Applied u', 'V', 5], ['request', '请求 v', 'Demand v', 'V', 5],
        ['y', '对象输出 y', 'Output y', 'V', 5], ['error', '采样误差', 'Sample error', 'V', 5],
        ['pterm', '比例项 P', 'Proportional P', 'V', 5], ['iterm', '积分项 I', 'Integral I', 'V', 5],
        ['dterm', '微分项 D', 'Derivative D', 'V', 5], ['sample', '反馈采样值', 'Sampled y', 'V', 5],
        ['next', '本拍积分', 'Integral update']],
    data: (p, t, zh) => {
        const s = read(p, t);
        const action = !p.ki ? (zh ? '关闭' : 'Off') : s.held ? (zh ? '暂停' : 'Held') : s.e === 0 ? (zh ? '不变' : 'Unchanged') : s.e > 0 ? (zh ? '增加' : 'Increasing') : (zh ? '减小' : 'Decreasing');
        return [s.u, s.v, s.y, s.e, s.P, s.I, s.D, s.sample, action];
    },
    inline: ['u', 'request', 'y', 'error', 'pterm', 'iterm', 'dterm', 'sample'],
    frame: (_p, t) => sampleClock(t),
    marks: () => [stop('start', '启动', 'Start', 0), stop('build', '累积一秒', 'One second', 1), stop('before', '切换前一拍', 'Last sample before drop', 1.9),
        stop('drop', '目标归零', 'Target falls', drop), stop('later', '再过六拍', 'Six samples later', 2.6), stop('end', '六秒末', 'Six seconds', finish)],
    forecast: { at: 'drop', direct: true, unit: 'V', label: '2 s 时的实际输入 u', en: 'Applied u at 2 s', digits: 5,
        scale: p => ({ min: -p.limit, max: p.limit, step: p.limit / 20, start: 0 }),
        read: (p, t) => read(p, t).u, explain: consequences },
    given: (p, zh) => {
        const gains = `Kp=${p.kp}, Ki=${p.ki} s⁻¹, Kd=${p.kd} s`;
        return zh ? `初始全零，1/(s+1)，每 0.1 s 采样。目标从 ${p.target} V 在 2 s 降为 0。${gains}。限幅 ±${p.limit} V，${p.guard ? '触限且向外时暂停积分' : '发令后按当拍误差积分'}。D 用测量负差分。` :
            `Zero start, 1/(s+1), sampled every 0.1 s. Target ${p.target} V falls to zero at 2 s. ${gains}. Limit ±${p.limit} V. ${p.guard ? 'Hold I for outward error at a limit.' : 'Integrate after each command.'} D uses negative measured differences.`;
    },
    hint: ['先在下图标出实际输入。拖动时间游标，点积分开关，只改限幅时的累积方式。', 'Mark the applied input below. Drag the time cursor and tap the integration switch to change what happens at the limit.'],
    assume: ['单位负反馈，G(s)=1/(s+1)，时间常数 1 s，初始状态为零。0.1 s 采样，拍间保持 u。D 对测量作负后向差分。先计算 u，再按当前误差更新 I。条件积分只在触及限位且误差继续外推时暂停。', 'Unity negative feedback, time constant 1 s, zero initial state. Sample every 0.1 s and hold u. D uses a negative backward difference of y. Apply u before adding the current error to I. Conditional integration pauses only at a limit with outward error.'],
    math: [tex `e_k=r_k-y_k,\quad D_k=-K_d(y_k-y_{k-1})/h`,
        tex `v_k=K_p e_k+I_k+D_k,\quad u_k=\max(-L,\min(L,v_k))`,
        tex `I_{k+1}=I_k+\gamma_k K_i h e_k,\quad \gamma_k\in\{0,1\}`,
        tex `y(t_k+\delta)=u_k+(y_k-u_k)e^{-\delta/\tau},\quad \tau=1\,\mathrm{s}`],
    source: 'Lund University Automatic Control, Engineering Program, Ch. 12, Fig. 12.12 · BYU Controlbook, Digital PID · Woolf, PID Downsides and Solutions 9.6',
    note: consequences, feedback: consequences,
});
//# sourceMappingURL=dynamicsys-pid.js.map