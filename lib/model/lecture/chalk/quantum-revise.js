import { invalid, pair } from './quantum-base.js';
import { compile } from './quantum-program.js';
import { thermal } from './quantum-thermal.js';
import { solve } from './quantum-solve.js';
import { fresh, normal, numeric, ordinal, reject } from './quantum-text.js';
import { canonicalUnit, convert, energyUnit, temperatures } from './quantum-spectrum.js';
import { anglePattern, degrees, operations, trials } from './quantum-states.js';
import { notRecorded, opticalPhase, pathRecord, visibility } from './quantum-optics.js';
export function preview(s, r) {
    const parts = s.parts.filter(p => !r.drop?.includes(p.id)).map(p => ({ ...p, ...r.set?.find(c => c.id === p.id) }));
    return { ...s, parts: parts.concat(r.add ?? []), focus: r.focus ?? s.focus, vars: r.vars ?? s.vars, at: r.at ?? s.at };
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
/** Write the operation order as a separate object, without rewriting any of the component parameters. */
export function ordered(s, ids, edit = {}) {
    const order = s.parts.find(p => p.kind === 'order');
    return order ? { ...edit, set: [...(edit.set ?? []), { id: order.id, ids }] } :
        { ...edit, add: [...(edit.add ?? []), { id: fresh([...s.parts, ...edit.add ?? []], 'order'), kind: 'order', ids }] };
}
const verbs = /换|改|调到|变成|设为|变为|加|减|升|降|移|去掉|删除|拿掉|撤|插|交换|只留|保留|筛选|重复|模拟|再|然后|接着|下一步|如果|要是|instead|change|swap|reverse|replace|raise|lower|remove|insert|then|keep|only|again|add|repeat|increase|reduce|double/i;
const drop = /去掉|删|拿掉|移除|撤掉|remove|drop/i;
const swap = /交换|互换|调换|颠倒|换个顺序|swap|reverse/i;
const add = /加上|增加|加入|插入|加一|再|接着|然后|append|add|insert|then/i;
export function likelyEdit(q) {
    const prev = q.previous;
    if (prev?.domain !== 'quantum')
        return false;
    const s = normal(q.text);
    if (!(verbs.test(s) || /[=]|°|π|^\s*\d+\s*K\b/.test(s)))
        return false;
    if (/(?:\bE\s*=\s*[\[({]|E_?\d+\s*=.+E_?\d+\s*=|(?:自旋|初态|initial state).{0,12}[+-][xyz].{0,24}(?:旋转|测|measure|rotate))/i.test(s))
        return false;
    if (prev.parts.some(p => p.kind === 'bath'))
        return /能级|简并|能量|温度|基态|激发态|ε|[0-9]\s*(?:K|[μmk]?eV|J)|\b[Egt]_?\d*\s*=|level|degener|temperature/i.test(s);
    return swap.test(s) || /自旋|[xyz]\s*轴|绕|旋转|演化|测|路径|分束|相移|相位|移相|干涉|试验|次数|保留|可见度|种子|(?:\d+|一)\s*次|π|°|[RM]\d\s*=|rotate|measure|phase|path|split|shot|trial|seed/i.test(s);
}
function IDs(s, text) {
    return s.parts.filter(p => new RegExp(`(?<![a-z0-9_])${p.id}(?![a-z0-9_])`, 'i').test(text));
}
function updateBath(s, text) {
    const t = thermal(s), unit = t.unit;
    const rank = [...t.levels].sort((a, b) => a.energy - b.energy);
    const label = text.match(/第\s*([一二三四五六七八九十两]|\d+)\s*(?:个)?(激发态|能级|层)/);
    const selected = IDs(s, text).find(p => p.kind === 'level') ?? (label ? rank[ordinal(label[1]) - (label[2] === '激发态' ? 0 : 1)] :
        /最高|上能级|highest|upper/i.test(text) ? rank.at(-1) : /基态|最低|下能级|ground|lowest/i.test(text) ? rank[0] :
            /第一激发态|激发态/.test(text) && rank.length === 2 ? rank[1] : undefined);
    if (label && !selected)
        invalid('没有这个能级 / level not found');
    let rest = text.replace(label?.[0] ?? '', '');
    if (selected)
        rest = rest.replace(new RegExp(selected.id, 'i'), '');
    const get = (raw, un) => convert(Number(raw), un ? canonicalUnit(un) : unit, unit);
    if (drop.test(text) && selected) {
        reject(rest);
        return { drop: [selected.id], focus: [rank.find(r => r.id !== selected.id)?.id ?? t.bath.id] };
    }
    const g = rest.match(/(?:简并(?:度|数)?|g|degeneracy)\s*(?:改成|改为|调到|变为|变成|设为|换成|=|是|为|to)?\s*(\d+)/i) ??
        rest.match(/(\d+)\s*重简并/);
    if (g)
        rest = rest.replace(g[0], '');
    const value = rest.match(new RegExp(`(${numeric})\\s*(${energyUnit})(?![a-z])`, 'i'));
    const shift = /平移|整体|全(?:部|体)|都(?:加|减|升|降)|all levels|energy shift/i.test(text);
    const adding = add.test(text) && !selected && /层|能级|level/i.test(text) && !shift;
    const explicitTemperature = /温度|\bT\s*(?:=|:)|temperature/i.test(rest);
    if (value && (selected || shift || adding) && !explicitTemperature) {
        reject(rest.replace(value[0], ''));
        const x = get(value[1], value[2]);
        if (shift) {
            if (g)
                invalid('平移时请单独指定要改的简并度 / choose a single degeneracy separately');
            const amount = /下移|降|减去|都减|decrease|lower/i.test(text) ? -x : x;
            return { set: t.levels.map(l => ({ id: l.id, energy: l.energy + amount })) };
        }
        if (adding) {
            const id = fresh(s.parts, 'E');
            return { add: [{ id, kind: 'level', energy: x, g: g ? +g[1] : 1 }], focus: [id] };
        }
        if (selected) {
            const old = t.levels.find(p => p.id === selected.id).energy;
            const amount = /(?:提高|升高|增加|上移|increase)\s*[+-]?\d/i.test(text) ? old + x :
                /(?:降低|减少|下移|decrease)\s*[+-]?\d/i.test(text) ? old - x : x;
            return { set: [{ id: selected.id, energy: amount, ...(g ? { g: +g[1] } : {}) }], focus: [selected.id] };
        }
    }
    if (g) {
        if (!selected)
            invalid('请标明哪一层的简并度改变 / specify a level id');
        reject(rest);
        return { set: [{ id: selected.id, g: +g[1] }], focus: [selected.id] };
    }
    const temps = temperatures(rest, unit === 'ε');
    let to = temps.to;
    if (/温度(?:加倍|翻倍)|double the temperature/i.test(text))
        to = t.temperature * 2;
    else if (/温度(?:减半|降为一半)|halve the temperature/i.test(text))
        to = t.temperature / 2;
    if (to === undefined)
        return;
    reject(temps.rest);
    if (/(?:升高|增加|提高|increase by)\s*\d/i.test(text))
        to += t.temperature;
    if (/(?:降低|减少|decrease by)\s*\d/i.test(text))
        to = t.temperature - to;
    return { set: [{ id: t.bath.id, temperature: to, from: temps.from ?? t.temperature, steps: 101 }] };
}
function updateChain(s, text) {
    const pr = compile(s), selected = IDs(s, text);
    const ids = pr.ops.map(o => o.p.id), ops = pr.ops.map(o => o.p);
    const named = selected.filter(p => ids.includes(p.id));
    const find = (kind) => {
        const choices = ops.filter(p => p.kind === kind);
        const m = text.match(/第\s*([一二三四五六七八九十两]|\d+)\s*(?:次|块|片|个|步)?/);
        return named.find(p => p.kind === kind) ?? (m ? choices[ordinal(m[1]) - 1] :
            /最后|末|last/i.test(text) ? choices.at(-1) : choices.length === 1 ? choices[0] : undefined);
    };
    const rm = (p) => ordered(s, ids.filter(k => k !== p.id), { drop: [p.id], focus: [ids.filter(k => k !== p.id).at(-1) ?? pr.initial.id] });
    if (swap.test(text)) {
        const rotate = ops.filter(p => p.kind === 'rotate' || p.kind === 'evolve');
        const pair = named.length ? named : rotate.length === 2 ? rotate : ops;
        if (pair.length !== 2)
            invalid('请指定交换哪两个元件 / name the two operations');
        const [a, b] = pair.map(p => ids.indexOf(p.id));
        [ids[a], ids[b]] = [ids[b], ids[a]];
        return ordered(s, ids, { focus: [ids.at(-1)] });
    }
    if (drop.test(text) && named.length === 1)
        return rm(named[0]);
    const sampling = trials(text);
    if (sampling.count !== undefined && !/轴|旋转|相移|沿|改为测|再测|rotate|phase|along/i.test(text)) {
        if (pr.trials)
            return { set: [{ id: pr.trials.id, count: sampling.count, ...(/seed|种子/i.test(text) ? { seed: sampling.seed } : {}) }] };
        return { add: [{ id: fresh(s.parts, 'shots'), kind: 'trials', count: sampling.count, seed: sampling.seed }] };
    }
    if (pr.type === 'path') {
        const phase = opticalPhase(text);
        const vis = visibility(text);
        const rec = pathRecord.test(text) || /路径探测器|路径标记|中途测量/.test(text);
        if (phase.angle !== undefined) {
            const p = find('phase');
            if (!p)
                invalid('请标明移相器 / name the phase shifter');
            reject(phase.rest.replace(p.id, ''));
            return { set: [{ id: p.id, angle: phase.angle }] };
        }
        if (rec || notRecorded.test(text) || vis.amount !== undefined) {
            const mid = ops.slice(0, -1).find(p => p.kind === (vis.amount === undefined ? 'measure' : 'dephase'));
            if (mid && (notRecorded.test(text) || drop.test(text)))
                return rm(mid);
            if (mid && vis.amount !== undefined)
                return { set: [{ id: mid.id, visibility: vis.amount }] };
            if (mid || notRecorded.test(text))
                invalid('请检查现有路径记录 / check the existing path recorder');
            const at = ops.findLastIndex(p => p.kind === 'splitter');
            if (at < 1)
                invalid('缺少合束器 / missing output splitter');
            const id = fresh(s.parts, 'M');
            ids.splice(at, 0, id);
            return ordered(s, ids, { add: [vis.amount === undefined ? { id, kind: 'measure' } : { id, kind: 'dephase', visibility: vis.amount }] });
        }
        if (/反射率|reflectance|R\d?\s*=/i.test(text)) {
            const number = text.match(/(?<![a-z])R([12])\s*=/i);
            const p = number ? ops.filter(x => x.kind === 'splitter')[+number[1] - 1] : find('splitter');
            const v = text.match(/(?:反射率|reflectance|R\d?)\s*(?:改为|改成|调到|设为|为|是|=|to)?\s*([.\d]+)\s*(%?)/i);
            if (!p || !v)
                invalid('请指定反射率和分束器 / specify a splitter and its reflectance');
            reject(text.replace(v[0], '').replace(p.id, '').replace(/第\d+(?:块|个|片)/g, ''));
            return { set: [{ id: p.id, reflectance: +v[1] / (v[2] ? 100 : 1) }] };
        }
        return;
    }
    if (/保留|只留|筛选|keep|postselect/i.test(text)) {
        const p = find('measure');
        if (!p)
            invalid('请指定在哪次测量筛选 / name the measurement');
        const keep = /不筛|全部|两支|both/i.test(text) ? 'both' : /正|\+|上|plus|up/i.test(text) ? 'plus' : /负|[-−]|下|minus|down/i.test(text) ? 'minus' : undefined;
        if (!keep)
            invalid('请选择正支、负支或都保留 / specify which branch to keep');
        return { set: [{ id: p.id, keep }] };
    }
    const next = operations(text);
    if (next.parts.length && add.test(text)) {
        const all = [...s.parts];
        for (const p of next.parts) {
            p.id = fresh(all, p.kind === 'measure' ? 'm' : 'r');
            all.push(p);
        }
        const before = /(?:测量|观测|读出)前|before (?:the )?(?:last )?measurement/i.test(text);
        const pos = before ? ops.findLastIndex(o => o.kind === 'measure') : ids.length;
        if (pos < 0)
            invalid('找不到目标测量 / measurement not found');
        ids.splice(pos, 0, ...next.parts.map(p => p.id));
        return ordered(s, ids, { add: next.parts, focus: [ids.at(-1)] });
    }
    if (next.parts.length === 1) {
        const part = next.parts[0], p = find(part.kind);
        if (!p)
            invalid('请明确要改的元件 / name the operation');
        return { set: [{ ...part, id: p.id }] };
    }
    const angle = text.match(new RegExp(`(${anglePattern})`, 'i'));
    if (angle) {
        const p = find('rotate');
        if (!p)
            invalid('请明确要改哪一步旋转 / name the rotation');
        return { set: [{ id: p.id, angle: degrees(angle[1]) }] };
    }
    return;
}
function preserveVars(s, c) {
    if (!s.vars?.length || !c.set?.length)
        return c;
    const vars = s.vars.map(v => ({ ...v }));
    let changed = false;
    for (const edit of c.set) {
        const old = s.parts.find(p => p.id === edit.id);
        for (const [k, v] of Object.entries(edit)) {
            const name = old?.[k];
            if (typeof v !== 'number' || typeof name !== 'string' || !name.startsWith('$'))
                continue;
            const knob = vars.find(b => b.name === name.slice(1));
            if (!knob || v < knob.min || v > knob.max)
                invalid(`${name} 超出本图参数范围 / outside knob range`);
            knob.value = v;
            delete edit[k];
            changed = true;
        }
    }
    if (!changed)
        return c;
    const set = c.set.filter(p => Object.keys(p).length > 1);
    return { ...c, set: set.length ? set : undefined, vars };
}
export function revise(q) {
    if (!likelyEdit(q))
        return;
    const old = q.previous, s = resolved(old), text = normal(q.text);
    const c = s.parts.some(p => p.kind === 'bath') ? updateBath(s, text) : updateChain(s, text);
    if (!c)
        return;
    const r = preserveVars(old, c);
    const value = solve({ ...resolved(preview(old, r)), at: undefined });
    return { ...r, type: 'revise', target: old.id, compare: true, at: value.end };
}
export function revision(q) {
    const r = revise(q);
    if (!r)
        return;
    const z = pair(q.zh);
    const t = solve(resolved(preview(q.previous, r)));
    const say = t.kind === 'thermal' ? z(`保留原图。现在比较 ${t.selected.id} 这一层的概率和整组的平均能量。`, `Compare the probability of ${t.selected.id} and the mean energy with the original.`) :
        z('在同一初态下重新走一遍。沿元件顺序，找到概率开始变化的位置。', 'Start from the same preparation. Follow the sequence to where the probabilities diverge.');
    return { steps: [{ say, do: r }] };
}
//# sourceMappingURL=quantum-revise.js.map