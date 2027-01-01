/** A constant terminal reading drives a second view. For these laws x is elapsed time (s).
 * A steady passive load dissipates I²R joules per second. Directed charge uses the
 * signed branch current. Never extrapolate a capacitor transient as a constant rate. */
import { solve } from './circuit-solve.js';
import { clean, givens } from './circuit-values.js';
import { engine as circuit } from './circuit.js';
import { discrepancy } from './circuit-compare.js';
import { numberStr as fmt } from './math-expression.js';
import { panes } from './linked-panels.js';
const heat = /焦耳(?:定律|热)|电阻发热|电热效应|产生的?热量|产生多少热|放出多少热|产生的?电热|发热量|消耗的?电能|joule.?s? (?:heating|law)|heat (?:given|generated|released)|energy dissipated/i;
const charge = /通过.{0,18}电荷量|通过的?电量|电荷量.{0,12}(?:通过|时间|电流)|charge (?:that )?(?:passes|through|transferred)/i;
const electric = /电阻|电源|电流|电路|串联|并联|欧姆|Ω|resistor|battery|circuit|ohm|current/i;
const notSteady = /交流|瞬时|随时间变化|正弦|时变|交变|电容|电感|暂态|电磁感应|发动机|电动机|灯丝|alternating|transient|capacitor|inductance|diode|sinusoidal/i;
const times = /(\d*\.?\d+)\s*(ms|s|秒钟?|毫秒|min(?:utes?)?|分钟|小时|h(?:ours?)?)(?![a-zA-Z0-9])/gi;
function timeOf(text) {
    const hits = [...text.matchAll(times)];
    if (!hits.length)
        return;
    if (hits.length !== 1)
        throw Error('请说明从通电起经过的时长。 / Specify a single elapsed time.');
    const [expr, x, u] = hits[0];
    const seconds = Number(x) * (/^ms|毫秒/i.test(u) ? .001 : /^min|分钟/i.test(u) ? 60 : /^h|小时/i.test(u) ? 3600 : 1);
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 1e7 || /[-−]\s*$/.test(text.slice(0, hits[0].index)))
        throw Error('通电时长需要大于 0 且不超过 10⁷ 秒。 / Use 0 < time ≤ 10⁷ s.');
    return { seconds, expression: expr };
}
export function score(q) {
    const s = q.text;
    if (notSteady.test(s))
        return 0;
    if (q.previous?.domain === 'linked' && q.previous.parts.some(p => p.kind === 'feed' && p.law) && /(改|换|再|重新|断开|调|变成|持续|多久|如果|减半|翻倍|change|instead|remove|what if|double)/i.test(s))
        return 7;
    if (!heat.test(s) && !charge.test(s))
        return 0;
    return electric.test(s) || /焦耳(?:定律|热)|joule.?s? (?:heating|law)/i.test(s) || electric.test(q.context) ? 7 : 0;
}
export function rate(pair, zh) {
    const rule = pair.link?.law;
    if (!rule)
        return;
    const { left, right, link } = pair;
    const watts = rule === 'heat';
    if (left.scene.domain !== 'circuit' || !link || (!watts && rule !== 'charge'))
        throw Error('Use heat or charge on a steady electrical network.');
    const net = solve(left.scene).net;
    const curve = right.scene.parts.find(p => p.kind === 'curve' && p.id === link.to);
    const dot = right.scene.parts.find(p => p.kind === 'probe' && p.f === curve?.id);
    const sweep = right.scene.parts.find(p => p.kind === 'sweep' && p.on === dot?.id);
    const t = Number(sweep?.to);
    if (net.cap || net.port || net.amp || net.diode || net.target.kind !== 'resistor' || net.quantity !== (watts ? 'power' : 'current') ||
        !curve || !dot || !sweep || sweep.field !== 'x' || sweep.from !== 0 || curve.fn !== 'p*x' || link.field !== 'p' || curve.xMin !== 0 ||
        !(t > 0) || curve.xMax !== t || right.scene.parts.length !== 3 || !right.study.end)
        throw Error('Use a constant resistor rate, a p*x plot and a sweep of its probe from 0 to the actual duration.');
    const elapsed = (right.scene.at ?? right.study.end) * t / right.study.end;
    const amount = left.study.prediction.value * elapsed;
    const label = watts ? (zh ? '放出的热量' : 'Heat dissipated') : (zh ? '通过的净电荷量' : 'Net charge');
    const unit = watts ? 'J' : 'C';
    return { label, value: amount, unit, reason: (zh ? '每秒的量乘以经过的时间。' : 'Multiply the steady rate by the elapsed time. ') +
            fmt(left.study.prediction.value) + ' ' + link.unit + ' × ' + fmt(elapsed) + ' s = ' + fmt(amount) + ' ' + unit };
}
function next(q) {
    const old = q.previous;
    const timed = timeOf(q.text);
    const after = (op) => ({ steps: [{ do: op, say: q.zh ? '沿用同一套接线和公式，重新算这一次的读数。' : 'Recalculate the same relationship under the new conditions.' }] });
    if (timed) {
        if (givens(clean(q.text.replace(timed.expression, ''))).length || /拆|断开|改接|闭合|翻倍|减半/.test(q.text))
            throw Error('把接线与时间分成两步分别改。 / Change the network and duration separately.');
        const curve = old.parts.find(p => p.kind === 'curve'), sweep = old.parts.find(p => p.kind === 'sweep');
        if (!curve || !sweep)
            return;
        return after({ type: 'revise', target: old.id, set: [{ id: curve.id, xMax: timed.seconds }, { id: sweep.id, to: timed.seconds }], at: Number(sweep.steps) });
    }
    const left = old.parts.find(p => p.kind === 'pane').id;
    const parts = old.parts.filter(p => (!p.pane || p.pane === left) && !['pane', 'feed'].includes(p.kind)).map(({ pane, ...p }) => p);
    const input = { ...old, domain: 'circuit', parts, at: undefined };
    const plan = circuit.plan({ ...q, previous: input });
    if (!plan?.steps.length)
        return plan;
    const changes = plan.steps.map(p => p.do).filter((d) => d.type === 'revise' && !!(d.set || d.add || d.drop || d.vars));
    if (changes.length !== 1)
        return;
    return after({ ...changes[0], target: old.id, at: old.at });
}
function build(q) {
    const { zh } = q;
    const z = (a, b) => zh ? a : b;
    const isHeat = heat.test(q.text);
    const text = q.text.trim();
    const duration = timeOf(text);
    const bare = !duration && !/\d|[=＝]|已知|上题|如图|如上|图中|给定|这道题|given|previous|above/i.test(text);
    if (bare && (/[\d=]/.test(q.context) && electric.test(q.context) || /串联|并联|拓扑|开关|parallel|series/i.test(text)))
        throw Error(z('请说明电源、电阻、接法和通电时间。', 'Give the supply, load, connections and duration.'));
    if (!duration && !bare)
        throw Error(z('还需要知道通电多长时间。', 'The elapsed time is missing.'));
    const seconds = duration?.seconds ?? 8;
    const input = bare ? '6 V 电源，12 Ω 电阻' : text.replace(duration.expression, '');
    const args = input.replace(heat, '功率').replace(charge, '电流').replace(/(?:内|中)?(?:会|共)?产生(?:了|多少)?/g, '').replace(/(?:在|通电)\s*内/g, '');
    const source = circuit.plan({ text: args, context: '', zh, id: 'source' });
    const d = source?.steps[0]?.do;
    if (!d || d.type !== 'chalk' || d.example)
        throw Error(source?.why ?? z('请给出完整的直流电路。', 'Give the full DC circuit.'));
    const parts = d.parts.map(p => ({ ...p }));
    if (parts.some(p => !['source', 'resistor', 'wire', 'switch', 'current'].includes(p.kind)))
        throw Error('Use a steady resistive network.');
    const loads = parts.filter(p => p.kind === 'resistor');
    const chosen = loads.find(p => p.find);
    const load = chosen ?? (loads.length === 1 ? loads[0] : undefined);
    if (!load || /总(?:热量|电热|能量|电荷|功率)|total (?:energy|heat|charge)/i.test(text) && loads.length > 1)
        throw Error(z('请指定哪个电阻，按编号或唯一阻值选择。', 'Specify the individual resistor by name or unique resistance.'));
    for (const part of parts)
        delete part.find;
    load.find = isHeat ? 'power' : 'current';
    const unit = isHeat ? 'J' : 'C';
    const end = 40;
    const scene = { id: q.id, type: 'chalk', domain: 'linked', at: 0, focus: [load.id], ...(bare ? { example: true } : {}), parts: [
            { id: 'source', kind: 'pane', use: 'circuit', focus: load.id },
            ...parts,
            { id: 'integral', kind: 'pane', use: 'math', focus: 'point' },
            { kind: 'feed', id: 'input', from: 'source', to: 'Q', field: 'p', unit: isHeat ? 'W' : 'A', law: isHeat ? 'heat' : 'charge' },
            { kind: 'curve', pane: 'integral', id: 'Q', fn: 'p*x', xMin: 0, xMax: seconds, xLabel: 't / s', yLabel: 'Q / ' + unit },
            { kind: 'probe', pane: 'integral', id: 'point', f: 'Q', x: 0 },
            { kind: 'sweep', pane: 'integral', id: 'time', on: 'point', field: 'x', from: 0, to: seconds, steps: end },
        ] };
    const pair = panes({ ...scene, at: end }, zh, true);
    const result = rate(pair, zh);
    const prefix = bare ? z('举个例子，把 12 Ω 电阻接到 6 V 电源上。', 'For example, connect a 12 Ω load to a 6 V source. ') : '';
    const start = z('先从接线算出 ' + load.id + ' 的' + (isHeat ? '功率' : '电流') + '，这决定了线有多陡。', 'The ' + (isHeat ? 'power in ' : 'current through ') + load.id + ' sets the slope.');
    const middle = z('电源和阻值保持不变。过一半时间，累计量也是一半。', 'The source and resistances stay fixed. Half the time gives half the total.');
    const endLine = z('经过 ' + fmt(seconds) + ' s，', 'After ' + fmt(seconds) + ' s, ') + result.label + ' ' + fmt(result.value) + ' ' + unit + z('。', '.');
    return { steps: [{ do: scene, say: prefix + start }, { do: { type: 'revise', target: q.id, at: 20 }, say: middle },
            { do: { type: 'revise', target: q.id, at: end }, say: endLine }] };
}
export function plan(q) {
    if (score(q) < 2)
        return;
    try {
        return q.previous?.domain === 'linked' && q.previous.parts.some(p => p.kind === 'feed' && p.law) ? next(q) : build(q);
    }
    catch (e) {
        return { steps: [], why: e instanceof Error ? e.message : 'Check the circuit and the time interval.' };
    }
}
export function conflict(q, actual) {
    if (q.previous || !score(q))
        return;
    const intended = plan(q);
    const first = intended?.steps[0]?.do;
    if (!first || first.type !== 'chalk' || first.example)
        return;
    const a = panes(first, q.zh), b = panes(actual, q.zh);
    if (a.link?.law !== b.link?.law || a.right.scene.parts.find(p => p.kind === 'sweep')?.to !== b.right.scene.parts.find(p => p.kind === 'sweep')?.to)
        return 'Preserve the physical quantity and elapsed time.';
    return discrepancy(q, a.left.scene, b.left.scene);
}
//# sourceMappingURL=linked-rate.js.map