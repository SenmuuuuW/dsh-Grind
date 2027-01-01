import { formula, numberStr as n } from './math-expression.js';
import { gapOf } from './math-regions.js';
import { rootsOf } from './math-polynomial.js';
import { build, contextOf, decimal, exampleOk, incomplete, knob, pickId, plain, revise, substitute } from './math-lesson.js';
import { atX, curveCue, equations, givenNames, givenText, interval, marks, numberAfter, ranges, readFn, shown, unbound, xAxis } from './math-function-read.js';
import { curvesFor } from './math-curves.js';
import { curveGivens } from './math-request.js';
import { followRegion, regionExample, regionLesson, segmented } from './math-region-plan.js';
const integralError = (q) => incomplete(q, '请给积分上下限。若求封闭区域，请给出围成它的图线。', 'Specify both limits or the curves bounding the region.');
const curveError = (q) => incomplete(q, '还需要准确的函数式和参数值。', 'Provide the exact expressions and parameter values.');
const tangentError = (q) => incomplete(q, '希望看哪个横坐标处的切线？', 'Which x-coordinate should the tangent pass through?');
const curveTag = (s) => s.replaceAll('由', '').replace(/^给定/, '');
const target = (plots, s) => {
    if (plots.length === 1)
        return plots[0];
    if (/第二|后一|另[外一]|second|latter/i.test(s))
        return plots[1];
    if (/第一|前一|first|former/i.test(s))
        return plots[0];
    return plots.find(p => /^[a-z]\d?$/i.test(p.id) && new RegExp('(?:^|[^a-z])' + p.id + '(?:[^a-z]|$)', 'i').test(s));
};
const ext = (p, x) => ({ id: p.id, xMin: Math.min(Number(p.xMin ?? -5), x - 1), xMax: Math.max(Number(p.xMax ?? 5), x + 1) });
const translateCue = /平移|伸缩|向[左右上下](?:平|移|挪|搬)|shift(?:s|ed)? (?:it |the curve )?(?:to the )?(?:left|right|up|down)|translation|stretch/i;
function shiftPart(s, base, parts, example = false) {
    const step = (a) => Number(new RegExp('(?:向|往)?(?:' + a + ')(?:平移|移|挪|搬|移动| by)?\\s*(' + decimal + ')', 'i').exec(s)?.[1] ?? 0);
    const dx = step('右|right') - step('左|left'), dy = step('上|up') - step('下|down');
    const stretch = Number(new RegExp('(?:伸长|伸缩|放大|stretch(?: by)?)\\s*(' + decimal + ')', 'i').exec(s)?.[1] ?? 1);
    if (!example && !dx && !dy && stretch === 1)
        return;
    const sx = /横向|水平|horizontal/i.test(s) ? stretch : 1;
    const sy = sx === 1 ? stretch : 1;
    return { kind: 'shift', id: pickId(parts, 'g'), of: base.id, dx: example ? 2 : dx, dy: example ? 1 : dy, sx, sy: example && /伸缩|stretch/i.test(s) ? .5 : sy };
}
export function followCurve(q) {
    const prev = q.previous;
    if (!prev)
        return;
    const plots = prev.parts.filter(p => p.kind === 'curve');
    if (!plots.length)
        return;
    const s = curveGivens(plain(q)), zh = q.zh, opts = marks(s), bounds = interval(s), x = atX(s);
    if (translateCue.test(s) && !unbound(s)) {
        const base = target(plots, s);
        const shifted = base ? shiftPart(s, base, prev.parts) : undefined;
        if (!shifted)
            return incomplete(q, '请说明要移动的曲线、方向和距离。', 'Specify the curve and displacement.');
        return revise(q, { add: [shifted], focus: [shifted.id] }, zh ? '原曲线保留为实线，虚线是变换后的图像。' : 'Keep the original solid curve beside its dashed image.');
    }
    const focus = (...kinds) => prev.parts.find(p => kinds.includes(p.kind));
    const I = focus('integral'), T = focus('probe', 'tangent', 'secant');
    const assigned = givenNames(s), all = prev.vars ?? [];
    for (const v of all) {
        if (!/^[a-z]$/i.test(v.name))
            continue;
        const match = new RegExp('(?:^|[^a-z])' + v.name + '\\s*(?:改成|改为|换成|变为|调到|变成|取|to|=)\\s*(' + decimal + ')', 'i').exec(s);
        if (match)
            assigned.set(v.name, Number(match[1]));
    }
    if (all.some(v => assigned.has(v.name)) && !/y\s*=|[fg]\(x\)\s*=/i.test(s)) {
        const changes = all.map(v => {
            const value = assigned.get(v.name);
            return value === undefined ? v : { ...v, value, min: Math.min(v.min, value), max: Math.max(v.max, value) };
        });
        const names = changes.filter(v => assigned.has(v.name)).map(v => v.name + ' = ' + n(v.value)).join(', ');
        const finish = segmented(I) ? [{ id: I.id, stage: 14 }] : undefined;
        return revise(q, { vars: changes, compare: true, set: finish }, zh ? '只改 ' + names + '，其他条件不动。' : 'Keep all other conditions fixed and use ' + names + '.', true);
    }
    const region = followRegion(q, s, prev, I, plots, bounds);
    if (region)
        return region;
    if (I && !segmented(I) && (/上下限|上限|下限|区间|积分|边界|bounds?|integral|limit|interval/i.test(s))) {
        const upper = numberAfter(s, /上限|upper (?:limit|bound)/i), lower = numberAfter(s, /下限|lower (?:limit|bound)/i);
        const from = bounds?.[0] ?? lower ?? Number(I.from), to = bounds?.[1] ?? upper ?? Number(I.to);
        if (![from, to].every(Number.isFinite))
            return integralError(q);
        if (bounds || upper !== undefined || lower !== undefined || opts.unsigned) {
            const set = plots.map(p => ({ id: p.id, xMin: Math.min(Number(p.xMin ?? -5), from, to), xMax: Math.max(Number(p.xMax ?? 5), from, to) }));
            return revise(q, { set: [...set, { id: I.id, from, to, unsigned: opts.unsigned || I.unsigned === true }], focus: [I.id], compare: true }, zh ? '保留原图线，边界现在是 ' + n(from) + ' 和 ' + n(to) + '。' : 'Keep the curves and move the bounds to ' + n(from) + ' and ' + n(to) + '.', true);
        }
    }
    if (T && x !== undefined && !unbound(s)) {
        const owner = plots.find(p => p.id === T.f);
        return revise(q, { set: [ext(owner, x), { id: T.id, x }], focus: [T.id], compare: true }, zh ? '在原曲线上移到 x = ' + n(x) + '。' : 'Move to x = ' + n(x) + ' on the original curve.', true);
    }
    const replacements = equations(givenText(q));
    const replace = /改|换|变|再加|加上|再来|还加|添加|叠加|change|replace|instead|add|include/i.test(s);
    const named = /([a-z])\s*\(\s*x\s*\)\s*=/i.exec(s)?.[1];
    if (!replacements.length && replace && segmented(I)) {
        const expression = /(?:改成|换成|换为|改为|变成|变为|instead use)\s*(?:y\s*=\s*)?(.+)/i.exec(s)?.[1];
        const fn = expression && readFn(expression);
        if (fn && /x/i.test(fn))
            replacements.push({ id: 'f', fn });
    }
    if (replacements.length === 2 && replace && segmented(I) && plots.length === 2) {
        const set = plots.map((p, i) => ({ id: p.id, fn: replacements[i].fn }));
        return revise(q, { set: [...set, { id: I.id, stage: 14 }], focus: [I.id], compare: true }, zh ? '同一组坐标里换上两条新曲线，重新确定每一段。' : 'Update both curves and locate the boundaries again.', true);
    }
    const curves = /直线|抛物线|line\b|parabola/i.test(s) ? curvesFor(substitute(prev), zh).plots : [];
    const matching = plots.filter(p => {
        const poly = curves.find(c => c.part.id === p.id)?.poly;
        return poly && (/直线|line\b/i.test(s) ? !poly[2] : !!poly[2]);
    });
    const selected = target(plots, s) ?? (matching.length === 1 ? matching[0] : undefined);
    if (replacements.length === 1 && (replace || segmented(I) && selected && named === selected.id)) {
        const f = replacements[0];
        if (/再加|加上|再来|还加|添加|叠加|\badd\b|include/i.test(s)) {
            const base = selected ?? plots[0], id = pickId(prev.parts, 'g');
            const add = [{ ...f, id, kind: 'curve', xMin: base.xMin ?? -5, xMax: base.xMax ?? 5 }];
            if (opts.cross)
                add.push({ kind: 'cross', id: pickId(prev.parts, 'meet'), f: base.id, g: id });
            return revise(q, { add, focus: [add.at(-1).id] }, zh ? '原来的图线留着，再把 ' + f.fn + ' 放进同一组坐标。' : 'Keep the earlier graph and add ' + f.fn + ' on the same axes.', true);
        }
        if (!selected)
            return incomplete(q, '要替换哪一条曲线？', 'Which curve should be replaced?');
        const finish = segmented(I) ? [{ id: I.id, stage: 14 }] : [];
        return revise(q, { set: [{ id: selected.id, fn: f.fn }, ...finish], compare: true }, zh ? '只把 ' + selected.id + '(x) 改成 ' + f.fn + '。' : 'Change only ' + selected.id + '(x) to ' + f.fn + '.', true);
    }
    if (!replacements.length && /斜率|截距|slope|intercept/i.test(s) && /变|改|调|换|设|change|instead|to /i.test(s)) {
        const slope = numberAfter(s, /斜率|slope/i), offset = numberAfter(s, /截距|intercept/i);
        const lines = curvesFor(substitute(prev), zh).plots.filter(c => c.poly && c.poly[2] === 0);
        const ln = lines.find(c => c.part.id === selected?.id) ?? (lines.length === 1 ? lines[0] : undefined);
        if (!ln?.poly || ln.params.length || !Number.isFinite(slope ?? offset))
            return curveError(q);
        const fn = (slope ?? ln.poly[1]) + '*x+(' + (offset ?? ln.poly[0]) + ')';
        const finish = segmented(I) ? [{ id: I.id, stage: 14 }] : [];
        return revise(q, { set: [{ id: ln.part.id, fn }, ...finish], compare: true }, zh ? '其余图线不动，只换这条直线的条件。' : 'Change only this line and keep the other curves.', true);
    }
    if (!replacements.length && (x !== undefined || bounds || opts.cross || opts.derivative)) {
        const f = selected ?? plots[0];
        const mark = { id: pickId(prev.parts, 'probe'), kind: 'probe', f: f.id };
        const set = [];
        if (opts.integral && bounds) {
            const [from, to] = bounds;
            Object.assign(mark, { kind: 'integral', from, to, unsigned: opts.unsigned });
            set.push({ id: f.id, xMin: Math.min(from, to, Number(f.xMin ?? -5)), xMax: Math.max(from, to, Number(f.xMax ?? 5)) });
        }
        else if (opts.cross) {
            mark.kind = 'cross';
            if (plots[1])
                mark.g = (plots.find(p => p !== f)).id;
        }
        else if (x !== undefined) {
            mark.x = x;
            if (opts.derivative)
                mark.kind = 'tangent';
            set.push(ext(f, x));
        }
        else
            return;
        return revise(q, { set, add: [mark], focus: [mark.id] }, zh ? '沿用刚才的坐标和函数。' : 'Use the previous axes and functions.', true);
    }
}
function teachExample(s) {
    const m = marks(s);
    const fn = translateCue.test(s) ? 'x^2' : /正弦|sine\b/i.test(s) ? 'sin(x)' : /余弦|cosine\b/i.test(s) ? 'cos(x)' : /反比例|reciprocal/i.test(s) ? '2/x' :
        /指数函数|exponential/i.test(s) ? '2^x' : /对数函数|logarithm/i.test(s) ? 'ln(x)' : /一次函数|直线|linear function/i.test(s) ? '2x-1' :
            /参数|系数|parameter/i.test(s) ? 'k*x^2-1' : m.integral ? 'x-1' : m.cross ? 'x^2-1' : m.derivative ? 'x^2' : 'x^2-2x-1';
    const fs = [{ id: 'f', fn }];
    if (/交点|相交|相切|intersect|两(?:条|个).*(直线|曲线)|between (?:two )?(?:lines|curves)/i.test(s))
        fs.push({ id: 'g', fn: /相切/.test(s) ? '-1' : 'x+1' });
    return fs;
}
function enclosed(fs, vars) {
    if (!fs[0])
        return;
    if (fs.length > 2)
        return;
    const p = gapOf(formula(fs[0].fn, vars), fs[1] ? formula(fs[1].fn, vars) : undefined);
    const roots = p ? rootsOf(p) : undefined;
    return roots && roots.length >= 2 ? [roots[0], roots.at(-1)] : undefined;
}
export function planCurve(q) {
    const zh = q.zh, s = curveTag(curveGivens(plain(q))), context = curveGivens(contextOf(q)), flags = marks(s);
    let fs = equations(givenText(q)), vars = givenNames(s);
    let bounds = interval(s), x = atX(s);
    let sourceText = s;
    if (!fs.length && !q.previous && curveCue.test(context) && unbound(context)) {
        if (xAxis.test(context))
            sourceText += ' x轴';
        fs = equations(context);
        vars = new Map([...givenNames(context), ...vars]);
        bounds ??= interval(context);
        x ??= atX(context);
    }
    let example = !fs.length;
    if (example) {
        if (!exampleOk(q) || unbound(s))
            return curveError(q);
        const base = /二次函数|抛物线|quadratic|parabola/i.test(s) ? 'x^2-k' : 'x^3-kx';
        fs = regionExample(s) ? xAxis.test(s) ? [{ id: 'f', fn: base }] : [{ id: 'f', fn: 'x^3' }, { id: 'g', fn: 'kx' }] : teachExample(s);
        if (fs.some(f => f.fn.includes('k')))
            vars.set('k', regionExample(s) ? 4 : 1);
        if (!regionExample(s) && flags.integral)
            bounds = [0, 3];
        if (flags.derivative)
            x = 1;
    }
    if (!fs[0] || fs.length > 6)
        return curveError(q);
    if (!example && /含参|参数|系数|怎样变|如何|意义|什么意思|影响|what does|coefficient|parameter/i.test(s) &&
        !/已知|经过|满足|求解|求出|方程|passes through|solv/i.test(s) && ![...vars.keys()].length) {
        const omitted = [...new Set(fs.flatMap(f => f.fn.replace(/sin|cos|tan|exp|ln|log|pi|abs|sqrt/g, '').match(/[abckmh]/g) ?? []))];
        if (omitted.length && omitted.length <= 3) {
            for (const [i, k] of omitted.entries())
                vars.set(k, [2, 1, -1][i]);
            example = true;
        }
    }
    const params = new Set(fs.flatMap(f => formula(f.fn, vars).params));
    const knobs = [...vars].filter(([k]) => params.has(k)).map(([k, v]) => knob(k, v));
    const region = regionLesson(q, sourceText, fs, vars, knobs, bounds, example);
    if (region)
        return region;
    if (flags.integral && !bounds && /围成|封闭|bounded|enclosed/i.test(s))
        bounds = enclosed(fs, vars);
    if (flags.integral && !bounds)
        return integralError(q);
    const parts = ranges(fs, vars, bounds, x);
    const first = parts[0], second = parts[1], next = [];
    const title = flags.integral ? (zh ? '曲线与面积' : 'Area & integral') : flags.derivative ? (zh ? '局部斜率' : 'Local slope') :
        flags.cross ? (zh ? '图线相交' : 'Intersections') : (zh ? '函数与坐标' : 'Functions');
    const source = shown(fs) + (knobs.length ? '，' + knobs.map(k => k.name + ' = ' + n(k.value)).join(', ') : '');
    let say = zh ? '同一组坐标里标出 ' + source + '。' : 'On the same axes, take ' + source + '.';
    let guess, at;
    if (translateCue.test(s)) {
        const shifted = shiftPart(s, first, parts, example);
        if (!shifted)
            return incomplete(q, '请说明平移方向和距离或伸缩比例。', 'Supply the displacement or scale.');
        parts.push(shifted);
        say += zh ? '保留原来的实线，虚线显示变换结果。' : ' Compare the solid curve to its dashed image.';
        next.push({ say: zh ? '取原图上的一个点，按同样比例和位移找对应的点。' : 'Track a point through the same scaling and translation.', patch: { focus: [shifted.id] } });
    }
    else if (/顶点|对称轴|vertex|axis of symmetry/i.test(s)) {
        const poly = formula(first.fn, vars).poly;
        if (!poly?.[2])
            return incomplete(q, '需要非零二次项才能确定抛物线的顶点。', 'Specify a nonzero quadratic term.');
        parts.push({ kind: 'vertex', id: 'V', f: first.id });
        next.push({ say: zh ? '顶点在对称轴上。沿横轴向左右移动同样的距离，曲线高度相同。' : 'At equal horizontal distances on either side of the vertex, the heights agree.', patch: { focus: ['V'] } });
    }
    else if (flags.integral && bounds) {
        const [from, to] = bounds;
        const slices = Number(/(\d+)\s*(?:个?矩形|等份|等分|rectangles?)/i.exec(s)?.[1] ?? 8);
        const p = { kind: 'integral', id: 'area', f: first.id, from, to, unsigned: flags.unsigned };
        if (second)
            p.g = second.id;
        const refine = !flags.slices && from !== to && !example && !/精确值|不用近似|解析解|exact value|without approxim/i.test(s);
        if (flags.slices || refine)
            p.slices = refine ? 4 : slices;
        parts.push(p);
        say += zh ? '两道边界在 ' + n(from) + ' 和 ' + n(to) + '。' : ' The limits are ' + n(from) + ' and ' + n(to) + '.';
        const top = second ? first.id + ' − ' + second.id : first.id;
        const explanation = flags.unsigned ? (zh ? '算几何面积，每条窄带的高度都用正的距离。' : 'Use absolute separation to measure geometric area.') :
            (from > to ? (zh ? '从右向左积，和从左向右积的结果正好相反。' : 'Reversing the integration limits reverses the sign.') :
                zh ? '每条窄带的高度取 ' + top + '，正负贡献会相抵。' : 'The sign of ' + top + ' matters. Opposite signs cancel in the integral.');
        next.push({ say: explanation + (p.slices ? (zh ? '先用每段中点的高度。' : ' Sample each midpoint.') : ''),
            patch: { focus: [p.id] } });
        if (refine || flags.slices && slices <= 32)
            next.push({ say: zh ? '上下限不动，矩形宽度缩到原来的 1/4。' : 'Keep the endpoints and quarter the rectangle width.', patch: { set: [{ id: p.id, slices: refine ? 16 : slices * 4 }], compare: true } });
        if (/面积.{0,8}积分|积分.{0,8}面积|area.{0,12}integral|integral.{0,12}area/i.test(s) && /对比|比较|区别|和|与|compare|and/i.test(s)) {
            next.push({ say: flags.unsigned ? (zh ? '改回带符号的积分，观察正负两块怎样相抵。' : 'Switch to the signed integral and compare the cancellation.') : (zh ? '再算几何面积，两种符号的部分都正着加。' : 'Now measure geometric area by adding absolute contributions.'), patch: { set: [{ id: p.id, unsigned: !p.unsigned }], compare: true } });
        }
        if (example && !flags.slices)
            guess = zh ? '先估一下两条竖线之间的' + (flags.unsigned ? '面积。' : '定积分。') : 'Estimate the ' + (flags.unsigned ? 'area.' : 'signed integral.');
    }
    else if (flags.derivative || x !== undefined) {
        if (x === undefined && /切点|某点|指定|哪一点|at x|where x/i.test(s))
            return tangentError(q);
        const here = x ?? Math.min(Number(first.xMax), Math.max(Number(first.xMin), 1));
        const mark = { kind: flags.derivative ? 'tangent' : 'probe', id: 'P', f: first.id, x: here };
        if (flags.secant || example && flags.derivative) {
            // A point on the right boundary can still be approached from the left.
            const dx = Number(first.xMax) - here;
            const h = givenNames(s).get('h') ?? (dx === 0 ? -Math.min(1, here - Number(first.xMin)) : Math.min(1, dx));
            Object.assign(mark, { kind: 'secant', h });
            if (!givenNames(s).has('h') && h) {
                parts.push({ kind: 'sweep', id: 'shrink', on: mark.id, field: 'h', from: h, to: 0, steps: 16 });
                at = 0;
                next.push({ say: zh ? '把第二点沿曲线往回推，比较割线转了多少。' : 'Slide the second point back along the curve. Watch the secant turn.', patch: { at: 12, focus: [mark.id] } }, { say: zh ? '两点重合时，取斜率的极限画切线。没有拿 0 当分母。' : 'At coincidence the limiting slope gives the tangent. No division by zero.', patch: { at: 16, focus: [mark.id] } });
            }
        }
        parts.push(mark);
        say += zh ? (x === undefined ? '选一个观察点，' : '') + '定在 x = ' + n(here) + '。' : (x === undefined ? ' Pick a probe at ' : ' At ') + 'x = ' + n(here) + '.';
        if (!next.length && flags.derivative)
            next.push({ say: zh ? '沿直线读纵向变化除以横向变化，得到这一处的斜率。' : 'Rise over run on this line gives the local slope.', patch: { focus: [mark.id] } });
    }
    else if (flags.cross || second) {
        const p = { id: 'meet', kind: 'cross', f: first.id };
        if (!bounds)
            p.adaptive = true;
        if (second && !/零点|x轴|x.axis|roots?|zeros?/i.test(s))
            p.g = second.id;
        parts.push(p);
        next.push({ say: p.g ? (zh ? '同一个 x 上，两条曲线的高度相等才是交点。' : 'At an intersection both heights agree at the same x.') :
                (zh ? '交到横轴时，高度就是 0。' : 'On the horizontal axis the height is zero.'), patch: { focus: [p.id] } });
    }
    else if (knobs.length) {
        const k = knobs[0];
        say += zh ? '拖动 ' + k.name + '，看哪些位置没变。' : ' Vary ' + k.name + ' and look for fixed points.';
        if (example)
            next.push({ say: zh ? '只把系数变号，再对照前后两条线。' : 'Only change the sign. Compare the curves.', patch: { vars: [{ ...k, value: -k.value }], compare: true } });
    }
    else
        say += zh ? '横坐标是输入，竖直方向读对应的函数值。' : ' Each horizontal input has a vertical output.';
    const result = build(q, { title, parts, example, say, focus: [parts.at(-1).id], vars: knobs, guess, next, at });
    if (result.why && /two-sided tangent|discontinuity|integrand is undefined/.test(result.why)) {
        const sketch = parts.filter(p => p.kind === 'curve');
        const corner = result.why.includes('two-sided');
        const warn = corner ? (zh ? '这里无法确定有限的双侧切线斜率，需分别看左右两边。' : 'A finite two-sided slope is unresolved. Inspect the two sides separately.') :
            (zh ? '要先检查区间内的断点，不能直接把这段当成普通定积分。' : 'Check discontinuities first. An ordinary integral is not justified here.');
        return build(q, { title, parts: sketch, example, say: (zh ? '先按原式看曲线。' : 'Use the given curve. ') + warn, vars: knobs });
    }
    return result;
}
//# sourceMappingURL=math-function-plan.js.map