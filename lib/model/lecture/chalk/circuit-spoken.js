/** Keep the three distinct questions apart: what the equipment is doing
 * now, what the DC limit means, and what the learner asked us to measure. */
import { capacitor } from './circuit-analog.js';
import { rcFollow } from './circuit-rc-follow.js';
import { metric } from './circuit-net.js';
import { locateRC, loopOf, resistorAt, sameRC } from './circuit-rc.js';
import { preview, resolve } from './circuit-revise.js';
import { chargeAt } from './circuit-solve.js';
import { clean, givens } from './circuit-values.js';
const switching = /拨|拉开|合上再|打开(?:这个|那个|总)?开关|(?:断开|打开|合上|闭合|接通|按下)\s*(?:开关\s*)?[SK]\d|[SK]\d\s*(?:断开|打开|合上|闭合)|(?:open|close|toggle|disconnect) (?:the )?(?:switch|[SK]\d)/i;
const change = /换(?:一|成|为)|改接|改成|改为|拆|去掉|短接|并联|反接|另接|另一个|举例|如果|假设|假如|what if|replace|rewire|suppose|parallel|another/i;
const steady = /直流稳态|稳态时|稳态下|稳态后|时间趋于无穷|t\s*(?:→|->|\\to)\s*(?:∞|\\infty)|steady[ -]state|dc limit/i;
const equivalent = /(?:电容|capacitor).{0,20}(?:相当于|看[做成作]|等[同效]|视[为作]|就像|如同|acts? (?:as|like)|behaves? like|equivalent to).{0,18}(?:断开|开路|断路|open)/i;
const resistance = /电阻|压降|[VU]_?R\b|\bR\d*\b|resistor/i;
const capacitance = /电容|[VU]_?C\b|\bC\d*\b|capacitor/i;
const starts = /刚(?:刚)?(?:接通|合上|闭合)|(?:合上|闭合|接通)(?:的|后)?(?:一)?瞬间|起初|初始时刻|刚开始|t\s*=\s*0(?![.\d])|at switch.on|initially/i;
const tauLabel = /(?:τ|时间常数|time constant)\s*(?:为|是|=|:|is)?\s*$/i;
function textOf(s) {
    const digits = '零一二三四五六七八九';
    return clean(s.replace(/(?<![十百千点零一二两三四五六七八九])([半零一二两三四五六七八九十])(?=\s*(?:毫|微)?秒)/g, (_, n) => n === '半' ? '0.5' : n === '两' ? '2' : n === '十' ? '10' : String(digits.indexOf(n))));
}
/** A quoted time constant is a property of the loop, not a request to
 * advance the clock. Do not choose among multiple requested instants. */
function times(s) {
    const list = givens(textOf(s)).filter(g => g.unit === 's' && !tauLabel.test(g.left));
    return [...new Set(list.map(g => g.value))];
}
function matches(q, loop) {
    if (change.test(q.text) || /交流|RLC|电感|周期|频率|正弦|方波|滤波器|inductor|frequency|sinusoid|\bac circuit\b/i.test(q.text))
        return false;
    const text = textOf(q.text);
    const g = givens(text);
    if (!/电容|阻容|\bRC\b|capacitor/i.test(text) && !g.some(v => v.unit === 'F'))
        return false;
    if (g.some(v => v.symmetric || !Number.isFinite(v.value)))
        return false;
    if (!g.some(v => v.unit !== 's'))
        return !/\d/.test(text);
    try {
        const { parts } = capacitor(text, g, false);
        const r = parts.find(p => p.kind === 'resistor');
        const c = parts.find(p => p.kind === 'capacitor');
        const v = parts.find(p => p.kind === 'source');
        return parts.length === (v ? 3 : 2) && sameRC(Number(r?.value), loop.r.value) &&
            sameRC(Number(c?.value), loop.c.value) && sameRC(Number(c?.initial), loop.c.initial) &&
            (v ? !!loop.source && sameRC(Number(v.value), loop.source.value) : !loop.source);
    }
    catch {
        return false;
    }
}
/** A scope knows the current frame. For an end-of-segment reminder the same
 * frame can also be reconstructed from the already emitted actions. */
