import { equivalentReading } from './circuit-arithmetic.js';
import { changeOf, reconnected } from './circuit-change.js';
import { discrepancy } from './circuit-compare.js';
import { amplifierPlan, amplifierScore } from './circuit-amplifier.js';
import { assign, markQuestion, scoreTopic } from './circuit-assign.js';
import { metric, nominal, ohmic, supply, units } from './circuit-net.js';
import { flowing, junction, nameOf, outcome, selected, teach, study } from './circuit-report.js';
import { follow, preview, revise, resolve } from './circuit-revise.js';
import { read, solve, validate } from './circuit-solve.js';
import { clean, givens, withoutReferences } from './circuit-values.js';
const guide = `circuit: name nets directly, same pin name = same connection, 0 = ground. SI. E.g. parts:
[{id:"V1",kind:"source",a:"P",b:"0",value:9},{id:"R1",kind:"resistor",a:"P",b:"A",value:1000},{id:"R2",kind:"resistor",a:"A",b:"0",value:2000,find:"voltage"}].
Each {id,kind,a,b}: source (V, + at a), current (A a→b), resistor/lamp (Ω), wire, switch (closed:bool), ammeter, voltmeter (+ at a), port (passive equivalent Ω only). Optional ONE: capacitor (F, initial:V, optional time:s for full span; at = seconds since switch-on), diode (value=forward drop V), or opamp (a=out, b="0", plus,minus=input net names, optional low/high rails in V, negative feedback only). Supply numbers in value. find on one part: current/voltage/power/tau/resistance. Only switch has closed. Revise changes value or terminal on the same id. No solved readings in the question. The circuit goes up with its given values only; solved voltages, currents and flow arrows appear once you say one of them, focus a part, revise it or show it again.`;
const continuation = /^(?:那|如果|若|现在|接着|这时|此时|把|改|换|再|开关|电源|电阻|电流|输入|输出|[RVIUSC][a-z0-9]{0,4}\s*[=＝]|what if|now |then |change |switch |connect |remove |add )/i;
function continuing(q) {
    const old = q.previous;
    if (!old || old.domain !== 'circuit')
        return false;
    return follow(q.text, old) && (continuation.test(q.text) || /串联|并联|Ω|欧|[Vv]电|电阻|放大器|电容|二极管|电压|功率|电流|开关|[RIVUCS][\d]+|R(?:in|f|g)|series|parallel|amplifier|resistor|voltage|current|capacitor/i.test(q.text));
}
function score(q) {
    const amp = amplifierScore(q);
    if (amp)
        return amp;
    if (/(?:客户|员工|同学|消费者|用户|买家|客户体验|同事|customer|user|employee).{0,16}(?:负反馈|反馈意见|negative feedback)/i.test(q.text) &&
        !/(?:电路|闭环|放大器|电阻|环路|运放|op.?amp|circuit|loop)/i.test(q.text))
        return 0;
    if (continuing(q))
        return 4;
    const own = scoreTopic(q.text);
    if (own >= 2)
        return own;
    return own && scoreTopic(q.context) >= 2 ? 2 : own;
}
function changed(previous, action, zh) {
    const after = preview(previous, action), s = solve(after), p = selected(s, after);
    const moved = action.compare;
    const name = p.id, what = nominal(p, zh);
    const word = (moved ? (zh ? '按新条件，' : 'After the change, ') : '') +
        (p.kind === 'opamp' || p === s.net.cap ? outcome(s, zh) :
            zh ? `${name} ${what}，两端电压为 ${metric(s.branch.get(name).v, 'V')}，电流 ${flowing(s, p)}` :
                `${name} ${what}, voltage ${metric(s.branch.get(name).v, 'V')}, current ${flowing(s, p)}`);
    const result = word + (zh ? '。' : '.');
    const steps = [{ do: action, say: result }];
    const answer = read(s), target = s.net.target.id;
    if (!result.includes(outcome(s, zh)) && name !== target) {
        const unit = units[s.net.quantity];
        steps.push({ say: nameOf(s.net.target, s.net.quantity, zh) + ' ' + metric(answer, unit) + (zh ? '。' : '.'),
            do: { type: 'revise', target: previous.id, focus: [target] } });
    }
    return { steps };
}
function opening(s, zh) {
    const { net: n } = s;
    const source = n.edges.find(supply);
    if (n.amp)
        return zh ? `输出端 ${n.amp.a} 沿反馈支路接回负端 ${n.amp.minus}，先看正端接在哪里。` :
            `Follow ${n.amp.a} back to the minus input ${n.amp.minus}. Where does the plus input connect?`;
    if (n.cap)
        return zh ? `先看电容两端，刚接通时的电压仍是 ${metric(n.cap.initial, 'V')}。` :
            `The voltage across the capacitor is still ${metric(n.cap.initial, 'V')} just after switching.`;
    if (n.diode)
        return zh ? '三角尖端对着阴极横线，先看阳极接的是哪一端。' : 'The bar marks the cathode. Which way is the diode connected?';
    if (n.port)
        return zh ? '在端口接一个 1 V 测试源，看看这个网络会取走多少电流。' : 'Apply a 1 V test source to the port to find the resistance.';
    const node = junction(s);
    if (node)
        return zh ? `找出接到 ${node} 的各条支路。只看同一个接点，流入和流出的电流加起来各是多少？` :
            `Follow the branches at ${node}. Compare total current in with total current out.`;
    if (source)
        return zh ? `从 ${source.a} 沿着回路走到 ${source.b}，看看中间经过了哪些元件。` :
            `Follow the path from ${source.a} to ${source.b}. Which components do you pass?`;
    return zh ? '同名的端点相连，先沿每条支路看一遍。' : 'Matching pin names are connected. Follow each branch.';
}
function drafts(scene, s, zh, unitTest) {
    const n = s.net, p = n.target;
    const prefix = scene.example ? (zh ? '举个例子。' : 'For example, ') : unitTest ? (zh ? '为了求理想电压增益，输入端加 1 V 测试电压。' : 'Use a 1 V test input to read the ideal gain. ') : '';
    const at = scene.at ?? 100;
    const first = { ...scene, focus: [p.id] };
    if (n.cap && !n.target.find && !scene.guess)
        first.at = 0;
    const steps = [{ say: prefix + opening(s, zh), do: first }];
    const focus = (ids, say, more = {}) => {
        steps.push({ say, do: { type: 'revise', target: scene.id, focus: ids, ...more } });
    };
    // A concept can grow from one loop. Never remove a supplied branch from a learner's problem.
    const rs = n.edges.filter(ohmic);
    if (scene.example && !scene.guess && rs.length === 2 && n.edges.length === 3 && supply(p) && n.quantity === 'current' && rs[0].a === rs[1].a && rs[0].b === rs[1].b) {
        const a = rs[0], b = rs[1];
        first.parts = first.parts.filter(x => x.id !== b.id);
        first.focus = [a.id];
        const lone = solve(first);
        steps[0].say = prefix + (zh ? `先只接 ${a.id}，通过它的电流是 ${metric(lone.branch.get(a.id).i, 'A')}。` :
            `Start with ${a.id} alone. Its current is ${metric(lone.branch.get(a.id).i, 'A')}.`);
        focus([b.id], zh ? `把 ${b.id} 接在相同的两点上。${a.id} 两端的电压没有变，新增支路有自己的电流。` :
            `Connect ${b.id} to the same nodes. The voltage on ${a.id} stays fixed while the new path draws its own current.`, { add: scene.parts.filter(x => x.id === b.id) });
    }
    else if (n.cap) {
        focus([n.cap.id], teach(s, n.cap, zh), { at });
    }
    else if (n.amp || n.diode) {
        const d = n.amp ?? n.diode;
        focus([d.id], teach(s, d, zh));
    }
    else if (rs.length) {
        const r = ohmic(p) ? p : rs[0];
        focus([r.id], teach(s, r, zh));
    }
    const statement = unitTest ? (zh ? `输出电压除以 1 V，理想增益是 ${Number(read(s).toPrecision(6))}。` :
        `Divide by the 1 V test input. The ideal gain is ${Number(read(s).toPrecision(6))}.`) :
        p.kind === 'port' ? teach(s, p, zh) : outcome(s, zh) + (zh ? '。' : '.');
    focus([p.id], statement);
    return steps;
}
/** A follow-up may mention one branch to change and another one to read.
 * Resolve the two clauses separately. A second resistance in the question is never a replacement value.
 */
