import { axes, letters, pretty, world } from './solid-space.js';
import { fits, footprint, section, volume } from './solid-section.js';
import { formulas, turnedVolume } from './solid-revolve.js';
import { fnName } from '../fn-name.js';
const glossary = {
    cube: ['正方体', 'cube'], box: ['长方体', 'cuboid'], sphere: ['球', 'sphere'], cone: ['圆锥', 'cone'],
    cylinder: ['圆柱', 'cylinder'], slice: ['剖切平面', 'cutting plane'], views: ['三视图', 'first-angle views'],
    revolve: ['旋转体', 'solid of revolution'],
    move: ['位移', 'translation'], hole: ['孔', 'bore'],
};
export function label(p, zh) {
    const name = p.label ?? p.name;
    return String(name ?? glossary[p.kind]?.[zh ? 0 : 1] ?? p.id);
}
/** 曲线用哪个字母写：绕 x 轴写 y = f(x)，绕 y 轴写 x = g(y)。 */
export function curveNames(b) {
    const own = letters[b.a], other = b.a === 0 ? 'y' : b.a === 1 ? 'x' : 'r';
    return formulas(b.part).map(fn => fnName(own === 'x' ? fn : fn.replace(/(?<![a-zA-Z])x(?![a-zA-Z])/g, own), other));
}
/** 端点常是 π 的几分之几，导师只能写成小数。 */
function place(n) {
    const k = [1, 2, 3, 4, 6].find(d => n !== 0 && Math.abs(n * d / Math.PI - Math.round(n * d / Math.PI)) < 2e-4 * d && Math.round(n * d / Math.PI) !== 0);
    if (!k)
        return pretty(n);
    const m = Math.round(n * k / Math.PI);
    return `${m < 0 ? '−' : ''}${Math.abs(m) === 1 ? '' : Math.abs(m)}π${k === 1 ? '' : '/' + k}`;
}
export function dimensions(b, unit, zh) {
    if (b.revolved)
        return `${label(b.part, zh)} · ${curveNames(b).join(zh ? ' 和 ' : ' and ')} · ${letters[b.a]} ${zh ? '从' : 'from'} ${place(b.revolved.from)} ${zh ? '到' : 'to'} ${place(b.revolved.to)}`;
    const size = b.r ? `Ø${pretty(b.r * 2)}` + (b.part.kind === 'sphere' ? '' : ` × ${pretty(b.size[b.a])}`) : b.size.map(pretty).join(' × ');
    return `${label(b.part, zh)} ${size}${unit ? ' ' + unit : ''}`;
}
export function boreSize(h, unit, zh) {
    const face = h.blind ? (zh ? '盲孔' : 'blind bore') : (zh ? '通孔' : 'through bore');
    return `${face} Ø${pretty(2 * h.r)}${unit}` + (h.blind ? ` · ${zh ? '深' : 'depth '}${pretty(h.size[h.a])}${unit}` : '');
}
export function equation(p) {
    const e = axes.flatMap(i => {
        const v = p.n[i];
        return v ? [(v > 0 ? '+' : '−') + (Math.abs(v) === 1 ? '' : pretty(Math.abs(v))) + letters[i]] : [];
    }).join('').replace(/^\+/, '');
    return `${e} = ${pretty(p.pos)}`;
}
export function sectionName(s, zh) {
    const t = (a, b) => zh ? a : b;
    if (s.outline === 'empty')
        return t('未切到实体', 'Outside');
    if (s.outline === 'point')
        return t('交于 1 点', 'One point');
    if (s.outline === 'edge')
        return t('交于 1 条线', 'One segment');
    if (s.inner)
        return t('圆环', 'Annulus');
    if (s.outline === 'disk' && s.body.revolved)
        return t('圆盘', 'Disk');
    if (s.outline === 'oblique' && s.body.revolved)
        return t('斜截面', 'Oblique section');
    if (s.removed > 0) {
        const hole = s.body.holes[0];
        if (s.outline === 'disk' && s.body.holes.length === 1 && hole && !hole.part.u && !hole.part.v)
            return t('圆环', 'Annulus');
        return t('扣除孔的部分', 'Bore subtracted');
    }
    if (s.outline === 'polygon') {
        const k = s.points.length;
        return t(`${k} 边形`, ['', '', '', 'Triangle', 'Quadrilateral', 'Pentagon', 'Hexagon'][k] ?? `${k}-gon`);
    }
    const names = {
        rectangle: t('矩形', 'Rectangle'), triangle: t('三角形', 'Triangle'), disk: t('圆面', 'Disk'),
        ellipse: t('椭圆面', 'Ellipse'), arc: t('被端面截断的曲边形', 'Clipped curved section'), oblique: t('圆锥斜截面', 'Oblique cone section'),
        profile: t('过轴的截面', 'Section through the axis'),
    };
    return names[s.outline];
}
export function squared(u, zh) { return u ? ' ' + u + '²' : zh ? ' 平方单位' : ' sq units'; }
const coord = (v) => '(' + v.map(pretty).join(', ') + ')';
export function insight(w, zh) {
    const t = (a, b) => zh ? a : b;
    const fit = fits(w)[0], p = w.plane;
    if (fit && w.bodies.length === 2) {
        const gap = pretty(Math.abs(fit.gap)) + w.unit;
        if (!fit.overlap)
            return t('轴和孔现在沿轴向分开了。对着同一条轴线推回去。', 'The shaft is clear of the bore. Slide it back along the common axis.');
        if (fit.gap < 0)
            return t(`轴在最窄处多出 ${gap}。图里两件相交，刚性装配会卡住。`, `The shaft overlaps the wall by ${gap}. The rigid parts cannot fit in that pose.`);
        if (!fit.gap)
            return t('轴面恰好贴着孔壁，最小间隙为 0。', 'The shaft just touches the wall. Minimum clearance is 0.');
        return fit.eccentricity ? t(`轴偏了，最窄的间隙只剩 ${gap}。`, `The offset leaves just ${gap} at the narrowest point.`) :
            t(`轴和孔同心，直径差由两边平分，每边空出 ${gap}。`, `The concentric gap is shared by two sides, ${gap} each.`);
    }
    if (p) {
        const list = w.bodies.map(b => section(b, p)), s = list.find(s => s.removed > 0) ?? list.find(s => s.outline !== 'empty');
        if (!s)
            return t('切面落在实体外。沿法线拖回来，碰到材料才会出现截面。', 'The plane misses the solid. Slide it back until it reaches material.');
        if (s.body.revolved && p.axis === s.body.a && s.outline !== 'empty')
            return s.inner ? t(`切出来是圆环。外半径 ${pretty(s.radius)} 看外面那条曲线，内半径 ${pretty(s.inner)} 看里面那条。`, `The slice is a washer. The outer curve gives ${pretty(s.radius)}, the inner curve ${pretty(s.inner)}.`) :
                t(`切出来是圆盘，半径就是曲线在这里到轴的距离 ${pretty(s.radius)}。`, `The slice is a disk. Its radius is the distance from the axis to the curve, ${pretty(s.radius)}.`);
        if (s.outline === 'profile')
            return t('过轴切开，露出来的就是原来那条曲线和它在轴另一边的倒影。', 'Cut through the axis, it shows the curve and its mirror image.');
        if (s.outline === 'point' || s.outline === 'edge')
            return t('这里只接触到点或线，截面面积为 0。', 'Only a point or line is touched. The section has zero area.');
        if (s.removed > 0 && s.body.holes.some(h => h.blind) && s.body.holes.some(h => !h.blind))
            return t('顺着两个孔往下看。盲孔底下还剩一层材料，通孔一直穿到另一端。', 'Follow the bores. The blind one leaves a floor. The through bore reaches the opposite face.');
        if (s.removed > 0)
            return t('斜线只画在切到的材料上。孔里是空的，这部分要从面积里扣掉。', 'Hatching marks material cut by the plane. Subtract the empty opening.');
        if (s.body.holes.length)
            return t('这刀没切进孔里，即使从斜上方能看见孔口，截面也没有空洞。', 'The mouth is visible from above, but this plane misses the bore.');
        if (s.body.part.kind === 'sphere')
            return t(`球半径 R 不变。球心到切面的距离 d 是 ${pretty(s.distance)}${w.unit}，d 越大，截圆半径 r 越小。`, `Keep R fixed. As the distance d (${pretty(s.distance)}${w.unit}) increases, the section radius r shrinks.`);
        if (s.body.part.kind === 'cone')
            return p.axis === s.body.a ? t('同一只圆锥，靠近锥尖的截面半径更小。', 'The closer this slice is to the tip, the smaller its radius.') : t('斜切时，切面可能同时碰到底面和侧面。', 'An inclined cut can meet both the base and curved side.');
        if (s.outline === 'polygon')
            return t('沿截面边缘走一圈。平面每穿过 1 个面，就多出 1 条边。', 'Follow the boundary. Each face crossed contributes one edge.');
        if (s.outline === 'disk')
            return t('平行于圆柱底面移动切面，圆的大小不变。', 'Slide parallel to the base. The circle keeps the same radius.');
        if (s.outline === 'rectangle')
            return t('矩形的宽是圆上的一条弦。只有切面过轴线，宽才等于直径。', 'The width is a chord. It equals the diameter only through the axis.');
        return t('正对切面看。靠近端面时，端面会把原来的曲线截短。', 'Look squarely at the section. The cylinder ends can trim its curve.');
    }
    if (w.views)
        return t('主、俯视图对齐长度，主、左视图对齐高度。', 'Front and top share length. Front and left share height.') +
            (w.bodies.some(b => b.holes.length) ? t('虚线标出被挡住的孔壁。', ' Dashes mark the hidden bore walls.') : '');
    if (w.end)
        return t('沿位移方向拆开，跟着同一件零件看它原来贴着哪里。', 'Separate the parts along the chosen direction and follow the mating faces.');
    if (w.bodies.some(b => b.revolved))
        return t('曲线上的每个点绕轴转一圈，都画出一个圆。', 'Each point of the curve sweeps out a circle around the axis.');
    if (w.bodies.some(b => b.holes.length))
        return t('转到孔的轴向看孔口，再沿轴线切开看孔底。', 'Look along the bore, then cut lengthwise to inspect its bottom.');
    if (w.bodies.length > 1)
        return t('转过来看看，投影重叠的地方也可能隔着一段距离。', 'Rotate the parts. Overlap in a projection can hide a gap.');
    return t('转动实体，变的是你看它的方向，尺寸保持不变。', 'Turning the view changes the silhouette while the dimensions stay fixed.');
}
export function study(scene, zh) {
    const w = world(scene), { unit: u, plane: p } = w, t = (a, b) => zh ? a : b, facts = [];
    for (const b of w.bodies) {
        if (b.revolved)
            facts.push(`${b.part.id} · ${dimensions(b, u, zh)} · ${t('体积', 'volume')} ≈ ${pretty(turnedVolume(b.revolved))}π ≈ ${pretty(volume(b))}`);
        else
            facts.push(`${b.part.id} · ${dimensions(b, u, zh)} · ${t('中心', 'centre')} ${coord(b.center)}${u}` +
                (b.r && b.part.kind !== 'sphere' ? ` · ${letters[b.a]} ${t('轴', 'axis')}` : '') +
                ` · ${t('体积', 'volume')} ≈ ${pretty(volume(b))}${u ? u + '³' : t(' 立方单位', ' cubic units')}`);
        for (const h of b.holes)
            facts.push(`${h.part.id} → ${b.part.id} · ${boreSize(h, u, zh)} · ${letters[h.a]} ${t('轴', 'axis')} · ${coord(h.center)}${u}`);
    }
    const gap = fits(w)[0];
    if (gap)
        facts.push(`${gap.shaft.part.id} / ${gap.hole.part.id} · ${t('最小径向间隙', 'min radial clearance')} ${pretty(gap.gap)}${u} · ${t('轴向重叠', 'axial overlap')} ${pretty(gap.overlap)}${u}`);
    let prediction;
    if (p) {
        facts.push(`${p.part.id} · ${equation(p)}${u}`);
        for (const b of w.bodies) {
            const s = section(b, p);
            facts.push(`${b.part.id} · ${sectionName(s, zh)}` +
                (s.radius !== undefined ? ` · ${s.inner ? 'R' : 'r'} ≈ ${pretty(s.radius)}${u}` : '') + (s.inner ? ` · r ≈ ${pretty(s.inner)}${u}` : '') +
                (s.area !== undefined ? ` · ${t('截面积', 'area')} ≈ ${pretty(s.area)}${squared(u, zh)}` : ''));
            if (w.bodies.length === 1) {
                if (s.outline === 'polygon' && !b.holes.length)
                    prediction = { label: t('截面边数', 'Sides of section'), value: s.points.length };
                else if (s.area !== undefined)
                    prediction = { label: t('截面积', 'Section area'), value: s.area, unit: squared(u, zh).trim() };
            }
        }
    }
    else if (gap)
        prediction = { label: t('最小径向间隙', 'Min radial clearance'), value: gap.gap, unit: u };
    if (w.views)
        facts.push(`${t('整件长 × 宽 × 高', 'Assembly X × Y × Z')} ${footprint(w).map(pretty).join(' × ')}${u}`);
    return { facts, end: w.end, caption: insight(w, zh), prediction };
}
//# sourceMappingURL=solid-explain.js.map