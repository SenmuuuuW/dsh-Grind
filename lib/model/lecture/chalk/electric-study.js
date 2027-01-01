import { coulomb, fmt, mag, n, pair, pos, probeAt } from './motion-calc.js';
/** In a staged point-field lesson a positive, stationary test charge is a
 * direction marker. Older q probes without a stage still measure force. */
export function pureElectric(s, p) {
    if (s.parts.some(part => part.kind !== 'probe' && part.kind !== 'charge'))
        return false;
    if (p.stage === undefined)
        return p.q === undefined;
    return (p.q === undefined || n(p, 'q') > 0) && p.vx === undefined && p.vy === undefined;
}
export function electricSelection(s, p, fields, hidden = false) {
    const stage = hidden ? 0 : n(p, 'stage', 2);
    const visible = stage === 0 ? [] : stage === 1 ? fields.filter(v => s.focus?.includes(v.id)) : fields;
    return { visible, net: stage === 2, directions: stage === 3 };
}
export function direction(v, zh) {
    if (!v.x && !v.y)
        return zh ? '无方向' : 'no direction';
    if (!v.y)
        return v.x > 0 ? (zh ? '向右' : 'right') : (zh ? '向左' : 'left');
    if (!v.x)
        return v.y > 0 ? (zh ? '向上' : 'up') : (zh ? '向下' : 'down');
    return (zh ? '从 +x 逆时针 ' : 'CCW from +x ') + fmt((Math.atan2(v.y, v.x) * 180 / Math.PI + 360) % 360) + '°';
}
export function heading(v, zh) {
    if (!v.x || !v.y)
        return direction(v, zh);
    return zh ? (v.x > 0 ? '右' : '左') + (v.y > 0 ? '上方' : '下方') :
        (v.y > 0 ? 'up' : 'down') + (v.x > 0 ? ' and right' : ' and left');
}
function reason(s, p, v, zh) {
    const source = s.parts.find(a => a.id === v.id);
    const q = n(source, 'q');
    if (!q)
        return zh ? '电荷量为 0，对这里的电场没有贡献。' : 'Zero charge contributes no field.';
    const name = source.id, where = direction(v, zh);
    return zh ? (q > 0 ? '正电荷的场背离 ' : '负电荷的场指向 ') + name + '，在 ' + p.id + ' 处' + where + '。' :
        'At ' + p.id + ' the field points ' + (q > 0 ? 'away from ' : 'towards ') + name + ' (' + where + ').';
}
function combined(E, visible, zh) {
    if (!mag(E))
        return zh ? '矢量和为 0，合场没有方向。' : 'The sum is zero. The net field has no direction.';
    const active = visible.filter(v => mag(v) > 0);
    if (active.some(v => v.y !== 0))
        return zh ? '同一测点的各支电场按 x、y 分量分别相加。' : 'Add the x and y components separately at the same probe.';
    const same = active.every(v => Math.sign(v.x) === Math.sign(E.x));
    return zh ? (same ? '各支电场同向，大小相加。' : '反向的分场互相抵消一部分。') + '合场' + direction(E, zh) + '。' :
        (same ? 'The fields reinforce.' : 'Opposing contributions cancel in part.') + ' The net field points ' + direction(E, zh) + '.';
}
export function electricStudy(s, p, zh, f) {
    const { visible, net, directions } = electricSelection(s, p, f.fields);
    const facts = [p.id + pair(pos(p)) + ' m' + (p.q === undefined ? '' : ' · +' + p.q + ' nC'),
        ...(!directions && p.stage !== 0 ? ['k=' + coulomb(p) + ' N·m²/C²'] : []),
        ...s.parts.filter(a => a.kind === 'charge').map(a => a.id + ' ' + a.q + ' nC ' + pair(pos(a)) + ' m, r=' +
            fmt(Math.hypot(n(a, 'x') - f.position.x, n(a, 'y') - f.position.y)) + ' m'),
        ...visible.map(v => directions ? v.id + ' · E ' + heading(v, zh) : v.id + ' ' + pair(v) + ' N/C ' + direction(v, zh))];
    if (directions)
        return { facts, caption: zh ?
                '分场的方向就是各个源电荷单独作用时，正试探电荷受力的方向。箭头只标方向。' :
                'Each field points along the force that source alone would exert on a positive test charge. Arrows show direction only.' };
    if (net)
        facts.push('E=' + pair(f.E) + ' N/C · |E|=' + fmt(mag(f.E)) + ' N/C · ' + direction(f.E, zh));
    const caption = visible.length === 1 ? reason(s, p, visible[0], zh) :
        net ? combined(f.E, visible, zh) :
            visible.length ? (zh ? '只看选中的源电荷在同一测点的贡献。' : 'Compare the selected fields at the probe.') :
                (zh ? '先量每个电荷到 ' + p.id + ' 的距离。计算时距离用 m。' : 'Read each distance to ' + p.id + '. Use metres in the calculation.');
    return { facts, caption, ...(net ? { prediction: { label: zh ? '场强大小' : 'Electric field magnitude', value: mag(f.E), unit: 'N/C' } } : {}) };
}
export function electricLesson(s, probe, zh) {
    let f;
    try {
        f = probeAt(s, probe);
    }
    catch {
        return { steps: [], why: zh ? '测点与点电荷重合或过近，点电荷公式在该处无定义或无法分辨。' : 'Move the probe away from the point charge.' };
    }
    const steps = [{
            say: zh ? '先标出每个电荷和测点 ' + probe.id + '，再分别量出它们到 ' + probe.id + ' 的距离。' :
                'Locate the sources and ' + probe.id + '. Measure each distance to that same probe.',
            do: { ...s, parts: s.parts.map(p => p === probe ? { ...p, stage: 0 } : p), focus: [probe.id] }
        }];
    // The outer board permits at most nine steps. Large sets can share a
    // component frame, without conflating it with the net-field frame.
    const width = Math.ceil(f.fields.length / 7);
    for (let i = 0; i < f.fields.length; i += width) {
        const group = f.fields.slice(i, i + width);
        const spoken = group.map(v => reason(s, probe, v, zh) + (zh ? '大小为 ' : ' Magnitude: ') + fmt(mag(v)) + ' N/C' + (zh ? '。' : '.')).join(' ');
        steps.push({ say: spoken, do: { type: 'revise', target: s.id, set: [{ id: probe.id, stage: 1 }], focus: group.map(v => v.id) } });
    }
    const magnitude = fmt(mag(f.E)) + ' N/C';
    const result = f.fields.length === 1 ? (zh ? '这里只有一个源，合场就是这一支。' : 'One source supplies the entire field.') : combined(f.E, f.fields, zh);
    steps.push({ say: result + (zh ? '合场大小为 ' : ' Its magnitude is ') + magnitude + (zh ? '。' : '.'),
        do: { type: 'revise', target: s.id, set: [{ id: probe.id, stage: 2 }], focus: [probe.id] } });
    return { steps };
}
//# sourceMappingURL=electric-study.js.map