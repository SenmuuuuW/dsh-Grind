import { build, contextOf, decimal, exampleOk, incomplete, numbers, pickId, plain, revise } from './math-lesson.js';
import { formula, numberStr as n } from './math-expression.js';
import { geoKinds, geometryFor } from './math-geometry.js';
import { equations, numberAfter } from './math-function-read.js';
import { blockedShape, coordinateRule, mappingCue, mapPart, shapeMapTopic, shapeText, shapeWords } from './math-shape-rule.js';
export const geoCue = /线性组合|linear combination|三角形|平行四边形|相似三角|中垂线|垂直平分线|直角边|等腰|垂足|高线|重心|外心|垂心|任意三点|线段|中点|数乘|向量|矢量和|点积|内积|正交投影|线性变换|矩阵变换|变换矩阵|行列式|单位圆|圆心|半径为|圆周角|垂直于|两点间距离|投影到|(?:求|看)夹角|[A-Z]\s*\(\s*[+-]?\d*\.?\d+\s*[,、]\s*[+-]?\d*\.?\d+\s*\)|\b(?:triangle|perpendicular|bisector|midpoint|centroid|circumcenter|orthocenter|vector|scalar product|dot product|projection onto|linear transformation|determinant|unit circle|radius of (?:a|the) circle|matrix transformation)\b/;
const oldMatrix = /线性变换|矩阵|行列式|剪切变换|错切|绕原点|旋转矩阵|matrix|linear map|linear transformation|determinant|shear|\[\s*\[/i;
export const matrixCue = new RegExp(oldMatrix.source + '|' + mappingCue.source, 'i');
const labelSet = 'ABCDEFGHJKLMNPQRSTUVWXZY';
const pair = () => new RegExp(String.raw `(?:\b([a-zA-Z]\d?)\s*(?:=|为|是|:)?\s*|([A-Z]\d?)\s*(?:=|为|是|:)?\s*)?[(\[]\s*(${decimal})\s*[,、]\s*(${decimal})\s*[)\]]`, 'g');
export function coords(s) {
    const out = [];
    for (const m of s.matchAll(pair())) {
        const name = m[1] ?? m[2];
        const id = name ?? [...labelSet].find(v => !out.some(p => v === p.id));
        if (!id)
            throw Error('Name each point');
        out.push({ id, x: Number(m[3]), y: Number(m[4]), named: !!name });
    }
    return out;
}
const matrixPattern = new RegExp(String.raw `(?:\[\s*\[|\(\s*\(|\[\s*(?=${decimal}\s+)|\[\s*(?=${decimal}\s*[,;]))\s*(${decimal})[,、\s]+(${decimal})(?:\s*[\])]\s*[,;]?\s*[(\[]\s*|\s*[;,]\s*|\s*\n\s*)(${decimal})[,、\s]+(${decimal})\s*(?:\]\s*\]|\)\s*\)|\])`);
export function readMatrix(raw) {
    const s = shapeText(raw);
    const mat = matrixPattern.exec(s);
    const pair = coordinateRule(s);
    if (pair.bad)
        return { matrix: undefined, rest: s, bad: true };
    if (mat) {
        const matrix = mat.slice(1).map(Number), rest = s.replace(mat[0], ' ');
        if (pair.matrix?.some((x, i) => x !== matrix[i]) || matrixPattern.test(rest))
            return { matrix: undefined, rest, bad: true };
        return { matrix, rest };
    }
    if (pair.matrix)
        return { matrix: pair.matrix, rest: s };
    if (/绕(?!\s*(?:原点|[（(]\s*0\s*,\s*0\s*[)）]))[^，,。]{1,14}(?:旋转|转过)|(?:rotate|rotation)[^,]{0,25}(?:around|about) (?!the origin|origin)/i.test(s))
        return { matrix: undefined, rest: s, bad: true };
    const rotate = new RegExp(String.raw `(?:旋转|转过|逆时针|顺时针|rotate(?: by)?)\s*(${decimal})\s*(?:度|°|deg)`, 'i').exec(s);
    if (rotate) {
        const t = Number(rotate[1]) * Math.PI / 180 * (/(?<!逆)顺时针|\bclockwise/i.test(s) ? -1 : 1);
        const nice = (x) => Math.abs(x) < 1e-14 ? 0 : x;
        const k = nice(Math.cos(t)), r = nice(Math.sin(t));
        return { matrix: [k, -r, r, k], rest: s };
    }
    return { matrix: undefined, rest: s };
}
export function shapeGiven(raw) {
    const line = shapeText(raw);
    const labelled = /(?:^|[^A-Za-z0-9_])[A-Z]\d?\s*(?:=\s*)?\(/.test(line);
    if (blockedShape.test(line) || !shapeWords.test(line) && !labelled || /(?:向量|\bvectors?\b)/i.test(line))
        return;
    const { matrix, rest, bad } = readMatrix(raw);
    if (!matrix && !bad && !shapeMapTopic.test(line) && !mappingCue.test(line))
        return;
    const points = coords(rest);
    if (!points.length)
        return;
    const count = /三个角(?:点)?|三角形|\btriangle\b/i.test(line) ? 3 : /四个角(?:点)?|四边形|正方形|矩形|平行四边形|\b(?:quadrilateral|square|rectangle)\b/i.test(line) ? 4 :
        /五个角(?:点)?|五边形|\bpentagon\b/i.test(line) ? 5 : /六个角(?:点)?|六边形|\bhexagon\b/i.test(line) ? 6 : 0;
    const polygon = !!count || /多边形|顶点|\b(?:polygon|vertices)\b/i.test(line) && points.length >= 3;
    const names = /(?:三角形|[四五六多]边形|正方形|矩形|平行四边形|triangle|polygon|quadrilateral)\s*([A-Z]{3,12})(?![A-Za-z])/.exec(line)?.[1];
    if (names && names.length === points.length && !points.some(p => p.named)) {
        for (const [i, p] of points.entries()) {
            p.id = names[i];
            p.named = true;
        }
    }
    const invalid = !!bad || !matrix || points.length > 24 || !!count && points.length !== count ||
        new Set(points.map(p => p.id)).size !== points.length || !!names && (names.length !== points.length || points.some(p => !names.includes(p.id)));
    // Polygon names give the boundary order even if the coordinates are listed out of order.
    if (names && !invalid)
        points.sort((a, b) => names.indexOf(a.id) - names.indexOf(b.id));
    return { vertices: points, polygon, matrix, bad: invalid };
}
export function sourceParts(s) {
    const parts = s.vertices.map(p => ({ kind: 'point', id: p.id, x: p.x, y: p.y }));
    if (s.polygon)
        parts.push({ kind: 'polygon', id: pickId(parts, 'shape'), points: s.vertices.map(p => p.id) });
    return parts;
}
export const threeSides = (s) => {
    const sides = [/AB|BA/, /BC|CB/, /AC|CA/].map(r => numberAfter(s, r));
    if (sides.every(v => v !== undefined && Number.isFinite(v)))
        return sides;
    const start = /(?:三边|三条边|边长分别|sides?(?: of length)?)\s*(?:分别)?[为是=:]?\s*(.*)/i.exec(s);
    if (start) {
        const values = numbers(start[1]);
        if (values.length === 3)
            return values;
    }
    return;
};
function pointsFromLengths([ab, bc, ca]) {
    if (!ab || !bc || !ca || Math.min(ab, bc, ca) <= 0 || ab + bc <= ca || bc + ca <= ab || ab + ca <= bc)
        throw Error('Triangle inequality needs three positive lengths, each less than the sum of the other two');
    const x = (ab ** 2 + ca ** 2 - bc ** 2) / (2 * ab), y = Math.sqrt(Math.max(0, ca ** 2 - x * x));
    return [{ id: 'A', x: 0, y: 0, named: true }, { id: 'B', x: ab, y: 0, named: true }, { id: 'C', x, y, named: true }];
}
const reading = (p) => p.id + '(' + n(p.x) + ', ' + n(p.y) + ')';
const point = (p) => ({ kind: 'point', id: p.id, x: p.x, y: p.y });
const vpart = (p) => ({ ...point(p), kind: 'vector' });
const notEnough = (q) => incomplete(q, '还缺明确的点坐标、长度或 2×2 矩阵。请保留题设，不要另换数字。', 'Specify the point coordinates, side lengths or the 2×2 matrix. Keep the original conditions.');
const gfocus = (parts) => [parts.at(-1).id];
const example = (id, x, y) => ({ id, x, y, named: false });
const relation = (s) => /内积|点积|点乘|数量积|dot product|scalar product/i.test(s) ? 'dot' :
    /投影|project/i.test(s) ? 'project' : /相减|向量差|差向量|减去|减法|difference|subtract|[uvab]\s*-\s*[uvab]/i.test(s) ? 'difference' : 'sum';
export function followGeo(q) {
    const prev = q.previous;
    if (!prev || !prev.parts.some(p => geoKinds.includes(p.kind)))
        return;
    const s = plain(q), zh = q.zh;
    const { matrix, rest, bad } = readMatrix(q.text), pairs = coords(rest);
    if (bad || (!matrix && mappingCue.test(s)))
        return notEnough(q);
    const changes = /改|调|换|移|拖|平移|挪|动到|变成|变为|move|change|replace|instead|now/i.test(s);
    if (matrix) {
        const given = shapeGiven(q.text);
        if (given)
            return planGeo({ ...q, previous: undefined });
        const old = prev.parts.find(p => p.kind === 'matrix');
        if (old)
            return revise(q, { set: [{ id: old.id, a: matrix[0], b: matrix[1], c: matrix[2], d: matrix[3] }], focus: [old.id], compare: true }, zh ? '输入不动，只换矩阵。' : 'Keep the inputs and change the matrix.', true);
        const on = prev.parts.filter(p => p.kind === 'point' || p.kind === 'vector').map(p => p.id);
        if (!on.length)
            return notEnough(q);
        const id = pickId(prev.parts, 'T');
        return revise(q, { add: [{ id, kind: 'matrix', a: matrix[0], b: matrix[1], c: matrix[2], d: matrix[3], on }], focus: [id] }, zh ? '让同一矩阵作用在原来的每个点上。' : 'Apply the same matrix to each original point.', true);
    }
    const mover = prev.parts.find(p => p.kind === 'mid' && p.t !== undefined);
    if (mover && /中点|动点|分之|比例|midpoint|\bt\s*=|移到|移回/.test(s)) {
        const t = /中点|midpoint/.test(s) ? .5 : /三分之一/.test(s) ? 1 / 3 : /三分之二/.test(s) ? 2 / 3 : numberAfter(s, /\bt|比例|移到|移回/);
        if (t !== undefined && Number.isFinite(t) && t >= 0 && t <= 1)
            return revise(q, { set: [{ id: mover.id, t }], focus: gfocus(prev.parts), compare: true }, zh ? '只移动受约束的点。' : 'Move only the point along the segment.', true);
        return notEnough(q);
    }
    const free = prev.parts.filter(p => p.kind === 'point' || p.kind === 'vector' && p.to === undefined);
    if (pairs.length === 1 && changes) {
        const next = pairs[0], name = free.find(p => next.named && p.id === next.id) ?? free.find(p => p.id.length === 1 && s.includes(p.id)) ?? (free.length === 1 ? free[0] : undefined);
        if (!name)
            return notEnough(q);
        return revise(q, { set: [{ id: name.id, x: next.x, y: next.y }], focus: gfocus(prev.parts), compare: true }, zh ? '移动 ' + name.id + '，所有依赖它的对象都跟着更新。' : 'Move ' + name.id + ' and update all dependent objects.', true);
    }
    if (changes && /半径|radius/i.test(s)) {
        const c = prev.parts.find(p => p.kind === 'circle' && p.r !== undefined);
        const r = numberAfter(s, /半径|radius/i);
        if (!c || !Number.isFinite(r))
            return notEnough(q);
        return revise(q, { set: [{ id: c.id, r }], compare: true }, zh ? '圆心留在原位，只换半径。' : 'Keep the center and change the radius.');
    }
    const vs = prev.parts.filter(p => p.kind === 'vector');
    if (!pairs.length && vs.length >= 2 && /改求|换成|再|比较|点积|内积|投影|差向量|sum|project|dot product/i.test(s)) {
        const op = relation(s), id = pickId(prev.parts, 'w');
        return revise(q, { add: [{ id, kind: 'combine', op, u: vs[0].id, v: vs[1].id }], focus: [id] }, zh ? '还是这两支向量，重新组合。' : 'Use the same two vectors.', true);
    }
    if (!pairs.length && free.length >= 2 && /中点|垂足|重心|外心|垂心|midpoint|foot|centroid|circumcenter|orthocenter/i.test(s)) {
        const extra = shapeTarget(s, free, prev.parts);
        if (extra) {
            const match = prev.parts.find(p => Object.entries(extra).every(([k, v]) => k === 'id' || String(p[k]) === String(v)));
            return revise(q, { ...(match ? {} : { add: [extra] }), focus: [match?.id ?? extra.id] }, zh ? '在同一幅图上定位。' : 'Locate it on the same construction.', true);
        }
    }
}
function shapeTarget(s, points, parts) {
    const names = points.map(p => p.id), pair = /([A-Z])([A-Z])(?:的)?(?:边|中点|所在|为底)|(?:直线|线段|到|底边|side |of |onto |on )([A-Z])([A-Z])/.exec(s);
    const from = pair?.[1] ?? pair?.[3] ?? names[0], to = pair?.[2] ?? pair?.[4] ?? names[1];
    if (/垂足|垂线|垂距|高线|的高|高为|到直线|点到线|垂直距离|perpendicular|altitude|foot of|distance to/i.test(s)) {
        const P = names.find(v => v !== from && v !== to);
        if (!P)
            return;
        return { id: pickId(parts, 'H'), kind: 'foot', point: P, from, to };
    }
    if (/中点|中线|midpoint|median/i.test(s))
        return { id: pickId(parts, 'M'), kind: 'mid', from, to };
    if (names.length === 3) {
        const mode = /外心|外接圆|circumcenter|circumcircle/i.test(s) ? 'circumcenter' : /垂心|orthocenter/i.test(s) ? 'orthocenter' : /重心|centroid/i.test(s) ? 'centroid' : undefined;
        if (mode)
            return { id: pickId(parts, mode === 'centroid' ? 'G' : mode === 'orthocenter' ? 'H' : 'O'), kind: 'center', points: names, mode };
        if (/∠|夹角|内角|angle\b/i.test(s)) {
            const angle = /(?:∠|角|angle\s+)([A-Z])([A-Z])([A-Z])/.exec(s);
            return { id: pickId(parts, 'theta'), kind: 'angle', from: angle?.[1] ?? names[0], at: angle?.[2] ?? names[1], to: angle?.[3] ?? names[2] };
        }
    }
}
export function planGeo(q) {
    const zh = q.zh, s = plain(q);
    const context = contextOf(q);
    const mapped = shapeGiven(q.text);
    if (mapped) {
        if (mapped.bad || !mapped.matrix)
            return notEnough(q);
        const parts = sourceParts(mapped), on = mapped.vertices.map(p => p.id);
        const M = mapPart(mapped.matrix, on, pickId(parts, 'T'));
        const geo = geometryFor({ type: 'chalk', domain: 'math', id: q.id, parts: parts.concat(M) }, zh);
        const moved = geo.at(-1);
        const first = moved.ps[0];
        const show = on[0] + '′(' + n(first[0]) + ', ' + n(first[1]) + ')';
        const next = [{ say: zh ? '把原坐标代入两行，得到 ' + show + '。其余各点用同一条规则。' : 'Apply both rows to the original coordinates to get ' + show + '. Use the same rule for each point.',
                patch: { add: [M], focus: on } }];
        const original = geo.find(item => item.part.kind === 'polygon');
        if (original && /面积|\barea\b/i.test(s)) {
            const factor = Math.abs(moved.value), after = original.value * factor;
            const result = n(original.value) + ' × ' + n(factor) + (Number.isSafeInteger(after) && Number.isSafeInteger(factor) && Number.isSafeInteger(original.value) ? ' = ' : ' ≈ ') + n(after);
            next.push({ say: zh ? '面积乘的是行列式的绝对值。这里为 ' + result + '。' : 'Area scales by the absolute determinant. Here ' + result + '.', patch: { focus: [M.id] } });
        }
        return build(q, { title: zh ? '平面上的线性变换' : 'Linear map in the plane', parts, focus: on, next,
            say: zh ? '先标出原来的点 ' + mapped.vertices.map(reading).join('、') + '。' : 'Locate the original points ' + mapped.vertices.map(reading).join(', ') + '.' });
    }
    let { matrix, rest, bad } = readMatrix(q.text);
    if (bad)
        return notEnough(q);
    let pts = coords(rest), sides = threeSides(s);
    if (!matrix && !pts.length && !sides && !q.previous && geoCue.test(context)) {
        const ref = readMatrix(context);
        matrix = ref.matrix;
        pts = coords(ref.rest);
        sides = threeSides(context);
    }
    if (/(?:[xyz]\s*[=+]|[A-Z]\()\s*[-\d]+(?:\s*,\s*[-\d]+){2}\s*\)|三维|空间向量|3D\b|3×3/i.test(s))
        return;
    const radius = numberAfter(s, /半径|radius(?: of)?/i);
    const circle = /圆心|圆的半径|圆周角|单位圆|半径为|a circle|unit circle/i.test(s) && !/外接圆|内切圆/i.test(s);
    const combination = /(?:^|[^a-z0-9])([+-]?(?:\d+(?:\.\d+)?)?)([a-z])\s*([+-])\s*((?:\d+(?:\.\d+)?)?)([a-z])(?=$|[^a-z0-9])/i.exec(s);
    const vector = /线性组合|线性代数|linear combination|linear algebra|向量|点积|内积|点乘|数量积|投影|vector|projection|dot product/i.test(s) || !!combination && !shapeWords.test(s);
    const transform = matrix !== undefined || matrixCue.test(s);
    if (!pts.length && sides)
        pts = pointsFromLengths(sides);
    const noSetup = !pts.length && !matrix && !sides && !(radius !== undefined && Number.isFinite(radius)) && !(/单位圆|unit circle/i.test(s) && /\d+\s*(?:度|°|deg)/i.test(s));
    if (noSetup && !exampleOk(q))
        return notEnough(q);
    const next = [], parts = [];
    let title = zh ? '点、线与约束' : 'Geometry', say = '', guess;
    if (transform) {
        if (!matrix && noSetup)
            matrix = /旋转|rotate/i.test(s) ? [0, -1, 1, 0] : [1, 1, 0, 1];
        if (!matrix)
            return notEnough(q);
        if (!pts.length)
            pts = [example('i', 1, 0), example('j', 0, 1)];
        if (pts.length === 1 && /三角形|正方形|triangle|square/i.test(s))
            return notEnough(q);
        if (!coords(rest).length && /单位正方形|unit square/i.test(s))
            pts = [example('A', 0, 0), example('B', 1, 0), example('C', 1, 1), example('D', 0, 1)];
        const vectors = vector || pts.length < 3 && !/(?:把点|对点|于点|点\s*\(|\bpoint\b)/i.test(s);
        parts.push(...pts.map(vectors ? vpart : point));
        const on = pts.map(p => p.id), id = pickId(parts, 'T');
        if (!vectors && pts.length >= 3)
            parts.push({ id: pickId(parts, 'shape'), kind: 'polygon', points: on });
        parts.push({ id, kind: 'matrix', on, a: matrix[0], b: matrix[1], c: matrix[2], d: matrix[3] });
        title = zh ? '线性变换' : 'Linear transformation';
        say = zh ? '虚线保留输入 ' + pts.map(reading).join('、') + '，实线标出同一矩阵作用后的像。' :
            'Dashed lines keep the inputs ' + pts.map(reading).join(', ') + '. Solid lines show their images.';
        next.push({ say: zh ? '横坐标取矩阵第 1 行与原坐标的内积，纵坐标用第 2 行。' : 'The first row dotted with each input gives its x-coordinate. The second row gives y.', patch: { focus: [id] } });
    }
    else if (vector) {
        if (!pts.length)
            pts = [example('u', 3, 1), example('v', -1, 2)];
        parts.push(...pts.map(vpart));
        title = zh ? '向量与分量' : 'Vectors & components';
        say = zh ? '先从同一原点出发，标出 ' + pts.map(reading).join('、') + '。' : 'Start at a common origin and mark ' + pts.map(reading).join(', ') + '.';
        if (pts.length >= 2) {
            const op = relation(s), id = pickId(parts, 'w');
            const u = pts[0].id, v = pts[1].id;
            const reverse = op === 'project' && (s.replace(/\s+/g, '').includes(v + '在' + u) || s.replace(/\s+/g, '').includes(v + '投影到' + u));
            if (/夹角|angle between/i.test(s)) {
                const o = pickId(parts, 'O');
                parts.push({ kind: 'point', id: o, x: 0, y: 0 }, { kind: 'angle', id, from: u, to: v, at: o });
            }
            else if (combination && [u, v].includes(combination[2]) && [u, v].includes(combination[5])) {
                const a = combination[1] === '-' ? -1 : Number(combination[1] || 1), b = Number(combination[4] || 1);
                parts.push({ kind: 'combine', id, u: combination[2], v: combination[5], op: combination[3] === '-' ? 'difference' : 'sum', a, b });
            }
            else if (noSetup && /线性组合|linear combination/i.test(s))
                parts.push({ kind: 'combine', id, u, v, op: 'difference', a: 2, b: 1 });
            else
                parts.push({ kind: 'combine', id, u: reverse ? v : u, v: reverse ? u : v, op });
            next.push({ say: op === 'project' ? (zh ? '沿垂线落下去，脚下那一段就是投影。' : 'Drop the perpendicular to see the projection.') :
                    op === 'dot' ? (zh ? '对应分量相乘，再把两项相加。' : 'Multiply matching components and add the two products.') :
                        (zh ? '比较两个方向上的分量。' : 'Compare the components along the axes.'), patch: { focus: [id] } });
        }
        else if (/点积|夹角|投影|相加|project|angle between|dot product/i.test(s))
            return notEnough(q);
    }
    else if (circle) {
        if (!pts.length && (!noSetup && !/原点|origin|单位圆|unit circle/i.test(s)))
            return notEnough(q);
        const C = pts[0] ?? example('O', 0, 0), r = Number.isFinite(radius) ? radius : (/单位圆|unit circle/i.test(s) ? 1 : noSetup ? 2 : undefined);
        parts.push(point(C));
        if (pts[1])
            parts.push(point(pts[1]));
        const id = pickId(parts, 'circle');
        parts.push({ kind: 'circle', id, center: C.id, ...(r !== undefined ? { r } : { through: pts[1]?.id }) });
        const angleMatch = new RegExp('(' + decimal + ')\\s*(?:°|度|deg)', 'i').exec(s);
        say = zh ? '固定圆心 ' + reading(C) + '，圆上各点到它的距离相同。' : 'Fix ' + reading(C) + ' as the center. The radius stays the same at every point on the circle.';
        if (r && (/三角函数|正弦|余弦|动点|unit circle|单位圆/i.test(s) || angleMatch)) {
            const theta = angleMatch ? Number(angleMatch[1]) : 45;
            const P = pickId(parts, 'P');
            parts.push({ id: P, kind: 'orbit', center: C.id, circle: id, angle: theta });
            say += zh ? '角度从向右的水平射线起，逆时针为正。' : ' Angles start on the positive horizontal ray and increase counterclockwise.';
            if (!angleMatch)
                next.push({ say: zh ? '把角转到第二象限，观察横纵坐标的符号。' : 'Turn into the second quadrant and check the coordinate signs.', patch: { set: [{ id: P, angle: 135 }], compare: true } });
        }
    }
    else {
        const equal = /等边|正三角形|equilateral/i.test(s), right = /直角三角形|right triangle/i.test(s), isos = /等腰|isosceles/i.test(s);
        const special = noSetup && (equal || right || isos);
        if (!pts.length) {
            if (special) {
                const t = right ? 0 : .5, h = equal ? Math.sqrt(3) / 2 : right && isos ? 1 : .65;
                pts = [example('A', -2, 0), example('B', 4, 0), example('C', -2 + t * 6, h * 6)];
            }
            else
                pts = /线段|中点|两点|midpoint|segment/i.test(s) && !/三角形|triangle/i.test(s) ? [example('A', -2, 1), example('B', 4, 3)] : [example('A', -2, 0), example('B', 4, 0), example('C', 0, 4)];
        }
        if (pts.length === 1 && /垂足|距离|垂线|perpendicular|distance/i.test(s)) {
            const fn = equations(s)[0], poly = fn ? formula(fn.fn).poly : undefined;
            if (!poly || poly[2] !== 0)
                return notEnough(q);
            const P = pts[0], a = example('U', 0, poly[0]), b = example('V', 1, poly[0] + poly[1]);
            parts.push(point(P), point(a), point(b), { id: 'line', kind: 'line', from: 'U', to: 'V' }, { id: 'H', kind: 'foot', point: P.id, from: 'U', to: 'V' });
            say = zh ? '从 ' + reading(P) + ' 向直线作垂线，交在 H。' : 'Drop a perpendicular from ' + reading(P) + ' to H.';
        }
        else {
            if (pts.length < 2)
                return notEnough(q);
            const basic = pts.map(point), names = pts.map(p => p.id);
            if (special)
                basic[2] = { kind: 'peak', id: 'C', from: 'A', to: 'B', t: right ? 0 : .5, height: equal ? Math.sqrt(3) / 2 : right && isos ? 1 : .65 };
            if (pts.length === 3 && (equal || isos || right)) {
                const d = pts.map((v, i) => (v.x - pts[(i + 1) % 3].x) ** 2 + (v.y - pts[(i + 1) % 3].y) ** 2).sort((a, b) => a - b);
                const [a, b, c] = d, close = (u, v) => Math.abs(u - v) <= 1e-10 * c;
                if (!a || equal && !close(a, c) || isos && !close(a, b) && !close(b, c) || right && !close(a + b, c))
                    return incomplete(q, '原题给的三点不符合这个三角形条件。', 'The three points do not satisfy that triangle constraint.');
            }
            parts.push(...basic);
            const moving = /(?:动点|点|point\s*)([A-Z])(?:沿着?|在|位于|落在|movesalong|on)(?:线段|边|segment)?([A-Z])([A-Z])/.exec(s.replace(/\s/g, ''));
            if (moving && !names.includes(moving[1]) && names.includes(moving[2]) && names.includes(moving[3])) {
                const P = moving[1], A = moving[2], B = moving[3], others = names.filter(v => ![A, B].includes(v));
                const tri = /(?:三角形|△|triangle)\s*([A-Z]{3})/.exec(s)?.[1];
                const path = tri?.includes(P) ? tri.split('') : others.length ? [A, P, others[0]] : undefined;
                if (path?.some(x => x !== P && !names.includes(x)))
                    return notEnough(q);
                const fraction = numberAfter(s, /\bt|比例/);
                const t = Number.isFinite(fraction) ? fraction : /中点|midpoint/.test(s) ? .5 : undefined;
                if (t === undefined && /(?:[A-Z]{2}\s*(?:=|:|为))|等分点|分之/.test(s))
                    return notEnough(q);
                if (t !== undefined && (t < 0 || t > 1))
                    return notEnough(q);
                parts.push({ id: 'base', kind: 'segment', from: A, to: B }, { id: P, kind: 'mid', from: A, to: B, t: t ?? .25 });
                if (path)
                    parts.push({ id: 'region', kind: 'polygon', points: path });
                const position = zh ? '让 ' + P + ' 沿 ' + A + B + ' 移动，t 表示走过这条边的比例。' : 'Move ' + P + ' along ' + A + B + '. The fraction traveled is t.';
                const intro = t === undefined ? (zh ? '先取 t = 0.25 观察。' : 'Start at t = 0.25. ') : '';
                const then = t === undefined ? [{ say: zh ? '将 t 调到 0.75。固定点不动，比较图形的变化。' : 'Set t to 0.75 and compare without moving any other points.', patch: { set: [{ id: P, t: .75 }], compare: true } }] : [];
                return build(q, { title: zh ? '线段上的动点' : 'Moving along a segment', parts, say: position + intro, focus: gfocus(parts), next: then, example: noSetup });
            }
            if (/动点|moving point/i.test(s))
                return notEnough(q);
            if (pts.length === 2 && /三角形|triangle/i.test(s))
                return notEnough(q);
            if (pts.length === 2)
                parts.push({ id: 'side', kind: 'segment', from: names[0], to: names[1] });
            else if (pts.length === 3 || /多边形|四边形|polygon|quadrilateral/i.test(s))
                parts.push({ id: 'shape', kind: 'polygon', points: names });
            const focus = shapeTarget(s, basic, parts);
            if (focus) {
                parts.push(focus);
                if (focus.kind === 'mid' && pts.length === 3 && /中线|median/i.test(s)) {
                    const from = names.find(id => id !== focus.from && id !== focus.to);
                    parts.push({ id: 'median', kind: 'segment', from, to: focus.id });
                }
                if (focus.mode === 'circumcenter' && /外接圆|circumcircle/i.test(s))
                    parts.push({ id: 'circle', kind: 'circle', center: focus.id, through: names[0] });
            }
            say = (sides ? (zh ? '取 AB 为水平底边。' : 'Take AB as a horizontal base. ') : '') + (zh ? '标出 ' + pts.map(reading).join('、') + '。' : 'Mark ' + pts.map(reading).join(', ') + '.');
            if (focus)
                next.push({ say: focus.kind === 'foot' ? (zh ? '直角记号标出垂足。垂足可能在线段的延长线上。' : 'The right-angle mark locates the foot. It can lie on the extended side.') :
                        (zh ? '拖一个原始顶点，观察依赖它的点怎样跟着变。' : 'Drag a vertex and follow the dependent construction.'), patch: { focus: [focus.id] } });
            else if (special)
                next.push({ say: zh ? '拖动任意一个底端点。顶点的位置由底边决定，约束仍成立。' : 'Move a base endpoint. The apex follows the base and preserves the constraint.', patch: { focus: ['C'] } });
            else if (noSetup && pts.length === 3)
                guess = zh ? '这个三角形的面积是多少？' : 'What is this triangle’s area?';
        }
    }
    return build(q, { title, parts, say, example: noSetup, next, guess, focus: gfocus(parts) });
}
//# sourceMappingURL=math-geometry-plan.js.map