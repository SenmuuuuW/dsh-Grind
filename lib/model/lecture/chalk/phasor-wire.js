import { invalid, tau } from './phasor-complex.js';
import { identifier, labelOf, supply, token } from './phasor-text.js';
export const serial = /(?:串联|串接|串入|串[上入]|串(?=\s*(?:一个|[RLC⟨(\d]))|series\b)/i;
export const parallel = /(?:并联|并接|并入|并上|并(?=\s*(?:一个|[RLC⟨(\d]))|∥|\|\||parallel\b)/i;
const op = /(?:串联|串接|串入|串上|串(?=\s*(?:一个|[RLC⟨(\d]))|series\b|并联|并接|并入|并上|并(?=\s*(?:一个|[RLC⟨(\d]))|∥|\|\||parallel\b)/ig;
export function available(used, prefix) {
    if (!used.includes(prefix))
        return prefix;
    for (let i = 1;; i++)
        if (!used.includes(prefix + i))
            return prefix + i;
}
export function nextNode(nodes) {
    for (const n of 'BCDEFGHJKLMNPQSTWXYZ')
        if (!nodes.includes(n))
            return n;
    return available(nodes, 'n');
}
export function assignNames(items) {
    const used = items.map(p => p.name).filter((s) => !!s);
    if (new Set(used).size !== used.length)
        invalid('同一元件重复给值，请用不同编号 / use unique component labels');
    return items.map(r => {
        if (r.name)
            return r.name;
        const prefix = labelOf(r.kind);
        if (items.filter(q => q.kind === r.kind).length > 1 && !used.includes(prefix))
            used.push(prefix);
        const id = available(used, prefix);
        used.push(id);
        return id;
    });
}
export function physicalValue(r, hz) {
    if (!r.reactance)
        return r.value;
    if (!hz)
        invalid('从感抗或容抗换算 L、C 还需要工作频率 / reactance requires the operating frequency');
    if (r.value <= 0)
        invalid('感抗或容抗的大小需要大于零 / give positive reactance magnitudes');
    return r.kind === 'inductor' ? r.value / (tau * hz) : 1 / (r.value * tau * hz);
}
export function part(r, id, hz) {
    const p = { id, kind: r.kind, value: physicalValue(r, hz) };
    if (r.pins)
        [p.a, p.b] = r.pins;
    if (supply(r)) {
        if (r.phase !== undefined)
            p.phase = r.phase;
        if (r.wave)
            p.wave = r.wave;
        if (r.peak)
            p.amplitude = 'peak';
    }
    return p;
}
export function connect(t, ends, used) {
    if ('id' in t) {
        ;
        [t.a, t.b] = ends;
        return;
    }
    let a = ends[0];
    for (const [j, p] of t.members.entries()) {
        const split = t.mode === 'series' && j < t.members.length - 1;
        const b = split ? nextNode(used) : ends[1];
        if (split)
            used.push(b);
        connect(p, [a, b], used);
        if (split)
            a = b;
    }
}
export function rewire(loads, ends, mode) {
    connect({ mode, members: loads }, ends, [...ends]);
}
function refs(s, list) {
    return [...s.matchAll(/⟨([A-Z])⟩/g)].flatMap(m => {
        const p = list[m[1].charCodeAt(0) - 65];
        return p && p.kind !== 'source' && p.kind !== 'current' ? [p] : [];
    });
}
function namedBody(g, list) {
    // Link names in the wiring phrase to the same parts that carried the values.
    let rest = g.rest;
    for (const [i, r] of g.items.entries()) {
        if (supply(r))
            continue;
        const name = list[i].id, alias = labelOf(r.kind);
        const unique = g.items.filter(x => x.kind === r.kind).length === 1;
        const pattern = unique ? `(?:${name}|${alias})` : name;
        rest = rest.replace(new RegExp(`(?<![a-z0-9_⟨])${pattern}(?![a-z0-9_⟩])`, 'ig'), token(i));
    }
    return rest;
}
function tree(g, list, loads) {
    if (loads.length === 1)
        return loads[0];
    const s = namedBody(g, list);
    const series = serial.test(s), split = parallel.test(s);
    if (!series && !split)
        invalid('请注明串联、并联或每个元件的两个端点 / provide topology or endpoints');
    if (series !== split)
        return { mode: series ? 'series' : 'parallel', members: loads };
    const combine = (inside, inner, outer, front) => {
        const outside = loads.filter(p => !inside.includes(p));
        if (inside.length < 2 || !outside.length || new Set(inside).size !== inside.length)
            invalid('串并关系不明确，请给每条支路的两个端点 / ambiguous nested network');
        const group = { mode: inner, members: inside };
        return { mode: outer, members: front ? [group, ...outside] : [...outside, group] };
    };
    for (const m of s.matchAll(/\(([^()]+)\)/g)) {
        const part = m[1], sub = refs(part, list);
        if (!sub.length || parallel.test(part) === serial.test(part))
            continue;
        const outer = s.replace(m[0], ' ');
        if (serial.test(outer) === parallel.test(outer))
            continue;
        const first = refs(s.slice(0, m.index), list).length === 0;
        return combine(sub, serial.test(part) ? 'series' : 'parallel', serial.test(outer) ? 'series' : 'parallel', first);
    }
    const tokens = [...s.matchAll(op)];
    if (tokens.length === 2) {
        const first = tokens[0], second = tokens[1];
        const left = refs(s.slice(0, first.index), list);
        const middle = refs(s.slice(first.index + first[0].length, second.index), list);
        const inside = serial.test(first[0]) ? 'series' : 'parallel';
        const outside = serial.test(second[0]) ? 'series' : 'parallel';
        if (left.length >= 2 && middle.length === 1 && left.includes(middle[0]) && /给|在|across|over/i.test(s.slice(first.index, second.index))) {
            const tail = refs(s.slice(second.index + second[0].length), list);
            if (tail.length === 1 && !left.includes(tail[0]) && new Set([...left, ...tail]).size === loads.length)
                return { mode: inside, members: left.map(u => u === middle[0] ? { mode: outside, members: [u, ...tail] } : u) };
        }
        if (left.length >= 2 && middle.length >= 1 && !middle.some(m => left.includes(m)))
            return combine(left, inside, outside, true);
        if (left.length === 1 && middle.length >= 2 && !middle.includes(left[0]))
            return combine(middle, outside, inside, false);
        if (left.length === 1 && middle.length === 1 && /先|后|then|followed/i.test(s))
            return combine([...left, ...middle], inside, outside, true);
    }
    return invalid('请标明串并分组，例如 R 串 (L ∥ C)，或列出各支路端点 / specify grouping or named terminals');
}
export function wiring(g, normalize) {
    const names = assignNames(g.items);
    const list = g.items.map((r, i) => part(r, names[i], g.hz));
    const sources = list.filter((_, i) => supply(g.items[i]));
    const loads = list.filter(p => !sources.includes(p));
    if (!loads.length)
        invalid('请给出 R、L、C 中至少一个负载的数值和单位 / specify a load and its unit');
    if (!sources.length) {
        if (!normalize)
            invalid('要求实际电流或功率还需要给出电源大小 / give the source magnitude for absolute readings');
        const id = available(names, 'port');
        const port = { id, kind: 'port' };
        list.unshift(port);
        sources.push(port);
    }
    const drive = sources[0];
    if (sources.length > 1 && list.some(p => !p.a))
        invalid('多电源时请为每一条支路写清两个端点 / list endpoints for every branch');
    if (loads.some(p => p.a) && loads.some(p => !p.a))
        invalid('请把剩余支路的两个端点也标出 / missing terminals on a branch');
    const current = drive.kind === 'current';
    const explicit = loads.every(p => p.a);
    if (!drive.a) {
        let pins = g.terminals;
        if (!pins && explicit) {
            const edges = [...new Set(loads.flatMap(p => [String(p.a), String(p.b)]))];
            if (edges.length === 2)
                pins = [String(loads[0].a), String(loads[0].b)];
            else
                invalid('请给出电源或测试端口接到哪两个节点 / source or test terminals required');
        }
        const [a, b] = pins ?? ['A', '0'];
        drive.a = current ? b : a;
        drive.b = current ? a : b;
    }
    if (!explicit) {
        const ends = current ? [String(drive.b), String(drive.a)] : [String(drive.a), String(drive.b)];
        connect(tree(g, list.filter(x => x.kind !== 'port'), loads), ends, [...ends]);
    }
    return list;
}
export function named(text, parts) {
    return parts.filter(p => p.kind !== 'frequency' && new RegExp(`(?<![a-z0-9_])${identifier(p.id)}(?![a-z0-9_])`, 'i').test(text));
}
//# sourceMappingURL=phasor-wire.js.map