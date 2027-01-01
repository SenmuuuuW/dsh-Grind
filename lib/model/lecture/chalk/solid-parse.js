import { dot, letters, world } from './solid-space.js';
import { Reading, centre, equal, holeCue, measure, moveCue, number, oriented, radius, regexp, sleeveCue, sliceCue, triples, viewCue } from './solid-words.js';
function body(r, s, id = 'A') {
    const p = { id, kind: 'box' };
    const c = s.match(/长方体|正方体|立方体|圆柱[体形]?|圆锥[体形]?|球体?|圆柱形|底板|矩形块|方块|直四棱柱|\b(?:cube|cuboid|cylinder|cone|sphere|rectangular prism|block|plate)\b/i)?.[0] ?? '';
    const triple = triples(r, s);
    if (/正方体|立方体|^cube$/.test(c)) {
        const size = r.get(s, '棱长|边长|每条棱|side length|edge length|edge|side|长|\\ba\\b') ?? triple.w;
        if (triple.d !== undefined && (triple.d !== size || triple.h !== size))
            r.reject('正方体的 3 条棱应等长。', 'Cube edges must be equal.');
        p.kind = 'cube';
        p.size = r.require(size, '棱长 / edge length');
    }
    else if (/圆[柱锥]|球|cylinder|sphere|cone/.test(c)) {
        p.kind = /球|sphere/.test(c) ? 'sphere' : /圆锥|cone/.test(c) ? 'cone' : 'cylinder';
        p.r = r.require(radius(r, s), '半径 / radius');
        if (p.kind !== 'sphere') {
            p.h = r.require(r.get(s, '高度?|长(?:度)?|height|length|\\bh\\b'), '高 / height');
            const a = oriented(s);
            if (a)
                p.axis = a;
        }
    }
    else {
        if (!c && !triple.w && !/长.{0,16}宽.{0,16}高/.test(s))
            r.reject('还缺实体形状。请给出方块、球、圆柱或圆锥及其尺寸。', 'Specify a box, sphere, cylinder or cone and its dimensions.');
        const en = /block|cuboid|rectangular prism|plate/.test(c);
        p.w = r.require(triple.w ?? r.get(s, en ? 'length|width(?!.*length)|长(?:度)?' : '长(?:度)?|长度'), '长 / x length');
        p.d = r.require(triple.d ?? r.get(s, en ? /length/.test(s) ? 'width|depth' : 'depth' : '宽(?:度)?|进深'), '宽 / y depth');
        p.h = r.require(triple.h ?? r.get(s, '高度?|厚度?|height|thickness|\\bh\\b'), '高 / z height');
    }
    if (/(?:顶点|一角|角点).{0,5}原点|(?:vertex|corner).{0,10}origin/.test(s)) {
        if (p.kind === 'cube')
            p.x = p.y = p.z = Number(p.size) / 2;
        else if (p.kind === 'box') {
            p.x = Number(p.w) / 2;
            p.y = Number(p.d) / 2;
            p.z = Number(p.h) / 2;
        }
    }
    centre(r, s, p);
    if (/(?:底面|顶面|端面)中心|cent(?:re|er) of (?:the )?(?:base|top)/.test(s)) {
        if (/端面中心/.test(s))
            r.reject('请说明是哪一端，才能从端面中心定位整个实体。', 'Identify which end face is given.');
        const direction = /顶面中心|of (?:the )?top/.test(s) ? -1 : 1, key = String(p.axis ?? 'z');
        const height = Number(p.h ?? p.size);
        if (Number.isFinite(height))
            p[key] = Number(p[key] ?? 0) + direction * height / 2;
    }
    return p;
}
export function makeHole(r, s, of, id = 'H') {
    const hole = { id, kind: 'hole', of, r: r.require(radius(r, s), '孔半径 / bore radius') };
    const depth = r.get(s, '孔深|深度?|depth|deep') ?? s.match(regexp('(' + number + ')\\s*' + measure + '?\\s*deep\\b'))?.[1];
    if (depth !== undefined) {
        if (/通孔|through hole/i.test(s))
            r.reject('通孔按厚度贯穿，不另指定盲孔深度。', 'Give a through hole or a blind depth, not both.');
        hole.depth = typeof depth === 'number' ? depth : r.keep(depth);
    }
    else if (/盲孔|blind hole/i.test(s))
        r.reject('盲孔还需要深度。', 'Specify the blind depth.');
    if (/底面向上|下方|从下|从底|负向|from below|from the bottom/.test(s))
        hole.side = '-';
    const a = oriented(s);
    if (a)
        hole.axis = a;
    const u = r.get(s, '(?:横向|向右|x向|偏心量?|right|offset)\\s*(?:(?:偏移|偏|移|by)\\s*)?');
    const v = r.get(s, '(?:向后|y向|backward)\\s*(?:偏移|移|by)?');
    const left = r.get(s, '(?:向左|left)\\s*(?:偏移|偏|移|by)?');
    if (left !== undefined)
        hole.u = -left;
    else if (u !== undefined)
        hole.u = u;
    if (v !== undefined)
        hole.v = v;
    if (/偏心|偏置|offset|eccentric/.test(s) && u === undefined && v === undefined && left === undefined)
        r.reject('偏心孔请注明偏移量和方向。', 'Give the bore offset and direction.');
    return hole;
}
function tube(r, s) {
    const outer = r.get(s, '外径|外直径|outer diameter|outside diameter|\\bod\\b');
    const bore = r.get(s, '内径|内直径|孔径|inner diameter|inside diameter|bore diameter|\\bid\\b');
    const thick = r.get(s, '壁厚|wall thickness');
    const out = r.get(s, '外半径|outer radius') ?? (outer === undefined ? undefined : outer / 2);
    const inner = r.get(s, '内半径|inner radius') ?? (bore === undefined ? undefined : bore / 2);
    const R = r.require(out ?? (inner !== undefined && thick !== undefined ? inner + thick : undefined), '外径 / outer diameter');
    const small = r.require(inner ?? (thick !== undefined ? R - thick : undefined), '内径 / inner diameter');
    if (thick !== undefined && Math.abs(R - small - thick) > 1e-10)
        r.reject('内外径和壁厚不一致。', 'Wall thickness conflicts with the diameters.');
    const axis = oriented(s) ?? 'z', h = r.require(r.get(s, '长度?|高度?|height|length|\\bl\\b'), '轴套长 / sleeve length');
    const sleeve = { id: 'A', kind: 'cylinder', axis, r: R, h, label: r.zh ? '轴套' : 'Sleeve' };
    centre(r, s, sleeve);
    return [sleeve, { id: 'H', kind: 'hole', of: 'A', r: small }];
}
function findShaft(s) {
    const joint = s.match(/(?:插入|装入|穿[过入]|插[进到]|套入|配合于?|装进|fit(?:s|ted)? (?:in|into)|inside)\s*/i);
    if (joint && joint.index !== undefined) {
        const a = s.slice(0, joint.index), b = s.slice(joint.index + joint[0].length);
        if (sleeveCue.test(a) && !sleeveCue.test(b) && /\d/.test(b))
            return [a, b];
        if (sleeveCue.test(b) && !sleeveCue.test(a) && /\d/.test(a))
            return [b, a];
    }
    const m = s.match(/(?:[，,。;]|配一根|和|与|and |with a |配|装一根)?\s*(?:一根|一条)?(?:转轴|圆轴|(?<!管)(?<!中)轴(?![线套向孔]|相?平行|垂直|正交)|shaft\b)/i);
    if (m && m.index !== undefined && m.index > 0 && sleeveCue.test(s.slice(0, m.index)))
        return [s.slice(0, m.index), s.slice(m.index)];
}
export function shaft(r, s, base, id = 'B') {
    const p = { id, kind: 'cylinder', base: base.id, r: r.require(radius(r, s), '轴半径 / shaft radius'),
        h: r.require(r.get(s, '轴长|长度?|高度?|height|length'), '轴长 / shaft length'),
        label: r.zh ? '轴' : 'Shaft', axis: base.axis ?? 'z' };
    const offset = r.get(s, '偏心量?|偏移量?|向右|offset');
    if (offset !== undefined)
        p[p.axis === 'x' ? 'y' : 'x'] = offset;
    return p;
}
function splitBore(s) {
    const m = s.match(/(?:钻|开(?:一|个|孔|直径|半径)|打(?:一|个|孔)|挖|穿(?:一|过)|有(?:一|个)|with (?:a )?|drill(?:ed)? |孔径|孔直径|孔半径|盲孔|通孔|bore\b|hole\b)/i);
    if (!m || m.index === undefined)
        return [s, ''];
    let i = m.index;
    if (!/^(?:钻|开|打|穿|有|with|drill)/.test(m[0])) {
        const head = s.slice(0, i);
        const offset = head.match(regexp('(?:直径|半径|ø|radius|diameter)' + equal + number + '\\s*' + measure + '?\\s*(?:的|的一个|[- ]diameter)?\\s*$'))?.index;
        if (offset !== undefined)
            i = offset;
    }
    return [s.slice(0, i), s.slice(i)];
}
export function stack(r, s, base, id = 'B') {
    const part = body(r, s, id);
    part.base = base;
    part.face = /下[方面]|beneath|under\b/.test(s) ? '-z' : /右边|右侧|right of/.test(s) ? 'x' :
        /左边|左侧|left of/.test(s) ? '-x' : 'z';
    const gap = r.get(s, '间隔|间隙|空隙|gap|apart');
    if (gap !== undefined)
        part.gap = gap;
    return part;
}
function formula(r, s) {
    for (const m of s.matchAll(/([+\-.\d\s]*[xyz](?:\s*[+\-]\s*[\d.]*\s*[xyz])*)\s*=\s*([+\-]?\s*(?:\d+(?:\.\d+)?|\.\d+))/gi)) {
        const lhs = m[1].replace(/\s/g, ''), n = [0, 0, 0];
        if (/(?:轴向|axis)\s*$/i.test(s.slice(0, m.index)))
            continue;
        for (const t of lhs.matchAll(/([+-]?[\d.]*)([xyz])/g)) {
            const raw = t[1], ix = letters.indexOf(t[2]);
            n[ix] += raw === '' || raw === '+' ? 1 : raw === '-' ? -1 : r.keep(raw);
        }
        return { normal: n, pos: r.keep(m[2].replace(/\s/g, '')) };
    }
}
/** A longitudinal cut of a circular shaft has no preferred azimuth unless
 * the wording fixes a normal. A specified normal parallel to the axis is
 * a transverse cut, unlike a *plane* parallel to the axis. */