function prior(q, steps, count) {
    let s = q.previous;
    for (const step of steps.slice(0, count)) {
        for (const a of [step.beside, step.do]) {
            if (!a)
                continue;
            if (a.type === 'chalk')
                s = a;
            else if (a.type === 'revise' && s && a.target === s.id)
                s = preview(s, a);
            else if (a.type === 'cross' && a.target === s?.id ||
                ['schematic', 'circuit', 'physics', 'plot', 'plane', 'diagram', 'scene', 'ray'].includes(a.type))
                s = undefined;
        }
    }
    return s;
}
function checked(q, scene) {
    if (!scene || scene.domain !== 'circuit' || scene.guess || scene.example)
        return;
    const loop = loopOf(resolve(scene));
    if (!loop || !matches(q, loop))
        return;
    return { scene, loop };
}
function aim(q, loop) {
    const [t, extra] = times(q.text);
    if (extra !== undefined || t === undefined || !(t >= 0))
        return;
    const tail = q.text.split(/[。;；，,]/).filter(Boolean).at(-1) ?? '';
    const current = /电流|几(?:毫|微)?安|current|amps?/i.test(tail);
    const volts = /电压|压降|几(?:毫|微)?伏|多少(?:毫|微)?伏|voltage|volts?|[VU]_?[RC]\b/i.test(tail);
    const r = resistance.test(tail), c = capacitance.test(tail);
    if (current === volts || (volts && r === c))
        return;
    const edge = c && !r ? loop.c : loop.r;
    const vr = resistorAt(loop, t);
    const value = current ? Math.abs(vr / loop.r.value) : edge === loop.r ? Math.abs(vr) : Math.abs(chargeAt(loop.clock, t));
    if (!Number.isFinite(value) || (!value && edge === loop.r && loop.v0))
        return;
    return { edge, t, value, unit: current ? 'A' : 'V' };
}
function speech(step) {
    const a = step.do;
    return step.say + ' ' + (a?.type === 'derive' ? a.lines.map(l => l.tex).join(' ') :
        a?.type === 'term' ? a.word + ' ' + a.def : a?.type === 'write' ? a.text : '');
}
/** For the tutor only. Keep a concept check in place and answer the actual
 * numerical question after it, rather than jumping straight to the end. */
export function rcReminder(q, steps) {
    const found = checked(q, prior(q, steps, steps.length));
    if (!found)
        return;
    const { loop, scene } = found;
    const ask = aim(q, loop);
    if (!ask)
        return;
    const { edge, t, value, unit } = ask;
    const operation = locateRC(scene, loop, t, edge.id);
    const quantity = unit === 'A' ? /电流|current/i : edge === loop.r ? resistance : capacitance;
    if (steps.some(s => {
        if (s.do?.type === 'ask')
            return false;
        const line = speech(s);
        return times(line).some(u => sameRC(u, t)) && quantity.test(line) &&
            givens(textOf(line)).some(g => g.unit === unit && Math.abs(Math.abs(g.value) - value) <= .005 * value);
    }))
        return;
    const ref = `t = ${metric(t, 's', 7)}, τ = ${metric(loop.clock.tau, 's', 7)}, |${unit === 'A' ? 'I' : 'U'}(${edge.id})| ≈ ${metric(value, unit, 7)}`;
    const via = operation ? ' ' + JSON.stringify(operation) : '';
    return q.zh ? `答完当前问题后回到学生所问的时刻。${ref}。${metric(loop.clock.span, 's')} 是演示时长，稳态是极限。${via}` :
        `After the current question return to the requested instant. ${ref}. The display spans ${metric(loop.clock.span, 's')}. Steady state is a limit.${via}`;
}
/** Correct a small numerical round-off in speech only. At no finite time is
 * the transient identical to its DC limit unless it started at that limit. */
function finiteReading(step, loop, t, zh) {
    if (!loop.v0 || /误以为|说错|并非|不是|并不|不等于|并没有|不代表|不意味|错误/.test(step.say))
        return step;
    let hit = false;
    const say = step.say
        .replace(/电阻(?:上|两端)?(?:也|就|已经|都)*没(?:有)?电压(?:降)?(?:了)?(?=[，,；;。！!\s]|$)|电阻(?:上|两端)?(?:的)?电压(?:就|也|已经)*(?:为|是|等于)\s*(?:零|\$?0\$?\s*(?:V|伏特?))(?=[，,；;。！!\s]|$)/g, () => { hit = true; return '电阻两端的电压接近 0 V'; })
        .replace(/电流(?:就|也|已经)*(?:为|是|等于)\s*(?:零|\$?0\$?\s*(?:A|安培?))(?=[，,；;。！!\s]|$)/g, () => { hit = true; return '电流接近 0 A'; });
    if (!hit)
        return step;
    const vr = Math.abs(resistorAt(loop, t));
    if (t >= 7 * loop.clock.tau && vr <= .005 && vr / loop.r.value <= 5e-6 &&
        !/精确|恰好|完全|刚好|正好|严格/.test(step.say))
        return { ...step, say };
    return zh ? `在 ${metric(t, 's')}，电阻电压大小仍约为 ${metric(vr, 'V')}。请区分这个时刻和直流稳态。` :
        `At ${metric(t, 's')} the resistor still has about ${metric(vr, 'V')} across it. Distinguish this instant from the DC limit.`;
}
/** Called with the already visible drawing. No new circuit, changed component,
 * inferred switch action, additional turn or disclosure of a later answer. */
