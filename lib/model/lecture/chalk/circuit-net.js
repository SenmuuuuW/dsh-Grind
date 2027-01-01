/** A named electrical net is independent of the layout. SI units; a → b is positive. */
import { num } from '../../circuit/plan.js';
import { readable } from './readable.js';
export const units = { current: 'A', voltage: 'V', power: 'W', resistance: 'Ω', tau: 's' };
export const ohmic = (p) => p.kind === 'resistor' || p.kind === 'lamp';
export const supply = (p) => p.kind === 'source' || p.kind === 'port';
export const terminals = (p) => p.kind === 'opamp' ? [p.a, p.b, p.plus, p.minus] : [p.a, p.b];
export const nodeName = (name) => /^(?:gnd|ground|地|地线|0)$/i.test(name) ? '0' : name;
export const finite = (n) => typeof n === 'number' && Number.isFinite(n);
export const format = (n) => num(n, 6).replace('-', '−');
/** Keep the SI unit in the engine; choose the prefix just for the diagram. */
export function metric(n, unit, digits) {
    const k = Math.abs(n);
    const exp = k === 0 || k >= .1 && k < 1000 ? 0 : Math.floor(Math.log10(k) / 3);
    const prefix = { [-5]: 'f', [-4]: 'p', [-3]: 'n', [-2]: 'μ', [-1]: 'm', 0: '', 1: 'k', 2: 'M', 3: 'G' };
    const g = prefix[exp] === undefined ? 0 : exp;
    return (digits ? num(n / 10 ** (3 * g), digits) : String(readable(n / 10 ** (3 * g)))).replace('-', '−') + ' ' + prefix[g] + unit;
}
export const unitOf = (k) => k === 'resistor' || k === 'lamp' ? 'Ω' : k === 'current' ? 'A' : k === 'capacitor' ? 'F' : 'V';
export function nominal(p, zh) {
    switch (p.kind) {
        case 'wire':
        case 'ammeter':
        case 'voltmeter': return '';
        case 'switch': return zh ? (p.closed ? '闭合' : '断开') : (p.closed ? 'closed' : 'open');
        case 'opamp': return finite(p.high) ? `${format(p.low)}…${format(p.high)} V` : (zh ? '理想' : 'ideal');
        case 'port': return zh ? '测试 1 V' : 'test 1 V';
        case 'diode': return (zh ? '正向 ' : 'Vf ') + metric(p.value, 'V');
        default: return metric(p.value, unitOf(p.kind), 7);
    }
}
const aliases = new Map([
    ['resistor', 'resistor'], ['r', 'resistor'], ['lamp', 'lamp'], ['ammeter', 'ammeter'], ['voltmeter', 'voltmeter'],
    ['source', 'source'], ['voltage', 'source'], ['battery', 'source'], ['v', 'source'], ['current', 'current'], ['i', 'current'],
    ['switch', 'switch'], ['wire', 'wire'], ['port', 'port'], ['capacitor', 'capacitor'], ['c', 'capacitor'],
    ['diode', 'diode'], ['opamp', 'opamp'],
]);
function pin(raw, id, field) {
    const name = raw === 0 ? '0' : raw;
    if (typeof name !== 'string' || !/^[\p{L}\p{N}_+-]{1,24}$/u.test(name))
        throw Error(`${id} 缺少有效端点 / invalid pin ${field}`);
    return nodeName(name);
}
function edge(p) {
    const { id, value } = p;
    const kind = aliases.get(p.kind);
    if (!kind)
        throw Error(`${id} 暂不支持此元件 / unsupported part ${p.kind}`);
    const allowed = ['kind', 'id', 'a', 'b', 'find'];
    const op = kind === 'opamp';
    const a = pin(p.a, id, 'a'), b = pin(op ? p.b ?? '0' : p.b, id, 'b');
    if (a === b)
        throw Error(`${id} 两端接在同一节点 / connect distinct nodes`);
    if (op) {
        allowed.push('plus', 'minus', 'low', 'high');
        if (b !== '0')
            throw Error(`${id} 运放输出以 0 为参考 / op-amp output reference must be 0`);
        if (p.low !== undefined || p.high !== undefined) {
            if (!finite(p.low) || !finite(p.high) || p.low >= p.high || Math.max(Math.abs(p.low), Math.abs(p.high)) > 1e6)
                throw Error(`${id} 请给出从低到高的限幅值 / specify increasing low and high limits in V`);
        }
    }
    if (kind === 'switch') {
        allowed.push('closed');
        if (typeof p.closed !== 'boolean')
            throw Error(`${id} 需注明开关状态 / use closed=true or false`);
    }
    if (kind === 'capacitor') {
        allowed.push('initial', 'time');
        if (!finite(p.initial) || Math.abs(p.initial) > 1e6)
            throw Error(`${id} 需给出初始电压 / supply initial voltage (V)`);
        if (p.time !== undefined && (!finite(p.time) || p.time <= 0 || p.time > 1e12))
            throw Error(`${id} 需要正的时间跨度 / time in seconds must be positive`);
    }
    if (['source', 'current', 'capacitor', 'diode', 'resistor', 'lamp'].includes(kind)) {
        allowed.push('value');
        const min = kind === 'resistor' || kind === 'lamp' ? 1e-9 : kind === 'diode' ? 0 : kind === 'capacitor' ? 1e-15 : -1e6;
        const max = kind === 'resistor' || kind === 'lamp' ? 1e12 : 1e6;
        if (!finite(value) || value < min || value > max)
            throw Error(`${id} 数值超界 / value must be in [${min}, ${max}] ${unitOf(kind)}`);
    }
    const field = Object.keys(p).find(key => !allowed.includes(key));
    if (field)
        throw Error(`${id} 多余字段 / unexpected field ${field}`);
    if (p.find !== undefined && (typeof p.find !== 'string' || !Object.hasOwn(units, p.find)))
        throw Error(`${id} 所求量无效 / use current, voltage, power, resistance or tau`);
    const find = p.find;
    if ((find === 'resistance' && kind !== 'port') || (find === 'tau' && kind !== 'capacitor'))
        throw Error('仅 port 可求等效电阻，仅 capacitor 可求时间常数 / use port for resistance, capacitor for tau');
    return { id, kind, a, b, value: kind === 'port' ? 1 : finite(value) ? value : 0, closed: p.closed === true, initial: finite(p.initial) ? p.initial : 0,
        time: finite(p.time) ? p.time : undefined, plus: op ? pin(p.plus, id, 'plus') : '', minus: op ? pin(p.minus, id, 'minus') : '',
        low: finite(p.low) ? p.low : -Infinity, high: finite(p.high) ? p.high : Infinity, find };
}
export function net(scene) {
    if (!scene.parts.length || scene.parts.length > 40)
        throw Error('电路支持 1–40 个元件 / use 1–40 components');
    const edges = scene.parts.map(edge);
    if (new Set(edges.map(p => p.id)).size !== edges.length)
        throw Error('元件名称重复 / duplicate component id');
    const nodes = [...new Set(edges.flatMap(terminals))];
    const source = edges.find(supply);
    const cap = edges.find(p => p.kind === 'capacitor');
    const amp = edges.find(p => p.kind === 'opamp');
    const diode = edges.find(p => p.kind === 'diode');
    const port = edges.find(p => p.kind === 'port');
    if (nodes.length > 24)
        throw Error('节点超过 24 个 / use at most 24 nodes');
    const ground = nodes.includes('0') ? '0' : source?.b ?? edges[0].b;
    if (edges.filter(p => ['opamp', 'capacitor', 'diode'].includes(p.kind)).length > 1)
        throw Error('每张图最多含 1 个电容、二极管或运放，三者选一 / at most one C, diode or op-amp in total');
    if (port && (cap || diode || amp || edges.some(p => p.kind === 'source' || p.kind === 'current') || edges.filter(supply).length > 1))
        throw Error('等效电阻测试只用于单个测试端口和无源电阻网络 / use a single test port and a passive network');
    const asks = edges.filter(p => p.find);
    if (asks.length > 1)
        throw Error('每次只选 1 个待求量 / use find on a single component');
    const target = asks[0] ?? port ?? cap ?? amp ?? diode ?? edges.find(p => ['voltmeter', 'ammeter'].includes(p.kind)) ?? source ?? edges[0];
    const quantity = target.find ?? (target === port ? 'resistance' : target === cap || target === amp || target.kind === 'voltmeter' ? 'voltage' : 'current');
    if (scene.at !== undefined && (scene.at < 0 || scene.at > (cap ? 100 : 0)))
        throw Error('仅 RC 支持 0–100 的时间位置 / only RC uses at=0…100');
    return { nodes, edges, ground, amp, cap, diode, port, target, quantity };
}
//# sourceMappingURL=circuit-net.js.map