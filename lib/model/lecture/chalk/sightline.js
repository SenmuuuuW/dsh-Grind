import { explanation, study, traceView, unitScale } from './sightline-path.js';
import { fmt } from './motion-calc.js';
const water = /水|泳池|河底|湖底|海底|潭底|池底|泳池|pool|water|river|pond|lake/i;
const observed = /看|瞧|视线|视觉|显得|浮起|浮上|上移|感觉|变浅|像是|实际深|浅一些|appear|looks?|seems?|seen|view/i;
const depth = /视深|表观(?:深度|位置)|看起来.{0,8}(?:偏浅|较浅|浅了)|折射成像|折射.{0,8}虚像|apparent depth|apparent position/i;
const medium = /水底|泳池|池底|池边|水面|水里|水中|水下|河底|湖底|池塘|潭底|潜水|玻璃板|submerged|pond|pool|underwater|water surface/i;
const item = /浅|移|抬|升|上浮|浮上|物体|硬币|石头|游鱼|鱼|虚像|眼睛|折射|真实位置|硬币|appear|closer|raised|shallower|fish|coin/i;
const exclude = /压强|阿基米德|密度|浮力|排开|倒影|映出|波浪|透镜|焦距|弯曲水面|折射出|形容|就业|pressure|buoyan|mirror|lens/i;
const context = /反向延长|反向推|往回推|逆向|沿视线|入眼|观察角|视线|法线|实深|看起来|折射光|水面|角度|折射率|实物|backtrack|viewing angle|normal|refraction/i;
const clean = (s) => s.normalize('NFKC').replace(/[−–]/g, '-').replace(/[，；]/g, ',').replaceAll('⁄', '/');
function score(q) {
    const t = clean(q.text);
    if (!t || t.length > 1000 || exclude.test(t))
        return 0;
    if (q.previous?.domain === 'sightline' && (context.test(t) || /改|换|深度|degree|change/i.test(t)))
        return 6;
    if (depth.test(t) || medium.test(t) && observed.test(t) && item.test(t))
        return /折射率|观察角|视深|法线|refractive index|apparent depth/i.test(t) ? 7 : 5;
    if (medium.test(q.context) && context.test(t) && observed.test(q.context))
        return 3;
    return 0;
}
const amount = String.raw `[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\s*\/\s*\d+(?:\.\d+)?)?`;
const number = (s) => { const [a, b] = s.split('/'); return Number(a) / Number(b ?? 1); };
const lengths = new RegExp('(' + amount + ')' + String.raw `\s*(厘米|公分|毫米|米|cm|mm|m)(?![a-z/])`, 'gi');
const angles = new RegExp('(' + amount + ')' + String.raw `\s*(?:度|°|degrees?|deg)(?![a-z])`, 'gi');
const indices = new RegExp(String.raw `(?:折射率|(?:\b|(?<=[^a-z]))n(?:_?[0-9]+)?|refractive index)\s*(?:(?:取|是|为|等于|改成|改为|调为|[:=]|is)\s*)?(` + amount + ')', 'gi');
const unit = (s) => /厘米|公分|^cm$/i.test(s) ? 'cm' : /毫米|^mm$/i.test(s) ? 'mm' : 'm';
const normal = /正上方|正下看|正着看|垂直(?:往下)?看|垂直于水面|沿法线|近轴|normal incidence|paraxial|straight down/i;
const oblique = /斜着|斜看|斜视|斜向|斜上|斜方|oblique|at an angle/i;
function parts(q, zh, old) {
    const t = clean(q.text);
    const masses = [...t.matchAll(lengths)], alpha = [...t.matchAll(angles)], values = [...t.matchAll(indices)];
    const invalid = (cn, en) => { throw Error(zh ? cn : en); };
    if (/从水(?:底|里|下|中).{0,6}(?:向上看|往上看|看向)|水里看岸|从下往上看|from below the surface/i.test(t))
        invalid('这里从平面上方观察内部物体。反向观察时需要说明各层和观察侧折射率。', 'Specify the layers from the object and the index on the viewing side.');
    if (/入射角|掠射角|和水面|与水面|与界面|对水平|angle of incidence|with the surface/i.test(t) && alpha.length)
        invalid('请给观察侧的光线与法线之间的夹角。', 'Supply the viewing angle relative to the normal.');
    if (alpha.length > 1 || normal.test(t) && alpha[0] && number(alpha[0][1]) !== 0)
        invalid('一次只设 1 个观察角。', 'Choose one viewing angle at a time.');
    const higher = values.find(m => /(空气|外界|观察侧|air|observer)[的\s]*$/i.test(t.slice(0, m.index)));
    const inside = values.filter(v => v !== higher);
    const left = t.replace(indices, '').replace(lengths, '').replace(angles, '');
    if (/\d/.test(left))
        invalid('有数字还没对应上。请分别标明深度、折射率和观察角。', 'Label each depth, index and angle.');
    const degrees = alpha[0] ? number(alpha[0][1]) : normal.test(t) ? 0 : undefined;
    if (old) {
        const eye = old.parts.find(p => p.kind === 'eye'), slabs = old.parts.filter(p => p.kind === 'slab');
        if (masses.length > 1 || inside.length > 1 || slabs.length > 1 && (masses.length || inside.length))
            invalid('多层改动请在图上点选对应的层。', 'Select the exact layer in the drawing.');
        const patch = { type: 'revise', target: old.id, set: [], at: 2, compare: true };
        const first = masses[0], u = eye.unit;
        if (degrees !== undefined || higher || first && u === 'D')
            patch.set.push({ id: eye.id, ...(first && u === 'D' ? { unit: unit(first[2]) } : {}), ...(higher ? { n: number(higher[1]) } : {}), ...(degrees !== undefined ? { angle: degrees, sample: false } : {}) });
        if (masses.length || inside.length) {
            patch.set.push({ id: slabs[0].id, ...(first ? { depth: number(first[1]) * unitScale[unit(first[2])] / (u === 'D' ? unitScale[unit(first[2])] : unitScale[u]) } : {}),
                ...(inside[0] ? { n: number(inside[0][1]) } : {}) });
        }
        if (!patch.set.length)
            invalid('可以指定新的观察角、厚度或折射率。', 'Specify a new angle, thickness or index.');
        return { patch };
    }
    const aqua = water.test(t);
    if (!inside.length && (!aqua && masses.length || /玻璃|塑料|油层|树脂|酒精|冰层|glass|oil|resin/i.test(t)))
        invalid('请给每层介质的折射率。', 'Supply the refractive index of each material.');
    if ((masses.length > 1 || inside.length > 1) && (!/自下而上|从下到上|从物体|由下至上|bottom to top|from the object/i.test(t) || masses.length !== inside.length))
        invalid('按从物体到观察者的顺序，给每层的厚度和折射率。', 'Give one depth and index per parallel layer, starting at the object.');
    const u = masses.length ? unit(masses[0][2]) : 'D';
    const numeric = !!(masses.length || values.length || alpha.length);
    const useWater = !inside.length && (aqua || !numeric);
    const slabs = (inside.length ? inside.map(a => number(a[1])) : [4 / 3]).map((n, i) => {
        const m = masses[i];
        const depth = m ? number(m[1]) * unitScale[unit(m[2])] / unitScale[u] : 1;
        return { kind: 'slab', id: 'L' + (i + 1), depth, n };
    });
    const sample = degrees === undefined && (!numeric || oblique.test(t)) && !normal.test(t);
    if (!useWater && !inside.length)
        invalid('请说明介质。', 'Specify the medium.');
    const eye = { id: 'viewer', kind: 'eye', unit: u, angle: degrees ?? (sample ? 35 : 0), n: higher ? number(higher[1]) : 1, approx: useWater || !higher, sample, pair: !numeric || /两条|两束|两根|two rays|pair of rays/i.test(t) };
    const scene = { id: q.id, domain: 'sightline', type: 'chalk', parts: [...slabs, eye], at: 0,
        ...(useWater && !numeric || sample ? { example: true } : {}) };
    return { scene };
}
function plan(q) {
    if (!score(q))
        return;
    const zh = q.zh, old = q.previous?.domain === 'sightline' ? q.previous : undefined;
    try {
        const { patch, scene } = parts(q, zh, old);
        if (patch && old) {
            const next = traceView({ ...old, parts: old.parts.map(p => ({ ...p, ...patch.set.find(k => k.id === p.id) })) });
            return { steps: [{ do: patch, say: (zh ? '用新的条件，视深约为 ' : 'With the new conditions the apparent depth is about ') + fmt(next.apparent) + ' ' + next.unit + (zh ? '。' : '.') }] };
        }
        if (!scene)
            return;
        const t = traceView(scene), ratio = t.unit === 'D';
        const desc = ratio ? (zh ? '把实深记作 D。' : 'Write D for the true depth. ') : '';
        const sample = t.eye.sample ? (zh ? '举例，观察角取 ' + fmt(t.angle) + '°，从法线量起。' : 'For example use ' + fmt(t.angle) + '° to the normal. ') : '';
        const first = zh ? '光从物体发出，先走到界面。' : 'Light from the object travels to a boundary.';
        if (/先猜|猜一|predict|guess/i.test(q.text))
            scene.guess = zh ? '先标出你认为看到的深度。' : 'Mark the apparent depth.';
        const show = (at) => ({ type: 'revise', target: q.id, at });
        return { steps: [{ do: scene, say: desc + sample + first }, { do: show(1), say: explanation(t, 1, zh) },
                { do: show(2), say: explanation(t, 2, zh) + (zh ? '视深约为 ' : ' The apparent depth is about ') + fmt(t.apparent) + ' ' + t.unit + (zh ? '。' : '.') }] };
    }
    catch (e) {
        return { steps: [], why: e.message };
    }
}
export function conflict(q, s) {
    if (!score(q) || q.previous || !/\d/.test(q.text))
        return;
    const d = plan(q)?.steps[0]?.do;
    if (d?.type !== 'chalk')
        return;
    try {
        const r = traceView(d), v = traceView(s);
        const different = (a, b) => Math.abs(a - b) > 1e-8 * Math.max(Math.abs(a), Math.abs(b));
        if ((r.unit === 'D') !== (v.unit === 'D') || r.slabs.length !== v.slabs.length || different(r.observer, v.observer) ||
            (!r.eye.sample && different(r.angle, v.angle)) || r.slabs.some((p, i) => different(p.n, v.slabs[i].n) ||
            different(p.depth * unitScale[r.unit], v.slabs[i].depth * unitScale[v.unit])))
            return q.zh ? '请保留原题的深度、折射率和观察角。' : 'Keep depths, indices and viewing angle.';
    }
    catch {
        return 'Check the parallel interfaces.';
    }
}
export const engine = { domain: 'sightline', score, plan, study, conflict, check: s => {
        try {
            traceView(s);
            return [];
        }
        catch (e) {
            return [e.message];
        }
    }, guide: 'Apparent depth across parallel layers. From object upwards add 1–5 slab{n,depth} then eye{n,angle,unit}. With pair:true, compare a neighboring emergent ray, otherwise intercept the vertical. One unit mm/cm/m, or D for relative depth. Viewing angle in degrees from normal. At 0 object ray, 1 refraction, 2 back projection. Identify sample angles and approximate indices with sample:true, approx:true.' };
//# sourceMappingURL=sightline.js.map