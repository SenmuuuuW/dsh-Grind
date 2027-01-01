import { listRs, supplyPart } from './circuit-values.js';
import { markQuestion } from './circuit-assign.js';
import { preview } from './circuit-revise.js';
import { read, solve } from './circuit-solve.js';
import { nameOf } from './circuit-report.js';
import { metric, units } from './circuit-net.js';
const topology = String.raw `(串联|串接|并联|并接|\bseries\b|\bparallel\b)`;
const transition = new RegExp(topology + String.raw `\s*(?:接法|连接|方式|电路|在一起|的|时|起来|后|了|着|连接的|[，,]|\s)*(?:(?:后来|然后|再|现在|又|都|全部|一起)\s*){0,3}(?:变|改|换|重新接|转|改接|改连|改接在|调整)?(?:成|为|到|成了|为了一种|作|成了一个|接成|接为|接|换为|联成|联为|起来再改为|to|into|in(to)?)\s*(?:全部|都|全|in\s+)?` + topology, 'i');
const parallel = /并|\bparallel\b/i;
const prior = /先前|原来|起初|原先|改接前|改变前|之前|最初|initially|before (?:the )?(?:change|rewir)/i;
const after = /改接|改线|重新接|换接|改完|改好|接好后|改成|改为|变成|切换|现在|后来|这时|变为|换成|变化后|重新连|两端都|电源两端|每条支路|分成|支路相加|now|after|reconnect|rewir|instead|both branches/i;
export function changeOf(text) {
    const kinds = text.match(new RegExp(topology, 'gi'));
    const m = transition.exec(text);
    if (!m || kinds?.length !== 2 || parallel.test(kinds[0]) === parallel.test(kinds[1]))
        return;
    if (!/改|换|变|转|重新|调整|从(?:串联|串接|并联|并接)到|\b(?:from|change|rewire|convert|switch)\b/i.test(text) ||
        /(?:串联|并联|串接|并接)(?:段|部分|组合|支路)|series[ -]parallel|parallel[ -]series/i.test(text))
        return;
    if (/(?:只把|仅把|其中|另[一外]|部分|再加|分别与|单独|串入|并入|only (?:the|one)|some of|additional)/i.test(text))
        return;
    return { fromParallel: parallel.test(kinds[0]) };
}
function arrange(rows, parallel) {
    return rows.map((p, i) => ({ ...p, a: parallel || !i ? 'P' : 'J' + i, b: parallel || i === rows.length - 1 ? '0' : 'J' + (i + 1) }));
}
function display(p, zh) { return p ? (zh ? '并联' : 'parallel') : (zh ? '串联' : 'series'); }
export function reconnected(q, t, g) {
    const swap = changeOf(t);
    if (!swap)
        return;
    const { zh } = q;
    const v = g.filter(x => x.unit === 'V');
    const rs = listRs(g);
    const invalid = (why, en) => ({ steps: [], why: zh ? why : en });
    if (v.length !== 1 || !(v[0].value > 0) || rs.length < 2 || rs.length > 8 || g.length !== rs.length + 1 || g.some(x => x.symmetric) ||
        /开关|灯泡|内阻|电压表|电流表|电感|电容|二极管|运放|晶体管|交流|rms|switch|capacitor|internal resistance|voltmeter|ammeter/i.test(t))
        return invalid('要比较改接前后，请给同一个理想直流电源的电压和每只电阻的阻值。', 'Provide one ideal DC voltage and each resistor value for both connections.');
    const count = t.match(/([两二三四五六七八]|\d+)\s*(?:个|只|支|条|根)\s*(?:相同的)?电阻/);
    if (count && (Number(count[1]) || ' 一二三四五六七八'.indexOf(count[1].replace('两', '二'))) !== rs.length)
        return invalid('电阻数量和已给阻值个数不一致。', 'Check the number of resistors and the supplied values.');
    const source = supplyPart(v[0].value, v[0].id);
    const { fromParallel: p } = swap;
    const parts = [source, ...arrange(rs, p)];
    if (/总电流|干路电流|电源电流|total current|supply current/i.test(t))
        source.find = 'current';
    else
        markQuestion(t, parts);
    const first = { type: 'chalk', domain: 'circuit', id: q.id, parts };
    const old = solve(first), target = old.net.target;
    const next = { type: 'revise', target: q.id, set: arrange(rs, !p).map(({ id, a, b }) => ({ id, a, b })), focus: [target.id], compare: true };
    first.focus = [target.id];
    const other = solve(preview(first, next));
    if (old.net.target.id !== other.net.target.id || old.net.quantity !== other.net.quantity)
        return;
    const a = read(old), b = read(other), unit = units[old.net.quantity], delta = Math.abs(b - a), what = nameOf(target, old.net.quantity, zh);
    const priorValue = metric(a, unit), now = metric(b, unit);
    const from = display(p, zh), to = display(!p, zh);
    const cause = p ? (zh ? '每只电阻原来都接在电源两端。' : 'Each resistor starts across the supply.') :
        (zh ? '原来电流只有一条路。' : 'Initially the current has one path.');
    const effect = p ? (zh ? '电流依次经过每只电阻。' : 'The current now passes through all resistors in turn.') :
        (zh ? '每条支路的电压都等于电源电压。' : 'Each branch now has the full supply voltage.');
    const change = delta < 1e-10 * Math.max(Math.abs(a), Math.abs(b), Number.MIN_VALUE) || b === a ? (zh ? '没有改变' : 'unchanged') :
        (b > a ? (zh ? '增加了 ' : 'up by ') : (zh ? '减少了 ' : 'down by ')) + metric(delta, unit);
    return { steps: [{ do: first, say: zh ? '先看' + from + '。' + cause + what + '为 ' + priorValue + '。' :
                    'Start in ' + from + '. ' + cause + ' ' + what + ' is ' + priorValue + '.' },
            { do: next, say: zh ? '电源和阻值不变，改成' + to + '。' + effect + what + '为 ' + now + '，' + change + '。' :
                    'Reconnect in ' + to + ' at the same supply voltage. ' + effect + ' ' + what + ' is ' + now + ', ' + change + '.' }] };
}
/** Apply the second wiring only at a verbal change, never from an unrelated mention of a branch. */
export function reconnectAt(s, line, pending) {
    if (s.domain !== 'circuit' || !pending || /[?？]|如果|假如|之后再|稍后|待会|下一节|what if|later/i.test(line))
        return;
    const edit = pending.find(m => m.do.type === 'revise' && m.do.compare && m.do.target === s.id &&
        (m.do.set ?? []).filter(p => p.a !== undefined && p.b !== undefined).length >= 2)?.do;
    if (edit?.type !== 'revise' || !edit.set)
        return;
    const pins = edit.set.filter(p => p.a !== undefined && p.b !== undefined);
    const p = pins.every(x => x.a === 'P' && x.b === '0');
    const now = p ? /并联|并接|in parallel/i : /串联|串接|in series/i;
    const was = p ? /串联|串接|in series/i : /并联|并接|in parallel/i;
    if (/还没|尚未|先不|不要|暂不|不是|并非|准备|接下来|not yet|do not|we will/i.test(line))
        return;
    if (!now.test(line) && (was.test(line) || !after.test(line) ||
        !/改(?:完|好|接|线)|换接|变化后|之后|两端都|支路相加|每条支路|重新接|rewir|after|both branches/i.test(line)))
        return;
    if (prior.test(line) && !/(?:改成|改为|重新接|换成|变为|现在|now|rewire)/i.test(line))
        return;
    if (pins.some(x => !s.parts.some(a => a.id === x.id && a.kind === 'resistor')) ||
        pins.every(x => s.parts.some(a => a.id === x.id && a.a === x.a && a.b === x.b)))
        return;
    return edit;
}
//# sourceMappingURL=circuit-change.js.map