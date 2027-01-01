import { clean, follow, input } from './incline-input.js';
import { end, fail, read, say, solve } from './incline-model.js';
export function resolve(s) {
    if (!s.vars?.length)
        return s;
    const values = new Map(s.vars.map(k => ['$' + k.name, k.value]));
    const parts = s.parts.map(p => {
        const next = { ...p };
        for (const [k, v] of Object.entries(p))
            if (typeof v === 'string' && values.has(v))
                next[k] = values.get(v);
        return next;
    });
    return { ...s, parts };
}
export function preview(scene, c) {
    const parts = scene.parts.filter(p => !c.drop?.includes(p.id)).map(p => ({ ...p, ...c.set?.find(t => t.id === p.id) }));
    const out = { ...scene, parts: parts.concat(c.add ?? []), vars: c.vars ?? scene.vars, focus: c.focus ?? scene.focus, at: c.at ?? scene.at };
    delete out.guess;
    return out;
}
const angleKeys = ['angle', 'sin', 'cos', 'tan'];
/** A change of angle replaces an old trig description atomically, so no stale sine
 * or cosine survives. A moved parameter is still linked to the same shared knob. */
export function update(scene, surface = {}, block = {}, at) {
    const patch = {};
    const assignments = new Map();
    const existing = read(resolve(scene));
    function set(id, props, angle) {
        const part = scene.parts.find(c => c.id === id);
        const target = { ...part };
        const change = { id };
        if (angle && angleKeys.some(k => props[k] !== undefined)) {
            for (const key of angleKeys)
                if (props[key] === undefined) {
                    if (typeof part[key] === 'string' && part[key].startsWith('$'))
                        fail('原三角比绑定了变量，请用同一个条件来改 / keep the same linked angle representation');
                    delete target[key];
                }
        }
        for (const [key, value] of Object.entries(props)) {
            if (['id', 'kind', 'on'].includes(key))
                continue;
            const original = part[key];
            if (original === value)
                continue;
            if (typeof original === 'string' && original.startsWith('$')) {
                const name = original.slice(1), knob = scene.vars?.find(k => k.name === name);
                if (typeof value !== 'number' || !knob || value < knob.min || value > knob.max)
                    return fail(`${original} 超出可调范围 / value outside variable range`);
                if (assignments.has(name) && assignments.get(name) !== value)
                    fail('同一变量不能取两个值 / conflicting changes');
                assignments.set(name, value);
            }
            else if (value === undefined)
                delete target[key];
            else
                target[key] = change[key] = value;
        }
        if (Object.keys(part).some(k => target[k] === undefined)) {
            ;
            (patch.drop ??= []).push(id);
            (patch.add ??= []).push(target);
        }
        else if (Object.keys(change).length > 1)
            (patch.set ??= []).push(change);
    }
    set(existing.plane.id, surface, true);
    set(existing.block.id, block, false);
    if (assignments.size)
        patch.vars = scene.vars.map((k) => ({ ...k, value: assignments.get(k.name) ?? k.value }));
    if (at !== undefined)
        patch.at = at;
    return patch;
}
export function atPhase(text, f, zh) {
    const z = say(zh);
    if (/上滑阶段|上滑时|上滑过程|上滑途中|刚上滑|sliding uphill/i.test(text) && f.ramp.state === 'up' &&
        !/下滑|回来|返回|什么时候|会不会|是否|能否/.test(text))
        return Math.floor((f.turn ?? end) / 2);
    if (/刚停|停下的?瞬间|零速|最高点|到顶|最高处|速度.{0,5}0|at the (?:top|highest|turning)/i.test(text) &&
        !/之后|以后|返回|下滑|滑回|停住|能否|会不会|是否/.test(text)) {
        if (f.turn === undefined)
            fail(z('当前观察区间里没有停下来的时刻。', 'No zero-speed event in this interval.'));
        return f.turn;
    }
    if (/刚开始|回到出发时|出发时|一开始|起始时|initially|at launch/i.test(text))
        return 0;
    if (/回滑|下滑阶段|下滑时|停下后|到顶后|之后|回来|返回|sliding down|slide back/i.test(text))
        return f.turn !== undefined && f.ramp.decision === 'slide' && !/回来|滑回起点|返回原|返回起点|出发点/.test(text) ?
            Math.round((end + f.turn) / 2) : end;
}
export function revision(q) {
    if (!q.previous || !follow(q))
        return;
    const raw = q.previous, s = clean(q.text), z = say(q.zh);
    const current = read(resolve(raw)), d = input(s);
    const p = {}, b = {};
    for (const [key, v] of Object.entries(d.plane))
        if (!['id', 'kind'].includes(key))
            p[key] = v;
    for (const [key, v] of Object.entries(d.block))
        if (!['id', 'kind', 'on', 'state', 'returns'].includes(key))
            b[key] = v;
    const relaunch = /释放|初速|起始|出发|开始|静止放|从静止|改为下滑|改成下滑|改为上滑|改成上滑|released?|launch|start|from rest|initial/i.test(s);
    if (b.speed === 0 || relaunch && d.block.state === 'rest') {
        b.state = 'rest';
        b.speed = 0;
    }
    else if (relaunch && d.block.state || b.speed !== undefined) {
        b.state = d.block.state ?? (Number(b.speed) < 0 ? 'down' : current.state === 'rest' ? 'up' : current.state);
        if (current.state === 'rest' && b.speed === undefined)
            b.speed = undefined;
    }
    const factor = /翻倍|加倍|double/i.test(s) ? 2 : /减半|halve/i.test(s) ? .5 : undefined;
    if (factor) {
        if (d.givens)
            fail(z('只给出新值或倍数。', 'Specify a new value or a multiplier.'));
        if (/质量|mass/i.test(s) && current.m !== undefined)
            b.m = current.m * factor;
        else if (/速度|初速|speed/i.test(s) && current.speed !== undefined)
            b.speed = current.speed * factor;
        else if (/静摩擦|μ\s*s|static/i.test(s) && current.limit !== undefined)
            p.static = current.limit * factor;
        else if (/动摩擦|μ\s*k|kinetic/i.test(s) && current.mu !== undefined)
            p.mu = current.mu * factor;
        else if (/角|angle|θ/i.test(s))
            p.angle = current.angle * factor;
        else if (/重力加速度|(?<![a-z])g(?![a-z])/i.test(s) && current.g !== undefined)
            p.g = current.g * factor;
        else
            fail(z('先说明哪一个已知量要变。', 'Specify one known quantity to scale.'));
    }
    if (d.matchFriction && p.mu === undefined && p.static === undefined) {
        if (current.mu === undefined)
            fail(z('缺少动摩擦因数。', 'Supply kinetic friction first.'));
        p.static = current.mu;
    }
    if (!d.matchFriction && /静摩擦|μ\s*s|static friction/i.test(s) && /刚好|临界|恰好|临界值|threshold|critical/i.test(s) && !d.givens)
        p.static = current.tan;
    if (/(?:只给|只知道|只有)(?:了|一个)?(?:动摩擦|滑动摩擦|μ\s*k)/i.test(s) && d.plane.static === undefined)
        p.static = undefined;
    if (/(?:去掉|拿掉|不给|不知|没有给|未给).{0,5}(?:静摩擦|μ\s*s)/i.test(s))
        p.static = undefined;
    if (/(?:去掉|取消|忽略).{0,2}摩擦/.test(s))
        p.static = p.mu = 0;
    if (/(?:取消|不限制|不指定)(?:观察)?时刻/.test(s))
        b.time = undefined;
    const changed = Object.keys(p).length + Object.keys(b).length > 0;
    if (changed && current.block.returns !== undefined &&
        (Object.keys(p).some(k => k !== 'g') || b.state !== undefined && b.state !== current.state))
        b.returns = undefined;
    const patch = update(raw, p, b);
    const next = preview(raw, patch), nextFrame = solve(resolve(next));
    const phase = atPhase(s, nextFrame, q.zh);
    if (!changed && /更陡|调陡|变缓|变陡|调缓|变大|变小|增大|减小/.test(s))
        fail(z('请给新值，或拖动蓝色圆点改变坡度。', 'Specify a value or drag the blue handle.'));
    if (!changed && phase === undefined && !/最高|停住|静摩擦|转向|变向|返回|速度为0|下滑|上滑|turning point|highest|friction|slid/i.test(s))
        fail(z('请写清要改的条件或要看的阶段。', 'Name the value or stage to change.'));
    patch.at = b.time !== undefined ? end : phase ?? end;
    patch.focus = [nextFrame.ramp.block.id, nextFrame.ramp.plane.id];
    const result = preview(raw, patch);
    return { action: { type: 'revise', target: raw.id, ...patch, compare: changed }, next: result, frame: solve(resolve(result)) };
}
//# sourceMappingURL=incline-revise.js.map