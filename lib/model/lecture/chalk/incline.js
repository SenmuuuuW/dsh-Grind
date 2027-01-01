import { avoid, input, pick } from './incline-input.js';
import { end, fail, near, num, read, say, solve, why } from './incline-model.js';
import { atPhase, resolve, revision } from './incline-revise.js';
import { acceleration, caption, force, inputLine, phase, speed, study, threshold } from './incline-report.js';
const domain = 'incline';
function describe(f, zh) {
    const r = f.ramp, z = say(zh);
    if (f.stage === 'turn' || f.stage === 'unknown')
        return threshold(r, zh);
    if (f.stage === 'rest')
        return caption(f, zh);
    if (f.acceleration === undefined)
        return caption(f, zh);
    const result = 'a = ' + acceleration(r, f.acceleration);
    if (f.friction === 0)
        return z(`这里没有滑动摩擦，沿坡加速度 ${result}。`, `There is no kinetic friction here, so ${result}.`);
    if (f.stage === 'up')
        return z(`沿坡重力分量 ${force(r, r.sin)} 和滑动摩擦 ${force(r, r.kinetic)} 都朝坡下。${result}。`, `The downhill weight component (${force(r, r.sin)}) and friction (${force(r, r.kinetic)}) both point downhill. ${result}.`);
    return z(`下滑时，摩擦力朝坡上，大小为 ${force(r, r.kinetic)}，与沿坡重力分量相减。${result}。`, `While sliding down, friction of ${force(r, r.kinetic)} points uphill. Subtract the downhill component. ${result}.`);
}
function when(f, zh) {
    const z = say(zh), v = speed(f, zh);
    if (f.stage === 'unknown')
        return caption(f, zh);
    if (f.t !== undefined && f.x !== undefined)
        return z(`t = ${num(f.t)} s 时，沿坡位移 ${num(f.x)} m，${v}。`, `At t = ${num(f.t)} s, displacement along the ramp is ${num(f.x)} m and ${v}.`);
    if (f.stage === 'down' && f.ramp.state === 'up')
        return z(`回到出发点时，${v}，负号表示朝坡下。`, `Back at launch, ${v}. Downhill is negative.`);
    return caption(f, zh);
}
function guessable(text, initial, example) {
    const r = initial.ramp;
    return initial.turn !== undefined && r.state !== 'down' && r.block.returns === undefined &&
        (example || /猜|预测|会不会|是否|能不能|能否|会怎样|之后|下来吗|返回吗|predict|will |does |can it/i.test(text));
}
function assemble(q, text, d) {
    const z = say(q.zh);
    const { plane, block } = d;
    const example = !d.givens;
    if (example) {
        if (/已知|本题|根据图|图示|上题|如图|图中|原题|given|shown/i.test(text))
            fail(z('请补充原题的倾角或三角比。', 'Give the angle or a trigonometric ratio from the problem.'));
        plane.tan = .75;
        if (!d.smooth) {
            plane.mu = .25;
            const one = /(?:只给|只有|只知道).{0,4}(?:动摩擦|滑动摩擦|μ\s*k)|不知.{0,5}静摩擦/i.test(text);
            if (!one)
                plane.static = d.matchFriction ? .25 : /对比|停住|能否|静摩擦|上滑后|hold|stop|stick/i.test(text) ? .8 : .5;
        }
        if (!/(?:不知|没给|未给|没有|不给).{0,4}(?:重力加速度|g)|unknown gravity/i.test(text))
            plane.g = 10;
        if (block.state !== 'rest' && !/(?:不知|没给|未给|没有|不给).{0,5}(?:初速|速度)|unknown initial speed/i.test(text))
            block.speed = 8;
    }
    if (block.state === undefined && block.speed === undefined && /松手|放手|静止|会下滑|上限|临界|开始滑|released|slip|at rest/i.test(text) &&
        !/最高|回来|返回|上滑|回滑|滑回|back|top|uphill/i.test(text))
        block.state = 'rest';
    const scene = { id: q.id, type: 'chalk', domain, parts: [plane, block], focus: [block.id], at: 0,
        title: z('斜面运动 Inclined plane', 'Motion on an incline'), ...(example ? { example: true } : {}) };
    const initial = solve(scene);
    if (guessable(text, initial, example))
        scene.guess = z('速度为 0 的下一刻，它会怎样？', 'What happens just after the speed reaches zero?');
    return scene;
}
function steps(scene, d, text, zh) {
    const f = solve(scene), r = f.ramp, z = say(zh);
    const start = scene.example ? z(`举个例子。坡的高和水平底边之比为 3∶4，${inputLine(r, zh)}。`, `Take a ramp with rise to run 3:4 and ${inputLine(r, zh)}. `) : '';
    const note = d.unspecified && !d.matchFriction && r.limit === undefined ?
        z('只给了 μ，先按滑动摩擦用。', 'Use the single μ for sliding. ') : '';
    const first = r.state === 'up' ? z('取沿坡向上为正。先看物体上滑，留意速度箭头和重力沿坡分量各朝哪边。', 'Take uphill as positive. Compare the initial velocity with the downhill component of weight.') :
        r.state === 'rest' ? z('取沿坡向上为正。松手这一刻速度为 0，先比较沿坡重力分量和静摩擦上限。', 'Take uphill as positive. Compare downhill weight with the static limit at release.') :
            z('取沿坡向上为正。物体正在下滑，先看摩擦和速度各朝哪边。', 'Take uphill as positive. Compare friction and velocity while sliding down.');
    const result = [{ do: scene, say: start + note + first }];
    const add = (at, say, onPlane = false) => {
        if (!result.some(step => step.say === say))
            result.push({ do: { type: 'revise', target: scene.id, at, focus: [onPlane ? r.plane.id : r.block.id] }, say });
    };
    const frame = (at) => solve({ ...scene, at });
    const last = frame(end);
    const requested = /只看|只讲|只问|only the/i.test(text) ? atPhase(text, last, zh) : undefined;
    if (requested !== undefined) {
        add(requested, describe(frame(requested), zh));
        return result;
    }
    if (r.state !== 'rest') {
        const at = Math.floor((f.turn ?? end) / 2);
        add(at, describe(frame(at), zh), true);
    }
    if (f.turn !== undefined) {
        const event = f.turn, position = frame(event);
        if (event > 0) {
            const pause = f.stopTime === undefined ? z('速度刚好降到 0。', 'Speed just reached zero. ') :
                z(`经过 ${num(f.stopTime)} s，滑了 ${num(f.stopDistance)} m，速度降到 0。`, `After ${num(f.stopTime)} s and ${num(f.stopDistance)} m the speed is zero. `);
            const question = z('现在要停住，摩擦沿坡向上需要 ', 'Holding here requires ') + force(r, r.sin) + z('。', ' uphill.');
            add(event, pause + question);
        }
        add(event, threshold(position.ramp, zh), true);
    }
    if (r.time !== undefined)
        add(end, when(last, zh));
    else if (last.stage !== 'turn' && last.stage !== 'unknown' && f.turn !== undefined)
        add(end, describe(last, zh));
    else if (f.turn === undefined && r.time === undefined)
        add(end, caption(last, zh));
    if (result.length < 5 && last.backSpeed !== undefined && r.time === undefined && last.stage === 'down')
        add(end, when(last, zh));
    return result;
}
function plan(q) {
    if (avoid.test(q.text))
        return;
    try {
        const change = revision(q);
        if (change) {
            const { action, frame: f } = change;
            const z = say(q.zh);
            const key = phase(f, q.zh);
            const result = f.ramp.time !== undefined && f.at === end ? when(f, q.zh) : describe(f, q.zh);
            const intro = f.ramp.state === 'up' && f.stage !== 'up' && f.stage !== 'turn' && f.stage !== 'unknown' ?
                threshold(f.ramp, q.zh) : '';
            return { steps: [{ do: action, say: key + z('。', '. ') + intro + (intro && !q.zh ? ' ' : '') + result }] };
        }
        const p = pick(q);
        if (!p)
            return;
        const d = input(p.text);
        return { steps: steps(assemble(q, p.text, d), d, p.text, q.zh) };
    }
    catch (e) {
        return { steps: [], why: why(e) };
    }
}
export function conflict(q, actual) {
    if (actual.domain !== domain || avoid.test(q.text))
        return;
    try {
        const changed = revision(q);
        const source = pick(q);
        if (!source)
            return;
        const d = changed ? undefined : input(source.text);
        if (d && !d.givens)
            return;
        const expected = read(changed ? resolve(changed.next) : assemble(q, source.text, d));
        const now = read(actual), z = say(q.zh);
        const mismatch = (a, b) => a !== undefined && b !== undefined &&
            !near(a, b) && Math.abs(a - b) > 1e-10 * Math.max(Math.abs(a), Math.abs(b));
        if (mismatch(expected.sin, now.sin) || mismatch(expected.cos, now.cos))
            return z('斜面倾角或题给的三角比不一致。', 'The incline does not use the given trigonometric ratios.');
        for (const k of ['m', 'g', 'mu', 'limit', 'speed', 'time'])
            if (mismatch(expected[k], now[k]))
                return z(`请沿用原题的 ${k === 'limit' ? 'μs' : k === 'mu' ? 'μk' : k}。`, `Keep the original ${k}.`);
        if ((changed || d?.block.state !== undefined) && expected.state !== now.state)
            return z('物体出发时的方向不同。', 'The initial direction differs.');
        if (expected.decision === 'open' && now.decision !== 'open' && expected.kinetic !== undefined)
            return z('题里没有给出静摩擦上限，不能自行补一个确定结果。', 'The static limit is unknown. Do not assert an outcome.');
        if (expected.decision !== 'open' && now.decision !== 'open' && expected.decision !== now.decision)
            return z('静止条件和题设矛盾。', 'The holding condition differs from the original.');
    }
    catch { /* Incomplete data are not proof of a contradiction. */ }
    return;
}
export const engine = {
    domain, conflict, plan, score: q => pick(q)?.score ?? 0, study,
    guide: 'incline 固定斜面上的上滑、停住或回滑。画出 G、支持力 N、摩擦力，并把 G 拆成 G∥ 和 G⊥：讲重力分解就用它，不要用 scene 手摆箭头。光滑坡写 mu:0。plane{angle:度或 sin/cos/tan,mu?:动,static?:静,g?} + block{on:坡id,state?:"up"|"rest"|"down",speed?:初速大小m/s,m?:kg,time?:从出发起s}。没给的不要填，缺 μs 不擅定能回滑。例 parts:[{id:"p",kind:"plane",tan:0.75,mu:0.25,static:0.8,g:10},{id:"A",kind:"block",on:"p",speed:8}]。at 0 起，120 通常到零速，240 后续。',
    check(scene) { try {
        solve(scene);
        return [];
    }
    catch (e) {
        return [why(e)];
    } },
};
//# sourceMappingURL=incline.js.map