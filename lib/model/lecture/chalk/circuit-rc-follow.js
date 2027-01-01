/** A follow-up may replace one R or C in an existing loop. Once the change is
 * on the board, old and new RC constants in the explanation are readings.
 * They must never create a second edit or a second circuit. */
import { capacitor } from './circuit-analog.js';
import { locateRC, loopOf, resistorAt, sameRC } from './circuit-rc.js';
import { preview } from './circuit-revise.js';
import { chargeAt } from './circuit-solve.js';
import { clean, givens } from './circuit-values.js';
const replace = /换成|替换为|换为|改成|改为|换到|调到|调为|调整为|变成|变为|增至|降至|改到|提高到|降到|加到|\b(?:replace|change|switch|set|increase|decrease)\b/i;
const other = /改接|并联|短接|断开|拆下|去掉|增加一个|再接|另接|反接|交流|电感|正弦|并入|开关拨|rewire|parallel|disconnect|open the switch|add another/i;
const was = /原来|原先|原本|起先|换前|更换前|之前|上次|老的|旧|原值|\b(?:before|was|old|original|previously)\b/i;
const mu = (s) => clean(s.replace(/\\tau\b/g, 'τ').replace(/毫安培?/g, 'mA').replace(/微安培?/g, 'μA'));
const wording = (s) => [s.say, ...(s.do?.type === 'write' ? [s.do.text] : s.do?.type === 'derive' ? s.do.lines.map(l => l.tex) : [])].join('\n');
const last = (s) => s.split(/[,;:。!?\n]/).at(-1).trim();
/** Only a single complete set of original conditions can anchor a comparison.
 * Never combine the R from one example with the C or the time from another. */
function original(context) {
    const setups = context.split('\n').flatMap(raw => {
        const text = mu(raw), facts = givens(text);
        if (!facts.some(g => g.unit === 'F') || !facts.some(g => g.unit === 'Ω'))
            return [];
        try {
            const { parts } = capacitor(text, facts, false);
            const loop = loopOf({ type: 'chalk', domain: 'circuit', id: 'basis', parts });
            if (loop)
                return [{ loop, time: facts.find(g => g.unit === 's')?.value }];
        }
        catch { /* No complete numeric setup on that line. */ }
        return [];
    });
    return setups.length === 1 ? setups[0] : undefined;
}
/** Check explicit values only. Keep the old and the new reading attached to
 * the indicated component, and never interpret a stated τ as an axis command. */
