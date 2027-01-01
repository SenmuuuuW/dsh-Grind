import { readable } from './readable.js';
import { args, bitIndex, digital, firstSample, gates, indexAt, num, sampling, sources, symbol } from './signal-network.js';
import { columnAt } from './signal-samples.js';
import { columns, solve, weight } from './signal-solve.js';
export const fmt = (v, digits) => v === null ? 'X' : String(digits ? +v.toPrecision(digits) : readable(v));
export function seconds(t) {
    for (const [scale, u] of [[1, 's'], [1e3, 'ms'], [1e6, 'µs'], [1e9, 'ns'], [1e12, 'ps']]) {
        if (!t || Math.abs(t) * scale >= 1 - 1e-10)
            return `${fmt(t * scale)} ${u}`;
    }
    return `${fmt(t)} s`;
}
export const stamp = (net, frame = net.at) => {
    const n = indexAt(net, frame);
    return 'n = ' + n + (net.dt === undefined ? '' : ' · ' + seconds(n * net.dt));
};
export const focus = (t, s) => t.byId.get(s.focus?.[0] ?? '') ?? t.parts.findLast(p => !sources.includes(p.kind)) ?? t.parts.at(-1);
export const edgeSymbol = (p) => p.edge === 'fall' ? '↓' : '↑';
export function tag(p, n) {
    return p.kind === 'bits' ? p.tags?.[bitIndex(p, n)] : undefined;
}
export function brief(p, zh) {
    const k = p.kind, z = (a, b) => zh ? a : b;
    if (k === 'bits')
        return z('位序列', 'Bits');
    if (k === 'clock')
        return z('时钟', 'Clock');
    if (k === 'pulse')
        return z('脉冲', 'Pulse');
    if (k === 'step')
        return z('阶跃', 'Step');
    if (k === 'seq')
        return z('序列', 'Sequence');
    if (k === 'dff')
        return `D FF ${edgeSymbol(p)}`;
    if (k === 'sample')
        return `S/H ${edgeSymbol(p)}`;
    if (k === 'lag')
        return z('一阶', '1st order');
    if (k === 'gain')
        return `× ${fmt(num(p, 'gain'))}`;
    if (k === 'delay')
        return `z⁻${String(num(p, 'lag')).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])}`;
    if (k === 'filter')
        return p.a === undefined ? 'FIR' : 'H(z)';
    if (k === 'threshold')
        return `≥ ${fmt(num(p, 'level'))}`;
    if (k === 'conv')
        return z('卷积', 'Convolution');
    return symbol(p);
}
function shortArray(v, limit = 13) {
    return v.length <= limit ? v.join(', ') : v.slice(0, limit).join(', ') + ', …';
}
export function connection(p, zh) {
    const k = p.kind, z = (a, b) => zh ? a : b;
    switch (k) {
        case 'sin':
        case 'cos': return `${k} · ${p.freq !== undefined ? p.freq + ' Hz' : p.cycles + z(' 周/格', ' cycles/tick')} · A=${p.amp ?? 1} · φ=${p.phase ?? 0}° · DC=${p.offset ?? 0}`;
        case 'step': return `${p.initial ?? 0} → ${p.value} @ n=${p.start ?? 0}`;
        case 'clock': return `T=${p.period} · ${z('高电平', 'high')} ${p.invert ? num(p, 'period') - num(p, 'high') : p.high} · ${z('起点', 'start')} n=${p.delay ?? 0}`;
        case 'pulse': return `${p.invert ? '↓' : '↑'} n=${p.start} · ${z('宽', 'width')} ${p.width}`;
        case 'bits': return `${String(p.bits).slice(0, 32)}${String(p.bits).length > 32 ? '…' : ''} · ${p.hold ?? 1} ${z('格/位', 'ticks/bit')}`;
        case 'seq': return `[${shortArray(p.values.map(v => fmt(v, 8)))}] @ n=${firstSample(p)}`;
        case 'sum': return args(p).map((s, i) => {
            const w = weight(p, i);
            return `${w < 0 ? '−' : i ? '+' : ''}${Math.abs(w) === 1 ? '' : fmt(Math.abs(w)) + '×'}${s}`;
        }).join(' ');
        case 'gain': return `${p.gain} × ${p.input}${p.bias ? ' + (' + p.bias + ')' : ''}`;
        case 'lag': return `${p.input} → ${p.gain ?? 1}/(${p.tau}s + 1) · τ=${seconds(num(p, 'tau'))}`;
        case 'integral': return `∫ ${p.input} dt · ${z('初值', 'initial')} ${p.initial ?? 0}`;
        case 'dff':
        case 'sample': return `${p.input} @ ${p.clock}${edgeSymbol(p)} · ${z('初值', 'initial')} ${p.initial}`;
        case 'filter': return `${p.input} · b=[${shortArray(p.b.map(String))}] · a=[${shortArray((p.a ?? [1]).map(String))}]`;
        case 'threshold': return `${p.input} ≥ ${p.level}`;
        case 'clip': return `${p.input} ∈ [${p.min}, ${p.max}]`;
        case 'bipolar': return `${p.input} · 0 ↦ +1, 1 ↦ −1`;
        case 'not':
        case 'delay': return `${brief(p, zh)} (${p.input})`;
        default: return args(p).join(' ' + symbol(p) + ' ');
    }
}
export function sampled(t, p, n = t.at) {
    const events = t.edges.get(p.id)?.filter(i => i <= n) ?? [];
    return events.map(i => t.atWire(p.id, i));
}
export function caption(t, p, zh) {
    const id = p.id, n = t.at, v = t.atWire(id), z = (a, b) => zh ? a : b;
    if (v === null) {
        if (p.initial === 'X' && !t.edges.get(id)?.some(i => i <= n))
            return z('未给初态。第一个采样沿之前用 X 表示未知。', 'No initial state given. X stands for unknown before the first sampling edge.');
        return z('X 表示不能确定。数据与采样沿同格变化时，不能据此判断锁存了哪一位。', 'X is undetermined. A data change in the sampling tick cannot resolve to a known bit here.');
    }
    if (sampling(p)) {
        const last = t.edges.get(id).findLast(i => i <= n);
        const clock = p.clock + edgeSymbol(p);
        if (last === undefined)
            return z(`还没遇到 ${clock}，${id} 保持初值。`, `No ${clock} yet. ${id} holds its initial value.`);
        if (last === 0 && p.initial === 'source')
            return z('先读 n = 0 的样值，直到下一次取样都保留这个值。', 'Hold the sample at n = 0 until the next sampling edge.');
        if (last === n)
            return z(`${clock} 在这里取样。看 ${p.input}，这一次取到 ${fmt(v)}。`, `Sampling on ${clock}. Read ${p.input} here: ${fmt(v)}.`);
        return z(`最近的 ${clock} 在 n = ${last}。到下一个采样沿前，${id} 都保持那次的值。`, `The last ${clock} was at n = ${last}. ${id} holds that value until the next sampling edge.`);
    }
    if (p.kind === 'lag') {
        const returns = t.parts.some(s => s.kind === 'sum' && args(s).includes(p.id));
        if (p.continuous && !returns)
            return z('一阶对象从初值连续变化。沿竖线比较此刻的输入与输出。', 'The first-order state moves continuously from its initial value. Compare the aligned input and output.');
        return p.continuous ? z('连续一阶响应。回路里的误差随输出一起变，每个点都按当前接线重算。', 'Continuous first-order response. Any feedback follows the output continuously.') :
            z('每格开始时读取输入，格内保持，再算下一格的一阶响应。', 'The input is sampled and held across each interval for this first-order response.');
    }
    if (p.kind === 'conv') {
        const terms = columns(t, p, n);
        const i = indexAt(t), k = columnAt(p, i);
        if (k !== undefined) {
            const [x, h] = args(p), pair = x + '[' + k + '] × ' + h + '[' + (i - k) + ']';
            if (terms.some(a => a.k === k && a.padded))
                return z(pair + '。' + h + '[' + (i - k) + '] 超出给定范围，这一格补 0。', pair + '. ' + h + '[' + (i - k) + '] lies outside the given samples. Pad it with zero.');
            return z('这列是 ' + pair + '，两个下标相加得到 ' + i + '。', 'Pair ' + pair + '. The indices sum to ' + i + '.');
        }
        const pads = terms.filter(a => a.padded).length, overlap = terms.length - pads;
        if (pads)
            return z('每列下标相加是 ' + i + '。原序列重叠 ' + overlap + ' 列，另有 ' + pads + ' 列补零。', 'Indices add to ' + i + '. Original overlap: ' + overlap + ' columns. Zero padding: ' + pads + '.');
        return z('两列下标之和是 ' + i + ' 才配成一对。这一格有 ' + overlap + ' 对重叠。', 'Indices in each pair add up to ' + i + '. There are ' + overlap + ' overlapping pairs.');
    }
    if (p.kind === 'filter')
        return z('输入和输出在 n < 0 时取 0。每往右一格，参与运算的样点也移动一格。', 'Past inputs and outputs are zero before n = 0. Each tick brings a new sample.');
    if (p.kind === 'clock') {
        const ratio = fmt(100 * (p.invert ? 1 - num(p, 'high') / num(p, 'period') : num(p, 'high') / num(p, 'period')));
        return z(`一个周期里，高电平占 ${ratio}%。拖动竖线比较高、低各持续几格。`, `The high level lasts ${ratio}% of a period. Compare the high and low spans.`);
    }
    if (p.kind === 'mul' || p.kind === 'sum' || gates.includes(p.kind)) {
        const operands = args(p).map(i => `${i}=${fmt(t.atWire(i))}`).join(' · ');
        return z(`沿竖线读同一格。${operands} → ${id}=${fmt(v)}`, `Read one tick. ${operands} → ${id}=${fmt(v)}`);
    }
    return `${stamp(t)} · ${id} = ${fmt(v)}`;
}
export function study(scene, zh) {
    const t = solve(scene), p = focus(t, scene), value = t.atWire(p.id);
    const facts = [stamp(t), ...t.parts.map(s => {
            const held = sampled(t, s);
            return `${s.id} · ${connection(s, zh)} → ${fmt(t.atWire(s.id), 9)}${held.length ? ' · ' + (zh ? '已取样 ' : 'sampled ') + shortArray(held.map(v => fmt(v)), 32) : ''}`;
        })];
    if (p.kind === 'conv') {
        const n = indexAt(t), [x, h] = args(p), terms = columns(t, p), active = columnAt(p, n);
        const describe = (a) => x + '[' + a.k + '] × ' + h + '[' + a.j + '] = ' + fmt(a.term, 12) + (a.padded ? (zh ? '（补零）' : ' (padded)') : '');
        // A long prefix of padding must not hide all of the real products.
        const show = terms.length <= 8 ? terms : terms.filter(a => !a.padded);
        facts.push(p.id + '[' + n + '] = ' + fmt(value, 12), shortArray(show.map(describe), 8));
        if (show.length !== terms.length)
            facts.push((terms.length - show.length) + (zh ? ' 列补零' : ' padded columns'));
        const spot = terms.find(a => a.k === active);
        if (spot && !show.slice(0, 8).includes(spot))
            facts.push(describe(spot));
    }
    const binary = digital(p) || p.kind === 'sample' && digital(t.byId.get(p.input));
    const label = `${stamp(t)} · ${p.id}`;
    const prediction = scene.guess && value !== null && !sources.includes(p.kind) ?
        { label, value, choices: binary ? ['0', '1'] : undefined } : undefined;
    return { end: t.end, caption: caption(t, p, zh), facts, prediction };
}
//# sourceMappingURL=signal-read.js.map