export function rcStage(q, steps, index) {
    const followed = rcFollow(q, steps, index);
    if (followed !== undefined)
        return followed;
    const step = steps[index], a = step?.do;
    if (!step || step.beside || step.accent || (a && !['revise', 'term', 'derive', 'write'].includes(a.type)))
        return;
    const line = speech(step);
    if (change.test(line) || switching.test(line) || /[?？]|猜一猜|待会|接下来再|稍后|guess|later/i.test(step.say))
        return;
    const found = checked(q, q.previous ?? prior(q, steps, index));
    if (!found)
        return;
    const { loop, scene } = found;
    const values = givens(textOf(line));
    if (values.some(g => g.unit === 'F' && !sameRC(g.value, loop.c.value) ||
        g.unit === 'Ω' && !sameRC(g.value, loop.r.value)))
        return;
    if (values.some(g => g.unit === 's' && tauLabel.test(g.left) && !sameRC(g.value, loop.clock.tau))) {
        return q.zh ? `按这张图，时间常数 τ = ${metric(loop.clock.tau, 's')}。请核对 R、C 的单位。` :
            `For this circuit τ = ${metric(loop.clock.tau, 's')}. Check the units of R and C.`;
    }
    const specified = times(step.say);
    if (steady.test(line) && equivalent.test(line) && !specified.length) {
        // The comparison itself is the lesson. In particular, do not issue a
        // command opening a real switch, or label the last finite frame “∞”.
        if (a?.type === 'revise') {
            if (a.target === scene.id && a.set?.some(p => p.closed === false))
                return q.zh ?
                    '直流稳态时电容等效开路。不要因此拨开实际开关。' : 'An open-circuit DC equivalent does not toggle the actual switch.';
            return;
        }
        return step;
    }
    if (!resistance.test(line) && !capacitance.test(line) && !/电流|current/i.test(line))
        return;
    if (specified.length === 1 && loop.v0 && /(?:达到|就是|已[经]?进入|完全进入|exactly at)\s*(?:直流)?(?:稳态|steady state)/i.test(step.say)
        && !/接近|大约|近似|几乎|趋近|未|不|almost|not yet/i.test(step.say))
        return q.zh ? '有限时间只能逼近直流稳态，请区分实际读数和稳态极限。' : 'A finite time approaches the DC limit, it does not reach it exactly.';
    if (specified.length > 1 || steady.test(line))
        return;
    const t = specified[0] ?? (starts.test(line) ? 0 : undefined);
    if (t === undefined || !(t >= 0) || !Number.isFinite(t))
        return;
    if (a?.type === 'revise') {
        if (a.target !== scene.id || a.set || a.add || a.drop || a.vars || a.compare || a.track || a.title ||
            a.at === undefined || !Number.isInteger(a.at) || a.at < 0 || a.at > 100 || a.focus?.some(id => !scene.parts.some(p => p.id === id)))
            return;
        if (!sameRC(t, loop.clock.span * (a.at / 100)))
            return q.zh ?
                `讲到 ${metric(t, 's')}，但图停在 ${metric(loop.clock.span * a.at / 100, 's')}。请把时间和读数对齐。` :
                'The spoken instant differs from the displayed time. Match the time and the reading.';
    }
    const next = finiteReading(step, loop, t, q.zh);
    if (typeof next === 'string')
        return next;
    const asked = aim(q, loop);
    const focus = resistance.test(line) && (!capacitance.test(line) || asked?.edge === loop.r) ? loop.r : loop.c;
    if (a?.type === 'revise')
        return { ...next, do: { ...a, focus: a.focus ?? [focus.id] } };
    if (a?.type === 'term' || !sameRC(t, 0) && (!asked || !sameRC(asked.t, t)))
        return;
    const at = locateRC(scene, loop, t, focus.id);
    if (!at || at.set)
        return;
    return a ? { ...next, beside: at } : { ...next, do: at };
}
/** A post-answer copy can point to a requested instant inside the same
 * viewport. Never shorten the original trace or carry a time into a new loop. */
export function requestedOnTrace(scene, text) {
    if (!text || scene.domain !== 'circuit' || scene.guess || scene.vars?.length)
        return;
    const q = { text, id: scene.id, context: '', zh: true };
    const found = checked(q, scene);
    if (!found)
        return;
    const measurement = aim(q, found.loop);
    if (!measurement || measurement.unit !== 'V')
        return;
    const move = locateRC(scene, found.loop, measurement.t, measurement.edge.id);
    if (move && !move.set)
        return move;
}
//# sourceMappingURL=circuit-spoken.js.map