function readings(s, delta) {
    const { before, after, time, polarity } = delta;
    const line = mu(wording(s));
    // A direct comparative answer refers to the measured quantity at the
    // specified instant, which is not necessarily the initial current.
    const claim = /^(?:会|变得|反而|电压|电流|结果|it is |it will be )*(更高|更低|更大|更小|higher|lower|一样高)(?=[。.!！,， ]|$)/i.exec(s.say.trim())?.[1];
    if (claim) {
        const read = (l) => Math.abs(delta.current ? resistorAt(l, time) / l.r.value :
            polarity === 'r' ? resistorAt(l, time) : chargeAt(l.clock, time));
        const diff = read(after) - read(before);
        if (Math.sign(diff) !== (claim === '一样高' ? 0 : /高|大|higher/i.test(claim) ? 1 : -1))
            return false;
    }
    const hits = givens(line);
    const close = (a, b) => Math.abs(Math.abs(a) - Math.abs(b)) <= .005 * Math.abs(b);
    for (const g of hits) {
        const left = last(g.left);
        const old = (was.test(left) || /(?:从|\bfrom)\s*$/i.test(left)) && !/变成|改为|换成|变为|(?:now|to)\s*$/i.test(left);
        const loop = old ? before : after;
        if (g.unit === 's') {
            if (/τ|时间常数|time constant/i.test(left)) {
                if (!close(g.value, loop.clock.tau) || g.value <= 0)
                    return false;
            }
            else if (!sameRC(g.value, time) && !(/^(?:才)?(?:达?到|降到|升到|剩|to reach)/i.test(g.right) && sameRC(g.value, loop.clock.tau)))
                return false;
        }
        if (g.unit === 'Ω' && !sameRC(g.value, loop.r.value) || g.unit === 'F' && !sameRC(g.value, loop.c.value))
            return false;
        if (g.unit !== 'V' && g.unit !== 'A')
            continue;
        if (g.unit === 'V' && /电源|电池|供电|battery|supply|source/i.test(left)) {
            if (!loop.source || !sameRC(g.value, loop.source.value))
                return false;
            continue;
        }
        const lead = /^\s*[\d.]+\s*(?:\\div|[×÷*/+-])/.test(left) ? g.left.split(/[;。!?\n]/).at(-1) : left;
        const initial = /初始|一开始|刚(?:合|接)|原本未|从\s*$|initial/i.test(lead);
        const elapsed = givens(left).filter(k => k.unit === 's');
        const t = initial ? 0 : elapsed.length === 1 && !/τ|时间常数|time constant/i.test(left) ? elapsed[0].value : time;
        const which = /电容|[VU]C\b|capacitor/i.test(left) ? 'c' : /电阻|[VU]R\b|resistor/i.test(left) ? 'r' : polarity;
        const value = (o) => g.unit === 'A' ? resistorAt(o, t) / o.r.value :
            which === 'r' ? resistorAt(o, t) : chargeAt(o.clock, t);
        if (/[<>]\s*$/.test(left)) {
            // An unlabelled inequality compares the two actual results. Check its
            // order against the explicitly written preceding voltage as well.
            const prev = givens(left).at(-1);
            if (!prev || prev.unit !== g.unit || !(left.endsWith('>') ? prev.value > g.value : prev.value < g.value))
                return false;
            if (!close(g.value, value(before)))
                return false;
        }
        else if (!close(g.value, value(loop)))
            return false;
    }
    return true;
}
function changed(scene, id, value) {
    return loopOf(preview(scene, { type: 'revise', target: scene.id, set: [{ id, value }] }));
}
export function rcFollow(q, steps, index) {
    const scene = q.previous, step = steps[index], first = steps[0];
    if (!step || !first || scene?.domain !== 'circuit' || scene.guess || scene.example || scene.vars?.length ||
        step.beside || step.accent || first.do?.type !== 'revise' || first.do.target !== scene.id ||
        !replace.test(q.text) || other.test(q.text) || !scene.parts.some(p => p.kind === 'capacitor'))
        return;
    const a = first.do;
    const actual = loopOf(scene), originalSetup = original(q.context);
    if (!actual || !originalSetup)
        return;
    const text = mu(q.text), giv = givens(text);
    const requests = giv.filter(g => (g.unit === 'Ω' || g.unit === 'F') && replace.test(last(g.left)));
    const issue = q.zh ? '请沿用原电路、初值和读数时刻，只换题目指定的那一个元件。' :
        'Keep the original loop, initial condition and elapsed time. Change only the requested component.';
    const choice = requests[0];
    if (!choice)
        return;
    if (requests.length !== 1 || !(choice.value > 0) || giv.some(g => g.symmetric || !Number.isFinite(g.value)))
        return issue;
    const which = choice.unit === 'Ω' ? 'r' : 'c';
    const id = actual[which].id;
    const setup = originalSetup.loop;
    const lead = last(choice.left);
    const named = lead.match(/(?:^|[^a-z])([RC]\d+)\b/i)?.[1];
    if (named && named.toLowerCase() !== id.toLowerCase() ||
        which === 'r' && /(?:电容|capacitor)\s*(?:改|换|调|变)/i.test(lead) ||
        which === 'c' && /(?:电阻|resistor)\s*(?:改|换|调|变)/i.test(lead))
        return issue;
    const pin = a.set?.[0];
    if (!pin || a.set?.length !== 1 || pin.id !== id || typeof pin.value !== 'number' || !sameRC(pin.value, choice.value) ||
        Object.keys(pin).some(k => k !== 'id' && k !== 'value') || a.add || a.drop || a.vars || a.track !== undefined || a.title)
        return issue;
    if (index > 0 && (!sameRC(actual[which].value, choice.value) ||
        steps.slice(1, index).some(k => k.beside || k.accent || k.do && !['write', 'derive', 'term'].includes(k.do.type))))
        return;
    const before = index ? changed(scene, id, setup[which].value) : actual;
    const after = index ? actual : changed(scene, id, choice.value);
    if (!before || !after || !sameRC(before.r.value, setup.r.value) || !sameRC(before.c.value, setup.c.value) ||
        !sameRC(before.c.initial, setup.c.initial) || before.source?.value !== setup.source?.value || sameRC(before[which].value, choice.value))
        return issue;
    const times = giv.filter(g => g.unit === 's');
    const time = times[0]?.value ?? originalSetup.time;
    if (time === undefined || time < 0 || times.length > 1 ||
        (originalSetup.time !== undefined && !sameRC(time, originalSetup.time)))
        return issue;
    if (giv.some(g => g !== choice && (g.unit === 'Ω' && !sameRC(g.value, before.r.value) ||
        g.unit === 'F' && !sameRC(g.value, before.c.value) || g.unit === 'A' ||
        g.unit === 'V' && !sameRC(g.value, /从|初始|initial/i.test(last(g.left)) ? before.c.initial : before.source?.value ?? NaN))) ||
        /没电|无电荷|没充电|未充电|放空|uncharged/i.test(text) && before.c.initial !== 0)
        return issue;
    const tail = text.split(/[。;,]/).filter(Boolean).at(-1) ?? '';
    const current = /电流|current|几安/i.test(tail);
    const r = /电阻|[VU]R\b|resistor/i.test(tail);
    const c = /电容|[VU]C\b|capacitor/i.test(tail);
    if (!current && (r === c || !/电压|压降|[VU][RC]\b|几V|voltage|volts?/i.test(tail)))
        return;
    const polarity = c && !r ? 'c' : 'r';
    const frame = locateRC(scene, after, time, after[polarity].id);
    if (!frame || frame.set || a.at !== undefined && a.at !== frame.at || index && !sameRC(actual.clock.time, time))
        return issue;
    if (index && step.do?.type === 'revise' && step.do.target === scene.id &&
        (step.do.set || step.do.add || step.do.drop || step.do.vars || step.do.at !== undefined && step.do.at !== frame.at))
        return issue;
    if (index && step.do && !['write', 'derive'].includes(step.do.type))
        return;
    if (other.test(step.say) || !/电容|电流|电阻|[VU][CR]\b|时间常数|τ|resistor|capacitor|current|time constant/i.test(mu(wording(step))))
        return;
    const delta = { before, after, time, polarity, current };
    if (!readings(step, delta))
        return q.zh ? '请分清改动前后的时间常数，再在题目给的同一时刻核对电阻、电容电压和电流。' :
            'Check both time constants. Read each component at the same requested instant.';
    if (index)
        return step;
    const compare = sameRC(before.clock.span, after.clock.span) && (a.compare ?? /高|低|大小|相比|比较|多|少|higher|lower|compare/i.test(text));
    return { ...step, do: { ...a, at: frame.at, focus: frame.focus, compare } };
}
//# sourceMappingURL=circuit-rc-follow.js.map