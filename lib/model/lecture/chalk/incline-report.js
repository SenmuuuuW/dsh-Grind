import { diff, end, num, say, solve } from './incline-model.js';
export const label = (s, zh) => s === 'up' ? (zh ? '上滑' : 'Uphill') : s === 'down' ? (zh ? '下滑' : 'Downhill') : (zh ? '静止' : 'At rest');
export function acceleration(r, coefficient) {
    return r.g === undefined ? (coefficient === 0 ? '0' : num(coefficient) + 'g') : num(coefficient * r.g) + ' m/s²';
}
export function force(r, weight, precision = 3) {
    if (r.g === undefined)
        return weight === 0 ? '0' : num(weight, precision) + (r.m === undefined ? 'g' : 'mg');
    return num(weight * r.g * (r.m ?? 1), precision) + (r.m === undefined ? ' N/kg' : ' N');
}
/** Do not round two distinct values to the same number at the holding boundary. */
export function holding(r) {
    const cap = r.cap;
    if (cap === undefined)
        return { need: force(r, r.sin), cap: '?' };
    const digits = diff(cap, r.sin) === 0 ? 3 : [3, 5, 8, 11, 14, 16].find(n => force(r, r.sin, n) !== force(r, cap, n));
    return { need: force(r, r.sin, digits), cap: force(r, cap, digits) };
}
export function geometry(r) {
    const ratio = r.plane.sin !== undefined || r.plane.cos !== undefined || r.plane.tan !== undefined;
    const suffix = ratio ? ' · sin θ = ' + num(r.sin) + ' · cos θ = ' + num(r.cos) : '';
    return 'θ ' + (r.plane.angle === undefined ? '≈ ' : '= ') + num(r.angle) + '°' + suffix;
}
export function inputLine(r, zh) {
    const tags = [];
    if (r.mu !== undefined)
        tags.push('μk = ' + num(r.mu));
    if (r.limit !== undefined)
        tags.push('μs = ' + num(r.limit));
    if (r.g !== undefined)
        tags.push('g = ' + num(r.g) + ' m/s²');
    if (r.m !== undefined)
        tags.push('m = ' + num(r.m) + ' kg');
    if (r.speed !== undefined)
        tags.push('v₀ = ' + num(r.state === 'down' ? -r.speed : r.speed) + ' m/s');
    if (r.time !== undefined)
        tags.push('t = ' + num(r.time) + ' s');
    if (!tags.length)
        tags.push(zh ? '只看方向与条件' : 'Directions and conditions');
    return tags.join(' · ');
}
export function phase(f, zh) {
    const z = say(zh);
    if (f.stage === 'turn')
        return f.ramp.state === 'up' ? z('最高点', 'Highest point') : f.ramp.state === 'down' ? z('刚停下', 'Just stopped') : z('松手', 'Release');
    if (f.stage === 'unknown')
        return z('还缺静摩擦条件', 'Static friction unknown');
    if (f.stage === 'down' && f.ramp.state === 'up')
        return f.position === 0 && f.at === end ? z('滑回出发点', 'Back at launch') : z('回滑', 'Sliding back');
    return label(f.stage, zh);
}
export function speed(f, zh) {
    if (f.velocity !== undefined)
        return 'v = ' + num(f.velocity) + ' m/s';
    const z = say(zh);
    if (f.stage === 'unknown')
        return z('能停住吗？', 'Can it stay?');
    if (f.relative !== undefined && f.relative !== 0)
        return 'v ' + (Math.abs(f.relative) === 1 ? '= ' : '≈ ') +
            (Math.abs(f.relative) === 1 ? (f.relative < 0 ? '−' : '') : num(f.relative, 4)) + 'v₀';
    return f.stage === 'down' ? z('速度朝坡下', 'Velocity downhill') : z('速度朝坡上', 'Velocity uphill');
}
export function frictionTitle(f, zh) {
    const z = say(zh);
    if (f.stage === 'turn' || f.stage === 'unknown')
        return z('静止所需', 'Needed to hold');
    if (f.stage === 'rest')
        return z('静摩擦力', 'Static friction');
    return z('滑动摩擦力', 'Kinetic friction');
}
export function threshold(r, zh) {
    const z = say(zh);
    if (r.cap !== undefined) {
        const c = diff(r.cap, r.sin);
        const { need, cap } = holding(r);
        if (c === 0)
            return z(`需要 ${need}，恰好达到静摩擦上限。没有扰动时可以保持静止。`, `The required ${need} reaches the static limit exactly. Without a disturbance it can stay at rest.`);
        if (c > 0)
            return z(`只需 ${need} 就能平衡。${cap} 是静摩擦上限，实际用不到这么大。`, `Only ${need} is needed to balance. ${cap} is the static limit, not the actual force.`);
        return z(`要停住需要 ${need}，静摩擦最多给 ${cap}。静摩擦不够，接下来要按滑动摩擦算。`, `Holding needs ${need}, above the static limit of ${cap}. The block starts downhill.`);
    }
    if (!r.sin)
        return z('沿面重力分量为 0，无需静摩擦。', 'No force is needed to balance the downhill weight component.');
    const bound = num(r.tan, 7);
    if (r.block.returns === true)
        return z(`已知它会滑回，因此 μs < tan θ ≈ ${bound}。`, `It is known to slide back, so μs < tan θ ≈ ${bound}.`);
    if (r.block.returns === false)
        return z(`题中说它停住了，因此 μs ≥ tan θ ≈ ${bound}。`, `It is known to stay still, so μs ≥ tan θ ≈ ${bound}.`);
    if (r.decision === 'stay')
        return z(`这里 μk 已经不小于 tan θ ≈ ${bound}。按 μs ≥ μk，它能停住。`, `Here μk ≥ tan θ ≈ ${bound}. With μs ≥ μk, it holds.`);
    const accelerationIfSliding = r.down !== undefined && r.down < 0 ? z(`若开始下滑，a = ${acceleration(r, r.down)}。`, ` If sliding starts, a = ${acceleration(r, r.down)}.`) : '';
    const ifBack = r.down !== undefined && r.up !== undefined && r.state === 'up' && r.speed !== undefined && r.down < 0 ?
        z(`回到起点的速率将是 ${num(r.speed * Math.sqrt(r.down / r.up))} m/s。`, ` The return speed would be ${num(r.speed * Math.sqrt(r.down / r.up))} m/s.`) : '';
    return z(`还要看 μs。临界值是 tan θ ≈ ${bound}。达到它就能停住，低于它才下滑。`, `We need μs. It holds at or above tan θ ≈ ${bound}, and slides below it.`) + accelerationIfSliding + ifBack;
}
export function caption(f, zh) {
    const r = f.ramp, z = say(zh);
    if (f.stage === 'unknown' && r.time !== undefined)
        return say(zh)(`缺少 μs，不能确定 t = ${num(r.time)} s 时的位置和速度。`, `Without μs, position and velocity at t = ${num(r.time)} s remain unknown.`);
    if (f.stage === 'turn' || f.stage === 'unknown')
        return threshold(r, zh);
    if (f.stage === 'rest') {
        if (!r.sin)
            return z('沿坡没有拉着它走的力，静摩擦为 0。', 'There is no downhill pull, so static friction is zero.');
        return z(`重力沿坡向下。静摩擦向上，大小刚好是 ${force(r, r.sin)}，合力为 0。`, `Static friction acts uphill at ${force(r, r.sin)} and balances the downhill pull.`);
    }
    if (f.stage === 'up') {
        if (f.acceleration === 0)
            return z('水平且无摩擦，速度不变，没有最高点。', 'Level and frictionless. Speed is constant and there is no turning point.');
        if (f.friction === 0)
            return z('这里的滑动摩擦为 0。重力沿面分量让物体减速。', 'No kinetic friction. The downhill weight component slows the block.');
        if (!r.sin)
            return z('重力在水平面上没有切向分量。只有滑动摩擦使物体减速。', 'On a level surface only kinetic friction slows the block.');
        if (r.kinetic === undefined)
            return z('上滑时重力沿面分量朝坡下。若有滑动摩擦，它也朝坡下，大小还要看 μk。', 'Gravity pulls downhill. Any kinetic friction also acts downhill. Its magnitude needs μk.');
        return z('物体往坡上滑。重力沿面分量和滑动摩擦都朝坡下，所以速度越来越小。', 'The block moves uphill. Gravity along the slope and kinetic friction both point downhill, slowing it.');
    }
    if (r.kinetic === 0)
        return z('滑动摩擦为 0。重力在坡上的分量没有变向。', 'There is no kinetic friction. Gravity keeps its direction.');
    if (r.down === undefined)
        return z('回滑时如果有滑动摩擦，它就朝坡上。给出 μk 才能算出它有多大。', 'Any kinetic friction now acts uphill. Its magnitude needs μk.');
    if (r.down > 0)
        return z('物体往下滑，摩擦力朝坡上，而且大于沿面重力分量。这一段在减速。', 'Friction uphill exceeds the downhill pull. The descending block slows.');
    if (!r.down)
        return z('滑动摩擦恰好平衡沿面重力分量。正在滑动的物体保持原速。', 'Kinetic friction balances the downhill weight component. The sliding block keeps its speed.');
    return z('物体往下滑，滑动摩擦就朝上。沿面重力分量仍朝下，两者现在相减。', 'While moving down the slope, friction points up. Gravity still pulls down, so the magnitudes subtract.');
}
export function frictionReading(f, zh) {
    const need = f.stage === 'turn' || f.stage === 'unknown';
    const value = need ? f.ramp.sin : f.friction;
    if (value === undefined)
        return 'μk · N';
    return force(f.ramp, Math.abs(value)) + (value > 0 ? (zh ? ' 朝上' : ' uphill') : value < 0 ? (zh ? ' 朝下' : ' downhill') : '');
}
function prediction(f, zh, guess) {
    const r = f.ramp, z = say(zh);
    if (guess && f.turn !== undefined) {
        return { label: z('速度归零后', 'After stopping'), choices: [z('保持静止', 'Stay put'), z('沿坡下滑', 'Slide down'), z('还缺条件', 'Not enough data')],
            value: r.decision === 'stay' ? 0 : r.decision === 'slide' ? 1 : 2,
            prompt: z('速度为 0 的下一刻，它会怎样？', 'What happens just after the speed reaches zero?'), reason: threshold(r, zh) };
    }
    if (f.acceleration !== undefined)
        return { label: z('沿坡加速度', 'Acceleration uphill'), value: f.acceleration * (r.g ?? 1),
            unit: r.g === undefined ? 'g' : 'm/s²', reason: caption(f, zh) };
    return { label: z('临界静摩擦因数', 'Critical static coefficient'), value: r.tan, reason: threshold(r, zh) };
}
export function study(scene, zh) {
    const f = solve(scene), r = f.ramp, z = say(zh);
    const facts = [
        r.plane.id + ' · ' + geometry(r) + ' · ' + inputLine(r, zh),
        r.block.id + ' · ' + phase(f, zh) + ' · ' + speed(f, zh) + (f.t === undefined ? '' : ' · t = ' + num(f.t) + ' s') + (f.x === undefined ? '' : ' · x = ' + num(f.x) + ' m'),
        z('沿坡向上为正。', 'Uphill is positive. ') + (r.m === undefined ? z('以每千克受力表示。', 'Forces per kilogram. ') : '') +
            (r.g === undefined ? z('保留 g。', 'Keep g symbolic. ') : '') + z('只考虑重力、支持力和干摩擦，μs ≥ μk。', 'Weight, normal and dry friction only. μs ≥ μk.'),
        z('沿面重力分量 ', 'Downhill weight ') + force(r, r.sin) + z(' 朝下，支持力 ', ' downhill, normal ') + force(r, r.cos),
        frictionTitle(f, zh) + ' · ' + frictionReading(f, zh) + (r.cap === undefined ? '' : ' · ' + z('静摩擦上限 ', 'Static limit ') + force(r, r.cap)),
    ];
    if (f.acceleration !== undefined)
        facts.push('a = ' + acceleration(r, f.acceleration));
    if (f.turn !== undefined) {
        if (r.state !== 'rest' && f.stopTime !== undefined)
            facts.push(z('到零速 ', 'Time to rest ') + num(f.stopTime) + ' s · ' + z('路程 ', 'Path ') + num(f.stopDistance) + ' m');
        facts.push(threshold(r, zh));
    }
    if (r.up !== undefined && r.state === 'up')
        facts.push(z('上滑时 ', 'Uphill ') + acceleration(r, r.up));
    if (r.down !== undefined && (r.state === 'down' || r.decision !== 'stay'))
        facts.push(z('若下滑 ', 'If sliding down ') + acceleration(r, r.down));
    if (f.backTime !== undefined)
        facts.push(z('从最高点滑回用时 ', 'Time back from the top ') + num(f.backTime) + ' s · v = −' + num(f.backSpeed) + ' m/s');
    if (f.t === undefined && r.time !== undefined && f.stage === 'unknown')
        facts.push(z('缺 μs，指定时刻的位置和速度无法确定。', 'Need μs to determine state at that time.'));
    return { facts, end, caption: caption(f, zh), prediction: prediction(f, zh, !!scene.guess) };
}
//# sourceMappingURL=incline-report.js.map