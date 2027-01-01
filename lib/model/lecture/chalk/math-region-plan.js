import { curvesFor } from './math-curves.js';
import { formula, numberStr as n } from './math-expression.js';
import { enclosing, marks, numberAfter, xAxis } from './math-function-read.js';
import { build, incomplete, pickId, revise, substitute } from './math-lesson.js';
import { boundName, divide, gapOf, letter, regionText, windowFor } from './math-regions.js';
export const regionExample = (s) => enclosing.test(s) || /(?:函数|曲线|横轴|x\s*轴).{0,9}面积|面积.{0,6}积分|积分.{0,6}面积|(?:area|integral).{0,12}(?:curves|area|integral)/i.test(s);
const partial = /(?:第\s*[一二三四1-4]\s*象限|[上下]半(?:区|部|边|块)|[xy]\s*[<>≤≥]|[xy]轴(?:上方|下方)|first quadrant|upper half|lower half)/i;
function wantedSection(s, count) {
    const step = /(?:第\s*([一二三四五六七八九十\d]+)\s*[段块]|(?:section|region)\s*([1-9]\d*))/i.exec(s);
    if (step) {
        const raw = step[1] ?? step[2], k = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三'].indexOf(raw);
        return k < 0 ? Number(raw) : k;
    }
    // "From the leftmost crossing to the rightmost" describes the outer
    // limits of the whole region. A single piece must refer to a piece.
    if (/最左.{0,12}最右|最右.{0,12}最左|leftmost.{0,48}rightmost|rightmost.{0,48}leftmost/i.test(s))
        return;
    if (/(?:最左(?:边|侧)?|左边|左侧)(?:的|那|这)?(?:一|1)?(?:块|段|片|瓣|部分|区域)|leftmost\s+(?:piece|part|region|section)/i.test(s))
        return 1;
    if (/(?:最右(?:边|侧)?|右边|右侧)(?:的|那|这)?(?:一|1)?(?:块|段|片|瓣|部分|区域)|rightmost\s+(?:piece|part|region|section)/i.test(s))
        return count;
}
const scopeError = (q) => incomplete(q, '请用横坐标区间指定这一块，或从左往右说第几块。', 'Specify the x interval or the section number from left to right.');
const explain = (r, i, f, g, zh) => {
    const k = r.sections[i], upper = k.above ? f : g, lower = k.above ? g : f;
    const bounds = '[' + boundName(k.a, r) + ', ' + boundName(k.b, r) + ']';
    const gap = lower === '0' ? upper : upper === '0' ? '−' + lower : upper + ' − ' + lower;
    const above = upper === '0' ? (zh ? '横轴' : 'the x-axis') : upper;
    const changed = i > 0 && k.above !== r.sections[i - 1].above;
    const contact = i > 0 && !changed;
    const link = changed ? (zh ? '上下换了位置，' : 'The curves switch order. ') : contact ? (zh ? '相切后上下顺序没变，' : 'The curves touch without switching. ') : '';
    return zh ? letter(i) + ' 段 ' + bounds + '，' + link + above + ' 在上方。把 ' + gap + ' 积起来，这一块的面积约为 ' + n(k.area) + '。' :
        letter(i) + ' ' + bounds + '. ' + link + above + ' is above. Integrating ' + gap + ' gives area ≈ ' + n(k.area) + '.';
};
function closing(r, zh) {
    const cancel = r.sections.some(k => k.signed > 0) && r.sections.some(k => k.signed < 0);
    const reason = cancel ? (zh ? '定积分把正负两部分相抵，几何面积把每一块都正着加。' :
        'Opposite signs cancel in the integral. Area adds every magnitude. ') : regionText(r, zh) + (zh ? '' : ' ');
    return zh ? reason + '几何面积约为 ' + n(r.area) + '，定积分约为 ' + n(r.net) + '。' :
        reason + 'Area ≈ ' + n(r.area) + ', integral ≈ ' + n(r.net) + '.';
}
export function regionLesson(q, s, fs, vars, knobs, bounds, example) {
    const zh = q.zh, asked = marks(s), second = fs[1];
    if (!asked.integral || !fs[0] || asked.slices || example && !regionExample(s))
        return;
    if (partial.test(s) && !bounds)
        return scopeError(q);
    if (fs.length > 2 || (/纵轴|y[\s-]*(?:轴|axis)/i.test(s) && !bounds) || !bounds && /\bx\s*=\s*[+\-.\d]/i.test(s))
        return incomplete(q, '目前能逐段比较 2 条函数图线，或 1 条函数和横轴。另给竖直边界时，请给全左右两端。', 'Use two functions, or one and the x-axis. Specify both vertical limits if needed.');
    if (!bounds && !enclosing.test(s) && !asked.unsigned && !xAxis.test(s))
        return;
    if (!bounds && !second && !xAxis.test(s))
        return incomplete(q, '另一条边界是横轴还是另一条曲线？', 'What is the other boundary, the x-axis or another curve?');
    const third = /(?:[与和及、,]|以及)\s*(?:横轴|x\s*轴)(?![上下方])|(?:横轴|x\s*轴)\s*(?:[与和及、,]|以及)|\band (?:the )?x[\s-]*axis/i;
    if (!bounds && second && third.test(s) && !/^\(?[+-]?0(?:\.0+)?\)?$/.test(second.fn) && !/^\(?[+-]?0(?:\.0+)?\)?$/.test(fs[0].fn))
        return incomplete(q, '这里有 3 条边界。请指定每一段用哪 2 条比较高度。', 'Three boundaries were given. Specify the active pair on each interval.');
    const gap = gapOf(formula(fs[0].fn, vars), second ? formula(second.fn, vars) : undefined);
    if (!gap) {
        if (bounds)
            return;
        return incomplete(q, '自动求全部交点暂时支持 12 次以内的多项式。其他函数请指定左右边界。', 'Automatic enclosure needs polynomials of degree ≤ 12. Supply both limits for other functions.');
    }
    const r = divide(gap, bounds);
    // Preserve ordinary midpoint demonstrations. A change of sign, two curves or
    // an explicit area comparison warrants seeing the intervening boundaries.
    if (bounds && !asked.unsigned && !second && r.sections.length < 2 && !regionExample(s))
        return;
    const [lo, hi] = windowFor(bounds ?? r.roots);
    const parts = fs.map(f => ({ ...f, kind: 'curve', xMin: lo, xMax: hi }));
    const first = fs[0].id, other = second?.id ?? '0', id = pickId(parts, 'area');
    const measure = { id, kind: 'integral', f: first, unsigned: asked.unsigned, stage: r.sections.length ? 0 : 14 };
    if (second)
        measure.g = second.id;
    if (bounds)
        Object.assign(measure, { split: true, from: bounds[0], to: bounds[1] });
    else
        measure.enclosed = true;
    parts.push(measure);
    const title = zh ? '逐段算面积' : 'Area, one region at a time';
    const focus = [id], next = [];
    const base = { title, parts, example, focus, vars: knobs };
    if (!r.sections.length)
        return build(q, { ...base, say: regionText(r, zh) });
    const equal = first + '(x) = ' + (second ? second.id + '(x)' : '0');
    const xs = r.roots.map(x => boundName(x, r)).join(zh ? '、' : ', ');
    const limits = bounds ? (zh ? '保留从 ' + n(bounds[0]) + ' 到 ' + n(bounds[1]) + ' 的积分方向。' :
        'Keep the limits ' + n(bounds[0]) + ' to ' + n(bounds[1]) + '. ') : '';
    const say = limits + (zh ? '令 ' + equal + '，' + (xs ? '交点的横坐标约为 ' + xs + '。' : '这一段上没有交点。') :
        'Set ' + equal + '. ' + (xs ? 'The curves meet at x ≈ ' + xs + '.' : 'The boundaries do not meet on this interval.'));
    const step = (stage, say) => next.push({ say, patch: { focus, set: [{ id, stage }] } });
    const count = r.sections.length, requested = wantedSection(s, count);
    if (requested !== undefined) {
        if (!Number.isInteger(requested) || requested < 1 || requested > count)
            return scopeError(q);
        step(requested, explain(r, requested - 1, first, other, zh));
        return build(q, { ...base, say, next });
    }
    for (let i = 0; i < Math.min(count, 3); i++) {
        if (i === 2 && count > 3) {
            step(count, zh ? '其余各段也用上方减下方。相切的地方也要分开看，一共 ' + count + ' 段。' :
                'Use upper minus lower for the rest as well, separating any contacts. There are ' + count + ' intervals.');
        }
        else
            step(i + 1, explain(r, i, first, other, zh));
    }
    step(14, closing(r, zh));
    return build(q, { ...base, say, next });
}
export const segmented = (p) => !!(p && (p.enclosed || p.split || p.stage !== undefined));
export function followRegion(q, s, prev, I, plots, bounds) {
    const zh = q.zh, asked = marks(s);
    if (!I && asked.integral && plots.length <= 2 && !/y\s*=|[a-z]\(x\)\s*=/i.test(s) &&
        (xAxis.test(s) || enclosing.test(s) || asked.unsigned && plots.length === 2)) {
        const id = pickId(prev.parts, 'area'), mark = { kind: 'integral', id, f: plots[0].id, unsigned: asked.unsigned };
        if (plots[1] && !xAxis.test(s))
            mark.g = plots[1].id;
        if (bounds)
            Object.assign(mark, { from: bounds[0], to: bounds[1], split: true });
        else
            mark.enclosed = true;
        return revise(q, { add: [mark], focus: [id] }, zh ? '保留这张图，按交点把上下边界分开。' : 'Keep this graph and split it at the crossings.', true);
    }
    if (!I || !segmented(I) || /y\s*=|[a-z]\(x\)\s*=|改.{0,6}曲线|换.{0,6}曲线|[a-z]\s*\^/i.test(s))
        return;
    const upper = numberAfter(s, /上限|upper (?:limit|bound)/i), lower = numberAfter(s, /下限|lower (?:limit|bound)/i);
    const focus = [I.id], set = { id: I.id, stage: 14 };
    if (asked.integral)
        set.unsigned = asked.unsigned;
    if (bounds || upper !== undefined || lower !== undefined || /交换上下限|反过来积|reverse (?:the )?limits/i.test(s)) {
        const measure = curvesFor(substitute(prev), zh).marks.find(m => m.part.id === I.id).part;
        const swap = /交换上下限|反过来积|reverse (?:the )?limits/i.test(s);
        const from = bounds?.[0] ?? lower ?? Number(swap ? measure.to : measure.from);
        const to = bounds?.[1] ?? upper ?? Number(swap ? measure.from : measure.to);
        if (![from, to].every(Number.isFinite))
            return incomplete(q, '请给出两个数值边界。', 'Supply both numeric limits.');
        Object.assign(set, { from, to, split: true, enclosed: false });
        return revise(q, { set: [set], focus, compare: true }, zh ? '保留函数，改成从 ' + n(from) + ' 到 ' + n(to) + '。' : 'Keep the curves and integrate from ' + n(from) + ' to ' + n(to) + '.', true);
    }
    if (partial.test(s))
        return scopeError(q);
    if (wantedSection(s, 1) !== undefined) {
        const m = curvesFor(substitute(prev), zh).marks.find(m => m.part.id === I.id);
        const r = m.region, step = wantedSection(s, r.sections.length);
        if (!Number.isInteger(step) || step < 1 || step > r.sections.length)
            return scopeError(q);
        set.stage = step;
        return revise(q, { set: [set], focus }, explain(r, step - 1, m.f.part.id, m.g?.part.id ?? '0', zh));
    }
    if (asked.cross || asked.integral || /抵消|相抵|带符号|cancel|分段/i.test(s)) {
        if (asked.cross && !asked.integral || /为什么.*分段/.test(s))
            set.stage = 0;
        return revise(q, { set: [set], focus }, zh ? '沿用刚才的边界。' : 'Keep the same boundaries.', true);
    }
}
//# sourceMappingURL=math-region-plan.js.map