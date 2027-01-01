import { change, preview, resolved } from './solid-change.js';
import { boreSize, dimensions, equation, insight, study } from './solid-explain.js';
import { axisSection, parse } from './solid-parse.js';
import { axes, dot, sub, world } from './solid-space.js';
import { Reading, follow, hasInput, holeCue, moveCue, normalize, question, score, sleeveCue, sliceCue, viewCue } from './solid-words.js';
const guide = 'solid 真3D，位置为中心，x右 y后 z上；长度统一 unit:mm/cm/m。box(w,d,h)、cube(size)、cylinder/cone(r,h,axis?默认z)、sphere(r)、revolve(fn:"2*x",from,to,axis?默认x,inner?第2条曲线)，可给x/y/z或base引用+face:"+z"贴合、gap间隙。hole(of实体,r，选axis,u/v偏心,depth盲深,side:"+")。slice(axis或normal:[a,b,c],pos，选from起点，法向量点乘坐标=pos)，views三视图，move(of,dx/dy/dz)拆装，动画at 0–64。revolve 是曲线绕轴转一圈的旋转体，fn 里的自变量一律写 x。讲旋转体体积、圆盘法、垫圈法，先转出立体，再用同轴的 slice 切给人看，挪 pos 看圆盘或圆环怎么变，别只放平面图。打比方先想清楚外形：x^2 向轴凹，像喇叭口；√x 往外鼓，像子弹头；直线转出圆锥。例 parts:[{id:"T",kind:"revolve",fn:"2*x",from:0,to:1},{id:"S",kind:"slice",axis:"x",from:0.1,pos:0.5}]；parts:[{id:"B",kind:"box",w:60,d:36,h:18,unit:"mm"},{id:"H",kind:"hole",of:"B",r:8},{id:"S",kind:"slice",axis:"y",pos:0}]';
const check = (s) => {
    try {
        world(s);
        return [];
    }
    catch (e) {
        return [e instanceof Error ? e.message : '检查实体的尺寸和连接 / check the solid dimensions and references'];
    }
};
function sample(s, zh) {
    const views = viewCue.test(s), cut = sliceCue.test(s), fit = sleeveCue.test(s) || moveCue.test(s) || /装配|配合|assembly/.test(s);
    const parts = [];
    const named = /正方体|立方体|长方体|圆柱|球体|圆锥|cube|cuboid|cylinder|sphere|cone/.test(s);
    const oblique = /斜切|斜截|倾斜|oblique|inclined/.test(s);
    if (fit) {
        parts.push({ id: 'A', kind: 'cylinder', r: 18, h: 36, label: zh ? '轴套' : 'Sleeve', unit: 'mm' }, { id: 'H', kind: 'hole', of: 'A', r: 10 }, { id: 'B', kind: 'cylinder', r: 9, h: 54, base: 'A', label: zh ? '轴' : 'Shaft' }, { id: 'S', kind: 'slice', axis: 'y', pos: 0 }, { id: 'M', kind: 'move', of: 'B', dz: 52 });
    }
    else if (/球|sphere/.test(s)) {
        parts.push({ id: 'A', kind: 'sphere', r: 5, unit: 'cm' }, { id: 'S', kind: 'slice', axis: 'z', from: 0, pos: 3 });
    }
    else if (/圆锥|cone/.test(s)) {
        parts.push({ id: 'A', kind: 'cone', r: 6, h: 10, unit: 'cm' }, oblique ? { id: 'S', kind: 'slice', normal: [1, 0, 1], pos: 0 } : /轴截面|纵|axial/.test(s) ? { id: 'S', kind: 'slice', axis: 'y', pos: 0 } : { id: 'S', kind: 'slice', axis: 'z', from: -3, pos: 2 });
    }
    else if (/圆柱|cylinder/.test(s) && !holeCue.test(s)) {
        const horizontal = /底面|水平|horizontal|parallel to the base/.test(s);
        const centered = /轴截面|过轴|沿轴|axial|through (?:the )?axis/.test(s);
        parts.push({ id: 'A', kind: 'cylinder', r: 5, h: 12, unit: 'cm' }, oblique ? { id: 'S', kind: 'slice', normal: [1, 0, 1], pos: 0 } :
            { id: 'S', kind: 'slice', axis: horizontal ? 'z' : 'y', from: centered ? 3 : 0, pos: centered ? 0 : 3 });
    }
    else if (!named && views || holeCue.test(s) || /剖视|机械|制图|剖切|sectional|drafting/.test(s)) {
        const blind = /盲孔|blind/.test(s);
        parts.push({ id: 'A', kind: 'box', w: 68, d: 42, h: 24, unit: 'mm' }, { id: 'H', kind: 'hole', of: 'A', r: 9, u: -10, ...blind ? { depth: 15 } : {} });
        if (blind && /通孔|through/.test(s))
            parts.push({ id: 'H2', kind: 'hole', of: 'A', r: 9, u: 13 });
        if (views && !cut)
            parts.push({ id: 'B', kind: 'box', w: 18, d: 42, h: 15, base: 'A', face: 'z', x: 25 });
        else
            parts.push({ id: 'S', kind: 'slice', axis: 'y', from: 14, pos: 0 });
    }
    else {
        const cube = !/长方体|cuboid|rectangular prism/.test(s);
        parts.push(cube ? { id: 'A', kind: 'cube', size: 6, unit: 'cm' } : { id: 'A', kind: 'box', w: 8, d: 6, h: 4, unit: 'cm' });
        parts.push(/平行.{0,2}底面|水平|horizontal/.test(s) ? { id: 'S', kind: 'slice', axis: 'z', from: 2, pos: 0 } :
            { id: 'S', kind: 'slice', normal: [1, 1, 1], from: 6, pos: 0 });
    }
    if (views && !cut && named && !fit) {
        const i = parts.findIndex(p => p.kind === 'slice');
        if (i >= 0)
            parts.splice(i, 1);
    }
    if (views)
        parts.push({ id: 'V', kind: 'views' });
    return parts;
}
function construct(q) {
    const text = normalize(question(q)), example = !hasInput(text);
    if (example && /(?:棱长|边长|半径|高度|宽度|长度|半径为|radius|height|length|side)\s*(?:为|是|=|of)?\s*[a-z]\b/i.test(text))
        throw Error(q.zh ? '原题用了符号尺寸，给出具体值后再搭实体。' : 'Specify numerical dimensions for the symbolic lengths.');
    const parts = example ? sample(text, q.zh) : parse(new Reading(text, q.zh));
    const scene = { type: 'chalk', domain: 'solid', id: q.id, parts, ...example ? { example: true } : {} };
    const w = world(scene);
    if (w.end)
        scene.at = 0;
    if (/先猜|先试|预测|predict|guess/i.test(text) && !w.end) {
        const expected = study(scene, q.zh).prediction;
        if (expected)
            scene.guess = q.zh ? `先估一下${expected.label}。` : `Estimate the ${expected.label.toLowerCase()}.`;
    }
    return scene;
}
function plan(q) {
    if (!score(q))
        return;
    const t = (a, b) => q.zh ? a : b;
    try {
        if (follow(q) && q.previous) {
            const action = change(q);
            if (action) {
                const expected = preview(q.previous, action), w = world(expected);
                return { steps: [{ do: action, say: insight(w, q.zh) }] };
            }
            if (hasInput(q.text))
                return { steps: [], why: t('请说明要改哪个零件的哪一项尺寸。', 'Specify a part and the dimension to change.') };
            return;
        }
        const first = construct(q), w = world(first), p = w.plane, b = w.bodies[0], h = b.holes[0];
        const lead = first.example ? t('举个例子。', 'For example, ') : '';
        const intro = w.bodies.slice(0, 3).map(o => dimensions(o, w.unit, q.zh)).join(t('，', ', ')) +
            (h ? t('，', '; ') + boreSize(h, w.unit, q.zh) : '');
        const basis = p && /(?:[xyz]\s*=|法向量|normal\b)/i.test(question(q)) && w.bodies.length === 1 && b.center.every(n => n === 0) ?
            t('中心作原点。', 'The centre is the origin. ') : '';
        const sentence = p ? t(`切面在 ${equation(p)}，先看它碰到哪里。`, `At ${equation(p)}, which surfaces does the plane meet?`) :
            w.views ? t('从前面、上面和左边分别看它。', 'Compare the front, top and left views.') :
                t('转一转，看清前后位置。', 'Rotate the part to see what lies behind it.');
        const steps = [{ do: first, say: lead + intro + t('。', '. ') + basis + sentence }];
        if (w.end) {
            const a = { type: 'revise', target: q.id, at: w.end };
            const last = world({ ...first, at: w.end });
            steps.push({ do: a, say: last.plane && p && p.pos !== last.plane.pos ?
                    t(`把切面移到 ${equation(last.plane)}。`, `Slide the plane to ${equation(last.plane)}. `) + insight(last, q.zh) : insight(last, q.zh) });
        }
        else if (!first.guess && (h || w.bodies.length > 1)) {
            const focus = h?.part.id ?? w.bodies.at(-1).part.id;
            steps.push({ do: { type: 'revise', target: q.id, focus: [focus] }, say: insight(w, q.zh) });
        }
        return { steps };
    }
    catch (e) {
        return { steps: [], why: e instanceof Error ? e.message : t('请核对实体尺寸。', 'Check the dimensions.') };
    }
}
const same = (x, y) => Math.abs(x - y) < 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
function similar(a, b) {
    return a.part.kind === b.part.kind || !a.r && !b.r;
}
function possible(a, b, ratio, center) {
    return similar(a, b) && axes.every(i => same(a.size[i], ratio * b.size[i]) && (!center || same(a.center[i], ratio * b.center[i]))) &&
        (!a.r || a.part.kind === 'sphere' || a.a === b.a);
}
const meters = { mm: .001, cm: .01, m: 1, km: 1000, dm: .1, μm: 1e-6, µm: 1e-6, nm: 1e-9, in: .0254, ft: .3048 };
/** Check stated constraints only. A bore or cut can legitimately be added in
 * the next step. A partially built scene does not need to include every part. */