function followCircuit(before, text, zh) {
    const pieces = text.split(/[,;。]|\bthen\b|(?:之后|以后|后[，,]?)(?=[看问求通另流这现那 0-9R])|(?<=支路)(?=再?[看算求])|(?=再?[求算]一?下?[\dR])/i)
        .map(s => s.trim()).filter(Boolean);
    // “... what happens to the old branch, by how much?” The last clause
    // can be a follow-on question with no component or value of its own.
    const last = pieces.at(-1) ?? '';
    if (pieces.length > 2 && /^(?:现在|那|会|具体|究竟|又|所以|变成|变为|变到|是|有|变了|变大了|变小了|等于|到|了|多少|几|安培?|伏特?|瓦特?|呢|啊|[?？\s])+$/u.test(last) && /(?:电流|电压|压降|功率)/.test(pieces.at(-2)))
        pieces.pop();
    const tail = pieces.at(-1) ?? '';
    if (pieces.length > 1 && /(?:电流|电压|压降|功率|voltage|current|power)/i.test(tail) &&
        !/(?:改为|改成|换|调到|变成|断开|闭合|替换|接到|switch|change|replace|disconnect)/i.test(tail)) {
        const command = pieces.slice(0, -1).join(', ');
        const edit = revise(before, command, givens(command));
        const next = preview(before, edit);
        const selection = next.parts.map(p => { const x = { ...p }; delete x.find; return x; });
        const historic = /(?:原来|之前|原先|刚才|原本|原有|original|previous)/i.test(tail);
        if (historic) {
            const initial = resolve(before).parts.map(p => { const x = { ...p }; delete x.find; return x; });
            markQuestion(tail, initial);
            const measured = initial.find(p => p.find);
            const kept = measured && selection.find(p => p.id === measured.id);
            if (!kept)
                throw Error(zh ? '请说明原来那条支路的元件编号。' : 'Identify the original branch by component id.');
            kept.find = measured.find;
        }
        else
            markQuestion(tail, selection);
        const selected = selection.find(p => p.find);
        if (selected) {
            const old = next.parts.find(p => p.find);
            if (old && old.id !== selected.id) {
                // Remove a single 'find' marker atomically without dropping bindings or net labels.
                const original = before.parts.find(p => p.id === old.id);
                if (!original)
                    throw Error('请单独指定读数元件。 / Name the measurement point separately.');
                const copy = { ...original, ...edit.set?.find(e => e.id === old.id) };
                delete copy.find;
                edit.drop = [...edit.drop ?? [], old.id];
                edit.add = [...edit.add ?? [], copy];
                edit.set = edit.set?.filter(e => e.id !== old.id);
            }
            const changing = edit.set?.find(p => p.id === selected.id) ?? edit.add?.find(p => p.id === selected.id);
            if (changing)
                changing.find = selected.find;
            else
                edit.set = [...edit.set ?? [], { id: selected.id, find: selected.find }];
            edit.focus = [selected.id];
        }
        return changed(before, edit, zh);
    }
    if (pieces.length === 1 && !/(?:断开|闭合|接通|替换|提高|降低|改变|改为|改成|加上|换|移除|拿掉|去掉|调到|升至|开关|disconnect|replace|change|remove|add)/i.test(text)
        && /(?:支路|电阻|电流|电压|功率|voltage|current|power)/i.test(text)) {
        const selection = resolve(before).parts.map(p => { const x = { ...p }; delete x.find; return x; });
        markQuestion(text, selection);
        const where = selection.find(p => p.find);
        if (where && where.kind === 'resistor') {
            const point = { type: 'revise', target: before.id, focus: [where.id] };
            const net = solve(preview(before, point));
            const edge = net.net.edges.find(e => e.id === where.id);
            const k = where.find;
            return { steps: [{ do: point, say: nameOf(edge, k, zh) + ' ' + metric(read(net, edge, k), units[k]) + (zh ? '。' : '.') }] };
        }
    }
    return changed(before, revise(before, text, givens(text)), zh);
}
function plan(q) {
    const amp = amplifierPlan(q);
    if (amp)
        return amp;
    if (score(q) < 2)
        return;
    try {
        let text = clean(q.text), g = givens(text);
        if (q.previous?.domain === 'circuit') {
            const reading = equivalentReading(q.previous, q.text, q.zh);
            if (reading)
                return reading;
            if (continuing(q))
                return followCircuit(q.previous, text, q.zh);
        }
        const background = clean(q.context);
        if (!g.length && background && !text.includes(background) && scoreTopic(background) > 0) {
            const clues = givens(background);
            if (clues.length) {
                text = background + '。' + text;
                g = clues;
            }
            else if (scoreTopic(text) < 2)
                text = background + '。' + text;
        }
        g = withoutReferences(g);
        const pair = reconnected(q, text, g);
        if (pair)
            return pair;
        const example = !g.length;
        if (example && /\d|给定|已知|图中|上图|下图|这道题|如图|this circuit|shown|given/i.test(text))
            return { steps: [], why: q.zh ? '还不能确定数值或接线。请先补齐端点和带单位的数。' : 'State the terminals and values with units before solving.' };
        const assignment = assign(text, g, example);
        markQuestion(text, assignment.parts);
        const scene = { type: 'chalk', domain: 'circuit', id: q.id, parts: assignment.parts, at: assignment.at, ...(example && { example: true }) };
        const s = solve(scene);
        const p = s.net.target;
        const request = /猜|预测|试试|predict|guess/i.test(q.text) || example && (s.net.amp || s.net.diode);
        if (request) {
            const label = nameOf(p, s.net.quantity, q.zh);
            scene.guess = q.zh ? `先估一估，${label} 是多少？` : `Estimate the ${label}.`;
        }
        return { steps: drafts(scene, s, q.zh, !!assignment.unitTest) };
    }
    catch (e) {
        return { steps: [], why: e instanceof Error ? e.message : (q.zh ? '请补齐接线条件。' : 'Specify the wiring.') };
    }
}
export const engine = { domain: 'circuit', guide, score, plan, check: validate, study };
export function conflict(question, actual) {
    if (actual.domain !== 'circuit')
        return;
    try {
        const planned = plan(question);
        if (!planned?.steps.length)
            return;
        const first = planned.steps[0]?.do;
        if (!question.previous && first?.type === 'chalk' && changeOf(question.text) && !discrepancy(question, first, actual))
            return;
        let expected = question.previous;
        for (const { do: d } of planned.steps) {
            if (d.type === 'chalk') {
                if (d.example)
                    return;
                expected = d;
            }
            else if (expected && d.target === expected.id) {
                expected = preview(expected, d);
            }
            else
                return;
        }
        if (expected)
            return discrepancy(question, expected, actual);
    }
    catch { /* No uniquely specified network to compare. */ }
    return;
}
//# sourceMappingURL=circuit.js.map