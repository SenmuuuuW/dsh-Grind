import { arms } from './linkage-arms.js';
import { change, preview, resolve } from './linkage-change.js';
import { gears } from './linkage-gears.js';
import { deg, machine, near, norm, pretty, sub } from './linkage-machine.js';
import { path } from './linkage-path.js';
import { pose } from './linkage-solve.js';
import { gearSize, insight, pair, quantity, reason, spec, study } from './linkage-teach.js';
import { coaxCue, driver, follow, fourCue, gearCue, hasData, idlerCue, markerCue, question, rodCue, score, sliderCue, unsupported, Words } from './linkage-words.js';
const guide = 'linkage 平面机构，角度°逆时针正，1个输入有start,sweep(正幅度),rpm(有符号)可选，at=0–120等角度。gear(teeth,可选module；从动轮of引用前轮,link:mesh外啮合或coax同轴,bearing方位°)。pivot(x,y)定铰。crank(base引用定铰或齿轮轴,r)输出销。slider(a销,r杆长,x/y轨道过点,angle轨道角)。joint(a,b,ra,rb)两杆交点。交点和滑块branch=1或-1。point(a,b,fraction,offset)杆上点。trace(of,value:x/y/position/speed/angle/turns/rpm)。例 parts:[{id:"A",kind:"crank",r:12,unit:"mm"},{id:"B",kind:"slider",a:"A",r:41,y:7}]';
function check(s) {
    try {
        const m = machine(s), p = pose(m);
        for (const state of p.states.values())
            if (!Number.isFinite(state.p.x) || !Number.isFinite(state.p.y))
                return ['坐标超出计算范围 / coordinates out of range'];
        return [];
    }
    catch (e) {
        return [e instanceof Error ? e.message : '请检查机构连接 / check mechanism references'];
    }
}
function sample(s, zh) {
    const gear = gearCue.test(s), four = fourCue.test(s), arms = four || rodCue.test(s) || sliderCue.test(s);
    const parts = [];
    if (gear) {
        const compound = coaxCue.test(s);
        const teeth = compound ? [18, 54, 20, 40] : idlerCue.test(s) ? [18, 28, 36] : [18, 36];
        for (const [i, n] of teeth.entries()) {
            const id = 'ABCD'[i];
            const input = { id, kind: 'gear', teeth: n };
            parts.push(i ? { ...input, of: 'ABCD'[i - 1], link: compound && i === 2 ? 'coax' : 'mesh' } :
                { ...input, rpm: 120, ...arms ? { module: 2, unit: 'mm' } : {} });
        }
        if (!arms)
            return parts;
    }
    const anchor = gear ? parts.at(-1).id : four ? 'A' : 'O';
    const a = gear ? 'P1' : four ? 'B' : 'A', b = gear ? 'P2' : four ? 'C' : 'B';
    if (!gear)
        parts.push({ id: anchor, kind: 'pivot', x: 0, y: 0, unit: 'mm' });
    parts.push({ id: a, kind: 'crank', base: anchor, r: 24, ...gear ? {} : { rpm: 60 } });
    if (four) {
        const rocker = /双摇杆|double rocker/i.test(s), double = /双曲柄|double crank/i.test(s);
        if (rocker)
            parts.at(-1).r = 74;
        if (double)
            parts.at(-1).r = 66;
        parts.push({ id: 'D', kind: 'pivot', x: double ? 25 : 108, y: 0 }, { id: b, kind: 'joint', a, b: 'D', ra: rocker ? 60 : double ? 80 : 88, rb: rocker ? 58 : 68 });
    }
    else {
        const offset = /偏置|偏心|offset/i.test(s) ? 14 : 0;
        parts.push({ id: b, kind: 'slider', a, r: 68, y: offset, base: anchor });
    }
    if (markerCue.test(s))
        parts.push({ id: 'P', kind: 'point', a, b, fraction: .5 });
    if (!four && !markerCue.test(s) && /速度|velocity|speed/i.test(s))
        parts.push({ id: 'Y', kind: 'trace', of: b, value: 'speed' });
    if (zh && parts[0]?.kind === 'pivot')
        parts[0].label = anchor;
    return parts;
}
function construct(q) {
    const raw = question(q), w = new Words(raw, q.zh), s = w.raw;
    if (unsupported.test(s) || /平行四边形机构/.test(s))
        w.fail('当前只算定轴外啮合和可逐点闭合的平面连杆。这个问题请保留原条件，改用普通板书。', 'Only fixed-axis external gears and sequential planar closures are supported. Keep the original conditions on the ordinary board.');
    const example = !hasData(s);
    if (example && /(?:半径|杆长|曲柄(?:长)?|连杆|齿数|length|radius|crank|rod)\s*(?:为|取|=|of)?\s*[a-z]\b/i.test(s))
        w.fail('原题含符号尺寸。先给数值，或保留原式推导。', 'Supply numerical dimensions or use a symbolic derivation.');
    let parts;
    const input = driver(w);
    if (example)
        parts = sample(s, q.zh);
    else {
        const wheels = gearCue.test(s) ? gears(w, input) : [];
        const drawLinks = sliderCue.test(s) || fourCue.test(s) || rodCue.test(s);
        parts = [...wheels, ...drawLinks ? arms(w, input, wheels) : []];
        w.done();
    }
    const scene = { type: 'chalk', domain: 'linkage', id: q.id, parts, at: 0, ...example ? { example: true } : {} };
    const m = machine(scene);
    if (input.sweep !== undefined && m.end)
        scene.at = m.end;
    if (/先猜|预测|先试|guess|predict/i.test(s)) {
        if (m.output.kind === 'gear' && m.quantity === 'turns' && m.end)
            scene.at = m.end;
        const p = pose(machine(scene));
        if (!p.stops.length && p.reading !== undefined) {
            const key = m.output.id + ' ' + quantity(m, q.zh);
            scene.guess = q.zh ? `你估计 ${key} 是多少？逆时针和沿轨正向记正。` : `Predict ${key}. CCW and the forward rail direction are positive.`;
        }
    }
    return scene;
}
function opening(m, zh) {
    const t = pair(zh);
    const gears = m.gears.map(n => `${n.id} ${gearSize(n, m.length, zh)}`);
    const speed = m.rpm === undefined ? '' : ` · ${pretty(m.rpm)} rpm`;
    if (!m.links.length) {
        const turn = m.at && m.quantity === 'turns' ? t('输入转角 ', 'Drive turn ') + pretty(pose(m).delta / deg) + '°' : '';
        return gears.join(t('，', ', ')) + t('。逆时针记正。', '. CCW is positive. ') +
            (speed ? `${m.source.id} ${pretty(m.rpm)} rpm` : turn);
    }
    const output = m.links.find(n => n.kind === 'joint' || n.kind === 'slider'), crank = m.links.find(n => n.kind === 'crank');
    const input = crank ? `${t('曲柄长', 'Crank length')} ${pretty(crank.r)}${m.length}` : t('输入轴', 'Input shaft');
    const tail = output ? t('。', ' · ') + spec(output, m.length, zh) : '';
    return input + speed + tail;
}
function plan(q) {
    if (!score(q))
        return;
    const t = pair(q.zh);
    try {
        if (follow(q) && q.previous) {
            const a = change(q);
            if (a) {
                const after = preview(q.previous, a), m = machine(after), p = pose(m);
                return { steps: [{ do: a, say: insight(m, p, path(m), q.zh) }] };
            }
            return;
        }
        const first = construct(q), m = machine(first), current = pose(m), route = path(m);
        const lead = first.example ? t('举个例子。', 'For example, ') : '';
        const why = current.stops.find(s => s.reason !== 'upstream');
        const intro = why ? reason(why, m.length, q.zh) : opening(m, q.zh);
        const steps = [{ say: lead + intro, do: first }];
        if (!m.end || m.at || first.guess || why || m.source.part.start !== undefined)
            return { steps };
        const target = route.blocked ? route.samples.find(p => p.stops.length) : undefined;
        const at = target ? Math.round(target.fraction * m.end) : m.end / 4;
        const next = pose(m, at / m.end);
        steps.push({ do: { type: 'revise', target: first.id, at, focus: [m.output.id] },
            say: t(`输入转到 ${pretty(next.input / deg)}°。`, `At ${pretty(next.input / deg)}° input, `) + insight(m, next, route, q.zh) });
        return { steps };
    }
    catch (e) {
        return { steps: [], why: e instanceof Error ? e.message : t('核对输入与连接。', 'Check the input and connections.') };
    }
}
function mismatch(a, b, zh) {
    const t = pair(zh);
    if (a.rpm !== undefined && b.rpm !== undefined && !near(a.rpm, b.rpm))
        return t('输入转速或方向和原题不符。', 'Drive speed or direction differs.');
    if (a.source.part.start !== undefined && b.source.part.start !== undefined && !near(a.start, b.start))
        return t('起始角与题目不同。', 'The input starting angle differs.');
    if (a.source.part.sweep !== undefined && b.source.part.sweep !== undefined && !near(a.sweep, b.sweep))
        return t('转过的角度与题目不同。', 'The specified turn differs.');
    if (a.length && b.length && a.length !== b.length)
        return;
    for (const [i, g] of b.gears.entries()) {
        const expected = a.gears[i];
        if (!expected)
            continue;
        if (g.z && expected.z && g.z !== expected.z || g.m && expected.m && !near(g.m, expected.m) ||
            (!g.z || g.m) && (!expected.z || expected.m) && !near(g.r, expected.r))
            return t('按传动顺序核对齿数、节圆和模数。', 'Check tooth counts, pitch circles and module in drive order.');
        if (g.link !== expected.link)
            return t('同轴和啮合的连接关系不相符。', 'Shaft and gear connections differ.');
    }
    for (const link of b.links) {
        const possible = a.links.filter(n => n.kind === link.kind);
        const same = b.links.filter(n => n.kind === link.kind);
        const n = possible.find(n => n.id === link.id) ?? (possible.length === 1 && same.length === 1 ? possible[0] : undefined);
        if (!n)
            continue;
        if (link.kind === 'crank' && n.kind === 'crank' && !near(link.r, n.r) ||
            link.kind === 'joint' && n.kind === 'joint' && (!near(link.ra, n.ra) || !near(link.rb, n.rb)) ||
            link.kind === 'slider' && n.kind === 'slider' && !near(link.r, n.r))
            return t('杆长与原题不同。', 'A link length differs from the problem.');
        if (link.kind === 'joint' && n.kind === 'joint') {
            const ground = (j) => j.a.kind === 'crank' && j.b.kind === 'pivot' ? norm(sub(j.a.p, j.b.p)) : undefined;
            const before = ground(n), after = ground(link);
            if (before !== undefined && after !== undefined && !near(before, after))
                return t('固定铰点之间的距离与题目不同。', 'The ground length differs.');
        }
        if (link.kind === 'slider' && n.kind === 'slider' && link.a.kind === 'crank' && n.a.kind === 'crank') {
            const h = (p) => {
                const d = p.a.kind === 'crank' ? sub(p.rail, p.a.p) : p.rail;
                return d.y * p.u.x - d.x * p.u.y;
            };
            if (!near(h(link), h(n)))
                return t('导轨偏置与原题不同。', 'The rail offset differs from the given one.');
        }
    }
}
export function conflict(q, actual) {
    if (actual.domain !== 'linkage' || !score(q) || !hasData(question(q)))
        return;
    try {
        const a = follow(q) ? change(q) : undefined;
        const expected = a && q.previous ? preview(q.previous, a) : construct(q);
        if (expected.example && !a)
            return;
        return mismatch(machine(expected), machine(resolve(actual)), q.zh);
    }
    catch { /* A partial statement does not establish a contradiction. */ }
}
export const engine = { domain: 'linkage', guide, score, plan, check, study, conflict };
//# sourceMappingURL=linkage.js.map