import { letters, world } from './solid-space.js';
import { makeHole, makePlane, shaft, stack } from './solid-parse.js';
import { holeCue, moveCue, normalize, number, radius, Reading, regexp, sliceCue, viewCue } from './solid-words.js';
/** Only for checking a proposal before it leaves this engine. Actual revisions
 * and variable binding are owned by the shared board. */
export function resolved(scene) {
    const parts = scene.parts.map(p => {
        const q = { ...p };
        for (const [k, v] of Object.entries(p)) {
            if (typeof v !== 'string' || !v.startsWith('$'))
                continue;
            const knob = scene.vars?.find(f => f.name === v.slice(1));
            if (knob)
                q[k] = knob.value;
        }
        return q;
    });
    return { ...scene, parts };
}
export function preview(old, a) {
    const parts = old.parts.filter(p => !a.drop?.includes(p.id)).map(p => ({ ...p, ...a.set?.find(z => z.id === p.id) }));
    return resolved({ ...old, parts: [...parts, ...a.add ?? []], focus: a.focus, at: a.at ?? old.at, vars: a.vars ?? old.vars, guess: undefined });
}
function identify(r, bodies) {
    const s = r.raw;
    const explicit = bodies.find(b => regexp('(?:^|\\s|将|把|体|件)' + b.part.id.replace(/[.*+?^()|[\]\\]/g, '\\$&') + '(?![a-z])').test(s));
    if (explicit)
        return explicit;
    if (bodies.length === 1)
        return bodies[0];
    const list = bodies.filter(b => {
        const p = b.part;
        if (p.label && s.includes(String(p.label).toLowerCase()))
            return true;
        if (/(?:轴套|套筒|圆管|bushing|sleeve)/.test(s))
            return b.holes.length > 0;
        if (/(?:轴径|转轴|轴长|shaft)/.test(s))
            return !b.holes.length && p.kind === 'cylinder';
        if (/圆柱|cylinder/.test(s))
            return p.kind === 'cylinder';
        if (/正方体|立方体|cube\b/.test(s))
            return p.kind === 'cube';
        if (/长方体|底板|cuboid|plate\b/.test(s))
            return p.kind === 'box';
        if (/球|sphere/.test(s))
            return p.kind === 'sphere';
        if (/圆锥|cone/.test(s))
            return p.kind === 'cone';
        return false;
    });
    if (list.length === 1)
        return list[0];
    return r.reject('请点明要改哪个零件。', 'Name the part to change.');
}
export function nextId(old, stem) {
    let id = stem, n = 0;
    while (old.parts.some(p => p.id === id))
        id = stem + String(++n);
    return id;
}
export function change(q) {
    const old = q.previous;
    if (!old || old.domain !== 'solid')
        return;
    const w = world(resolved(old)), s = normalize(q.text), r = new Reading(s, q.zh);
    const a = { type: 'revise', target: old.id };
    const bodies = w.bodies, holes = bodies.flatMap(b => b.holes);
    const replace = (id, patch) => {
        a.set = [patch];
        a.focus = [id];
    };
    const attach = (p) => { a.add = [p]; a.focus = [p.id]; };
    if (r.unit && r.unit !== w.unit)
        r.reject('上次的长度单位不同，先把这次的数换成同一单位。', 'Use the same unit as the existing assembly.');
    if (/装回|合回|组装起来|复位|reassemble|reset\b/.test(s) && w.end) {
        a.at = 0;
    }
    else if (/取消剖|完整实体|去掉截面|合上切面|uncut|remove the (?:cut|slice)/.test(s) && w.plane) {
        a.drop = [w.plane.part.id];
        a.focus = [bodies[0].part.id];
        if (!old.parts.some(p => p.kind === 'move'))
            a.at = 0;
    }
    else if (viewCue.test(s) && !sliceCue.test(s) && !/\d/.test(s)) {
        const views = old.parts.find(p => p.kind === 'views');
        if (views)
            a.focus = [views.id];
        else
            attach({ kind: 'views', id: nextId(old, 'V') });
    }
    else if (/再钻|再开|加(?:个|一个)?(?:通孔|孔|盲孔)|add (?:a |another )?(?:bore|hole)|drill/.test(s) || holeCue.test(s) && !holes.length) {
        attach(makeHole(r, s, identify(r, bodies).part.id, nextId(old, 'H')));
    }
    else if (/(?:插入|加一根|换一根).{0,24}轴|(?:add|insert).{0,24}shaft/.test(s) && holes.length) {
        const owner = bodies.find(b => b.holes.length);
        attach(shaft(r, s, owner.part, nextId(old, 'B')));
    }
    else if (/叠|上面放|顶部加|再加|stack|on top|add (?:a )?(?:cube|cylinder|box|cone)/.test(s)) {
        attach(stack(r, s, bodies[bodies.length - 1].part.id, nextId(old, 'B')));
    }
    else if ((sliceCue.test(s) || /[xyz]\s*=/.test(s) || w.plane && /切到|切在|距球心|平面|切法|移动到|移到|move (?:it )?to/.test(s)) && !/孔径|孔深/.test(s)) {
        const oldCut = w.plane?.part;
        let plane = makePlane(r, s, bodies[0], oldCut?.id ?? nextId(old, 'S'), oldCut);
        if (oldCut?.axis !== undefined && plane.normal || oldCut?.normal && plane.axis !== undefined) {
            plane = { ...plane, id: nextId(old, 'S') };
            a.drop = [oldCut.id];
            attach(plane);
            if (!old.parts.some(p => p.kind === 'move'))
                a.at = 0;
        }
        else if (oldCut) {
            const update = { id: oldCut.id, pos: plane.pos };
            if (plane.normal)
                update.normal = plane.normal;
            if (plane.axis)
                update.axis = plane.axis;
            replace(oldCut.id, update);
            if (oldCut.from !== undefined)
                a.at = w.end;
        }
        else
            attach(plane);
    }
    else if (moveCue.test(s) || /向[上下左右前后]|沿\s*[xyz]|shift|translate|move /.test(s)) {
        const name = moveCue.test(s) && bodies.length === 2 ? bodies[1] : identify(r, bodies);
        const of = name.part.id;
        const previous = old.parts.find(p => p.kind === 'move' && p.of === of);
        const direction = s.match(/向([上下左右前后])|沿\s*([+-]?[xyz])|(?:move|shift|translate)\s*(?:it )?(left|right|up|down|back|forward)/i);
        const sign = /左|下|前|left|down|forward|-/.test(direction?.[0] ?? '') ? -1 : 1;
        const axis = direction?.[2]?.slice(-1) ?? (/左|右|left|right/.test(direction?.[0] ?? '') ? 'x' :
            /前|后|forward|back/.test(direction?.[0] ?? '') ? 'y' : direction ? 'z' : letters[name.a]);
        const d = r.require(r.get(s, '移动|移动到|拉开|移开|拆开|上移|平移|后移|右移|上下|向[上下左右前后]|by') ??
            (s.match(regexp(number)) ? r.keep(s.match(regexp(number))[0]) : undefined), '位移 / displacement');
        const id = previous?.id ?? nextId(old, 'M');
        const patch = { id, of, kind: 'move', dx: 0, dy: 0, dz: 0, ['d' + axis]: sign * d };
        if (previous) {
            const { kind: _kind, ...delta } = patch;
            replace(id, delta);
        }
        else
            attach(patch);
        a.at = 64;
    }
    else if (holeCue.test(s) || /内径|bore|inner diameter/.test(s)) {
        const h = holes.length === 1 ? holes[0] : holes.find(h => s.includes(h.part.id.toLowerCase()));
        if (!h)
            r.reject('请标明改哪个孔。', 'Name the bore to change.');
        const id = h.part.id, patch = { id }, rad = radius(r, s) ?? r.get(s, '内径|inner diameter');
        if (rad !== undefined)
            patch.r = /(?:内径|inner diameter)/.test(s) ? rad / 2 : rad;
        const d = r.get(s, '深度?|depth');
        if (d !== undefined)
            patch.depth = d;
        const shift = r.get(s, '偏心量?|偏移量?|偏移|offset');
        if (shift !== undefined)
            patch.u = shift;
        if (/改成通孔|改为通孔|贯穿|through hole/.test(s) && h.blind) {
            const prior = old.parts.find(x => x.id === id);
            const { depth: _depth, ...keep } = prior;
            a.drop = [id];
            attach({ ...keep, ...patch, id: nextId(old, 'H') });
        }
        else if (Object.keys(patch).length > 1)
            replace(id, patch);
        else
            return;
    }
    else {
        const b = identify(r, bodies), id = b.part.id, patch = { id }, rad = radius(r, s);
        if (rad !== undefined)
            patch.r = rad;
        const d = r.get(s, '外径|outer diameter');
        if (d !== undefined)
            patch.r = d / 2;
        const k = r.get(s, '棱长|边长|side length|edge');
        if (k !== undefined)
            patch.size = k;
        const h = r.get(s, '高度?|厚度?|height|thickness');
        if (h !== undefined)
            patch.h = h;
        const x = r.get(s, '(?<![棱边])长度?|length');
        if (x !== undefined)
            patch[b.r ? 'h' : 'w'] = x;
        const y = r.get(s, '宽度?|width|depth');
        if (y !== undefined)
            patch.d = y;
        const target = r.point(s);
        if (target)
            [patch.x, patch.y, patch.z] = target;
        if (Object.keys(patch).length === 1)
            return;
        replace(id, patch);
    }
    r.done();
    if (a.set && old.vars?.length) {
        const bindings = new Map();
        for (const patch of a.set) {
            const body = old.parts.find(p => p.id === patch.id);
            for (const [key, val] of Object.entries(patch)) {
                const source = body?.[key];
                if (typeof val !== 'number' || typeof source !== 'string' || !source.startsWith('$'))
                    continue;
                const name = source.slice(1), same = bindings.get(name);
                if (same !== undefined && same !== val)
                    r.reject('同一参数被指定了不同值。', 'A shared parameter cannot take two values.');
                bindings.set(name, val);
                delete patch[key];
            }
        }
        if (bindings.size) {
            a.vars = old.vars.map(v => { const value = bindings.get(v.name) ?? v.value; return { ...v, value, min: Math.min(v.min, value), max: Math.max(v.max, value) }; });
            a.set = a.set.filter(p => Object.keys(p).length > 1);
            if (!a.set.length)
                delete a.set;
        }
    }
    return a;
}
//# sourceMappingURL=solid-change.js.map