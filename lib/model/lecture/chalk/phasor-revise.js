import { invalid, tau } from './phasor-complex.js';
import { nodeName, setup, source } from './phasor-net.js';
import { clean, identifier, namedTerminals, parse, rejectExtra, supply } from './phasor-text.js';
import { available, named, nextNode, parallel, part, physicalValue, rewire, serial } from './phasor-wire.js';
import { noPicture } from './phasor-assign.js';
export function preview(s, change) {
    const keep = s.parts.filter(p => !change.drop?.includes(p.id)).map(p => ({ ...p, ...change.set?.find(x => x.id === p.id) }));
    return { ...s, parts: keep.concat(change.add ?? []), vars: change.vars ?? s.vars, focus: change.focus ?? s.focus, at: change.at ?? s.at };
}
export function resolved(s) {
    const bindings = new Map(s.vars?.map(k => ['$' + k.name, k.value]));
    if (!bindings.size)
        return s;
    return { ...s, parts: s.parts.map(p => {
            const q = { ...p };
            for (const [k, v] of Object.entries(q))
                if (typeof v === 'string' && bindings.has(v))
                    q[k] = bindings.get(v);
            return q;
        }) };
}
const attach = /给.{1,14}(?:串|并)|在.{1,16}(?:两端|之后|上)(?:串|并)|(?:串联|并联|串接|并接)(?:一个|一只|一条)/;
const action = /改|调[到成为]|换|翻倍|加倍|减半|变成|变为|升到|降到|移到|挪|删|去掉|移除|取下|断开|闭合|再|增加|插入|接入|串入|并上|如果|那么|要是|现在|改接|挪到|change|move|put|replace|swap|double|instead|remove|disconnect|connect|halve|increase|reduce|switch|add|what if/i;
const frequencyWord = /频率|\bf\b|ω|hz|frequency|rad\/s|谐振|resonan/i;
const add = /增加|再加|再.{0,16}(?:串|并)|接入|串入|并上|加上|再接|另外|插入|多一|add|insert|another|additional/i;
const remove = /去掉|删|撤掉|取下|移除|remove|drop/i;
export function continuing(q) {
    const s = clean(q.text);
    if (q.previous?.domain !== 'phasor' || !s || s.length > 700 || noPicture.test(s))
        return false;
    if (/行波|驻波|拍频|波源|波速|波长|波数|正弦波的传播|声波|波的叠加|信号频率|travel+ing wave|wave speed|wave source|三相|相量子|正弦定理|光学|机械振动|电机|直流|暂态|充电|放电|二极管|瞬态|调制|调频|PWM|转速/i.test(s))
        return false;
    return (action.test(s) || attach.test(s) || /^\s*(?:[IVRLCU]\d*|t|f|ω)\s*=|^\s*\d+(?:\.\d+)?\s*[kμmn]?(?:V|Ω|H|A|F|Hz)\s*[?呢]?\s*$/i.test(s)) &&
        (frequencyWord.test(s) || /时刻|\bt\s*=|电阻|电感|电容|线圈|电源|电压|电流|串联|并联|相位|相角|初相|开关|阻抗|(?<![a-z0-9_])[IVRLCUS]\d*(?![a-z0-9_])|\d\s*Ω|series|parallel|phas[eor]|voltage|source|capacit(?:or|ance)|induct(?:or|ance)|resist(?:or|ance)/i.test(s));
}
function withBindings(old, c) {
    if (!c.set || !old.vars?.length)
        return c;
    const vars = old.vars.map(k => ({ ...k }));
    let bound = false;
    const assignments = new Map();
    for (const v of c.set) {
        const p = old.parts.find(q => q.id === v.id);
        for (const [k, n] of Object.entries(v)) {
            const link = p?.[k];
            if (typeof n !== 'number' || typeof link !== 'string' || !link.startsWith('$'))
                continue;
            const knob = vars.find(x => x.name === link.slice(1));
            if (!knob || n < knob.min || n > knob.max)
                invalid(`${link} 超出参数范围 / out of range`);
            if (assignments.has(link) && assignments.get(link) !== n)
                invalid(`${link} 被赋了两个不同的值 / conflicting updates`);
            assignments.set(link, n);
            knob.value = n;
            bound = true;
            delete v[k];
        }
    }
    const set = c.set.filter(v => Object.keys(v).length > 1);
    return bound ? { ...c, vars, set: set.length ? set : undefined } : c;
}
export function clockEdit(n, hz) {
    return { set: [{ id: n.clock.id, ...(n.clock.omega !== undefined ? { omega: hz * tau } : { hz }) }] };
}
export function insert(n, e, relative, how) {
    const base = n.edges.find(p => p.id === relative);
    if (!base)
        invalid('请选要接到的支路 / select a branch');
    if (how === 'parallel') {
        e.a = base.a;
        e.b = base.b;
        return { add: [e], focus: [e.id] };
    }
    const junction = nextNode(n.nodes);
    if (base === n.source) {
        const pin = base.kind === 'current' ? 'b' : 'a';
        e.a = junction;
        e.b = n.high;
        return { add: [e], set: [{ id: base.id, [pin]: junction }], focus: [e.id] };
    }
    e.a = base.b;
    e.b = junction;
    return { add: [e], set: [{ id: base.id, b: junction }], focus: [e.id] };
}
function single(s, n, text, kind) {
    const labels = named(text, s.parts);
    if (labels.length > 1)
        invalid('请明确要改哪一条支路 / select one branch');
    if (labels.length)
        return labels[0];
    const key = kind ?? (/电阻|resist(?:or|ance)/i.test(text) ? 'resistor' : /电容|capacit(?:or|ance)/i.test(text) ? 'capacitor' :
        /线圈|电感|induct(?:or|ance)/i.test(text) ? 'inductor' : /开关|switch/i.test(text) ? 'switch' :
            /电源|初相|相角|相位|source|phase/i.test(text) ? n.source.kind : /电压|voltage/i.test(text) && n.source.kind === 'source' ? n.source.kind : '');
    const parts = s.parts.filter(p => p.kind === key);
    return parts.length === 1 ? parts[0] : undefined;
}
function changeValues(s, n, g) {
    const set = [];
    for (const r of g.items) {
        const exact = r.name ? s.parts.find(p => identifier(p.id) === r.name) : undefined;
        const sourceAlias = r.name && /^[UVE]$/.test(r.name) && r.kind === 'source' && n.sources.length === 1;
        const p = exact ?? (!r.name || sourceAlias ? single(s, n, g.rest, r.kind) : undefined);
        const link = n.edges.find(e => e.id === p?.id);
        if (!p || !link || link.kind !== r.kind)
            invalid('请写明原元件名和带单位的新值 / specify the matching part and its new value');
        if (set.some(x => x.id === p.id))
            invalid('同一支路重复赋值 / duplicate change');
        const fields = { id: p.id, value: physicalValue(r, g.hz ?? n.hz) };
        if (r.pins)
            [fields.a, fields.b] = r.pins;
        if (supply(r)) {
            if (r.wave)
                fields.wave = r.wave;
            if (r.peak !== undefined)
                fields.amplitude = r.peak ? 'peak' : 'rms';
            if (r.phase !== undefined)
                fields.phase = r.phase;
        }
        set.push(fields);
    }
    const focus = [set.at(-1)?.id ?? n.source.id];
    if (g.hz !== undefined)
        set.push(...clockEdit(n, g.hz).set);
    return { set, focus };
}
function revise(s, n, text) {
    const terminal = [...text.matchAll(namedTerminals)];
    if (terminal.length === 1 && /改接|接到|移到|改为接|改接在|move|connect/i.test(text)) {
        const [match, name, a, b] = terminal[0];
        const p = s.parts.find(o => identifier(o.id) === identifier(name));
        if (!p)
            invalid('该支路不存在 / unknown branch');
        rejectExtra(text.replace(match, ''));
        return { set: [{ id: p.id, a: nodeName(a), b: nodeName(b) }], focus: [p.id] };
    }
    const g = parse(text);
    if (g.time !== undefined) {
        rejectExtra(g.rest);
        if (g.items.length || g.span || g.shift !== undefined || g.hz)
            invalid('请单独指定观察时刻 / give observation time separately');
        return { set: [{ id: n.clock.id, start: g.time }], at: 0 };
    }
    if (g.span)
        invalid('请单独修改扫频范围 / change the sweep separately');
    rejectExtra(g.rest);
    const a = serial.test(text), b = parallel.test(text);
    if (g.items.length && /翻倍|加倍|减半|double|halve/i.test(text))
        invalid('请分别给出每项新值 / supply each replacement value');
    if ((add.test(text) || attach.test(text)) && g.items.length === 1 && !supply(g.items[0])) {
        const r = g.items[0];
        const id = r.name ?? available(s.parts.map(p => p.id), r.kind === 'resistor' ? 'R' : r.kind === 'inductor' ? 'L' : 'C');
        if (s.parts.some(p => p.id === id))
            invalid('新支路需要不同的名字 / name a new branch');
        const extra = part(r, id, n.hz);
        if (r.pins)
            return { add: [extra], focus: [id] };
        if (a === b)
            invalid('请选择串联、并联或两个端点 / choose series, parallel or two terminals');
        const names = named(g.rest, s.parts);
        const which = g.rest.match(/(?:给|在|向)?\s*(电感|电阻|电容|线圈|电源)(?:器)?\s*(?:的)?\s*(?:两端|上|之后)?\s*(?:再)?\s*(?:串|并)/)?.[1]
            ?? g.rest.match(/(?:with|across)\s+(?:the )?(resistor|capacitor|inductor|source)\b/i)?.[1];
        const target = names[0] ?? (which ? single(s, n, which) : undefined);
        if (names.length > 1 || !target && which)
            invalid('请写明接到哪条现有支路 / name the existing branch');
        if (!target && /(?:给|在|向|with|across)\s*(?:the )?[a-z]\d*/i.test(g.rest))
            invalid('找不到指定支路 / unknown target branch');
        if (g.hz !== undefined || g.shift !== undefined)
            invalid('请单独修改频率或初相 / change frequency or phase separately');
        return insert(n, extra, target?.id ?? n.source.id, a ? 'series' : 'parallel');
    }
    if (g.items.length) {
        if ((a || b) && /改接|改为并|改为串/.test(text))
            invalid('请把新值与改接端点一起写全 / include new terminals with the value');
        return changeValues(s, n, g);
    }
    if (g.hz !== undefined)
        return clockEdit(n, g.hz);
    if (g.shift !== undefined) {
        const p = single(s, n, text) ?? s.parts.find(p => p.id === n.source.id);
        return { set: [{ id: p.id, phase: g.shift }], focus: [p.id] };
    }
    if (/(?:改成|改为|换成|变成|换做|rewire|instead|switch to).{0,14}(?:串联|并联|series|parallel)/i.test(text)) {
        if (n.sources.length !== 1 || n.shape === 'network' || a && b && !/(?:串联改为并联|并联改为串联)/.test(text))
            invalid('混合接法请按元件写新端点 / specify terminals for a mixed network');
        const loads = n.edges.filter(e => !source(e)).map(e => ({ id: e.id, kind: e.kind }));
        const selected = named(text, s.parts);
        if (selected.length && loads.length > 2 && selected.length < loads.length)
            invalid('要只改变部分支路，请注明新的两个端点 / name the new terminals for a partial rewire');
        const mode = (text.match(/串联|并联|series|parallel/ig) ?? []).at(-1);
        if (!mode)
            invalid('请指定接法 / specify the wiring');
        rewire(loads, [n.high, n.low], serial.test(mode) ? 'series' : 'parallel');
        return { set: loads.map(p => ({ id: p.id, a: p.a, b: p.b })), focus: [n.source.id] };
    }
    const k = /翻倍|加倍|double/i.test(text) ? 2 : /减半|halve/i.test(text) ? .5 : undefined;
    if (frequencyWord.test(text)) {
        if (k)
            return clockEdit(n, n.hz * k);
        if (n.resonance && /谐振|resonan/i.test(text))
            return clockEdit(n, n.resonance.hz);
    }
    const p = single(s, n, text);
    if (!p)
        invalid('请指明要调的频率或元件 / name the frequency or component');
    if (remove.test(text))
        return { drop: [p.id], focus: [n.source.id] };
    if (k && typeof p.value === 'number')
        return { set: [{ id: p.id, value: p.value * k }], focus: [p.id] };
    if (p.kind === 'switch' && /闭合|断开|close|open/i.test(text))
        return { set: [{ id: p.id, closed: /闭合|close/i.test(text) }], focus: [p.id] };
    if (g.terminals)
        return { set: [{ id: p.id, a: g.terminals[0], b: g.terminals[1] }], focus: [p.id] };
    return invalid('请写出新值和单位或新的接线 / supply a new value or wiring');
}
export function revision(q) {
    if (!continuing(q))
        return;
    const old = q.previous, s = resolved(old), n = setup(s);
    const delta = withBindings(old, revise(s, n, clean(q.text)));
    const next = resolved(preview(old, delta));
    const updated = setup(next);
    return { type: 'revise', target: old.id, ...delta, at: delta.at ?? (updated.start !== 0 ? n.at : updated.end), compare: true };
}
//# sourceMappingURL=phasor-revise.js.map