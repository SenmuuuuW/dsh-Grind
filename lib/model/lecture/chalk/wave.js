import { build, title } from './wave-assign.js';
import { formula } from './wave-formula.js';
import { choose, noPicture } from './wave-topic.js';
import { cause, component, describe, extremaOfMotion, movement, pointName, study } from './wave-report.js';
import { continuing, preview, resolved, revision } from './wave-revise.js';
import { sample, solve, turnAt } from './wave-solve.js';
import { read, timeAt } from './wave-field.js';
import { freq, length, match, say, scaled, seconds, signed, tau, why, wrap, yValue } from './wave-units.js';
function explanation(s, zh) {
    const { field: n, reading: r, pattern: p } = s, z = say(zh);
    if (!n.bound)
        return describe(s, zh);
    if (p.beats) {
        const b = p.beats;
        return z(`频率相差 ${freq(b.hz)}，包络每 ${seconds(b.period)} 重复一次。`, `The frequencies differ by ${freq(b.hz)}. The envelope repeats every ${seconds(b.period)}.`);
    }
    if (p.envelope && p.kind === 'standing') {
        const w = p.envelope;
        const x = w.node + Math.round((r.x - w.node) / w.spacing) * w.spacing;
        return z(`离测点最近的波节在 x = ${length(x)}，相邻波节间隔 ${length(w.spacing)}。`, `The nearest node is at x = ${length(x)}. Nodes are ${length(w.spacing)} apart.`);
    }
    if (p.kind === 'partial' || p.kind === 'cancelled' || p.kind === 'constant')
        return describe(s, zh);
    if (n.sources.length === 1 && !n.local) {
        const w = n.selected;
        return z(`1 个周期用 ${seconds(1 / w.hz)}，波峰走 ${length(w.wavelength)}，波速为 ${scaled(w.speed, 'm/s')}。`, `In one period (${seconds(1 / w.hz)}) a crest travels ${length(w.wavelength)}. Its speed is ${scaled(w.speed, 'm/s')}.`);
    }
    if (n.sources.length > 1 && p.kind !== 'sum' && r.size)
        return z(`这里的合振幅为 ${yValue(r.size, n.unit, zh)}，瞬时值仍随时间变。`, `Amplitude here is ${yValue(r.size, n.unit, zh)}. The instantaneous value still varies with time.`);
    return describe(s, zh);
}
function reading(s, zh) {
    const { reading: r, field: n } = s;
    return `${pointName(n, zh)} · t = ${seconds(r.t)} · y = ${yValue(r.y, n.unit, zh)} · ${movement(n, r, zh)}`;
}
function draft(a, q) {
    const { scene, frame, g } = a, { field: n } = frame, z = say(q.zh);
    const examples = scene.example ? z('举个例子。', 'For example, ') : '';
    const selected = n.sources[0], other = n.sources[1];
    const fixed = g.t !== undefined || !!scene.guess;
    const staged = !!(scene.example && other && !fixed);
    const first = { ...scene, at: fixed ? n.at : 0, ...(staged ? { parts: scene.parts.filter(p => !n.sources.slice(1).some(w => w.id === p.id)) } : {}) };
    if (staged)
        first.title = title(solve(first), q.zh);
    let setup = '';
    if (scene.example) {
        const arrow = selected.sign === 1 ? z('向右', 'right') : z('向左', 'left');
        if (other && !staged && n.sources.length === 2 && selected.sign !== other.sign)
            setup = z(`让两列 ${freq(selected.hz)} 的波相向传播，各自的振幅都是 ${yValue(selected.amplitude, n.unit, true)}。`, `send two waves of ${freq(selected.hz)} and amplitude ${yValue(selected.amplitude, n.unit, false)} in opposite directions. `);
        else if (other && !staged && n.sources.length === 2 && !n.local)
            setup = z(`让两列 ${freq(selected.hz)} 的波同向传播，各自的振幅都是 ${yValue(selected.amplitude, n.unit, true)}。`, `send two waves of ${freq(selected.hz)} and amplitude ${yValue(selected.amplitude, n.unit, false)} in the same direction. `);
        else if (n.local)
            setup = z(`先看 ${selected.id}，频率为 ${freq(selected.hz)}。`, `start with ${selected.id} at ${freq(selected.hz)}. `);
        else
            setup = z(`让 ${selected.id} ${arrow}传播，频率为 ${freq(selected.hz)}，振幅为 ${yValue(selected.amplitude, n.unit, true)}。`, `send ${selected.id} to the ${arrow} at ${freq(selected.hz)}, with amplitude ${yValue(selected.amplitude, n.unit, false)}. `);
    }
    const intro = examples + setup + (q.zh ? a.assumptions.join('') : a.assumptions.map(s => s + ' ').join(''));
    const prompt = n.local && scene.guess ? z('同一测点的各路信号要按正负号相加。', 'Add the signed contributions at this point. ') : n.local ? z('看箭头末端的高度，它就是时间图上这一刻的值。', 'The height of the tip is the value on the time trace at this instant.') :
        z(`先找到 ${pointName(n, q.zh)}。一张图固定时刻看各处，另一张固定位置看前后。`, `Locate ${pointName(n, q.zh)}. One view fixes the time and the other fixes the position.`);
    const steps = [{ do: first, say: intro + prompt }];
    if (staged) {
        steps.push({ do: { type: 'revise', target: scene.id, add: n.sources.slice(1).map(w => w.part), at: 0, title: scene.title, focus: [other.id] },
            say: z(`再叠上 ${n.sources.slice(1).map(p => p.id + ' · ' + freq(p.hz)).join('、')}。把同一时刻在这里的值加起来。`, `Add ${n.sources.slice(1).map(p => p.id + ' at ' + freq(p.hz)).join(', ')}. Sum the values at each point at the same instant.`) });
    }
    if (!fixed && !n.local && n.sources.length === 1 && n.bound) {
        const at = Math.round(n.end / (4 * selected.hz * n.duration));
        if (at > 0 && at < n.end) {
            const now = sample(n, n.point.x, timeAt(n, at));
            steps.push({ do: { type: 'revise', target: scene.id, focus: [selected.id], at },
                say: z(`过了 ${seconds(now.t - n.start)}，波峰往${selected.sign === 1 ? '右' : '左'}走了 ${length((now.t - n.start) * selected.speed)}。测点仍在同一位置。`, `In ${seconds(now.t - n.start)}, the crest moves ${length((now.t - n.start) * selected.speed)} ${selected.sign === 1 ? 'right' : 'left'}. The probe stays put.`) });
        }
    }
    const focus = n.point.id ? [n.point.id, selected.id] : [selected.id];
    steps.push({ do: { type: 'revise', target: scene.id, focus, at: n.at }, say: explanation(frame, q.zh) });
    const peaks = extremaOfMotion(frame, q.zh);
    const maxAccel = /最大(?:振动|竖直)?加速度|maximum acceleration/i.test(q.text);
    const maxSpeed = /最大(?:振动|竖直)?速[率度]|maximum (?:speed|velocity)/i.test(q.text);
    const derive = n.sources.length === 1 && !n.local && /求.{0,12}(?:波动|传播|波的)(?:方程|表达式|函数)|(?:写出|derive|find).{0,12}(?:波函数|wave (?:equation|function))/i.test(q.text);
    if (derive) {
        const line = formula(selected, n), units = n.unit === 'relative' ? z('相对值', 'relative units') : n.unit;
        steps.push({ do: { type: 'revise', target: scene.id, at: n.at, focus }, say: z(`向${selected.sign > 0 ? '右' : '左'}行进，位置项取${selected.sign > 0 ? '负' : '正'}号。${line}，x 用 m，t 用 s，y 用 ${units}。`, `The spatial term takes a ${selected.sign > 0 ? 'minus' : 'plus'} sign. ${line} with x in m, t in s and y in ${units}.`) });
    }
    else if (peaks && (maxAccel || maxSpeed)) {
        const why = !frame.reading.size ? z('这个点始终不动。', 'This point stays still. ') : maxAccel ? z('在两端转向时，加速度的大小达到峰值。', 'Acceleration magnitude peaks at a turning point. ') :
            z('通过平衡位置时速率最大。', 'Speed peaks at equilibrium. ');
        const reach = { type: 'revise', target: scene.id, at: n.at, focus };
        // Stop exactly at a crossing or a turning point, even when it falls between two animation frames.
        if (!fixed && frame.reading.size && n.medium) {
            const r = frame.reading, f = n.sources.find(source => source.amplitude).hz;
            const turn = Math.atan2(r.y, r.u) / tau;
            const dt = wrap(2 * ((maxAccel ? .25 : 0) - turn)) / (2 * f);
            const start = n.start + dt;
            if ((Math.abs(start) + n.duration) * n.fastest < 1e7)
                reach.set = [{ id: n.medium.id, start }];
        }
        steps.push({ do: reach, say: why + (maxAccel ? peaks.acceleration : peaks.speed) + z('。', '.') });
    }
    else if (fixed || !frame.pattern.beats) {
        const result = g.t !== undefined ? reading(frame, q.zh) : cause(frame, q.zh);
        if (!steps.some(e => e.say === result))
            steps.push({ say: result, do: { type: 'revise', target: scene.id, at: n.at, focus } });
    }
    return steps;
}
function plan(q) {
    if (noPicture.test(q.text))
        return;
    try {
        const c = revision(q);
        if (c && q.previous) {
            const next = solve(resolved(preview(q.previous, c)));
            c.title = title(next, q.zh);
            const focus = c.focus?.[0];
            const line = next.field.sources.find(w => w.id === focus);
            const intro = line ? component(line, next.field, q.zh) : reading(next, q.zh);
            return { steps: [{ do: c, say: intro + (q.zh ? '。' : '. ') + explanation(next, q.zh) }] };
        }
        const picked = choose(q);
        if (!picked)
            return;
        return { steps: draft(build(q, picked.text), q) };
    }
    catch (e) {
        return { steps: [], why: why(e) };
    }
}
function original(q) {
    const c = revision(q);
    if (c && q.previous)
        return { field: read(resolved(preview(q.previous, c))), phase: true, direction: true,
            amplitude: true, position: true, named: true, gap: false };
    const p = choose(q);
    if (!p)
        return;
    const a = build(q, p.text);
    if (a.scene.example)
        return;
    const { g } = a, eq = g.parts.length > 0;
    return { field: a.frame.field, phase: eq || g.items.some(v => v.key === 'phase'),
        direction: eq || !!g.directions.length, amplitude: eq || g.items.some(v => v.key === 'amplitude'),
        position: g.x !== undefined, named: !!g.names.length || eq, gap: g.gap !== undefined, time: g.t };
}
function compatible(a, b, k) {
    if (!match(a.hz, b.hz, 1e-8))
        return false;
    if (k.amplitude && !match(a.amplitude, b.amplitude, 1e-8))
        return false;
    if (a.sign && b.sign) {
        if (k.direction && a.sign !== b.sign || !match(a.wavelength, b.wavelength, 1e-8))
            return false;
    }
    return !k.phase || Math.abs(signed(turnAt(a, 0, 0) - turnAt(b, 0, 0))) < 1e-8;
}
/** Allow partial scenes, alternate sin/cos references and a harmless renaming of sources. */
export function conflict(q, actual) {
    if (actual.domain !== 'wave' || noPicture.test(q.text))
        return;
    try {
        const k = original(q);
        if (!k)
            return;
        const expected = k.field, n = read(actual), z = say(q.zh);
        const names = new Set();
        if (k.position && n.probes.length && !n.probes.some(t => match(t.x, expected.point.x, 1e-8)))
            return z('测点的位置与题目不同。', 'The probe position differs from the question.');
        if (k.time !== undefined && (n.start - k.time > 1e-8 || k.time - timeAt(n, n.end) > 1e-8))
            return z('时间窗没有包含题中的时刻。', 'The specified time is outside the time window.');
        if (n.sources.length > expected.sources.length)
            return;
        for (const w of n.sources) {
            const named = k.named && expected.sources.find(e => e.id === w.id);
            const matchTo = named || expected.sources.find(e => !names.has(e.id) && compatible(e, w, k));
            if (!matchTo || !compatible(matchTo, w, k))
                return z(`${w.id} 的波源条件与原题不同。`, `${w.id} differs from the specified source.`);
            names.add(matchTo.id);
        }
        if (n.sources.length === expected.sources.length && n.sources.length === 2) {
            const isOpposite = (f) => f.sources[0].sign * f.sources[1].sign < 0;
            if (!n.local && !expected.local && isOpposite(n) !== isOpposite(expected))
                return z('两列波的相对方向不一致。', 'The relative propagation directions differ.');
            if (k.gap) {
                const gap = (f) => Math.abs(signed(turnAt(f.sources[1], 0, 0) - turnAt(f.sources[0], 0, 0)));
                if (Math.abs(gap(n) - gap(expected)) > 1e-8)
                    return z('两列波的初相差不一致。', 'The initial phase difference does not match.');
            }
        }
    }
    catch { /* Cannot prove a mismatch from incomplete conditions. */ }
    return;
}
export const engine = {
    domain: 'wave', conflict,
    guide: 'wave 一维简谐行波。medium{speed:m/s,unit?:"cm"是纵轴显示单位,start?:秒} 和 probe{x:米}，多列 wave{amplitude:米,hz:Hz,direction:"right"|"left",phase?:度,form?:"sin"|"cos",origin?:米}；默认 sin(ωt−kx+φ) 向右。每列可用 wavelength:米或 speed 代替共用速度。同一测点的拍无波速时 medium{local:true,unit:"relative"}，省略位置和方向。例 parts:[{id:"M",kind:"medium",speed:4,unit:"cm"},{id:"S",kind:"wave",amplitude:0.02,hz:1,direction:"right"},{id:"P",kind:"probe",x:0.5}]。',
    score: q => continuing(q) ? 5 : choose(q)?.score ?? 0,
    plan, study,
    check(scene) {
        try {
            read(scene);
            return [];
        }
        catch (e) {
            return [why(e)];
        }
    },
};
//# sourceMappingURL=wave.js.map