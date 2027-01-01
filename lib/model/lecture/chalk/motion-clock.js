/** A teaching clock can stop on a switch. Only clear, consecutive intervals
 * are inferred from speech. Other force windows can be given explicitly by id. */
import { clockOf, dot, fmt, mag, motionAt, n, pair, unit, vector } from './motion-calc.js';
export function timeReading(clock, b, m, zh) {
    const key = clock.read;
    const vx = key === 'vx', vy = key === 'vy', along = key === 'along';
    const label = vx ? (zh ? '水平速度' : 'Horizontal velocity') : vy ? (zh ? '竖直速度' : 'Vertical velocity') :
        along ? (zh ? '沿面速度' : 'Velocity along surface') : (zh ? '速率' : 'Speed');
    const v = m.velocity;
    const value = vx ? v.x : vy ? v.y : along ? dot(v, unit(n(b, 'slope'))) : mag(v);
    return { label, value, unit: 'm/s' };
}
const interval = /([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(ms|s)(?![a-z/²2])/gi;
const remove = /撤[去除下掉]|不再(?:施力|推|拉)|松手|停止(?:施力|推|拉)|去掉.{0,5}力|(?:force|push).{0,20}(?:remove|off)|remove the force|let go/i;
const sequence = /然后|接着|随后|之后|再(?:向|沿|施加|受到|改|用|给|拉|推)|改为|then\b/i;
export function schedule(s, parts) {
    const times = [...s.matchAll(interval)];
    const released = remove.test(s);
    if (!times.length)
        return released || /先.{1,20}再|随后|接着/.test(s) ? false : undefined;
    const seconds = times.map(m => Number(m[1]) * (m[2].toLowerCase() === 'ms' ? .001 : 1));
    if (seconds.some(n => n <= 0) || /变力|弹簧|周期性|来回|交替|重复施加|varying force/i.test(s))
        return false;
    const t = seconds[0];
    if (released) {
        if (parts.length !== 1 || times.length !== 2 || /再(?:施|推|拉)|重新|先静止|起初.{0,3}不受/.test(s))
            return false;
        const mid = s.slice(times[0].index + times[0][0].length, times[1].index);
        if (!remove.test(mid) || /撤.{0,5}(?:后|之后)\s*$/.test(mid))
            return false;
        const second = seconds[1];
        const duration = /再(?:过|观察|经过|运动|滑行|走)?|又(?:过|运动)|继续(?:观察|运动|滑行)?|another|more/i.test(mid) ? t + second : second;
        if (duration <= t || duration === second && /^\s*(?:后|之后|later)/i.test(s.slice(times[1].index + times[1][0].length)))
            return false;
        parts[0].end = t;
        return duration;
    }
    if (times.length === 1)
        return /先.{0,30}再(?:向|施力|推|拉)|随后|然后(?:向|施力|推|拉)/.test(s) ? false : t;
    if (times.length !== parts.length || parts.length > 6 || /同时|叠加|重叠|第\s*\d+\s*s|至|[~～]|throughout/i.test(s))
        return false;
    const slices = times.map((time, i) => s.slice(i ? times[i - 1].index + times[i - 1][0].length : 0, time.index));
    if (slices.some((p, i) => !/\d\s*N(?![A-Za-z/])/i.test(p) || i && !sequence.test(p)))
        return false;
    let elapsed = 0;
    for (const [i, force] of parts.entries()) {
        if (i)
            force.start = elapsed;
        elapsed += seconds[i];
        if (i < parts.length - 1)
            force.end = elapsed;
    }
    return elapsed;
}
export function playClock(s, body, parts, duration) {
    const clock = { kind: 'clock', id: 'time', duration };
    const ends = parts.flatMap(f => f.end === undefined ? [] : [n(f, 'end')]);
    if (ends.length) {
        // Exact frame numbers for decimal input where feasible. Integration itself
        // always uses the original times, even between two display frames.
        for (let count = 120; count <= 600; count++) {
            if (!ends.every(t => Math.abs(t / duration * count - Math.round(t / duration * count)) < 1e-11))
                continue;
            if (count !== 120)
                clock.steps = count;
            break;
        }
    }
    const track = ends.length || /随时间|速度.*(?:变化|图像|曲线)|速率.*(?:变化|曲线)|[vV]\s*[-–]\s*t|velocity.time|speed.time/.test(s);
    if (!track)
        return clock;
    if (/速率|速度大小|speed/i.test(s))
        clock.read = 'speed';
    else if (/水平速度|速度的?水平分量|v_?x\b/i.test(s))
        clock.read = 'vx';
    else if (/竖直速度|速度的?竖直分量|v_?y\b/i.test(s))
        clock.read = 'vy';
    else if (body.slope !== undefined)
        clock.read = 'along';
    else if (!body.vy && !body.g && parts.every(f => vector(f).y === 0))
        clock.read = 'vx';
    else if (!body.vx && parts.every(f => vector(f).x === 0))
        clock.read = 'vy';
    else
        clock.read = 'speed';
    return clock;
}
export function switches(scene, body, zh) {
    const clock = clockOf(scene);
    if (!clock)
        return [];
    const events = [...new Set(scene.parts.filter(p => p.kind === 'force' && p.end !== undefined).map(p => n(p, 'end')))];
    const moves = [];
    for (const t of events.sort((a, b) => a - b)) {
        const frame = n(clock, 'steps', 120) * t / n(clock, 'duration');
        if (t >= n(clock, 'duration') || Math.abs(Math.round(frame) - frame) > 1e-9)
            continue;
        const m = motionAt(scene, body, t, zh);
        const opposing = m.net.x * m.velocity.x + m.net.y * m.velocity.y < 0;
        const sentence = opposing && m.net.y === 0 && m.velocity.y === 0 ?
            zh ? '速度还向' + (m.velocity.x > 0 ? '右' : '左') + '，大小是 ' + fmt(mag(m.velocity)) + ' m/s。合力向' + (m.net.x > 0 ? '右' : '左') + '，物体先慢下来。' :
                'The object still moves ' + (m.velocity.x > 0 ? 'right' : 'left') + ' at ' + fmt(mag(m.velocity)) + ' m/s. The net force now slows it down.' :
            mag(m.net) === 0 ?
                zh ? '合力变成 0，加速度也变成 0。速度保持 ' + pair(m.velocity) + ' m/s。' :
                    'The net force is now zero. Velocity stays at ' + pair(m.velocity) + ' m/s.' :
                zh ? '合力变成 ' + pair(m.net) + ' N。速度仍是 ' + pair(m.velocity) + ' m/s，接下来按新的加速度变。' :
                    'The net force is now ' + pair(m.net) + ' N. Velocity is still ' + pair(m.velocity) + ' m/s and changes with the new acceleration.';
        moves.push({ say: fmt(t) + ' s' + (zh ? ' 时，' : ': ') + sentence, do: { type: 'revise', target: scene.id, focus: [body.id], at: Math.round(frame) } });
    }
    return moves;
}
//# sourceMappingURL=motion-clock.js.map