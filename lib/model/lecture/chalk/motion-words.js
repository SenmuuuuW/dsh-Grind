import { electricParts, electricChange, electricEdit } from './electric-input.js';
import { electricLesson } from './electric-study.js';
import { playClock, schedule, switches } from './motion-clock.js';
import { coulomb, fmt, mag, motionAt, n, pair, probeAt, trace, vector, where } from './motion-calc.js';
const axes = /(?:受力|自由体|合力|分力|力的(?:合成|分解|叠加)|共点力|拉力|推力|斜面|粗糙水平面|(?:光滑|无摩擦).{0,3}水平(?:面|地面|桌面).{0,32}(?:推|拉|滑|力)|受.{0,9}力|牛顿第二定律|\b(?:free.body|force diagram|net force|resultant|inclined plane|Newton's second law|forces? on)\b)/i;
const optics = /(?:折射率|斯涅尔|入射角|光的折射|(?:玻璃砖|平行平板|平行玻璃板).{0,26}(?:斜射|斜着|光线|偏移|入射)|(?:为什么|怎么|发生|光的?|介质|讲解|有|^)折射(?!出|率|角)|全反射|光路|折射定律|介质分界|光线.{0,6}射|snell|total internal reflection|refraction|angle of incidence|refractive ind)/i;
const fields = /(?:点电荷|(?:电荷|\d\s*[pnμu]?C\b).{0,100}(?:电场|场强)|(?:电场|场强).{0,100}(?:电荷|\d\s*[pnμu]?C\b)|场强叠加|电场强度|合电场|洛伦兹力|洛仑兹力|电场叠加|point charges?|electric field|lorentz force)/i;
const change = /(?:改(?:为|成|到|变)|换|去掉|撤(?:去|掉)|调|增加|再加|移(?:到|动)|不再|remove|move|replace|change|instead|increase|add)/i;
const diversion = /(?:折射出|工作压力|心理压力|消费力|影响力|作用力与反作用力|场效应|场景|数据库|听写|单词|reaction pair|figuratively|influence)/i;
const decimal = String.raw `[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
const rx = (source, flags = 'i') => new RegExp(source.replaceAll('NUM', '(' + decimal + ')'), flags);
const read = (s, pattern) => { const a = rx(pattern).exec(s); return a ? Number(a[1]) : undefined; };
const clean = (v) => v.replace(/([0-9.])\s*克(?!服)/g, '$1 g').normalize('NFKC').replace(/[–−]/g, '-').replace(/[，；]/g, ',').replace(/千克|公斤/g, 'kg')
    .replace(/米每秒/g, 'm/s').replace(/(\d)\s*千牛(?:顿)?/g, '$1 kN')
    .replace(rx('NUM\\s*(?:kN|KN)(?![A-Za-z])', 'g'), (_, x) => String(Number(x) * 1000) + ' N').replace(/秒钟?|seconds?|secs?/gi, 's').replace(/牛顿(?!第)|牛(?!顿)|newtons?/gi, 'N');
const numbers = (v) => [...v.matchAll(new RegExp(decimal, 'g'))].map(m => Number(m[0]));
const actual = /(?:\d\s*(?:kg|g\b|N\b|N\s*[的向]|秒|s\b|米|[npμu]?C\b|[安电牛伏]|°|度|m\b|T\b)|[=:]\s*[+−-]?\d|\(\s*[+−-]?\d|已知|题给|given\b)/i;
function subject(s) {
    if (fields.test(s))
        return 'probe';
    if (optics.test(s))
        return 'ray';
    if (axes.test(s) || /(?:向[上下左右东西南北]|left|right).{0,8}\d+\s*N|\d+\s*N(?![a-z]).{0,9}(?:向[上下左右东西南北]|left|right)/i.test(s))
        return 'body';
    return;
}
export function score(q) {
    const s = clean(q.text);
    if (diversion.test(s))
        return 0;
    if (electricEdit(q.text, q.previous) || subject(s) === 'probe' && electricParts(q.text))
        return 5;
    if (q.previous?.domain === 'motion' && change.test(s) && /力|电荷|角|速度|时间|\bN\b|[nμ]C|F\d|F[xy]|mass|force|angle|charge/i.test(s))
        return 5;
    const kind = subject(s);
    if (kind)
        return actual.test(s) || /叠加|共点力|合力|受力分析|平行介质|分层|折射定律|net force|refraction|free.body/i.test(s) ? 4 : 2;
    return subject(q.context) && actual.test(s) && /受|光|介质|电荷|合力|拉|推|力|charge|force|angle/.test(s) ? 2 : 0;
}
const directions = { '右': 0, '东': 0, '左': 180, '西': 180, '上': 90, '北': 90, '下': -90, '南': -90, right: 0, east: 0, left: 180, west: 180, up: 90, north: 90, down: -90, south: -90 };
function direction(s) {
    s = s.replace(/(?:坡|斜|平|桌|地|水)面[上下]|(?:物体|小球|箱子|木块)上/g, '');
    if (/(?:正?左|正?右)[上下]|[东西]偏[南北]/.test(s) && !/\d\s*(?:°|度)/.test(s))
        return;
    const match = s.match(/(?:水平|竖直|垂直)?(?:向|往|朝)?([右左上下东西南北])(?!(?:面|次|课|午|个|一|限|的?端))|\b(right|left|east|west|north|south|up|down)(?:ward)?s?\b/i);
    const angle = read(s, 'NUM\\s*(?:°|度|degrees?)');
    const word = (match?.[1] ?? match?.[2] ?? '').toLowerCase();
    const cardinal = directions[word];
    if (angle === undefined)
        return cardinal;
    if (/左下|西偏南/.test(s))
        return 180 + angle;
    if (/左上|西偏北/.test(s))
        return 180 - angle;
    if (/右下|东偏南|水平.{0,3}下方|below (?:the )?(?:horizontal|positive)/.test(s))
        return -angle;
    return /竖直|垂直于|normal to/i.test(s) ? undefined : angle;
}
const onlyForces = (s) => s.replace(rx('(?:g\\s*[=:为取]?\\s*)?NUM\\s*N\\s*/\\s*kg', 'gi'), '');
// In the usual 1-D smooth-track problem, horizontal motion needs no
// numerical g. Draw only the horizontal projection and label the convention.
function horizontalOnly(s) {
    return /水平(?:面|地面|桌面)/.test(s) && /光滑|无摩擦|忽略摩擦|不计摩擦/.test(s) &&
        /静止|初速(?:度)?为?零|v0\s*=\s*0/.test(s) && /推|拉|牵引/.test(s) &&
        !/平面外|斜|向[上下]|竖直|垂直|偏|角|度角|°|重力|支持力|摩擦力|压力|弹簧|分力|受力分析|受力图|摩擦因数|摩擦系数|μ|斜坡/.test(s);
}
function forces(s) {
    const cleaned = onlyForces(s), out = [];
    const pairs = [...cleaned.matchAll(rx('(?:F([0-9]+)?\\s*(?:=|为|:)?\\s*)?[（(]\\s*NUM\\s*[,，]\\s*NUM\\s*[）)]\\s*N(?![a-z])', 'g'))];
    if (pairs.length)
        return pairs.map((m, i) => ({ kind: 'force', id: 'F' + (m[1] ?? i + 1), on: 'A', fx: Number(m[2]), fy: Number(m[3]) }));
    const ns = [...cleaned.matchAll(rx('NUM\\s*N(?![a-z/])', 'gi'))];
    // Only a relative angle is specified. Choose the first force as the positive x axis.
    const between = read(cleaned, '(?:夹角|angle between (?:the )?(?:two )?forces)\\s*(?:为|是|=|is)?\\s*NUM\\s*(?:°|度|degrees?)');
    if (ns.length === 2 && between !== undefined) {
        if (between < 0 || between > 180 || /向[左右上下东南西北]|斜面|水平面|[a-z]ward/i.test(cleaned))
            return [];
        return ns.map((m, i) => ({ kind: 'force', id: 'F' + (i + 1), on: 'A', angle: between * i, value: Number(m[1]) }));
    }
    const segments = cleaned.split(/[,、;。]|以及|\band\b/).map(v => v.trim());
    for (const [i, m] of ns.entries()) {
        const start = m.index, end = start + m[0].length;
        const before = cleaned.slice(i ? ns[i - 1].index + ns[i - 1][0].length : 0, start);
        const after = cleaned.slice(end, ns[i + 1]?.index ?? cleaned.length);
        const from = before.split(/[,、;。]|和|以及|\band\b/).at(-1) ?? '';
        const to = after.split(/[,、;。]|和|以及|\band\b/)[0] ?? '';
        let clause = from + ' ' + to;
        const onSlope = /(?:斜面|incline)/i.test(cleaned);
        if (onSlope) {
            const pitch = read(cleaned, 'NUM\\s*(?:°|度|degrees?)');
            if (pitch === undefined)
                return [];
            const along = clause.match(/(?:沿|顺)(?:着)?斜面(?:向|往|朝)([上下])/);
            if (along)
                clause = String(pitch + (along[1] === '下' ? 180 : 0)) + '°';
            else if (/(?:斜面|倾角|坡度)/.test(clause))
                clause = clause.replace(rx('NUM\\s*(?:°|度|degrees?)'), '');
        }
        if (/重力|支持力|静摩擦力|friction|normal force|weight/i.test(clause) && /水平面|斜面|\bg\s*(?:=|取)|incline|surface/i.test(s))
            return [];
        let angle = direction(clause);
        if (angle === undefined && ns.length === 1)
            angle = direction(segments.filter(v => !/(?:斜面|倾角|质量|初速)/.test(v)).join(' '));
        if (angle === undefined && /分别|respectively/i.test(cleaned)) {
            const list = [...cleaned.matchAll(/(?:向|往|朝)([左右上下东西南北])/g)];
            if (list.length === ns.length)
                angle = directions[list[i][1]];
        }
        if (angle === undefined && ns.length === 2 && /互相垂直|相互垂直|垂直的两|perpendicular/i.test(s))
            angle = 90 * i;
        if (angle === undefined && ns.length === 1 && horizontalOnly(s))
            angle = 0;
        if (angle === undefined)
            return [];
        const label = from.match(/(?:^|\s)(F\d+)\s*(?:为|=|:)?/i)?.[1];
        out.push({ kind: 'force', id: label ?? 'F' + (i + 1), on: 'A', angle, value: Number(m[1]) });
    }
    return out;
}
function massInKg(s) {
    const kg = read(s, 'NUM\\s*kg\\b');
    if (kg !== undefined)
        return kg;
    const grams = read(s, 'NUM\\s*g\\b(?!\\s*[=取为])');
    return grams === undefined ? undefined : grams / 1000;
}
function mechanics(s, example) {
    if (example) {
        const body = { kind: 'body', id: 'A', m: 2 };
        if (/斜面|inclined/.test(s))
            return [{ ...body, g: 9.8, slope: 28, mu: 0.2, speed: 1.5 }, { kind: 'clock', id: 'time', duration: 2.5 }];
        const perpendicular = /垂直|perpendicular/i.test(s);
        const pull = [{ kind: 'force', id: 'F1', on: 'A', value: 4, angle: 0 }, { kind: 'force', id: 'F2', on: 'A', value: 3, angle: perpendicular ? 90 : 120 }];
        return [body, ...pull, ...(/运动|第二定律|acceleration|motion/.test(s) ? [{ kind: 'clock', id: 'time', duration: 1.5 }] : [])];
    }
    const parts = forces(s);
    const body = { id: 'A', kind: 'body' };
    const mass = massInKg(s);
    if (mass !== undefined)
        body.m = mass;
    if (/小球|钢球|木球|铅球|ball\b/i.test(s))
        body.shape = 'ball';
    const g = read(s, '(?:重力加速度|\\bg)\\s*[=:取为]?\\s*NUM');
    const surface = /水平(?:面|桌面|地面)|斜面|incline|horizontal surface/i.test(s);
    if (surface) {
        const slope = /斜面|incline/i.test(s) ? read(s, 'NUM\\s*(?:°|度|degrees?)') : 0;
        if (slope === undefined || !mass || g === undefined && !(slope === 0 && horizontalOnly(s)))
            return;
        body.slope = slope;
        const mu = read(s, '(?:动摩擦因数|动摩擦系数|摩擦因数|摩擦系数|μ[kK]?|mu[kK]?|friction coefficient)\\s*[取为=:是]?\\s*NUM');
        if (mu !== undefined)
            body.mu = mu;
        if (mu === undefined && !/光滑|忽略摩擦|不计摩擦|无摩擦|frictionless/i.test(s))
            return;
        const st = read(s, '(?:静摩擦因数|静摩擦系数|μs)\\s*[取为=:是]?\\s*NUM');
        if (st !== undefined)
            body.static = st;
    }
    if (g !== undefined)
        body.g = g;
    if (!parts.length && (g === undefined || /\d\s*N(?!\s*\/kg)/i.test(s)))
        return;
    if (!parts.length && !surface && !/自由落体|只受重力|free fall/i.test(s))
        return;
    const duration = schedule(s, parts);
    if (duration === false)
        return;
    if (duration !== undefined) {
        if (!mass)
            return;
        let speed = read(s, 'NUM\\s*m/s(?![²2])');
        if (speed === undefined && !/静止|from rest|初速(?:度)?为?零|v0\s*=\s*0/.test(s))
            return;
        speed ??= 0;
        if (surface)
            body.speed = (/沿斜面向下|向左运动|向下滑/.test(s) ? -1 : 1) * speed;
        else if (speed !== 0) {
            const a = direction(s.match(/(?:向|往|朝)[左右上下].{0,6}速度/)?.[0] ?? '');
            if (a === undefined)
                return;
            body.vx = speed * Math.cos(a * Math.PI / 180);
            body.vy = speed * Math.sin(a * Math.PI / 180);
        }
        return [body, ...parts, playClock(s, body, parts, duration)];
    }
    return [body, ...parts];
}
const position = rx('(?:\\(|（)\\s*NUM\\s*[,，]\\s*NUM\\s*[）)]\\s*(cm|m)?', 'gi');
function field(s, example) {
    if (example) {
        if (/洛[仑伦]兹|lorentz/i.test(s))
            return [{ id: 'B', kind: 'uniform', bz: 0.5 }, { id: 'P', kind: 'probe', x: 0, y: 0, q: -3, vx: 4, vy: 0 }];
        return [{ id: 'A', kind: 'charge', x: -1, y: 0, q: 2 }, { id: 'B', kind: 'charge', x: 1, y: 0, q: /同号|两正|like charges/i.test(s) ? 2 : -2 }, { id: 'P', kind: 'probe', x: 0, y: 0.75 }];
    }
    return electricParts(s);
}
function layers(s, example) {
    const tir = /全反射|total internal/i.test(s);
    let angle = read(s, '(?:入射角|法线夹角|angle of incidence)\\s*(?:为|取|=|是|of|is)?\\s*NUM')
        ?? read(s, 'NUM\\s*(?:°|度|degrees?)');
    const media = [...s.matchAll(rx('(?:折射率|\\bn[_₀-₉\\d]*|refractive index)\\s*[为取是:=]?\\s*NUM', 'gi'))].map(m => Number(m[1]));
    if (!media.length) {
        const list = s.match(/(?:折射率|indices)(?:分别|依次|are)?\s*[为取是:=]?\s*((?:\d+\.?\d*\s*(?:[,、和与→至]|and)\s*)+\d+\.?\d*)/i);
        if (list)
            media.push(...numbers(list[1]));
    }
    if (media.length === 1) {
        const intro = s.match(/(?:折射率|indices)(?:分别|依次)?[为取:是]?\s*((?:\d+\.?\d*\s*[,、和与→至]\s*)+\d+\.?\d*)/);
        if (intro)
            media.splice(0, 1, ...numbers(intro[1]));
        else if (/空气|air/i.test(s)) {
            if (/从空气|由空气|从真空|from air|空气(?:中|侧)?射入/i.test(s))
                media.unshift(1);
            else if (/射(?:向|入)空气|进入空气|到空气|into air/i.test(s))
                media.push(1);
        }
    }
    if (!media.length && example)
        media.push(...(tir ? [1.5, 1] : /玻璃砖|平行平板|平行玻璃板/.test(s) ? [1, 1.5, 1] : [1, 1.51, 1.33]));
    if (angle === undefined && example)
        angle = tir ? 49 : 42;
    if (angle === undefined || media.length < 2 || /界面夹角|与(?:水平面|界面|表面)成|与界面(?:的)?夹角|表面夹角|prism|棱镜|渐变|厚度|厚为|厚\d/.test(s))
        return;
    return [{ kind: 'ray', id: 'L', n: media[0], angle }, ...media.slice(1).map((index, i) => ({ kind: 'layer', id: 'M' + (i + 1), n: index }))];
}
function update(q, s, prev) {
    const patch = { type: 'revise', target: prev.id, compare: true };
    const named = prev.parts.find(p => s.includes(p.id) && p.id.length > 1);
    const ray = prev.parts.find(p => p.kind === 'ray');
    if (ray) {
        const angle = read(s, 'NUM\\s*(?:°|度|degrees?)');
        if (angle !== undefined)
            return { ...patch, set: [{ id: ray.id, angle }], focus: [ray.id] };
        const index = read(s, '(?:改成|改为|变为|=|to)\\s*NUM');
        const layer = named?.kind === 'layer' ? named : prev.parts.filter(p => p.kind === 'layer').length === 1 ? prev.parts.find(p => p.kind === 'layer') : undefined;
        if (layer && index !== undefined && /折射率|index/i.test(s))
            return { ...patch, set: [{ id: layer.id, n: index }], focus: [layer.id] };
        return;
    }
    const probe = prev.parts.find(p => p.kind === 'probe');
    if (probe) {
        const point = [...s.matchAll(position)][0];
        if (!point)
            return;
        const target = named?.kind === 'charge' ? named : probe;
        if (target === probe && /电荷|charge/i.test(s) && !/测点|探针/.test(s))
            return;
        const ratio = point[3] === 'cm' ? 0.01 : 1;
        return { ...patch, set: [{ id: target.id, x: Number(point[1]) * ratio, y: Number(point[2]) * ratio }], focus: [target.id] };
    }
    const b = prev.parts.find(p => p.kind === 'body');
    if (!b)
        return;
    const applied = prev.parts.filter(p => p.kind === 'force' && p.on === b.id);
    const along = direction(s);
    const oriented = along === undefined ? [] : applied.filter(p => n(p, 'angle', -1000) === along);
    const target = named?.kind === 'force' ? named : oriented.length === 1 ? oriented[0] : applied.length === 1 ? applied[0] : undefined;
    if (/撤|去掉|移除|取消|remove|drop|delete/i.test(s) && target)
        return { ...patch, drop: [target.id], focus: [b.id] };
    const mass = massInKg(s);
    if (mass !== undefined)
        return { ...patch, set: [{ id: b.id, m: mass }], focus: [b.id] };
    const force = read(s, 'NUM\\s*N(?![a-z/])');
    if (/再加|添加|多一|另加|add/i.test(s) && force !== undefined && along !== undefined) {
        let i = 1;
        while (prev.parts.some(p => p.id === 'F' + i))
            i++;
        return { ...patch, add: [{ kind: 'force', id: 'F' + i, on: b.id, value: force, angle: along }], focus: ['F' + i] };
    }
    if (target && target.value !== undefined && (force !== undefined || along !== undefined)) {
        const next = { id: target.id };
        if (force !== undefined)
            next.value = force;
        if (along !== undefined)
            next.angle = along;
        return { ...patch, set: [next], focus: [target.id] };
    }
    return;
}
function exampleParts(kind, s, example) {
    return kind === 'ray' ? layers(s, example) : kind === 'probe' ? field(s, example) : mechanics(s, example);
}
export function plan(q) {
    const s = clean(q.text), zh = q.zh;
    const prev = q.previous;
    if (electricEdit(q.text, prev) && prev) {
        const op = electricChange(q.text, prev);
        return op ? { steps: [{ say: zh ? '改动这个条件，再看同一测点上各支电场怎样相加。' : 'Compare the fields at the probe after that change.', do: op }] } :
            { steps: [], why: zh ? '请给出电荷编号或测点名称，以及新坐标或电荷量。' : 'Specify the source or probe and the new position or charge.' };
    }
    if (change.test(s) && prev?.domain === 'motion') {
        const op = update(q, s, prev);
        return op ? { steps: [{ say: zh ? '只改你说的这个条件。把原题留在旁边，看哪条方向或读数跟着变了。' : 'Change just this condition and compare with the same drawing.', do: op }] } :
            { steps: [], why: zh ? '要改哪一个物体、力或介质？' : 'Which body, force or layer should change?' };
    }
    const kind = subject(s) ?? subject(q.context);
    if (!kind || diversion.test(s))
        return;
    const concrete = actual.test(s) || kind === 'probe' && /\d|原点|origin/i.test(s) || /(?:折射率|折射指数|indices|n\d+)\s*(?:分别|依次|为|=|:|是|\s)*[.\d]/i.test(s) || /(?:给出|已知|下图|如图|压力为|向[上下左右]|两侧介质|带电量|水平力)/.test(s);
    if (!concrete && actual.test(clean(q.context)))
        return;
    const example = !concrete;
    const parts = exampleParts(kind, kind === 'probe' ? q.text : s, example);
    const why = kind === 'body' ? (zh ? '需要力的方向、大小和明确的接触条件。' : 'The directions, magnitudes and surface conditions are needed.') :
        kind === 'ray' ? (zh ? '需要各层折射率、先后顺序和相对法线的入射角。' : 'Give indices, layer order and the angle to the normal.') :
            zh ? '需要源电荷、位置和测点坐标，电荷用 nC，坐标用 m。' : 'Specify source charges and probe coordinates with units.';
    if (!parts)
        return { steps: [], why };
    const title = kind === 'body' ? (zh ? '受力与运动' : 'Forces and motion') : kind === 'probe' ? (zh ? '场的叠加' : 'Field superposition') : (zh ? '逐层折射' : 'Refraction at parallel boundaries');
    const scene = { type: 'chalk', domain: 'motion', id: q.id, title, parts, example };
    if (kind === 'body' && horizontalOnly(s) && parts[0]?.g === undefined)
        scene.title = zh ? '只看水平运动 · 右为正' : 'Horizontal motion · right is positive';
    const intro = example ? (zh ? '举个例子，' : 'For example, ') : '';
    if (kind === 'ray') {
        scene.at = 0;
        const legs = trace(scene);
        const steps = [{ say: intro + (zh ? '入射角从虚线法线量起。' : 'Measure the incident angle from the dashed normal.'), do: scene }];
        for (const [k, beam] of legs.slice(1, 5).entries()) {
            const text = beam.mode === 'reflect' ? (zh ? '折射角的正弦值超出范围，发生全反射。' : 'The required sine exceeds one in magnitude. The ray reflects.') :
                zh ? '到这条界面，光线与法线的夹角变成 ' + fmt(Math.abs(beam.angle)) + '°。' : 'At this boundary the new angle to the normal is ' + fmt(Math.abs(beam.angle)) + '°.';
            steps.push({ say: text, do: { type: 'revise', target: q.id, at: k + 1, focus: [beam.id] } });
        }
        return { steps };
    }
    const box = parts.find(p => p.kind === 'body' || p.kind === 'probe');
    // Existing coordinate-pair lessons start with an immediately measurable 2D field.
    if (kind === 'probe' && !example && !s.match(position))
        return electricLesson(scene, box, zh);
    const time = parts.find(p => p.kind === 'clock');
    if (time?.read)
        scene.track = true;
    const vectors = parts.filter(p => p.kind === 'force' || p.kind === 'charge');
    const focus = vectors[0]?.id ?? box.id;
    const motion = kind === 'body';
    let explain = '', reason = '';
    if (motion) {
        const start = motionAt(scene, box, 0, zh);
        const end = motionAt(scene, box, time ? n(time, 'duration') : 0, zh);
        const f = start.forces[0];
        const project = box.slope === 0 && box.g === undefined;
        const initial = f && start.forces.length === 1 ?
            (zh ? (project ? '起初的水平力，方向看箭头，大小是 ' : '起初只有这支力，方向看箭头，大小是 ') + fmt(mag(f)) + ' N。' : 'Initially, the force has magnitude ' + fmt(mag(f)) + ' N.') :
            (zh ? '把作用在同一物体上的力分别投到 x、y 轴。' : 'Resolve the forces along x and y.');
        const a = box.m === undefined ? '' : zh ? '质量 ' + fmt(n(box, 'm')) + ' kg，起初的加速度是 ' + pair(start.acceleration) + ' m/s²。' :
            'With ' + fmt(n(box, 'm')) + ' kg the initial acceleration is ' + pair(start.acceleration) + ' m/s².';
        explain = (project ? (zh ? '只算水平方向，重力和支持力在竖直方向抵消。' : 'Weight and support balance vertically. ') : '') + initial + (time ? a : '');
        reason = time ? (zh ? '过了 ' + fmt(end.t) + ' s，速度从 ' + pair(start.velocity) + ' 变成 ' + pair(end.velocity) + ' m/s，速率为 ' + fmt(mag(end.velocity)) + ' m/s。' :
            'After ' + fmt(end.t) + ' s the velocity goes from ' + pair(start.velocity) + ' to ' + pair(end.velocity) + ' m/s. Speed: ' + fmt(mag(end.velocity)) + ' m/s.') :
            (zh ? '把带正负号的分量分别相加，合力是 ' + pair(start.net) + ' N，大小为 ' + fmt(mag(start.net)) + ' N。' :
                'Sum signed components to get ' + pair(start.net) + ' N, magnitude ' + fmt(mag(start.net)) + ' N.') + a;
    }
    else {
        const field = probeAt(scene, box);
        explain = field.B && box.q !== undefined ? (zh ? '先按正电荷判断速度和磁场叉乘的方向，负电荷受力反过来。' : 'Use the direction of v × B, reversing it for negative charge.') :
            (zh ? '把测点固定在 ' + pair(field.position) + ' m，逐个看这里的场强分量。' : 'Keep the probe at ' + pair(field.position) + ' m and read the contributions.');
        reason = box.q === undefined ? (zh ? '沿 x、y 方向分别相加，合场强为 ' + pair(field.E) + ' N/C，大小为 ' + fmt(mag(field.E)) + ' N/C。' :
            'Add components at the probe. E = ' + pair(field.E) + ' N/C, magnitude ' + fmt(mag(field.E)) + ' N/C.') :
            (zh ? '电力 ' + pair(field.electric) + ' nN 和磁力 ' + pair(field.magnetic) + ' nN 相加，得到 ' + pair(field.total) + ' nN。' :
                'Add electric ' + pair(field.electric) + ' nN and magnetic ' + pair(field.magnetic) + ' nN to get ' + pair(field.total) + ' nN.');
    }
    return { steps: [
            { say: intro + explain, do: { ...scene, focus: [focus], ...(time ? { at: 0 } : {}) } },
            ...switches(scene, box, zh),
            { say: reason, do: { type: 'revise', target: q.id, focus: [box.id], ...(time ? { at: n(time, 'steps', 120) } : {}) } },
        ] };
}
export function conflict(q, actualScene) {
    const text = clean(q.text);
    if ((!actual.test(text) && subject(text) !== 'probe') || q.previous && change.test(text))
        return;
    const kind = subject(text);
    if (!kind)
        return;
    const expected = exampleParts(kind, kind === 'probe' ? q.text : text, false);
    if (!expected)
        return;
    const why = q.zh ? '画面中的物体、方向或数值和原题不一致。' : 'Check the object, direction and given numbers.';
    if (kind !== where(actualScene))
        return why;
    const close = (a, b) => Math.abs(a - b) <= Math.max(1e-13, 1e-9 * Math.max(Math.abs(a), Math.abs(b)));
    const used = new Set();
    for (const p of actualScene.parts) {
        const same = expected.filter(t => t.kind === p.kind && !used.has(t.id));
        if (!same.length) {
            if (kind === 'probe')
                return why;
            continue;
        }
        if (kind === 'probe' && p.kind === 'probe' && coulomb(p) !== coulomb(same[0]))
            return q.zh ? '请照题目保留库仑常数 k 的原值和单位。' : 'Keep the stated Coulomb constant in SI units.';
        const hit = same.find(e => {
            if (e.kind === 'force') {
                const a = vector(p), b = vector(e);
                return close(a.x, b.x) && close(a.y, b.y) && close(n(p, 'start'), n(e, 'start')) && p.end === e.end;
            }
            return Object.keys(e).filter(k => typeof e[k] === 'number' && typeof p[k] === 'number').every(k => close(n(e, k), n(p, k)));
        });
        if (!hit)
            return why;
        used.add(hit.id);
    }
}
//# sourceMappingURL=motion-words.js.map