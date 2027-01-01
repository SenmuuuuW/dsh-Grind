/** 直流稳态。理想导线、合上的开关和电流表先合并为节点；电压表、断开的开关不导通。
 * 对中间节点列 KCL，再用同一套接线恢复每根导线、电流表里的电流。a → b 为正。
 * https://www.allaboutcircuits.com/textbook/direct-current/chpt-10/node-voltage-method/
 * https://openstax.org/books/university-physics-volume-2/pages/10-4-electrical-measuring-instruments
 */
import { drawnOnly } from './drawn.js';
import { conducting, fault, idRE, layout, meter, resistive, wireRE } from './plan.js';
/** 扩展矩阵。先按行缩放，列主元消去。奇异时返回明确错误，不给悬空节点塞 0 V。 */
function linear(m) {
    const n = m.length;
    for (const r of m) {
        const scale = Math.max(...r.slice(0, n).map(Math.abs));
        if (!scale)
            return null;
        for (let j = 0; j <= n; j++)
            r[j] = r[j] / scale;
    }
    for (let i = 0; i < n; i++) {
        let pivot = i;
        for (let j = i + 1; j < n; j++)
            if (Math.abs(m[j][i]) > Math.abs(m[pivot][i]))
                pivot = j;
        const r = m[pivot], base = r[i];
        if (Math.abs(base) < 1e-13)
            return null;
        m[pivot] = m[i];
        m[i] = r;
        for (let j = i; j <= n; j++)
            r[j] = r[j] / base;
        for (let k = 0; k < n; k++)
            if (k !== i) {
                const row = m[k], f = row[i];
                if (f !== 0)
                    for (let j = i; j <= n; j++)
                        row[j] = row[j] - r[j] * f;
            }
    }
    return m.map(row => row[n]);
}
export function givenErrors(d) {
    const out = [];
    if (d.parts.filter(p => p.kind === 'source').length !== 1)
        out.push(['图中需要 1 个直流电源。', 'Exactly one DC source is supported.']);
    if (!d.parts.some(p => resistive(p) || p.kind === 'voltmeter'))
        out.push(['至少接一个负载或电压表。', 'Connect at least one load or voltmeter.']);
    if (d.parts.length > 16 || (d.wires?.length ?? 0) > 32 || (d.nodes?.length ?? 0) > 10)
        out.push(['这张图最多放 16 个元件、32 根导线、10 个名字。', 'Keep to 16 parts, 32 wires and 10 labels.']);
    if (d.wires?.some(w => !wireRE.test(w)))
        out.push(['用 A1-B1 这样的端点接线。', 'Use wires such as A1-B1.']);
    const ids = new Set(), pins = new Set();
    for (const p of d.parts) {
        if (!idRE.test(p.id) || ids.has(p.id))
            out.push([`请给 ${p.id} 一个不重名的编号。`, `Give ${p.id} a unique part id`]);
        ids.add(p.id);
        const nominal = resistive(p) || p.kind === 'source';
        const limit = p.kind === 'source' ? 1e6 : 1e9;
        if (nominal && (!Number.isFinite(p.value) || p.value < 1e-6 || p.value > limit))
            out.push([`${p.id} 需要 0.000001 到 ${limit} 之间的${resistive(p) ? '电阻值（Ω）' : '电压（V）'}。`, `${p.id}: value must be 1e-6 to ${limit} in ${resistive(p) ? 'ohms' : 'volts'}`]);
        if (!nominal && p.value !== undefined)
            out.push([`${p.id} 不要预填读数。`, `${p.id}: omit value. Never supply a meter reading.`]);
        if ((p.kind === 'switch') !== (typeof p.closed === 'boolean'))
            out.push([`${p.id} 的通断状态有误。只给开关标明开或关。`, `${p.id}: specify closed true/false for switches only`]);
    }
    for (const n of d.nodes ?? []) {
        if (!idRE.test(n.name) || ids.has(n.name) || pins.has(n.at))
            out.push([`节点 ${n.name} 的名字或位置重复。`, `Duplicate node name or position at ${n.name}`]);
        pins.add(n.at);
        ids.add(n.name);
    }
    if (d.find && !d.parts.some(p => p.id === d.find.id))
        out.push(['找不到待测元件。', 'find.id must identify a part in this drawing']);
    if (d.hide && !d.parts.some(p => p.id === d.hide && !meter(p)))
        out.push(['只能遮住题里已有的电阻值、电源电压或开关状态。', 'hide must identify a resistance, source or switch']);
    return out;
}
const floating = () => fault('有接线点悬空，无法确定电位。检查断开的开关和电压表两端。', 'Floating node. Check open switches and the voltmeter leads.');
const unstable = () => fault('阻值相差过大，当前精度无法可靠求解。', 'Ill-conditioned network. These resistance ratios cannot be solved reliably.');
export function solveDC(d) {
    if (drawnOnly(d))
        return fault('这张图只画接线，不算读数。', 'This circuit is only drawn. Nothing is computed from it.');
    const problem = givenErrors(d)[0];
    if (problem)
        return { ok: false, issue: problem };
    const graph = layout(d);
    if (!graph.ok)
        return graph;
    const { leads, points } = graph;
    for (const node of d.nodes ?? [])
        if (!points.includes(node.at))
            return fault(`${node.name} 要标在接线端上。`, `Node ${node.name} must mark a terminal, not a crossing`);
    const source = d.parts.find(p => p.kind === 'source');
    const edges = [...d.parts, ...leads];
    const loose = points.filter(at => edges.filter(p => p.a === at || p.b === at).length < 2);
    if (loose.length)
        return fault(`还有接线端没有接好：${loose.join('、')}。`, `Unconnected terminals: ${loose.join(', ')}`);
    const group = Object.fromEntries(points.map(p => [p, p]));
    const leadsOnly = [...leads.map(({ a, b }, index) => ({ a, b, index })), ...d.parts.filter(conducting)];
    const tree = new Map(points.map(p => [p, []]));
    for (const l of leadsOnly) {
        const g = group[l.a], h = group[l.b];
        if (g === h)
            return fault('导线、闭合开关或电流表围成了零电阻环，支路电流没有唯一值。', 'An ideal wire loop gives indeterminate branch currents. Remove a bypass.');
        for (const p of points)
            if (group[p] === h)
                group[p] = g;
        tree.get(l.a).push(l);
        tree.get(l.b).push(l);
    }
    const hi = group[source.a], lo = group[source.b];
    if (hi === lo)
        return fault('电源被短接了。沿导线看，正负端之间没有电阻。理想电源的电流无法计算。', 'Short circuit across the ideal source. Check wires, switches and ammeters.');
    const resistors = d.parts.filter(resistive);
    const net = (p) => [group[p.a], group[p.b]];
    const keys = [...new Set(Object.values(group))].filter(k => k !== hi && k !== lo);
    const e = source.value, n = keys.length;
    const rows = keys.map((key, i) => {
        const row = Array(n + 1).fill(0);
        for (const p of resistors) {
            const [a, b] = net(p);
            if (a === b || (a !== key && b !== key))
                continue;
            const far = key === a ? b : a, g = 1 / p.value;
            row[i] = row[i] + g;
            if (far === hi)
                row[n] = row[n] + g * e;
            else if (far !== lo) {
                const j = keys.indexOf(far);
                row[j] = row[j] - g;
            }
        }
        return row;
    });
    const solution = linear(rows);
    if (!solution)
        return floating();
    const u = { [hi]: e, [lo]: 0 };
    for (const [i, key] of keys.entries())
        u[key] = solution[i];
    const volts = Object.fromEntries(points.map(p => [p, u[group[p]]]));
    const part = {};
    const incoming = Object.fromEntries(points.map(p => [p, 0]));
    const wire = Array(leads.length).fill(0);
    function record(p, amps, v) {
        part[p.id] = { volts: v, amps, watts: amps * v };
        incoming[p.a] = incoming[p.a] - amps;
        incoming[p.b] = incoming[p.b] + amps;
    }
    for (const p of d.parts) {
        if (p === source || conducting(p))
            continue;
        const a = volts[p.a], b = volts[p.b], drop = Math.abs(a - b) < Number.EPSILON * 32 * Math.max(a, b) ? 0 : a - b;
        record(p, resistive(p) ? drop / p.value : 0, drop);
    }
    const total = points.filter(p => group[p] === hi).reduce((sum, p) => sum - incoming[p], 0);
    record(source, -total, e);
    const visited = new Set();
    function flow(node) {
        visited.add(node);
        let f = incoming[node];
        for (const line of tree.get(node)) {
            const next = line.a === node ? line.b : line.a;
            if (visited.has(next))
                continue;
            const net = flow(next);
            f += net;
            const a = node === line.a ? -net : net;
            if (line.index !== undefined)
                wire[line.index] = a;
            else
                part[line.id] = { volts: 0, amps: a, watts: 0 };
        }
        return f;
    }
    const scale = Math.max(Math.abs(total), ...Object.values(part).map(r => Math.abs(r.amps)));
    for (const p of points)
        if (!visited.has(p)) {
            const residual = flow(p);
            if (!Number.isFinite(residual) || Math.abs(residual) > Math.max(1e-8 * scale, 1e-15))
                return unstable();
        }
    if (Object.values(volts).some(v => !Number.isFinite(v)))
        return unstable();
    return { ok: true, graph, source, total, group, volts, part, wire };
}
export function measured(d, s) {
    if (!d.find)
        return undefined;
    const { id, quantity } = d.find;
    const r = s.part[id], p = d.parts.find(p => p.id === id);
    const value = quantity === 'current' ? r.amps : quantity === 'power' ? r.watts : r.volts;
    return meter(p) ? value : Math.abs(value);
}
export function junction(d, s, at) {
    if (!s.graph.dots.includes(at))
        return [];
    const arms = [];
    const add = (a, b, amps) => {
        if (a !== at && b !== at)
            return;
        const other = a === at ? b : a;
        const side = other[0] === at[0] ? other < at ? 'up' : 'down' : other < at ? 'left' : 'right';
        arms.push({ side, incoming: amps === 0 ? 0 : a === at ? -amps : amps });
    };
    for (const p of d.parts)
        add(p.a, p.b, s.part[p.id].amps);
    s.graph.leads.forEach(({ a, b }, i) => add(a, b, s.wire[i]));
    return arms;
}
//# sourceMappingURL=solve.js.map