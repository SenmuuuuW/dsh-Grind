import { clockOf, fmt, level, mag, motionAt, n, pair, pos, probeAt, trace, where } from './motion-calc.js';
import { timeReading } from './motion-clock.js';
import { electricStudy, pureElectric } from './electric-study.js';
import { conflict, plan, score } from './motion-words.js';
export { conflict };
const allowed = {
    body: 'm x y vx vy g slope mu static speed', force: 'fx fy value angle start end', clock: 'duration steps',
    ray: 'n angle', layer: 'n depth', charge: 'x y q', probe: 'x y q vx vy k stage', uniform: 'ex ey bz',
};
function settings(p) {
    if (!Object.hasOwn(allowed, p.kind))
        return ['Unknown motion part ' + p.kind];
    const m = allowed[p.kind].split(' ');
    const bad = Object.keys(p).filter(k => !['id', 'kind', 'label'].includes(k) && !(k === 'on' && p.kind === 'force') &&
        !(k === 'read' && p.kind === 'clock' && ['speed', 'vx', 'vy', 'along'].includes(String(p.read))) &&
        !(k === 'shape' && p.kind === 'body' && (p.shape === 'ball' || p.shape === 'block')) &&
        (!m.includes(k) || typeof p[k] !== 'number' || Math.abs(n(p, k)) > 1e12));
    const warnings = [];
    const valid = (condition, message) => {
        if (!condition)
            warnings.push(p.id + ' · ' + message);
    };
    valid(!bad.length, 'Check these fields and units: ' + bad.join(', '));
    valid(p.label === undefined || typeof p.label === 'string' && p.label.length <= 30, 'label must be short');
    const has = (...fields) => fields.every(k => typeof p[k] === 'number');
    switch (p.kind) {
        case 'body':
            valid(p.m === undefined || n(p, 'm') >= 1e-9, 'mass must be positive (at least 10⁻⁹ kg here)');
            valid(n(p, 'g') >= 0 && (!n(p, 'g') || has('m')), 'g is a non-negative magnitude and needs m in kg');
            valid(n(p, 'mu') >= 0 && n(p, 'static', n(p, 'mu')) >= n(p, 'mu'), 'need μs ≥ μk ≥ 0');
            valid(Math.abs(n(p, 'slope')) < 90, 'use −90° < slope < 90°');
            valid(p.slope === undefined || p.vx === undefined && p.vy === undefined, 'use speed along the surface, not vx,vy');
            break;
        case 'force':
            valid(typeof p.on === 'string' && ((has('value', 'angle') && n(p, 'value') >= 0 && p.fx === undefined && p.fy === undefined) ||
                (has('fx', 'fy') && p.value === undefined && p.angle === undefined)), 'specify on and either fx,fy or value ≥ 0,angle');
            valid(n(p, 'start') >= 0 && n(p, 'end', Infinity) > n(p, 'start'), 'use 0 ≤ start < end');
            valid(Math.abs(n(p, 'angle')) <= 3600, 'check angle in degrees');
            break;
        case 'charge':
        case 'probe':
            valid(has('x', 'y') && (p.kind === 'probe' || has('q')), 'give position in m and charge in nC');
            valid(p.k === undefined || n(p, 'k') > 0, 'k must be the positive SI Coulomb constant in N·m²/C²');
            valid(p.stage === undefined || [0, 1, 2, 3].includes(n(p, 'stage')), 'use stage 0 for positions, 1 for selected fields, 2 for the net field or 3 for directions only');
            break;
        case 'uniform':
            valid(['ex', 'ey', 'bz'].some(k => has(k)), 'supply the uniform field components in N/C or T');
            break;
        case 'clock':
            valid(n(p, 'duration') > 0 && n(p, 'duration') <= 1e4, 'duration must be in (0, 10000] s');
            valid(p.steps === undefined || Number.isInteger(p.steps) && n(p, 'steps') >= 1 && n(p, 'steps') <= 1000, 'use 1…1000 frames');
            break;
        case 'ray':
            valid(has('angle') && Math.abs(n(p, 'angle')) < 90, 'give incidence from the normal between −90° and 90°');
            valid(n(p, 'n') > 0 && n(p, 'n') <= 10, 'index must be in (0,10]');
            break;
        case 'layer':
            valid(n(p, 'n') > 0 && n(p, 'n') <= 10 && n(p, 'depth', 1) > 0, 'index must be in (0,10] and thickness positive');
    }
    return warnings;
}
function check(s) {
    const invalid = s.parts.flatMap(settings);
    if (invalid.length)
        return invalid;
    const family = where(s);
    const groups = { body: ['body', 'force', 'clock'], ray: ['ray', 'layer'], probe: ['charge', 'probe', 'uniform'] };
    const parts = (kind) => s.parts.filter(p => p.kind === kind);
    if (s.parts.some(p => !groups[family].includes(p.kind)))
        return ['Keep the bodies, the electric field and the layered ray in separate frames.'];
    if (family === 'ray') {
        if (parts('ray').length !== 1 || parts('layer').length > 8 || !parts('layer').length)
            return ['Use one ray, then 1–8 layers in order.'];
        if (trace(s).some(leg => !Number.isFinite(mag(leg.stop))))
            return ['The ray extends beyond the supported drawing range.'];
    }
    else if (family === 'body') {
        const bodies = parts('body');
        if (bodies.length > 5 || parts('force').length > 14 || parts('clock').length > 1)
            return ['At most 5 bodies and 14 applied forces, with one optional clock.'];
        if (parts('force').some(f => !bodies.some(b => b.id === f.on)))
            return ['Each force must refer to a visible body with on.'];
        const time = clockOf(s);
        if (!time && parts('force').some(f => n(f, 'start') || f.end !== undefined))
            return ['Time-dependent forces need a clock.'];
        for (const b of bodies) {
            if (time?.read === 'along' && b.slope === undefined)
                return ['The along-surface component needs a surface.'];
            if (time && !b.m)
                return ['A trajectory needs mass in kg. For a free-body diagram alone omit the clock.'];
            try {
                const final = motionAt(s, b, time ? n(time, 'duration') : 0);
                if (mag(final.position) > 1e14)
                    return ['Check SI units. Displacement exceeds the supported scale.'];
            }
            catch (e) {
                return [e.message];
            }
        }
    }
    else {
        if (parts('probe').length !== 1 || parts('charge').length > 10 || !parts('charge').length && !parts('uniform').length)
            return ['Use one probe with at least one source and at most 10 point charges.'];
        const probe = parts('probe')[0];
        if (probe.stage !== undefined && !pureElectric(s, probe))
            return ['For a staged point field omit velocity and uniform fields. Use a positive test charge or omit q.'];
        if (probe.stage === 1 && !parts('charge').some(c => s.focus?.includes(c.id)))
            return ['Focus on the source charges to show at stage 1.'];
        try {
            probeAt(s, probe);
        }
        catch (e) {
            return [e.message];
        }
    }
    return [];
}
export function bodyOf(s) {
    const focus = s.parts.find(p => p.id === s.focus?.at(-1));
    return (focus?.kind === 'body' ? focus : s.parts.find(p => p.id === focus?.on)) ?? s.parts.find(p => p.kind === 'body');
}
export function study(s, zh) {
    const family = where(s);
    if (family === 'body') {
        const b = bodyOf(s), clock = clockOf(s);
        const t = clock ? n(clock, 'duration') * level(s) : 0;
        const m = motionAt(s, b, t, zh);
        const x = mag(m.net), contact = b.slope !== undefined;
        const facts = s.parts.filter(p => p.kind === 'body').map(p => {
            const v = motionAt(s, p, t, zh);
            return [p.id, ...v.forces.map(f => f.label + pair(f) + ' N'), 'ΣF=' + pair(v.net) + ' N', p.m ? 'a=' + pair(v.acceleration) + ' m/s²' : '',
                clock ? 't=' + fmt(t) + ' s, r=' + pair(v.position) + ' m, v=' + pair(v.velocity) + ' m/s' : ''].filter(Boolean).join(' · ');
        });
        const slowing = clock && x > 0 && m.velocity.x * m.net.x + m.velocity.y * m.net.y < 0;
        const caption = contact && b.g === undefined && !n(b, 'mu') && !n(b, 'slope') ?
            (zh ? '只算水平方向。重力与支持力在竖直方向抵消。' : 'Horizontal motion only. Weight and support balance vertically.') : slowing ? (zh ? '合力在阻碍运动，物体先减速。' : 'The net force opposes motion, so the body slows down.') : contact ? (m.hold ? (zh ? '静摩擦在限度内抵消沿面外力。' : 'Static friction balances the tangential load within its limit.') :
            n(b, 'mu') ? (zh ? '滑动摩擦反向于相对滑动。' : 'Kinetic friction opposes sliding.') : (zh ? '支持力只抵消压向表面的分量。' : 'The normal balances only the inward component.')) :
            !x ? (zh ? '合力为 0 时，速度保持原样。' : 'Zero net force leaves velocity unchanged.') :
                m.forces.length > 1 ? (zh ? '把各力首尾相接，合力从起点指向终点。' : 'Add the arrows tip to tail. The resultant joins the start to the finish.') :
                    zh ? '只计图中列出的力。' : 'Only the displayed forces are included.';
        return { facts, end: clock ? n(clock, 'steps', 120) : 0, caption, prediction: clock ? timeReading(clock, b, m, zh) :
                { label: zh ? '合力大小' : 'Net force', value: x, unit: 'N' } };
    }
    if (family === 'probe') {
        const p = s.parts.find(x => x.kind === 'probe'), f = probeAt(s, p);
        if (pureElectric(s, p))
            return electricStudy(s, p, zh, f);
        const facts = [p.id + pair(pos(p)) + ' m', ...f.fields.map(v => v.id + ' ' + pair(v) + ' N/C'), 'E=' + pair(f.E) + ' N/C',
            'Bz=' + fmt(f.B) + ' T', ...(p.q !== undefined ? ['qE=' + pair(f.electric) + ' nN', 'q(v × B)=' + pair(f.magnetic) + ' nN', 'F=' + pair(f.total) + ' nN'] : [])];
        return { facts, caption: p.q !== undefined && f.B ? (zh ? '磁力垂直于速度，电力沿电场或与之相反。' : 'Magnetic force is perpendicular to velocity. Electric force follows the sign of q.') :
                zh ? '在同一个测点叠加场强。只看这一瞬间。' : 'Sum the fields at one point. An instantaneous view.',
            prediction: p.q !== undefined ? { label: zh ? '合力大小' : 'Net force', value: mag(f.total), unit: 'nN' } :
                { label: zh ? '场强大小' : 'Electric field magnitude', value: mag(f.E), unit: 'N/C' } };
    }
    const legs = trace(s);
    const end = legs.length - 1;
    const index = Math.min(s.at ?? end, end);
    const beam = legs[index];
    const caption = beam.mode === 'reflect' ? (zh ? '另一侧没有传播的折射光，光沿原介质返回。' : 'Total internal reflection sends the ray back through the incident medium.') :
        beam.mode === 'critical' ? (zh ? '到达临界角，折射方向沿界面。' : 'At the critical angle the transmitted direction is along the boundary.') :
            zh ? '角度从法线量起。折射率只决定方向，层厚影响横向偏移。' : 'Measure from the normal. Thickness changes the offset, not the angle.';
    return { facts: legs.slice(0, index + 1).map(l => l.id + ' ' + l.mode + ' ' + fmt(l.incident) + '° → ' + fmt(l.angle) + '°'),
        end, caption, prediction: { label: zh ? '第一个界面' : 'First boundary', value: legs[1].mode === 'transmit' ? 0 : legs[1].mode === 'critical' ? 1 : 2,
            choices: zh ? ['穿过界面', '沿界面', '全反射'] : ['Transmit', 'Along boundary', 'Total reflection'] } };
}
/** Same unit contract in the short domain guide and in the full manual. */
export const motionKit = {
    body: 'For velocity over time use track:true and clock.read = "speed" (magnitude), "vx", "vy", or "along" (surface). Use force.start/end in seconds to switch forces. body {id,shape?:ball|block,m? kg,x?,y?,g? positive down,slope? degrees,mu?,static?,speed? signed along slope OR vx?,vy?}, force {on:bodyId,fx,fy OR value,angle in degrees CCW from +x, start?,end?} in N, clock {duration} s only for known motion. Coordinates in m, +y up. Gravity only when g is supplied. at = seconds on the clock. Use slope:0 for speed on a horizontal track.',
    light: 'ray {angle signed degrees from normal,n} followed by layer {n,depth?} for each parallel layer. Include the outside medium as the last layer. at counts interfaces crossed.',
    field: 'charge {x,y,q in nC}, uniform {ex?,ey? N/C, bz? T out of page}, probe {x,y,q? nC,vx?,vy?,k?,stage?}. Use metres and the given full SI k (e.g. 9e9), omit k for vacuum default. Point sources only: stage 0 positions, 1 focused source fields, 3 all directions without magnitudes, 2 sum. Stages show E in N/C. A positive stationary probe may mark direction. Omit stage for force on q. For several sources, use one charge per source and one probe. Show positions, then directions. Keep the sum hidden until the learner answers.',
};
/** 只说了在面上滑、没提坡度，就是平地。 */
const flat = (p) => p.kind === 'body' && p.slope === undefined && p.vx === undefined && p.vy === undefined &&
    ['mu', 'static', 'speed'].some(k => p[k] !== undefined) ? { ...p, slope: 0 } : p;
export const engine = { fill: flat,
    domain: 'motion', check, study, score, plan, conflict,
    guide: 'Use one assembly. ' + Object.values(motionKit).join(' ') + ' Guess net force (clock: speed), field or first interface.'
};
//# sourceMappingURL=motion.js.map