import { machine, perp, radial, deg } from './linkage-machine.js';
import { driver, idlerCue, markerCue, coaxCue, Words } from './linkage-words.js';
import { gearName, isTeeth } from './linkage-gears.js';
import { lengths, probe, railData } from './linkage-arms.js';
/** Validate the resolved effect of a proposal; the board owns history and
 * commits the original patch to the still-bound scene. */
export function resolve(scene) {
    if (!scene.vars?.length)
        return scene;
    const parts = scene.parts.map(p => {
        const n = { ...p };
        for (const [k, v] of Object.entries(p)) {
            const knob = typeof v === 'string' && v.startsWith('$') ? scene.vars?.find(x => x.name === v.slice(1)) : undefined;
            if (knob)
                n[k] = knob.value;
        }
        return n;
    });
    return { ...scene, parts };
}
export function preview(scene, a) {
    const parts = scene.parts.filter(p => !a.drop?.includes(p.id)).map(p => ({ ...p, ...a.set?.find(z => z.id === p.id) }));
    return resolve({ ...scene, parts: [...parts, ...a.add ?? []], at: a.at ?? scene.at, focus: a.focus, vars: a.vars ?? scene.vars, guess: undefined });
}
function preserveVars(old, a, w) {
    if (!old.vars || !a.set)
        return;
    const values = new Map();
    for (const p of a.set) {
        const source = old.parts.find(q => q.id === p.id);
        for (const [k, v] of Object.entries(p)) {
            const ref = source?.[k];
            if (typeof v !== 'number' || typeof ref !== 'string' || !ref.startsWith('$'))
                continue;
            const name = ref.slice(1);
            if (values.has(name) && values.get(name) !== v)
                w.fail('同一参数不能同时取不同的值。', 'A shared variable cannot take two values.');
            values.set(name, v);
            delete p[k];
        }
    }
    if (values.size) {
        a.vars = old.vars.map(k => {
            const v = values.get(k.name) ?? k.value;
            return { ...k, value: v, min: Math.min(v, k.min), max: Math.max(v, k.max) };
        });
        a.set = a.set.filter(p => Object.keys(p).length > 1);
        if (!a.set.length)
            delete a.set;
    }
}
function namedGears(m, s) {
    return m.gears.filter(g => {
        const key = g.id.replace(/[.*+?^()|[\]\\]/g, '\\$&');
        return new RegExp('(?:^|[^a-z])' + key + '(?![a-z])', 'i').test(s);
    });
}
function chooseGear(w, m) {
    const s = w.raw, list = m.gears, named = namedGears(m, s);
    if (named.length === 1)
        return named[0];
    const ord = s.match(/第\s*([一二三四五六七八九\d]+)|\bgear\s*(\d+)/i);
    if (ord) {
        const raw = ord[1] ?? ord[2], index = Number(raw) || '零一二三四五六七八九'.indexOf(raw);
        if (list[index - 1])
            return list[index - 1];
    }
    if (/主动|输入|input|driver/i.test(s))
        return list[0];
    if (/末轮|最后|输出|从动|output|driven|last/i.test(s))
        return list.at(-1);
    if ((idlerCue.test(s) || /中间/.test(s)) && list.length === 3)
        return list[1];
    if (list.length === 1)
        return list[0];
    return w.fail('请点明要改哪一个轮。', 'Name the gear to change.');
}
function rewire(g, id) {
    if (g.part.mesh !== undefined)
        return { id: g.id, mesh: id };
    if (g.part.coax !== undefined)
        return { id: g.id, coax: id };
    return { id: g.id, of: id };
}
export function insertIdler(m, follower, teeth) {
    const id = gearName(m.gears.length, new Set(m.byId.keys())), p = follower.parent;
    if (!p || follower.link !== 'mesh')
        throw Error('惰轮要插在啮合的两轮之间 / choose an external mesh');
    if (follower.part.x !== undefined || follower.part.y !== undefined)
        throw Error('从动轴位置固定，先确认新增轮轴的位置 / specify the new axle with fixed centres');
    const next = { id, kind: 'gear', of: p.id, link: 'mesh', teeth };
    if (follower.part.bearing !== undefined)
        next.bearing = follower.part.bearing;
    return { add: [next], set: [rewire(follower, id)], focus: [id] };
}
export function removeIdler(m, idler) {
    const p = idler.parent, next = m.gears.filter(x => x.parent === idler);
    const attached = m.links.some(n => n.kind === 'crank' && n.base === idler) || m.output === idler;
    if (!p || idler.link !== 'mesh' || next.length !== 1 || next[0].link !== 'mesh' || attached)
        throw Error('只能摘下前后各啮合一次、没有额外输出的惰轮 / select an unbranched idler');
    return { drop: [idler.id], set: [rewire(next[0], p.id)], focus: [next[0].id] };
}
export function change(q) {
    const old = q.previous;
    if (!old || old.domain !== 'linkage')
        return;
    const m = machine(resolve(old)), w = new Words(q.text, q.zh), s = w.raw;
    if (w.unit && w.unit !== m.length)
        w.fail('沿用原图的长度单位。', 'Use the existing length unit.');
    const action = { type: 'revise', target: old.id };
    const patches = new Map();
    function update(id, fields) {
        patches.set(id, { id, ...patches.get(id), ...fields });
        action.focus = [id];
    }
    const drive = driver(w);
    if (/反向|反转|反过来|reverse/i.test(s) && drive.rpm === undefined && drive.cw === undefined) {
        if (m.rpm !== undefined)
            drive.rpm = -m.rpm;
        else
            drive.cw = m.sweep > 0;
    }
    if (drive.cw !== undefined && m.rpm !== undefined && drive.rpm === undefined)
        drive.rpm = (drive.cw ? -1 : 1) * Math.abs(m.rpm);
    if (drive.rpm !== undefined && m.source.part.cw !== undefined)
        drive.cw = drive.rpm < 0;
    if (drive.rpm === 0) {
        drive.sweep = 0;
        action.at = 0;
    }
    else if (drive.rpm !== undefined && m.rpm === 0 && drive.sweep === undefined) {
        drive.sweep = 360;
        action.at = 0;
    }
    if (drive.start !== undefined)
        action.at = 0;
    if (drive.sweep !== undefined && action.at === undefined)
        action.at = drive.sweep ? 120 : 0;
    if (Object.keys(drive).length)
        update(m.source.id, { ...drive });
    if (m.gears.length) {
        const z = w.free.find(isTeeth);
        if (idlerCue.test(s) && /加|插|放|添|insert|add|put/i.test(s)) {
            const pair = namedGears(m, s);
            const f = m.gears.length === 2 ? m.gears[1] : pair.find(g => g.parent && pair.includes(g.parent));
            if (!f)
                w.fail('请说明在相邻哪两轮之间加惰轮。', 'Name the two adjacent gears.');
            const teeth = w.need(z ? w.take(z) : undefined, '惰轮齿数 / idler teeth');
            Object.assign(action, insertIdler(m, f, teeth));
        }
        else if (idlerCue.test(s) && /去掉|去除|拿掉|移除|删除|拆掉|remove|drop/i.test(s)) {
            Object.assign(action, removeIdler(m, chooseGear(w, m)));
        }
        else if (z) {
            update(chooseGear(w, m).id, { teeth: w.take(z) });
        }
        else if ((coaxCue.test(s) || /啮合|mesh/.test(s)) && /换|改|变|instead|now|change/.test(s)) {
            const pair = namedGears(m, s), g = pair.find(g => g.parent && pair.includes(g.parent));
            if (!g || !g.part.of)
                w.fail('请点明两个相邻的轮。', 'Name two adjacent gears.');
            update(g.id, { link: coaxCue.test(s) ? 'coax' : 'mesh' });
        }
        else if (/模数|module/i.test(s)) {
            const mod = w.need(w.read('模数|module'), '模数 / module');
            for (const g of m.gears)
                if (g.part.module !== undefined || !g.parent)
                    update(g.id, { module: mod });
        }
    }
    if (m.links.length) {
        const crank = m.links.find(n => n.kind === 'crank');
        const out = m.links.find(n => n.kind === 'joint' || n.kind === 'slider');
        const dims = lengths(w, out?.kind === 'joint');
        if (dims.radius !== undefined && crank)
            update(crank.id, { r: dims.radius });
        if (out) {
            if (dims.rod !== undefined)
                update(out.id, { [out.kind === 'joint' ? 'ra' : 'r']: dims.rod });
            if (out.kind === 'joint') {
                if (dims.rocker !== undefined)
                    update(out.id, { rb: dims.rocker });
                if (dims.ground !== undefined && out.b.kind === 'pivot')
                    update(out.b.id, { x: dims.ground });
            }
            else {
                const rail = railData(w);
                if (rail.angle !== undefined || rail.offset !== undefined) {
                    const angle = rail.angle ?? Math.atan2(out.u.y, out.u.x) / deg;
                    const offset = rail.offset ?? (Number(out.part.x ?? 0) * (-out.u.y) + Number(out.part.y ?? 0) * out.u.x);
                    const d = perp(radial(angle * deg));
                    update(out.id, { x: d.x * offset, y: d.y * offset, angle });
                }
            }
            if (/另一支|另一个交点|换个装法|换一种装法|切换分支|other branch|opposite branch|flip branch/i.test(s))
                update(out.id, { branch: -out.branch });
            if (markerCue.test(s) && !m.byId.has('P'))
                action.add = [probe(w, out.a.id, out.id)];
            const trace = old.parts.find(p => p.kind === 'trace');
            if (/(?:看|改|换|显示|改看).{0,5}(?:速度|位移|位置)|show (?:speed|position)/i.test(s) && out.kind === 'slider') {
                const value = /速度|speed/i.test(s) ? m.rpm === undefined ? 'rate' : 'speed' : 'position';
                if (trace)
                    update(trace.id, { value, of: out.id });
                else
                    action.add = [{ id: 'Y', kind: 'trace', of: out.id, value }];
            }
        }
    }
    if (patches.size)
        action.set = [...action.set ?? [], ...patches.values()];
    w.done();
    if (!action.set && !action.add && !action.drop)
        return;
    preserveVars(old, action, w);
    return action;
}
//# sourceMappingURL=linkage-change.js.map