export function axisSection(s) {
    return !/法线|法向|normal|[xyz]\s*=|[xyz]\s*轴|水平|竖直|正[切剖]|底面|horizontal|vertical/i.test(s) &&
        /轴截面|(?:与|和|沿着?|过|包含|通过)?(?:圆柱|圆锥|圆管|管|中|中心)?轴(?:线)?\s*(?:相?平行|做纵[剖切])|(?:过|平行[于]?|沿着?)\s*(?:圆柱|圆锥|圆管|管|中|中心)?轴线|(?:parallel to|along|through)\s+(?:the\s+)?(?:tube |cylinder )?axis|lengthwise/i.test(s);
}
export function makePlane(r, s, b, id = 'S', existing) {
    const explicit = formula(r, s);
    if (explicit)
        return { id, kind: 'slice', ...explicit };
    const n = s.match(/(?:法向量|法线方向|normal)[^(]*\([^)]+\)/)?.[0];
    const normal = n ? r.point(n) : undefined;
    const row = s.match(/(?:垂直(?:于)?|正交于?|perpendicular to|normal to)\s*(?:the )?([xyz])\s*(?:轴|[- ]axis)?/)?.[1];
    const level = s.match(/(?:平行[于]?|parallel to)\s*(?:the )?([xyz])\s*([xyz])\s*(?:平面|面|[- ]plane)?/)?.[0];
    const along = level ? letters.find(k => !level.includes(k)) : undefined;
    const longitudinal = (!!b.r && axisSection(s)) || /轴截面|沿\s*(?:[xyz]\s*)?(?:圆柱|圆锥|圆管)?轴|纵[向剖切]|过(?:圆柱|圆锥|圆管)?的?(?:中心)?轴|通过[中轴]+线|轴向[剖截]|竖直|vertical|axial section|lengthwise|through (?:the )?axis/.test(s);
    const face = longitudinal ? (b.a === 1 ? 'x' : 'y') : row ?? along ?? (/水平|横切|平行.{0,4}底面|horizontal/.test(s) ? 'z' :
        /平行.{0,4}前|正[剖切]/.test(s) ? 'y' : undefined);
    const axis = face ?? String(existing?.axis ?? letters[b.a]);
    const k = letters.indexOf(axis);
    if (/(?:平行|parallel to).{0,6}[xyz]\s*(?:轴|[- ]axis)/.test(s) && !face && !normal)
        r.reject('只知道平面平行哪条轴还定不下方向，请给法向量。', 'A parallel axis alone does not fix the plane. Give its normal.');
    const fixed = r.get(s, '切面(?:位置)?|平面位置|截面位置|剖切位置|位置|plane position|slice position');
    const distance = r.get(s, '(?:距离?|离|偏离|偏|与)\\s*(?:球心|中心|轴线|圆心|中线|原点)\\s*(?:的距离)?|distance(?: of)?|offset')
        ?? s.match(regexp('(' + number + ')\\s*' + measure + '?\\s*(?:from|away from) (?:the )?(?:cent(?:re|er)|axis)'))?.[1];
    const high = r.get(s, '(?:距|距离|离|从)底(?:面|部)?\\s*(?:向上|往上)?|height above (?:the )?base');
    const through = s.match(/(?:通过|经过|过点|through)\s*(?:点|point)?\s*\([^)]+\)/)?.[0];
    const point = r.get(s, '(?:改|换|移|调|挪|设|变|升|降)(?:成|到|为|至)|(?:move|change|shift) (?:it )?to');
    const p = { id, kind: 'slice' };
    if (normal)
        p.normal = normal;
    else if (/(?:同一|一个|同个).{0,4}顶点.{0,16}(?:三|3)条?棱.{0,4}中点/.test(s) && b.part.kind === 'cube') {
        p.normal = [1, 1, 1];
        p.pos = dot(b.center, p.normal) - b.size[0];
        return p;
    }
    else if (/(?:垂直|orthogonal|perpendicular).{0,15}(?:体对角线|空间对角线|space diagonal|body diagonal)/.test(s)) {
        p.normal = b.part.kind === 'cube' ? [1, 1, 1] : [...b.size];
    }
    else if (/斜切|斜面|斜截|倾斜|oblique|inclined/.test(s)) {
        r.reject('斜切请给平面方程或法向量和位置。', 'Give the plane equation or the normal and offset for an oblique cut.');
    }
    else if (existing?.normal && !face)
        p.normal = existing.normal;
    else
        p.axis = axis;
    if (/(?:斜切|截面|切面).{0,15}(?:过|经过).{0,4}(?:顶点|棱|两点|中点)/.test(s) && !normal)
        r.reject('请给切面法向量或方程，才能按题里的点切开。', 'Provide a normal or plane equation to cut through the given points.');
    if (through) {
        const at = r.point(through);
        if (!at)
            r.reject('切面通过的点需要 3 个坐标。', 'A point on the plane needs three coordinates.');
        p.pos = p.normal ? dot(at, p.normal) : at[k];
        return p;
    }
    const center = p.normal ? dot(b.center, p.normal) : b.center[k];
    const shift = distance === undefined ? undefined : typeof distance === 'number' ? distance : r.keep(distance);
    if (shift !== undefined && shift < 0)
        r.reject('距离不能是负数。', 'A distance cannot be negative.');
    p.pos = fixed ?? point ?? (high === undefined ? center + (shift ?? 0) * (p.normal ? Math.hypot(...p.normal) : 1) :
        b.center[k] - b.size[k] / 2 + high);
    return p;
}
export function parse(r) {
    const s = r.raw;
    if (/(?:两个|多个|[2-9]\s*个).{0,12}孔|holes\b|(?:圆柱|球|正方体|长方体)和(?:圆柱|球|正方体|长方体)/.test(s))
        r.reject('多零件或多孔请逐个标出位置和尺寸。', 'Give a position and dimensions for each solid or bore.');
    let parts = [];
    if (sleeveCue.test(s)) {
        const groups = findShaft(s);
        parts = tube(r, groups?.[0] ?? s);
        if (groups)
            parts.push(shaft(r, groups[1], parts[0]));
    }
    else {
        const m = s.match(/上面[再]?[放叠接加]|顶部[再]?[放叠接加]|叠[上放]|堆[上放]|上[再]?[叠放加]|再加一个|stack(?:ed)? (?:a )?|supporting (?:a )?/i);
        const [main, hole] = holeCue.test(s) ? splitBore(s) : [s, ''];
        const b = body(r, m?.index !== undefined ? s.slice(0, m.index) : main);
        parts = [b];
        if (m?.index !== undefined)
            parts.push(stack(r, s.slice(m.index), b.id));
        if (hole)
            parts.push(makeHole(r, hole, b.id));
    }
    if (r.unit)
        parts[0].unit = r.unit;
    const b = world({ type: 'chalk', domain: 'solid', id: 'Q', parts }).bodies[0];
    if (sliceCue.test(s) || /轴截面|过(?:圆柱|圆锥|圆管)?的?(?:中心)?轴线/.test(s) || /=[\s+-]*\d/.test(s) && /[xyz]\s*=/.test(s))
        parts.push(makePlane(r, s, b));
    if (viewCue.test(s))
        parts.push({ id: 'V', kind: 'views' });
    if (moveCue.test(s) && parts.some(p => p.id === 'B')) {
        const d = r.get(s, '拆开|拉开|移开|separate by');
        if (d === undefined)
            r.reject('请告诉我沿轴向拆开多少。', 'Specify the separation distance.');
        parts.push({ id: 'M', kind: 'move', of: 'B', ['d' + letters[b.a]]: d });
    }
    r.done();
    return parts;
}
//# sourceMappingURL=solid-parse.js.map