export function conflict(q, actual) {
    const raw = question(q);
    if (actual.domain !== 'solid' || !hasInput(raw) || !score(q))
        return;
    try {
        const prior = q.previous && follow(q) ? change(q) : undefined;
        const expected = prior && q.previous ? preview(q.previous, prior) : construct(q);
        if (!prior && expected.example)
            return;
        const a = world(resolved(expected)), b = world(actual);
        const t = (x, y) => q.zh ? x : y;
        const ratio = a.unit && b.unit ? meters[b.unit] / meters[a.unit] : 1;
        const placed = /中心|球心|原点|cent(?:re|er)|origin/i.test(raw) && /[（(].*?[,，].*?[,，].*?[）)]/.test(raw);
        for (const part of b.bodies) {
            if (part.revolved)
                continue;
            const candidates = a.bodies.filter(x => similar(x, part));
            if (!candidates.length) {
                if (a.bodies.length === 1 && b.bodies.length === 1)
                    return t('实体种类与原题不同。', 'The solid differs from the stated shape.');
                continue;
            }
            const found = candidates.find(x => possible(x, part, ratio, placed));
            if (!found)
                return t('实体尺寸、中心或轴向与原题不同。', 'Check dimensions, centre and axis against the original question.');
            if (!found.holes.length)
                continue;
            for (const h of part.holes)
                if (!found.holes.some(o => o.a === h.a && same(o.r, ratio * h.r) && same(o.size[o.a], ratio * h.size[h.a]) &&
                    axes.every(i => same(sub(o.center, found.center)[i], ratio * sub(h.center, part.center)[i]))))
                    return t('孔径、孔深或孔的位置与原题不同。', 'Bore size, depth or location differs from the problem.');
        }
        if (a.plane && b.plane && /(?:[xyz]\s*=|距|法向量|平行|垂直|中心|球心|through|parallel|perpendicular|distance|normal)/i.test(raw)) {
            const body = a.bodies[0], actualBody = b.bodies[0];
            if (!prior && axisSection(raw) && a.bodies.length === 1 && b.bodies.length === 1 && body.r &&
                body.holes.every(h => h.a === body.a && axes.every(i => i === body.a || same(h.center[i], body.center[i])))) {
                // Parallel planes at the same distance from a round axis cut congruent
                // sections, including a coaxial hole. Compare distances to the *axis*.
                const left = Math.abs(a.plane.distance - dot(a.plane.eye, body.center));
                const right = Math.abs(b.plane.distance - dot(b.plane.eye, actualBody.center)) * ratio;
                if (!same(b.plane.eye[actualBody.a], 0) || !same(left, right))
                    return t('切面应平行于轴线，且偏距要与题目一致。', 'Check the distance and parallelism to the axis.');
                return;
            }
            const d = dot(a.plane.eye, b.plane.eye);
            if (!same(Math.abs(d), 1) || !same(a.plane.distance, d * b.plane.distance * ratio))
                return t('切面方向或位置和题目不同。', 'Plane orientation or offset differs from the problem.');
        }
    }
    catch { /* An incomplete or ambiguous question is not proof of a conflict. */ }
}
export const engine = { domain: 'solid', guide, score, plan, check, study, conflict };
//# sourceMappingURL=solid.js.map