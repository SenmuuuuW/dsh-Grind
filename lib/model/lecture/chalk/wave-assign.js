import { given, rejectExtra } from './wave-given.js';
import { equalInput } from './wave-equation.js';
import { solve } from './wave-solve.js';
import { bad, match, say, signed, wrap } from './wave-units.js';
export function unused(taken, stem) {
    if (!taken.includes(stem))
        return stem;
    for (let i = 2;; i++)
        if (!taken.includes(stem + i))
            return stem + i;
}
export function nameSource(taken) {
    for (let i = 1;; i++)
        if (!taken.includes('S' + i))
            return 'S' + i;
}
function numbers(g, key, count) {
    const all = g.items.filter(it => it.key === key);
    const values = Array.from({ length: count }, () => undefined);
    if (!all.length)
        return values;
    if (all.length === 1 && all[0].index === undefined)
        return values.fill(all[0].value);
    if (all.some(it => it.index !== undefined)) {
        if (all.some(it => it.index === undefined))
            bad(`请标清每列波的 ${key} / index each supplied value`);
        for (const it of all) {
            const row = it.index - 1;
            if (row >= count || values[row] !== undefined)
                bad(`请核对 ${key} 编号 / check source indices`);
            values[row] = it.value;
        }
    }
    else {
        if (all.length !== count)
            bad(`请标清每列波的 ${key} / specify each source separately`);
        all.forEach((it, i) => values[i] = it.value);
    }
    return values;
}
function size(g) {
    if (g.parts.length)
        return g.parts.length;
    const counts = ['amplitude', 'hz', 'speed', 'wavelength', 'phase'].map(k => g.items.filter(r => r.key === k).length);
    const pair = g.beats || g.standing || g.opposed || g.gap !== undefined || g.interference;
    const m = Math.max(g.count, g.names.length, g.directions.length, g.forms.length, pair ? 2 : 1, ...counts, ...g.items.map(x => x.index ?? 0));
    if (m > 12 || g.count && g.count < m)
        bad('请逐列写清条件，最多 12 列 / check the number of waves');
    return m;
}
function gap(g, text) {
    const node = /原点.{0,6}波节|波节.{0,4}原点|node at (?:the )?origin/i.test(text);
    const peak = /原点.{0,6}波腹|波腹.{0,4}原点|antinode at (?:the )?origin/i.test(text);
    if (node && peak)
        bad('原点不可能同时是波节和波腹 / conflicting boundary conditions');
    const expected = node ? 180 : peak ? 0 : undefined;
    if (expected !== undefined && g.gap !== undefined && Math.abs(signed((expected - g.gap) / 360)) > 1e-10)
        bad('相位差与原点条件矛盾 / phase mismatch at the origin');
    return expected ?? g.gap;
}
function directions(g, n) {
    if (g.opposed && g.same)
        bad('方向不能既相同又相反 / inconsistent directions');
    const opposite = g.opposed || g.standing && !g.same && g.directions.length < 2;
    const first = g.directions[0] ?? 'right';
    if (opposite && n !== 2 && g.directions.length !== n)
        bad('请分别标明各列波的传播方向 / name the direction of each wave');
    const second = first === 'right' ? 'left' : 'right';
    if (g.directions.length > 1 && g.directions.length !== n)
        bad('波的数量与方向数量不一致 / match each direction to a wave');
    if (g.directions.length === 2 && (g.opposed && g.directions[0] === g.directions[1] || g.same && g.directions[0] !== g.directions[1]))
        bad('两列波的方向条件矛盾 / inconsistent propagation directions');
    return Array.from({ length: n }, (_, i) => g.directions[i] ?? (opposite && i === 1 ? second : first));
}
function example(g, text) {
    const n = size(g);
    const local = /音叉|声波|声音|声源|tuning fork|acoustic|sound wave/i.test(text);
    const sign = directions(g, n);
    const beat = g.beats;
    const shift = gap(g, text) ?? (/相消|destructive/.test(text) ? 180 : g.standing || beat || /相长|constructive/.test(text) ? 0 : 90);
    const parts = Array.from({ length: n }, (_, i) => ({
        id: g.names[i] ?? 'S' + (i + 1), kind: 'wave', amplitude: local ? 1 : .02,
        hz: beat ? (local ? 256 + i * 4 : 4 + i) : local ? 256 : 1,
        form: g.forms[i] ?? g.forms[0] ?? 'sin', phase: i * shift,
        ...(!local ? { direction: sign[i] } : {}),
    }));
    return { parts, unit: local ? 'relative' : 'cm', shared: local ? undefined : 4, local };
}
function equationParts(g, text) {
    const count = g.parts.length;
    if (g.count && g.count !== count || g.names.length && g.names.length !== count)
        bad('波的数量与方程数量不一致 / check wave count');
    if (g.gap !== undefined || g.items.some(item => !['hz', 'speed', 'wavelength'].includes(item.key)))
        bad('请把振幅和相位合到每列波自己的式子里 / put each amplitude and phase in its expression');
    const speed = numbers(g, 'speed', count), frequency = numbers(g, 'hz', count), wavelength = numbers(g, 'wavelength', count);
    const temporal = g.parts[0].wavelength === undefined;
    const extend = temporal && g.items.some(v => v.key === 'speed' || v.key === 'wavelength');
    if (extend && (!g.directions.length || !/波源|振动方程|原点|origin|source|at x\s*=\s*0/i.test(text)))
        bad('请说明这条振动式在原点是否成立，并给传播方向 / specify the origin trace and travel direction');
    if (temporal && !extend && g.directions.length)
        bad('要从振动式推出行波，还需要波速或波长 / spatial motion requires a wave speed or wavelength');
    const dirs = extend ? directions(g, count) : [];
    const parts = g.parts.map((raw, i) => {
        const p = { ...raw };
        if (frequency[i] !== undefined && !equalInput(frequency[i], Number(p.hz)))
            bad('频率与波动式矛盾 / inconsistent frequency');
        if (extend)
            p.direction = dirs[i];
        if (wavelength[i] !== undefined) {
            if (p.wavelength !== undefined && !equalInput(wavelength[i], Number(p.wavelength)))
                bad('波长与波动式矛盾 / inconsistent wavelength');
            if (p.wavelength === undefined)
                p.wavelength = wavelength[i];
        }
        if (speed[i] !== undefined)
            p.speed = speed[i];
        return p;
    });
    const local = temporal && !extend;
    if (!local) {
        const orders = parts.map(p => p.direction);
        if (g.opposed && new Set(orders).size === 1 || g.same && new Set(orders).size > 1 ||
            g.directions.some((d, i) => d !== orders[i]))
            bad('传播方向与波动式不一致 / propagation direction conflicts with the expression');
    }
    return { parts, shared: undefined, unit: g.unit, local };
}
function explicit(g, text, zh) {
    const z = say(zh), n = size(g);
    if (g.beats && n !== 2)
        bad(z('拍频需要两列波，各自的频率都要给出。', 'Specify frequencies of both waves.'));
    if (g.names.length && g.names.length !== n)
        bad(z('请给每列波一个不同的名字。', 'Give each wave a distinct name.'));
    const hz = numbers(g, 'hz', n), amp = numbers(g, 'amplitude', n), wl = numbers(g, 'wavelength', n);
    const speed = numbers(g, 'speed', n), phase = numbers(g, 'phase', n);
    const units = g.items.filter(t => t.key === 'amplitude').map(t => t.unit);
    if (units.includes('relative') && units.some(u => u !== 'relative'))
        bad(z('请给所有振幅标出单位。', 'Give a unit for each amplitude.'));
    const unit = units[0] ?? 'relative';
    const spatial = wl.some(v => v !== undefined) || speed.some(v => v !== undefined);
    const local = !spatial && !g.standing && !g.opposed && !g.directions.length && g.x === undefined &&
        (g.beats || g.interference || /同一(?:地点|测点)|at one point/i.test(text));
    if (!spatial && !local)
        bad(z('还需要波速或波长，才能确定横向每一格代表多长。', 'Give the speed or wavelength for a spatial trace.'));
    if (g.beats && g.items.filter(it => it.key === 'hz').length < 2 && !/同频|相同频率|same frequency/i.test(text) && wl[0] === wl[1])
        bad(z('还缺另一列的频率。', 'Give the other frequency.'));
    const sign = directions(g, n);
    const delta = gap(g, text);
    if (delta !== undefined) {
        if (n !== 2)
            bad(z('有多列波时，请逐列给初相。', 'Specify a phase per source.'));
        const angles = g.items.filter(it => it.key === 'phase');
        if (angles.length === 1 && angles[0].index === undefined)
            phase[1] = undefined;
        if (phase[0] === undefined)
            phase[0] = phase[1] === undefined ? 0 : phase[1] - delta;
        if (phase[1] === undefined)
            phase[1] = phase[0] + delta;
        if (Math.abs(signed((phase[1] - phase[0] - delta) / 360)) > 1e-10)
            bad(z('初相和相位差对不上。', 'The initial phases disagree with the phase difference.'));
    }
    if (!g.items.some(it => it.key === 'phase') && g.t !== undefined && /质点.{0,6}(?:向上|向下)|原点.{0,6}(?:经过|正向|反向)|位移为0/.test(g.rest))
        bad(z('请指明 t = 0 时原点的位移和运动方向，或直接给初相。', 'Give displacement and direction at the origin at t = 0, or specify initial phase.'));
    const instant = g.t !== undefined && /位移|质点.{0,4}速度|速度方向|上下|上升|下降|振动速度|向哪|到哪|displacement|moving up|moving down|velocity/i.test(text);
    if (instant && (!g.items.some(it => it.key === 'phase') || g.x !== undefined && g.x !== 0 && !local && !g.directions.length))
        bad(z('要算指定时刻的位移，请写明初相和传播方向。', 'Specify initial phase and direction for an absolute displacement.'));
    if (unit === 'relative' && (/(?:最大|峰值)(?:振动|竖直)?(?:加)?速[度率]|maximum (?:speed|velocity|acceleration)/i.test(text) || instant) && !/相对|归一|relative|normalized/i.test(text))
        bad(z('还需要实际振幅和单位。', 'An absolute reading needs the amplitude and its unit.'));
    if (g.forms.length > 1 && g.forms.length !== n)
        bad(z('请逐列指定正弦或余弦。', 'Specify sine or cosine for each wave.'));
    if (g.forms.length > 1 && new Set(g.forms).size > 1 && delta !== undefined)
        bad(z('比较初相前请先把两列波统一写成正弦。', 'Use the same sine reference when specifying phase differences.'));
    if (g.items.some(it => it.key === 'phase') && phase.includes(undefined))
        bad(z('还缺一列波的初相。', 'Specify the remaining initial phases.'));
    if (/等幅|振幅相同|same amplitude|equal amplitudes/i.test(text) && new Set(amp).size > 1)
        bad(z('给定振幅并不相等。', 'Given amplitudes are different.'));
    const shared = speed.every(v => v === speed[0]) ? speed[0] : undefined;
    const parts = Array.from({ length: n }, (_, i) => {
        const p = { id: g.names[i] ?? 'S' + (i + 1), kind: 'wave', phase: phase[i] ?? 0, form: g.forms[i] ?? g.forms[0] ?? 'sin' };
        if (units.length && amp[i] === undefined)
            bad(z('还缺振幅，请逐列给出。', 'Specify each amplitude.'));
        p.amplitude = amp[i] ?? 1;
        if (hz[i] !== undefined)
            p.hz = hz[i];
        if (!local)
            p.direction = sign[i];
        if (wl[i] !== undefined)
            p.wavelength = wl[i];
        if (shared === undefined && speed[i] !== undefined)
            p.speed = speed[i];
        return p;
    });
    return { parts, unit, shared, local };
}
export function build(q, text) {
    const z = say(q.zh), g = given(text);
    rejectExtra(g);
    const concept = !g.parts.length && !g.items.length && g.x === undefined && g.t === undefined;
    if (concept && /已知|如图|下图|这道题|题图|给定|图中|图示|given|shown|原题|本题|边界条件|具体数值/i.test(text))
        bad(z('请给出波源的具体条件。', 'Give the source values.'));
    if (concept && g.gap !== undefined && g.count > 2)
        bad('请分别给出每列的相位 / assign a phase per source');
    if (!concept && !g.parts.length && /声波|声压|声源|音叉|acoustic|sound waves?/i.test(text) && !g.beats)
        bad(z('请用纵波模型表示空气振动。这里只画同一点的拍或横向的绳波。', 'Use a longitudinal model for particle motion in air.'));
    const data = concept ? example(g, text) : g.parts.length ? equationParts(g, text) : explicit(g, text, q.zh);
    const { parts, shared, local, unit } = data;
    const medium = { kind: 'medium', id: unused(parts.map(p => p.id), 'M'), unit };
    if (local)
        medium.local = true;
    if (shared !== undefined)
        medium.speed = shared;
    if (g.t !== undefined)
        medium.start = g.t;
    const objects = [medium, ...parts];
    if (local && g.x !== undefined)
        bad(z('单点频率不能确定空间分布，请给出传播速度和方向。', 'Supply a speed and direction for a spatial plot.'));
    if (!local) {
        const id = g.probe ?? unused(objects.map(o => o.id), 'P');
        const x = g.x ?? (concept ? (g.standing ? .5 : .25) : 0);
        objects.push({ id, kind: 'probe', x });
    }
    const scene = { type: 'chalk', domain: 'wave', id: q.id, parts: objects, focus: [parts[0].id],
        ...(concept ? { example: true } : {}), at: g.t !== undefined ? 0 : 120 };
    let frame = solve(scene);
    const beat = frame.pattern.beats;
    // For a narrow beat show a quarter-turn separation so the two vectors can be distinguished.
    // A prescribed observation time always takes priority.
    if (beat && g.t === undefined && beat.period >= 3 * frame.field.duration && beat.period * frame.field.fastest < 1e6) {
        let t = wrap(.25 - Math.sign(beat.delta) * beat.phase) * beat.period;
        if (t < frame.field.duration / 2)
            t += beat.period;
        medium.start = t - frame.field.duration / 2;
        frame = solve(scene);
    }
    const { field: n, pattern: p } = frame;
    if (/同频|频率相同|同样频率|same frequency|equal frequencies/i.test(text) &&
        !n.sources.every(s => equalInput(s.hz, n.sources[0].hz)))
        bad(z('频率不相等，无法按同频处理。', 'These frequencies do not match.'));
    const assumptions = [];
    if (g.parts.length && !local && g.parts[0].wavelength === undefined)
        assumptions.push(z('把给出的振动式放在 x = 0。', 'Use the supplied motion at x = 0.'));
    if (local)
        assumptions.push(z('只看同一测点。', 'One point only.'));
    if (unit === 'relative')
        assumptions.push(!g.parts.length && !g.items.some(v => v.key === 'amplitude') ?
            z('未给振幅，各取相对值 1。', 'Use unit amplitudes for comparison.') : z('纵轴取相对值。', 'The vertical scale is relative.'));
    if (!concept && !g.parts.length) {
        if (!local && !g.directions.length)
            assumptions.push(n.sources.length > 1 && n.sources.some(u => u.sign !== n.sources[0].sign) ?
                z('取第 1 列向右。', 'Wave 1 travels right.') : z('取向右传播。', 'Take travel toward +x.'));
        if (!g.items.some(t => t.key === 'phase'))
            assumptions.push(n.sources.every(s => s.phase === 0) ?
                z('取初相 0°。', 'Use zero initial phase.') : z('以第 1 列初相 0° 为参考。', 'Use zero initial phase for wave 1.'));
        if (g.gap !== undefined && g.gap % 180)
            assumptions.push(z('相位差按第 2 列减第 1 列。', 'Phase difference is wave 2 minus wave 1.'));
    }
    if (!local && /声波|声源|音叉|acoustic|sound waves?/i.test(text))
        assumptions.push(z('纵轴画的是信号大小，空气微粒不沿纵轴移动。', 'The vertical axis is the signal, not a particle path in air.'));
    if (!local && n.sources.some(s => !match(s.speed, n.sources[0].speed)))
        assumptions.push(z('按给定的不同波速作线性叠加。', 'Combine the specified distinct wave speeds linearly.'));
    scene.title = title(frame, q.zh);
    if (n.bound > 0 && unit !== 'relative' && (concept && n.sources.length > 1 || /猜|预测|predict/i.test(text)) && p.kind !== 'beats')
        scene.guess = z('同一个测点、同一时刻，猜合位移。', 'Predict displacement here at this instant.');
    return { scene, frame, g, assumptions };
}
export function title(s, zh) {
    const z = say(zh);
    if (s.field.sources.length === 1)
        return s.field.local ? z('单点信号 Local signal', 'Signal at a point') : z('行波 Traveling wave', 'Traveling wave');
    // A learner who has opted to predict should not be told whether or where cancellation occurs.
    return z('波的叠加 Superposition', 'Wave superposition');
}
//# sourceMappingURL=wave-assign.js.map