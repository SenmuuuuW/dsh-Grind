import { finite, nodeName } from './circuit-net.js';
import { positive } from './circuit-analog.js';
import { parallel, series } from './circuit-topology.js';
const switching = /闭合|合上|接通|断开|打开|open|close|disconnect|reconnect/i;
const editing = /串联起来|并联起来|改|换|切换|如果|若|变为|变成|变到|调|升至|降至|增大|减小|翻倍|加倍|减半|接到|接在|接上|并一|并上|并个|串个|串入|再并|再串|再接|移除|去掉|拿掉|拆下|拔掉|反接|反过来|改接|掉头|替换|what if|switch|set|change|double|halve|replace|increase|decrease|reverse|remove|add|now|move|make|rewire|connect/i;
const scaling = /翻倍|加倍|减半|double|halve/i;
const symbols = (s) => s.match(/[a-zA-Z][a-zA-Z0-9_-]*/g)?.map(x => x.toLowerCase()) ?? [];
const names = (s, scene) => {
    const words = symbols(s);
    return scene.parts.filter(p => words.includes(p.id.toLowerCase()) || /[一-龥]/.test(p.id) && s.includes(p.id));
};
export function follow(text, scene) {
    return /(?:Ω|欧).{0,10}(?:电压|压降|功率|电流|支路)|(?:through|across).{0,16}Ω/i.test(text) || switching.test(text) || editing.test(text) || names(text, scene).length > 0 && /电流|电压|功率|读数|阻值|输出|current|voltage|power|output|[=＝]/i.test(text) ||
        /(?:总电流|输入|输出|时间常数|电源|电容|这个电阻|现在|继续|此时|换到|这时|还会|哪条支路|what about|output|current now)/i.test(text);
}
export function resolve(scene) {
    const values = new Map(scene.vars?.map(v => [v.name, v.value]));
    return { ...scene, parts: scene.parts.map(p => {
            const part = { ...p };
            for (const [key, v] of Object.entries(part))
                if (typeof v === 'string' && v.startsWith('$') && values.has(v.slice(1)))
                    part[key] = values.get(v.slice(1));
            return part;
        }) };
}
export function preview(scene, edit) {
    const parts = scene.parts.filter(p => !edit.drop?.includes(p.id)).map(p => ({ ...p, ...edit.set?.find(e => e.id === p.id) }));
    return resolve({ ...scene, parts: [...parts, ...(edit.add ?? [])], vars: edit.vars ?? scene.vars, focus: edit.focus ?? scene.focus, at: edit.at ?? scene.at });
}
function fresh(names, base) {
    const ids = new Set(names);
    let k = 1;
    while (ids.has(base + k))
        k++;
    return base + k;
}
const ambiguous = '请指明要改的元件和新接法。 / Specify the component and the new connection.';
const single = (arr) => arr.length === 1 ? arr[0] : undefined;
export function revise(previous, text, given) {
    const { parts } = previous, mentions = names(text, previous);
    const byValue = given[0]?.unit === 'Ω' ? (given[0].value) : undefined;
    const old = byValue !== undefined ? single(resolve(previous).parts.filter(p => p.kind === 'resistor' && p.value === byValue)) : undefined;
    const cited = switching.test(text) || /去掉|移除|拔掉|拆下|remove/i.test(text) || scaling.test(text) || given.length === 2 && /换|改|从|from|to/i.test(text);
    const part = single(mentions) ?? (!mentions.length && cited ? old : undefined);
    if (cited && byValue !== undefined) {
        if (!part || resolve(previous).parts.find(k => k.id === part.id)?.value !== byValue)
            throw Error(ambiguous);
        given = given.slice(1);
    }
    const id = (base) => fresh(parts.map(p => p.id), base);
    const pin = fresh(parts.flatMap(p => [p.a, p.b]).map(String), 'J');
    const rs = parts.filter(p => p.kind === 'resistor');
    const cap = parts.find(p => p.kind === 'capacitor'), amp = parts.find(p => p.kind === 'opamp');
    const supply = single(parts.filter(p => p.kind === 'source' || p.kind === 'port'));
    const result = { type: 'revise', target: previous.id, compare: true };
    const set = [], add = [], drop = [];
    function update(p, c) {
        const change = set.find(e => e.id === p.id);
        if (change)
            Object.assign(change, c);
        else
            set.push({ id: p.id, ...c });
    }
    function changeValue(p, key, v) {
        if (!p)
            throw Error(ambiguous);
        const raw = p[key];
        if (typeof raw === 'string' && raw.startsWith('$')) {
            const vars = previous.vars?.map(n => n.name === raw.slice(1) ? { ...n, value: v } : n);
            const changed = vars?.find(n => n.name === raw.slice(1));
            if (!changed || v < changed.min || v > changed.max)
                throw Error('该值超出原变量范围，请先修改范围。 / New value outside existing variable limits.');
            result.vars = vars;
            result.focus = [p.id];
        }
        else
            update(p, { [key]: v });
    }
    if (given.length > 1)
        throw Error('一次改变一个条件更容易核对。 / Specify one change at a time.');
    const value = given[0];
    if (amp && /(?:同相|反相|inverting)/i.test(text) && editing.test(text) && !value) {
        const r = rs.find(p => p.a !== amp.a && p.b !== amp.a);
        if (!r || !supply || rs.length !== 2 || amp.minus === amp.a)
            throw Error(ambiguous);
        const pos = positive.test(text);
        update(amp, { plus: pos ? supply.a : '0' });
        update(r, { a: pos ? amp.minus : supply.a, b: pos ? '0' : amp.minus });
    }
    else if (value?.unit === 'Ω' && /(?:再|额外|增加|接入|添加|新加|一个|一只|并一|串入|加个|并个|接个|\badd\b|\bextra\b)/i.test(text) &&
        /串|并|series|parallel/i.test(text)) {
        if (mentions.length > 1)
            throw Error(ambiguous);
        const r = value.id && !parts.some(p => p.id === value.id) ? value.id : id('R');
        const serial = /串|series/i.test(text);
        if (serial && /并|parallel/i.test(text))
            throw Error(ambiguous);
        const across = part ?? supply;
        if (!across || across.kind === 'opamp')
            throw Error(ambiguous);
        if (serial) {
            const end = part ? 'b' : 'a';
            update(across, { [end]: pin });
            add.push({ kind: 'resistor', id: r, a: part ? pin : across.a, b: part ? across.b : pin, value: value.value });
        }
        else
            add.push({ kind: 'resistor', id: r, a: across.a, b: across.b, value: value.value });
    }
    else if (value) {
        if (value.symmetric) {
            if (!amp || value.unit !== 'V')
                throw Error(ambiguous);
            update(amp, { low: -value.value, high: value.value });
        }
        else if (value.unit === 's' && cap) {
            if (value.value === 0)
                result.at = 0;
            else {
                changeValue(cap, 'time', value.value);
                result.at = 100;
            }
        }
        else if (value.unit === 'F' && cap)
            changeValue(cap, 'value', value.value);
        else if (value.unit === 'V' && cap && /初|initial/i.test(text))
            changeValue(cap, 'initial', value.value);
        else {
            const selected = part ?? (value.unit === 'Ω' ? single(rs) : value.unit === 'V' ? supply : single(parts.filter(p => p.kind === 'current')));
            if (!selected || !(value.unit === 'V' && ['source', 'diode'].includes(selected.kind) || value.unit === 'Ω' && ['resistor', 'lamp'].includes(selected.kind) ||
                value.unit === 'A' && selected.kind === 'current'))
                throw Error(ambiguous);
            if (/从|原来|from/i.test(text) && !editing.test(text))
                throw Error(ambiguous);
            changeValue(selected, 'value', value.value);
        }
    }
    else if (scaling.test(text)) {
        const p = part ?? (/供电|电源|输入|supply|input/i.test(text) ? supply : cap && /电容|capacitance/i.test(text) ? cap : single(rs));
        const v = resolve(previous).parts.find(x => x.id === p?.id)?.value;
        if (!p || !finite(v))
            throw Error(ambiguous);
        changeValue(p, 'value', v * (/减半|halve/i.test(text) ? .5 : 2));
    }
    else if (switching.test(text)) {
        const closed = /闭合|合上|接通|close|reconnect/i.test(text);
        const inSeries = (pin) => parts.filter(e => e.a === pin || e.b === pin).length === 2;
        const old = part && parts.find(p => p.kind === 'switch' &&
            ([part.a, part.b].some(pin => (p.a === pin || p.b === pin) && inSeries(pin))));
        const sw = part?.kind === 'switch' ? part : part ? old : single(parts.filter(p => p.kind === 'switch'));
        if (sw)
            update(sw, { closed });
        else if (part && part.kind === 'resistor' && !closed) {
            add.push({ kind: 'switch', id: id('S'), a: pin, b: part.b, closed: false });
            update(part, { b: pin });
        }
        else
            throw Error(ambiguous);
    }
    else if (/去掉|移除|拔掉|拆下|remove/i.test(text) && part) {
        drop.push(part.id);
    }
    else if (/反接|掉头|反过来|reverse/i.test(text)) {
        const p = part ?? supply;
        if (!p || p.kind === 'opamp')
            throw Error(ambiguous);
        update(p, { a: p.b, b: p.a });
    }
    else if (/改接|接到|连到|连至|接在|改成|改为|改到|move|connect|rewire/i.test(text) && part && !/串联|并联|series|parallel/i.test(text)) {
        const m = text.match(/(?:节点|点|到|连至|为|成|在|between|connect(?:ed)? to|to)\s*([a-zA-Z]\w*|0|地)\s*(?:和|与|至|→|→|[,.→-]|and|to)\s*(?:节点|点)?\s*([a-zA-Z]\w*|0|地)/i);
        if (!m)
            throw Error(ambiguous);
        update(part, { a: nodeName(m[1]), b: nodeName(m[2]) });
    }
    else if ((series.test(text) || parallel.test(text)) && editing.test(text)) {
        if (!supply || parts.length !== 1 + rs.length || rs.length < 2 || mentions.length > 0 && mentions.length !== rs.length ||
            rs.length !== 2 && /(?:两|2)个|这两|这俩|both|these two/i.test(text))
            throw Error(ambiguous);
        const side = text.slice(text.search(/改|换|switch|make|change/i)).replace(/^.*(?:成|为| to )/i, '');
        if (series.test(side) === parallel.test(side))
            throw Error(ambiguous);
        const middle = rs.map((_, i) => {
            const pin = String.fromCharCode(65 + i);
            return [supply.a, supply.b].includes(pin) ? 'J' + (i + 1) : pin;
        });
        rs.forEach((p, i) => update(p, { a: series.test(side) && i ? middle[i - 1] : supply.a, b: series.test(side) && i < rs.length - 1 ? middle[i] : supply.b }));
    }
    else if (!editing.test(text)) {
        return { type: 'revise', target: previous.id, focus: part ? [part.id] : previous.focus ?? [], compare: false };
    }
    else
        throw Error(ambiguous);
    if (set.length)
        result.set = set;
    if (drop.length)
        result.drop = drop;
    if (add.length)
        result.add = add;
    result.focus ??= [...(add.length ? add : set)].map(p => p.id);
    return result;
}
//# sourceMappingURL=circuit-revise.js.map