import { formula } from './wave-formula.js';
import { axisUnit, factor, freq, length, num, say, scaled, seconds, tau, yValue } from './wave-units.js';
import { sample, solve } from './wave-solve.js';
export function pointName(field, zh) {
    if (field.local)
        return zh ? '同一测点' : 'One location';
    return `${field.point.id ? field.point.id + ' · ' : ''}x = ${length(field.point.x)}`;
}
export function component(source, field, zh) {
    const z = say(zh), p = source;
    const where = p.origin ? z(`在 ${length(p.origin)} 处`, ` at ${length(p.origin)}`) : '';
    const values = [p.id + (p.sign === 1 ? ' →' : p.sign === -1 ? ' ←' : ''), yValue(p.amplitude, field.unit, zh), freq(p.hz)];
    if (p.sign)
        values.push(`λ = ${length(p.wavelength)}`, scaled(p.speed, 'm/s'));
    values.push(`${p.form} · ${z('初相', 'initial phase')} ${num(p.phase)}°${where}`);
    return values.join(' · ');
}
export function movement(n, r, zh) {
    const z = say(zh);
    const name = n.unit === 'relative' ? z('变化率', 'Rate') : z('竖直速度', 'Vertical velocity');
    const unit = n.unit === 'relative' ? '/s' : n.unit + '/s';
    return `${name} ${num(r.rate / factor(n.unit), 4)} ${unit}`;
}
/** At one point a sum of equal-frequency signals is harmonic at that same frequency. */
export function extremaOfMotion(s, zh) {
    const { field: n, reading: r } = s, z = say(zh);
    if (n.unit === 'relative')
        return;
    const hz = n.sources.find(w => w.amplitude)?.hz ?? n.selected.hz;
    if (n.sources.some(w => w.amplitude && w.hz !== hz))
        return;
    const peak = tau * hz * r.size / factor(n.unit), acceleration = peak * tau * hz;
    return {
        speed: z(`该点的最大速率为 ${num(peak)} ${n.unit}/s`, `Peak speed here is ${num(peak)} ${n.unit}/s`),
        acceleration: z(`该点的最大加速度大小为 ${num(acceleration)} ${n.unit}/s²`, `Peak acceleration magnitude here is ${num(acceleration)} ${n.unit}/s²`),
    };
}
export function forecast(s, zh) {
    const { field: n, reading: r } = s, z = say(zh);
    const places = n.local ? '' : `${pointName(n, zh)} · `;
    const result = n.unit === 'relative' ? z('合成值', 'sum') : n.sources.length === 1 ? z('位移', 'displacement') : z('合位移', 'net displacement');
    return z(`${places}t = ${seconds(r.t)}。猜一下这里的${result}。`, `${places}t = ${seconds(r.t)}. Predict the ${result} here.`);
}
export function cause(s, zh) {
    const { reading: r, field: n, pattern: p } = s, z = say(zh);
    if (!n.bound)
        return z('每列波的振幅都为 0。', 'All source amplitudes are zero.');
    if (p.kind === 'cancelled')
        return z('把所有分量相加，合成结果一直为 0。', 'The components cancel in their sum.');
    if (p.kind === 'standing' && r.size === 0)
        return z('这里是波节，两边来的波在这儿始终相消。', 'This is a node. The opposing waves always cancel here.');
    if (r.waves.length >= 2 && r.waves.length <= 4) {
        const sum = r.waves.map((item, i) => {
            const v = item.y / factor(n.unit);
            return (i === 0 ? '' : v < 0 ? ' − ' : ' + ') + num(i === 0 ? v : Math.abs(v));
        }).join('');
        return z(`此刻把带正负号的值相加，${sum} ≈ ${num(r.y / factor(n.unit))} ${axisUnit(n.unit, true)}。`, `Add the signed values at this instant. ${sum} ≈ ${num(r.y / factor(n.unit))} ${axisUnit(n.unit, false)}.`);
    }
    return describe(s, zh);
}
export function describe(s, zh) {
    const { reading: r, field: n, pattern: p } = s, z = say(zh);
    if (!n.bound)
        return z('每列波的振幅都是 0。调大一个振幅就能看到变化。', 'Every source is at zero amplitude. Increase one to see its contribution.');
    if (p.kind === 'cancelled')
        return z('各个分量都还在。它们的和在每一刻都是 0。', 'The components are present, but their sum stays zero at every instant.');
    if (p.kind === 'standing') {
        if (!r.size)
            return z('选中的点是波节。时间往前走，这一点依旧不动。再把测点移到相邻的波腹。', 'This probe is at a node. It stays still. Move to the next antinode for comparison.');
        return z('一次经过零位不算波节。空心圆标出的那些点，每一刻都停在零位。', 'Crossing zero once does not make a node. The open circles stay at zero at every instant.');
    }
    if (p.kind === 'partial')
        return z(`两边来的振幅不同，振动最弱的地方仍有 ${yValue(p.envelope.low, n.unit, zh)} 的振幅。`, `The opposing amplitudes differ. Even the quietest point has amplitude ${yValue(p.envelope.low, n.unit, zh)}.`);
    if (p.beats) {
        const b = p.beats;
        if (!b.slow)
            return z('两种频率相差较大。虚线给出合成振幅的界限，不能把它当作一列慢波。', 'The frequencies are far apart. The dashed envelope bounds the sum and is not a separate slow wave.');
        if (n.local && !b.low && !r.size)
            return z('两支箭头等长、方向相反。首尾相接正好回到原点，合成振幅降到 0。', 'The two vectors are equal and opposite. Their tips lead back to the origin and the envelope reaches zero.');
        if (b.low)
            return z(`相位相反时还剩 ${yValue(b.low, n.unit, zh)} 的振幅。两列波原来的振幅不同，抵消不尽。`, `At opposite phases, ${yValue(b.low, n.unit, zh)} of amplitude remains. The two amplitudes differ.`);
        return z('从一次最强到下一次最强，快的那列恰好多转了 1 圈。虚线只标振幅，实线才是此刻的值。', 'Between envelope maxima, the faster wave gains one turn. The dashed envelope gives the amplitude. The solid trace gives the value.');
    }
    if (p.kind === 'constant' && n.sources.filter(w => w.amplitude).length === 1)
        return z('看箭头尖端的高度。同一时刻，时间图上的点也在这个高度。', 'The arrow tip and the point on the time trace are at the same height.');
    if (p.kind === 'constant')
        return z('各列同频，频率差为 0，没有拍。固定测点后，合成振幅也固定。', 'Equal frequencies have zero difference. There are no beats and the amplitude stays constant at a fixed point.');
    if (n.sources.length === 1 && !n.local) {
        const right = n.selected.sign === 1;
        if (n.unit === 'relative')
            return z('跟着上图的波峰走，再看固定位置的数值怎样变化。', 'Follow the crest in space, then watch the signal at a fixed position.');
        const dir = right ? z('右', 'right') : z('左', 'left');
        const state = r.rate === 0 ? z('正要转向', 'about to reverse') : r.rate > 0 ? z('正在上升', 'rising') : z('正在下降', 'falling');
        return z(`波峰往${dir}走。标出的绳结${state}，它的 x 坐标没有改变。`, `The crest moves ${dir}. The marked point is ${state}, at a fixed x.`);
    }
    return z('盯住同一个测点。每一刻把各列波在这里的值相加，正负号也要带上。', 'Follow one probe. At each instant add the signed values of all components there.');
}
export function study(scene, zh) {
    const s = solve(scene), { field: n, reading: r, pattern: p } = s, z = say(zh);
    const facts = [n.local ? z('单点信号，无空间传播假设。', 'Local traces. No propagation assumed.') :
            z('一维、线性、无衰减的简谐行波。向右传播时，位置项取负。', 'Linear, undamped 1D sinusoids. Rightward travel uses a negative spatial phase term.')];
    if (n.unit === 'relative')
        facts.push(z('纵轴为相对值，不能读出实际米数。', 'Relative scale. Physical displacement is unknown.'));
    facts.push(`${pointName(n, zh)} · t = ${seconds(r.t, 7)} · y = ${yValue(r.y, n.unit, zh, 7)} · ${movement(n, r, zh)}`);
    for (const c of r.waves)
        facts.push(`${component(c.source, n, zh)} · y = ${yValue(c.y, n.unit, zh, 7)}`);
    facts.push(`${n.selected.id} · ${formula(n.selected, n)} · ${n.local ? '' : 'x / m · '}t / s · y / ${axisUnit(n.unit, zh)}`);
    const peaks = extremaOfMotion(s, zh);
    if (peaks)
        facts.push(peaks.speed + ' · ' + peaks.acceleration);
    if (p.envelope) {
        const { node, peak, spacing, high, low } = p.envelope;
        facts.push(`${p.kind === 'standing' ? z('波节', 'Nodes') : z('振幅最小', 'Minima')} x = ${length(node)} + n × ${length(spacing)} · ${yValue(low, n.unit, zh)}`);
        facts.push(`${p.kind === 'standing' ? z('波腹', 'Antinodes') : z('振幅最大', 'Maxima')} x = ${length(peak)} + n × ${length(spacing)} · ${yValue(high, n.unit, zh)}`);
    }
    if (p.beats)
        facts.push(`${p.beats.slow ? z('拍频', 'Beat frequency') : z('频差', 'Frequency difference')} ${freq(p.beats.hz, 7)} · ${seconds(p.beats.period, 7)}`);
    if (r.waves.length > 1)
        facts.push(`${z('此处包络', 'Local envelope')} ${yValue(r.size, n.unit, zh)}`);
    for (const pt of n.probes.filter(t => t.id !== n.point.id)) {
        facts.push(`${pt.id} · x = ${length(pt.x)} · y = ${yValue(sample(n, pt.x, r.t).y, n.unit, zh)}`);
    }
    const result = { facts, end: n.end, caption: describe(s, zh) };
    if (scene.guess && n.bound)
        result.prediction = {
            label: n.unit === 'relative' ? z('合成值', 'Sum') : z('此处位移', 'Displacement here'), value: r.y / factor(n.unit), unit: axisUnit(n.unit, zh),
            prompt: forecast(s, zh), reason: cause(s, zh),
        };
    return result;
}
//# sourceMappingURL=wave-report.js.map