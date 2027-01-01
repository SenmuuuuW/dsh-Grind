/** Compile an inverting loop into the same source, resistors and ideal op-amp
 * as a hand-built circuit. No second gain or clipping calculator here. */
import { ampWiring } from './circuit-analog.js';
import { ampText, bindAmp, inputChange, inverseTopic } from './circuit-amplifier-text.js';
import { metric } from './circuit-net.js';
import { preview, resolve } from './circuit-revise.js';
import { solve } from './circuit-solve.js';
import { givens, supplyPart, resistance } from './circuit-values.js';
export function inverseOf(scene) {
    if (scene?.domain !== 'circuit' || scene.parts.length !== 4 || !scene.parts.some(p => p.kind === 'opamp'))
        return;
    try {
        const s = solve(resolve(scene));
        const { amp, edges, ground } = s.net;
        const input = edges.find(p => p.kind === 'source');
        if (!amp || amp.plus !== ground || amp.minus === ground || !input || input.b !== ground || input.a === amp.a)
            return;
        const to = (a) => edges.find(p => p.kind === 'resistor' &&
            (p.a === a && p.b === amp.minus || p.b === a && p.a === amp.minus));
        const rin = to(input.a), rf = to(amp.a);
        if (!rin || !rf)
            return;
        return { s, amp, input, rin, rf };
    }
    catch {
        return;
    }
}
function editRequest(q) {
    if (q.previous?.domain !== 'circuit' || !q.previous.parts.some(p => p.kind === 'opamp'))
        return false;
    const text = ampText(q.text);
    if (/改接|换接|接到|接回|正反馈|改成同相|放大器|交流|正弦|频率|换题|另一|新题|rewire|instead of|frequency/i.test(text))
        return false;
    if (/(?:反馈电阻|输入电阻|\bR(?:in|f)\b)/i.test(text) && /Ω/.test(text))
        return true;
    if (/±|电源|供电|supply|rails?/i.test(text))
        return false;
    return !!inputChange(q.text) || /(?:输入|输出|反相端|同相端|限幅|上限|下限|\b[UV](?:in|out)\b|\binput\b|\boutput\b)/i.test(text) &&
        (/\d\s*[mμu]?V(?![A-Za-z])/i.test(text) || /(?:输入|[UV]in)\s*(?:改成|换成|是|为|=)\s*[-+.\d]/i.test(text));
}
export function amplifierScore(q) {
    if (!/\d/.test(q.text))
        return 0;
    if (inverseTopic(q.text))
        return 4;
    return editRequest(q) && inverseOf(q.previous) ? 4 : 0;
}
function output(loop, zh) {
    const { s, amp } = loop;
    const v = metric(s.branch.get(amp.id).v, 'V');
    const minus = metric(s.potential.get(amp.minus), 'V');
    const expected = metric(s.amplifier.ideal, 'V');
    if (s.amplifier.rail !== 'linear')
        return zh ?
            `按线性关系需要 ${expected}，输出只能到 ${v}。反相端现在是 ${minus}，不能再当成 0 V。` :
            `Linear operation would require ${expected}, but the output stops at ${v}. The − pin is now at ${minus}, not 0 V.`;
    return zh ? `输出是 ${v}。在这个输入下，负反馈能让反相端保持在 ${minus}。` :
        `Output is ${v}. At this input the negative feedback keeps the − pin at ${minus}.`;
}
/** Preserve a bound source knob and its other references. Never detach a
 * resistor or move a rail to accommodate a follow-up voltage. */
function change(before, loop, value, zh, input = loop.input) {
    const { amp } = loop;
    const raw = before.parts.find(p => p.id === input.id).value;
    const edit = { type: 'revise', target: before.id, focus: [amp.id], compare: true };
    if (typeof raw === 'string' && raw.startsWith('$')) {
        const knob = before.vars?.find(v => v.name === raw.slice(1));
        if (!knob || value < knob.min || value > knob.max || before.parts.some(p => p.id !== input.id && Object.values(p).includes(raw)))
            throw Error(zh ? '请确认输入变量的范围和关联。' : 'Check the source variable range and bindings.');
        edit.vars = before.vars.map(v => v === knob ? { ...v, value } : v);
    }
    else
        edit.set = [{ id: input.id, value }];
    const after = inverseOf(preview(before, edit));
    if (!after)
        throw Error(zh ? '该输入不在这张电路图的范围内。' : 'Input outside this drawing’s range.');
    return { steps: [{ do: edit, say: output(after, zh) }] };
}
export function amplifierPlan(q) {
    if (!amplifierScore(q))
        return;
    const { zh } = q;
    try {
        const loop = inverseOf(q.previous), v = loop && inputChange(q.text);
        if (q.previous && loop && !inverseTopic(q.text)) {
            if (v)
                return change(q.previous, loop, v.value, zh);
            const text = ampText(q.text), values = givens(text), r = values[0];
            const feed = /反馈电阻|\bRf\b/i.test(text), source = /输入电阻|\bRin\b/i.test(text);
            if (values.length === 1 && r?.unit === 'Ω' && !r.symmetric && feed !== source &&
                !/增加|减少|串联|并联|另加|换接|再加|\badd\b/i.test(text)) {
                const part = feed ? loop.rf : loop.rin;
                if (!r.id || r.id.toLowerCase() === part.id.toLowerCase())
                    return change(q.previous, loop, r.value, zh, part);
            }
            return { steps: [], why: zh ? '请写清要改的输入电压或电阻值和单位，输出由接线算出。' : 'Specify the new input or resistance with units. The output is calculated.' };
        }
        // The ordinary gain-only path uses a clearly labelled 1 V test signal.
        if (/增益|放大倍数|gain/i.test(q.text) && !/\d\s*(?:[μumk]?V|伏)|限幅|饱和|clip|saturat/i.test(q.text) && !/同相(?:输入)?端|正端|接地/.test(q.text))
            return;
        const data = bindAmp(q.text, zh);
        const { vin, rin, rf, low, high } = data;
        const op = { kind: 'opamp', id: 'U1', find: 'voltage' };
        if (low !== undefined && high !== undefined) {
            op.low = low;
            op.high = high;
        }
        const source = supplyPart(vin.value, vin.id ?? 'Vin');
        const r = resistance(rin.value, rin.id ?? 'Rin', 'IN', 'N');
        const f = resistance(rf.value, rf.id ?? 'Rf', 'OUT', 'N');
        const scene = { type: 'chalk', domain: 'circuit', id: q.id, parts: ampWiring(true, source, r, f, op), focus: [r.id] };
        const live = inverseOf(scene);
        if (!live)
            throw Error(zh ? '请核对元件编号、阻值、输入和输出范围。' : 'Check IDs, resistances and voltage ranges.');
        if (/猜|预测|predict|guess/i.test(q.text))
            scene.guess = zh ? '输出电压是多少？' : 'What is the output voltage?';
        const say = zh ? `同相端接地。输入 ${metric(vin.value, 'V')} 经 ${r.id} 接到反相端，输出经 ${f.id} 接回这个节点。` :
            `The + pin is grounded. The ${metric(vin.value, 'V')} input reaches the − pin through ${r.id}, and ${f.id} connects the output back to that pin.`;
        return { steps: [{ say, do: scene }, { say: output(live, zh), do: { type: 'revise', target: scene.id, focus: [op.id] } }] };
    }
    catch (error) {
        return { steps: [], why: error instanceof Error ? error.message : 'Check the input, rails and feedback resistor.' };
    }
}
//# sourceMappingURL=circuit-amplifier.js.map