import { reduce } from './phasor-group.js';
import { finite, invalid, metric, phaseName, polar, root2, tau, zero } from './phasor-complex.js';
export const source = (e) => e.kind === 'source' || e.kind === 'port' || e.kind === 'current';
export const open = (e) => e.kind === 'voltmeter' || e.kind === 'switch' && !e.closed;
export const conductor = (e) => e.kind === 'wire' || e.kind === 'ammeter' || e.kind === 'switch' && e.closed;
export const rlc = (e) => e.kind === 'resistor' || e.kind === 'inductor' || e.kind === 'capacitor';
export const symbol = (k) => k === 'resistor' ? 'Ω' : k === 'inductor' ? 'H' : k === 'capacitor' ? 'F' : k === 'current' ? 'A' : 'V';
export const frequencyMin = 1e-6, frequencyMax = 1e12;
export const nodeName = (s) => /^(?:gnd|ground|地|地线|0)$/i.test(s) ? '0' : s;
export const extremes = {
    resistor: [1e-9, 1e12], inductor: [1e-15, 1e6], capacitor: [1e-18, 1e4], source: [0, 1e9], current: [0, 1e9],
};
export function nominal(e, zh) {
    if (e.kind === 'port')
        return zh ? '测阻抗' : 'Test port';
    if (e.kind === 'switch')
        return zh ? (e.closed ? '闭合' : '断开') : (e.closed ? 'Closed' : 'Open');
    if (e.kind === 'ammeter' || e.kind === 'voltmeter' || e.kind === 'wire')
        return '';
    return metric(e.value, symbol(e.kind), 7) + (source(e) ? (e.peak ? zh ? ' 峰' : ' pk' : '') + (e.phase ? ' ∠' + phaseName(e.phase) : '') : '');
}
const aliases = new Map([
    ['resistor', 'resistor'], ['inductor', 'inductor'], ['capacitor', 'capacitor'], ['r', 'resistor'], ['l', 'inductor'], ['c', 'capacitor'],
    ['source', 'source'], ['voltage', 'source'], ['current', 'current'], ['port', 'port'], ['wire', 'wire'], ['switch', 'switch'],
    ['ammeter', 'ammeter'], ['voltmeter', 'voltmeter'],
]);
function checkKeys(p, extra) {
    const allowed = new Set(['id', 'kind', ...extra]);
    for (const k of Object.keys(p))
        if (!allowed.has(k))
            invalid(`${p.id} 不支持参数 / unknown field ${k}`);
}
function pin(v, id) {
    if (v === 0)
        return '0';
    if (typeof v !== 'string' || !/^[\p{L}\p{N}_+-]{1,24}$/u.test(v))
        invalid(`${id} 需要两个有效端点 / two named terminals required`);
    return nodeName(v);
}
function edge(p) {
    const kind = aliases.get(p.kind);
    if (!kind)
        invalid(`${p.id} 不是线性交流元件 / unsupported AC component ${p.kind}`);
    const a = pin(p.a, p.id), b = pin(p.b, p.id);
    if (a === b)
        invalid(`${p.id} 两端在同一节点 / connect distinct terminals`);
    const bound = extremes[kind];
    const keys = ['a', 'b'];
    let value = 0, phase = 0, peak = false, sine = false, amplitude = zero, closed = false;
    if (bound) {
        keys.push('value');
        if (!finite(p.value) || p.value < bound[0] || p.value > bound[1])
            invalid(`${p.id} 取值范围 / range ${bound[0]} … ${bound[1]} ${symbol(kind)}`);
        value = p.value;
    }
    if (kind === 'source' || kind === 'current') {
        keys.push('phase', 'amplitude', 'wave');
        if (p.amplitude !== undefined && p.amplitude !== 'rms' && p.amplitude !== 'peak')
            invalid(`${p.id}.amplitude 用 rms 或 peak / rms or peak`);
        if (p.wave !== undefined && p.wave !== 'sin' && p.wave !== 'cos')
            invalid(`${p.id}.wave 用 sin 或 cos / sin or cos`);
        if (p.phase !== undefined) {
            if (!finite(p.phase) || Math.abs(p.phase) > 1e9)
                invalid(`${p.id} 相角请用度 / phase in degrees`);
            phase = p.phase;
        }
        peak = p.amplitude === 'peak';
        sine = p.wave === 'sin';
        amplitude = polar(value / (peak ? root2 : 1), phase - (sine ? 90 : 0));
    }
    if (kind === 'switch') {
        keys.push('closed');
        if (typeof p.closed !== 'boolean')
            invalid(`${p.id} 请注明开关状态 / closed must be true or false`);
        closed = p.closed;
    }
    checkKeys(p, keys);
    return { id: p.id, kind, a, b, value, phase, peak, sine, amplitude, closed };
}
/** Pick one actual path for KVL. The solver still uses every branch, including bridges. */
export function route(parts, from, to, via) {
    const near = new Set([from]);
    const queue = [[from, []]];
    for (let i = 0; i < queue.length; i++) {
        const [a, path] = queue[i];
        const edges = via ? [via, ...parts.filter(p => p !== via)] : parts;
        for (const e of edges) {
            if (open(e) || e.a !== a && e.b !== a)
                continue;
            const sign = e.a === a ? 1 : -1, b = e.a === a ? e.b : e.a;
            if (near.has(b))
                continue;
            const next = [...path, { e, sign }];
            if (b === to)
                return next;
            queue.push([b, next]);
            near.add(b);
        }
    }
    return [];
}
/** A closed form is justified only for *pure* series or parallel branches. */
export function resonance(shape, parts, drive) {
    if (shape === 'network')
        return;
    const serial = shape === 'series';
    let a = 0, b = 0, loss = 0;
    for (const e of parts) {
        if (e.kind === 'resistor')
            loss += serial ? e.value : 1 / e.value;
        else if (e.kind === 'inductor')
            serial ? a += e.value : b += 1 / e.value;
        else if (e.kind === 'capacitor')
            serial ? b += 1 / e.value : a += e.value;
        else if (!serial || !conductor(e))
            return;
    }
    if (!a || !b)
        return;
    const omega = Math.sqrt(b / a), half = loss / (2 * a), upper = Math.hypot(omega, half) + half;
    const driven = serial ? drive === 'source' : drive === 'current';
    const band = loss > 0 && driven ? [omega ** 2 / upper / tau, upper / tau] : undefined;
    return { hz: omega / tau, loss, band };
}
export function frequency(p) {
    if ((p.hz === undefined) === (p.omega === undefined))
        invalid('只指定一个频率 hz 或角频率 omega / supply either hz or omega');
    const hz = finite(p.hz) ? p.hz : finite(p.omega) ? p.omega / tau : NaN;
    if (!finite(hz) || hz < frequencyMin || hz > frequencyMax)
        invalid(`频率范围 / frequency range ${frequencyMin} … ${frequencyMax} Hz`);
    return hz;
}
export function angleAt(n, u = n.at / n.end) {
    const turn = n.start * n.hz % 1;
    const a = (turn + u) * 360;
    const right = Math.round(a / 90) * 90;
    return Math.abs(a - right) < 1e-11 ? right : a;
}
export function setup(scene) {
    const ids = new Set();
    for (const p of scene.parts) {
        if (!/^[\p{L}\p{N}_-]{1,32}$/u.test(p.id) || ids.has(p.id))
            invalid('元件名需有效且不同 / distinct part ids required');
        ids.add(p.id);
    }
    const clocks = scene.parts.filter(p => p.kind === 'frequency');
    if (clocks.length !== 1)
        invalid('所有支路共用一个频率 frequency / use one common frequency');
    const clock = clocks[0];
    checkKeys(clock, ['hz', 'omega', 'source', 'mode', 'steps', 'from', 'to', 'start']);
    const hz = frequency(clock);
    const mode = clock.mode ?? 'wave';
    if (mode !== 'wave' && mode !== 'sum' && mode !== 'sweep' && mode !== 'power')
        invalid('mode 用 wave、sum、sweep 或 power / invalid mode');
    const start = clock.start ?? 0;
    if (!finite(start) || Math.abs(start * hz) > 1e7)
        invalid('观察时刻以秒为单位，距参考点不超过 10⁷ 个周期 / time in seconds, within 10⁷ cycles');
    if (clock.from !== undefined || clock.to !== undefined) {
        if (!finite(clock.from) || !finite(clock.to) || clock.from < frequencyMin || clock.from >= clock.to || clock.to > frequencyMax)
            invalid('扫频范围用从小到大的 from/to，单位 Hz / increasing from and to in Hz');
    }
    const end = clock.steps ?? 120;
    if (!finite(end) || !Number.isInteger(end) || end < 12 || end > 360)
        invalid('一周期取 12–360 格 / use 12–360 steps');
    const at = scene.at ?? end;
    if (!Number.isInteger(at) || at < 0 || at > end)
        invalid(`一周期的位置 / at = 0 … ${end}`);
    const edges = scene.parts.filter(p => p !== clock).map(edge);
    const nodes = [...new Set(edges.flatMap(e => [e.a, e.b]))];
    if (nodes.length > 16 || edges.length > 24)
        invalid('一次最多 16 个节点、24 条支路 / 16 nodes, 24 branches maximum');
    const sources = edges.filter(source);
    const drive = clock.source === undefined ? sources[0] : sources.find(e => e.id === clock.source);
    if (!drive)
        invalid('请给出交流源，或指定求阻抗的 port / name an AC source or a test port');
    if (sources.length > 1 && sources.some(p => p.kind === 'port'))
        invalid('测无源阻抗时不接独立电源 / port requires a passive load');
    if (!edges.some(p => !source(p)))
        invalid('还需要负载支路 / connect a load');
    const high = drive.kind === 'current' ? drive.b : drive.a, low = drive.kind === 'current' ? drive.a : drive.b;
    const remaining = edges.filter(e => e !== drive && !open(e));
    const path = route(remaining, high, low);
    const shape = path.length && path.length === remaining.length ? 'series' :
        remaining.length && remaining.every(e => [e.a, e.b].every(node => node === high || node === low)) ? 'parallel' : 'network';
    const target = edges.find(e => e.id === scene.focus?.[0]) ?? drive;
    const reference = nodes.includes('0') ? '0' : low;
    const tree = sources.length === 1 ? reduce(edges.filter(e => e !== drive), high, low) : undefined;
    const resonanceInfo = sources.length === 1 ? resonance(shape, remaining, drive.kind) : undefined;
    let cutoff;
    if (shape === 'series' && sources.length === 1 && remaining.length === 2 && drive.kind !== 'current') {
        const r = remaining.find(e => e.kind === 'resistor')?.value;
        const l = remaining.find(e => e.kind === 'inductor')?.value, c = remaining.find(e => e.kind === 'capacitor')?.value;
        if (r && l)
            cutoff = r / (tau * l);
        if (r && c)
            cutoff = 1 / (tau * r * c);
    }
    return { clock, hz, start, mode, tree, reference, cutoff, source: drive, sources, edges, nodes, high, low, path, shape, target, end, at, resonance: resonanceInfo };
}
//# sourceMappingURL=phasor-net.js.map