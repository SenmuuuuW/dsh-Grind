import { finite, invalid, same, tau } from './phasor-complex.js';
import { nodeName } from './phasor-net.js';
export function clean(s) {
    return s.normalize('NFKC').replace(/[−–—]/g, '-').replace(/[，、]/g, ',').replace(/[；。]/g, ';').replace(/[：]/g, ':')
        .replace(/[µ]/g, 'μ').replace(/\\(?:mu|micro)/g, 'μ').replace(/\\Omega/g, 'Ω').replace(/\\pi/g, 'π')
        .replace(/π\s*[×*]\s*/g, 'π').replaceAll('\\sqrt{2}', '√2').replace(/\\(?:left|right)/g, '')
        .replace(/[ \t]+/g, ' ').replace(/\$/g, '').trim();
}
export const number = String.raw `(?:\d+(?:\.\d+)?|\.\d+)(?:[Ee][+\-]?\d+)?`;
export const equals = String.raw `\s*(?:=|:|为|是|取|设为|调到|改为|改成|换成|变为|变成|to|is|of)?\s*`;
const constant = String.raw `(?:(?:${number}\s*[×*]?\s*)?(?:π|pi|√\s*2)(?:\s*${number})?|${number})`;
const angle = String.raw `[+\-]?\s*(?:${constant})(?:\s*\/\s*${number})?\s*(?:°|度|degrees?|deg|rad(?:ians?)?)?`;
export const endpoint = String.raw `(?:[a-zA-Z][\w+-]{0,10}|0|地线|地|[\u4e00-\u9fa5]{1,4}点)`;
const pair = String.raw `\(\s*(${endpoint})\s*[,;]\s*(${endpoint})\s*\)`;
const id = String.raw `(?:X_?[LC]\d*|[RLCVUEI](?:in|out|src|s|_?\d{1,4})?)`;
const prefix = String.raw `(?:(?<![a-z0-9_])(${id})\s*(?:${pair})?${equals})?`;
const unit = String.raw `(?:[kKMGmunpμf]?\s*(?:Ω|ohms?|H|F|A|V)|(?:千|兆|毫|微|纳|皮|飞)?(?:欧姆|欧|伏特|伏|安培|安|亨利|亨|法拉|法))(?![a-z])`;
const divider = String.raw `(?:,|;|\band\b|和|与|、)`;
export const namedTerminals = new RegExp(String.raw `(?<![a-z0-9_])(${id})\s*(?:改(?:为)?接(?:在|到)?|接(?:在|到)?|移到|跨接|连接|from|between|connect(?:ed)?(?: to)?)?\s*(?:节点)?\s*([a-z]\d{0,2}|0|地线|地)\s*(?:[-—~→]|到|与|和|to|and)\s*(?:节点)?\s*([a-z]\d{0,2}|0|地线|地)(?![\da-z])(?:间|之间)?`, 'ig');
export const portTerminals = new RegExp(String.raw `(?:端口|从|在|across|between)\s*([a-z]\d{0,2}|0|地线|地)\s*(?:[-~→]|到|与|和|to|and)\s*([a-z]\d{0,2}|0|地线|地)(?![\da-z])(?:间|之间)?`, 'i');
export const identifier = (s) => s.replace('_', '').toUpperCase();
export function labelOf(kind) {
    return kind === 'resistor' ? 'R' : kind === 'inductor' ? 'L' : kind === 'capacitor' ? 'C' : kind === 'current' ? 'I' : 'V';
}
export const supply = (n) => n.kind === 'source' || n.kind === 'current';
export function valueOf(s) {
    const text = s.replace(/\s|×|\*/g, '').replace(/pi/gi, 'π');
    const m = text.match(/^([+-]?)([\d.]*)(π|√2)([\d.]*)$/);
    const n = m ? (m[1] === '-' ? -1 : 1) * Number(m[2] || 1) * Number(m[4] || 1) * (m[3] === 'π' ? Math.PI : Math.SQRT2) : Number(text);
    if (!finite(n))
        invalid('请把系数写成数值、π 的倍数或 √2 的倍数 / numeric coefficient required');
    return n;
}
export function degrees(raw, radDefault = false) {
    const [up, down] = raw.replace(/°|度|degrees?|deg|rad(?:ians?)?/gi, '').split('/');
    const rad = /π|pi|rad/i.test(raw) || radDefault && !/°|度|deg/i.test(raw);
    const n = valueOf(up) / Number(down ?? 1) * (rad ? 180 / Math.PI : 1);
    if (!finite(n))
        invalid('请注明相角 / invalid phase');
    return n;
}
export function scale(u) {
    if (/^(?:千|[kK])/.test(u))
        return 1e3;
    if (/^(?:兆|M)/.test(u))
        return 1e6;
    if (/^G/.test(u))
        return 1e9;
    if (/^(?:毫|m)/.test(u))
        return 1e-3;
    if (/^(?:μ|微|u)/.test(u))
        return 1e-6;
    if (/^(?:n|纳)/.test(u))
        return 1e-9;
    if (/^(?:p|皮)/.test(u))
        return 1e-12;
    if (/^(?:f|飞)/.test(u) && u.length > 1 && !/^法/.test(u))
        return 1e-15;
    return 1;
}
function classify(u) {
    if (/欧|Ω|ohm/i.test(u))
        return 'resistor';
    if (/亨|H/i.test(u))
        return 'inductor';
    if (/法|F/i.test(u))
        return 'capacitor';
    if (/安|A/i.test(u))
        return 'current';
    return 'source';
}
function literal(label, a, b, value, raw) {
    const u = raw.replaceAll(' ', '');
    const kind = classify(u);
    const name = label ? identifier(label) : undefined;
    const r = { kind, value: valueOf(value) * scale(u), name, pins: a && b ? [nodeName(a), nodeName(b)] : undefined };
    if (!name)
        return r;
    const e = name[0];
    if (name.startsWith('X') && kind === 'resistor') {
        r.kind = name[1] === 'L' ? 'inductor' : 'capacitor';
        r.reactance = true;
    }
    else if (kind === 'source' ? !/[UVE]/.test(e) : e !== labelOf(kind))
        invalid(`${name} 的单位与元件不符 / inconsistent unit`);
    return r;
}
export function token(k) { return '⟨' + String.fromCharCode(65 + k) + '⟩'; }
export function rejectExtra(s) {
    const residual = s.replace(/⟨[A-Z]⟩/g, '').replace(new RegExp(`(?<![a-z0-9_])${id}(?![a-z0-9_])`, 'ig'), '')
        .replace(/(?:一|二|[12])阶|(?:一个|1个)周期|(?:共|有)?\s*[123]\s*(?:个|只|段|条|种)/g, '');
    if (/\d|π|√|∠/.test(residual))
        invalid('还有数值没对应到元件，请写明单位、端点或相角 / unassigned number, endpoint or phase');
}
/** Parse a limited numeric grammar. No code or expression evaluator is involved. */
export function parse(text) {
    let s = clean(text);
    const items = [];
    const g = { rest: s, items };
    function put(r) {
        if (items.length >= 24)
            invalid('最多 24 条支路 / up to 24 branches');
        const key = token(items.length);
        items.push(r);
        return key;
    }
    function frequency(n, angular = false) {
        const hz = angular ? n / tau : n;
        if (!finite(hz) || hz <= 0)
            invalid('正弦稳态需要正频率 / frequency must be positive');
        if (g.hz !== undefined && !same(hz, g.hz))
            invalid('各交流源需要同频 / use one common frequency');
        g.hz = hz;
        if (angular)
            g.omega = n;
    }
    const wave = new RegExp(String.raw `(?:(?<![a-z])([UIVE]\d*)\s*(?:\(\s*t\s*\))?${equals})?([+\-]?\s*${constant})\s*[×*]?\s*(sin|cos)\s*\(\s*(${constant})\s*[×*]?\s*t\s*([+\-]${angle})?\s*\)\s*([kKmμu]?[AV]|伏|安)(?![a-z])`, 'ig');
    s = s.replace(wave, (_m, name, n, type, omega, shift, u) => {
        frequency(valueOf(omega), true);
        return put({ ...literal(name, undefined, undefined, n, u), wave: type.toLowerCase() === 'sin' ? 'sin' : 'cos', peak: true, phase: shift ? degrees(shift, true) : 0 });
    });
    const when = new RegExp(String.raw `(?:\bt|时刻|时间|在|at|time)${equals}([+\-]?\s*${number})\s*((?:[mμunp]?s|(?:毫|微|纳|皮)?秒))(?![a-z])`, 'gi');
    s = s.replace(when, (_m, x, u) => {
        if (g.time !== undefined)
            invalid('一次只指定一个观察时刻 / use a single observation time');
        g.time = valueOf(x) * scale(u);
        return ' ';
    });
    const hertz = String.raw `(?:[kKMGm]?Hz|(?:千|兆)?赫兹|赫)(?![a-z])`;
    const span = new RegExp(String.raw `(?:从|from|扫频(?:范围)?)\s*(${number})\s*(${hertz})?\s*(?:扫到|到|至|~|-|to)\s*(${number})\s*(${hertz})`, 'i');
    s = s.replace(span, (_m, a, u, b, v) => {
        g.span = [+a * scale(u ?? v), +b * scale(v)];
        return '';
    });
    const ang = new RegExp(String.raw `(?:角频率|ω|omega|angular frequency)${equals}(${constant})\s*(?:rad\s*\/\s*s|弧度每秒)?|(?<![\d.])(${constant})\s*(?:rad\s*\/\s*s|弧度每秒)`, 'gi');
    s = s.replace(ang, (_m, x, y) => { frequency(valueOf(x ?? y), true); return ' '; });
    const normal = new RegExp(String.raw `(?:(?:频率|frequency|\bf)${equals})?([+\-]?\s*${number})\s*(${hertz})`, 'gi');
    s = s.replace(normal, (_m, n, u) => { frequency(valueOf(n) * scale(u)); return ' '; });
    const pins = new Map();
    s = s.replace(namedTerminals, (_m, name, a, b) => {
        const key = identifier(name);
        if (pins.has(key))
            invalid(`${key} 重复给了端点 / repeated terminals`);
        pins.set(key, [nodeName(a), nodeName(b)]);
        return name;
    });
    const extra = s.match(portTerminals);
    if (extra) {
        g.terminals = [nodeName(extra[1]), nodeName(extra[2])];
        s = s.replace(extra[0], ' ');
    }
    const theta = new RegExp(String.raw `(?:初相(?:角|位)?|源相位|phase(?: angle)?|φ|ϕ)${equals}(${angle})`, 'ig');
    s = s.replace(theta, (_m, x) => {
        if (g.shift !== undefined)
            invalid('请把初相角写在各自电源旁 / specify a phase per source');
        g.shift = degrees(x);
        return ' ';
    });
    const read = new RegExp(String.raw `${prefix}([+\-]?\s*${constant})\s*(?:∠\s*(${angle}))?\s*(${unit})(?:\s*∠\s*(${angle}))?(?:\s*${pair})?`, 'gi');
    s = s.replace(read, (_m, label, a, b, value, phase, u, shift, c, d) => {
        if (a && c || phase !== undefined && shift !== undefined)
            invalid('同一元件的条件重复 / duplicate branch data');
        const r = literal(label, a ?? c, b ?? d, value, u);
        if (phase !== undefined || shift !== undefined) {
            if (!supply(r))
                invalid('电源才有初相角 / phase belongs to a source');
            r.phase = degrees((phase ?? shift));
        }
        return put(r);
    });
    if (/峰峰|peak.to.peak|Vpp|峰间/i.test(s))
        invalid('请将峰峰值换成峰值或有效值 / give peak or RMS, not peak-to-peak');
    const sources = items.filter(supply);
    s.replace(/(感抗|容抗|inductive reactance|capacitive reactance)\s*(?:为|是|取|=|of|is)?\s*⟨([A-Z])⟩/gi, (full, which, key) => {
        const p = items[key.charCodeAt(0) - 65];
        if (!p || p.kind !== 'resistor' && !p.reactance)
            invalid('感抗与容抗以 Ω 为单位 / reactance is measured in ohms');
        const kind = /感抗|inductive/i.test(which) ? 'inductor' : 'capacitor';
        if (p.name && !p.reactance || p.reactance && p.kind !== kind)
            invalid('请核对电抗的名称 / reactance label mismatch');
        p.kind = kind;
        p.reactance = true;
        return full;
    });
    if (g.shift !== undefined && sources.length > 1)
        invalid('请明确带初相角的是哪个源 / attach phase to a specific source');
    for (const item of items) {
        const explicit = pins.get(item.name ?? '');
        if (explicit) {
            if (item.pins)
                invalid('同一支路的端点重复 / repeated terminals');
            item.pins = explicit;
            pins.delete(item.name);
        }
        if (supply(item)) {
            if (item.phase !== undefined && g.shift !== undefined && !same(item.phase, g.shift))
                invalid('同一电源的相角冲突 / conflicting phase');
            item.phase ??= g.shift;
            const key = token(items.indexOf(item));
            const pos = s.indexOf(key), before = s.slice(0, pos), after = s.slice(pos + key.length);
            const peak = /(?:峰值|最大值|振幅|幅值|peak|amplitude)\s*(?:电压|电流|voltage|current)?\s*(?:为|是|=|取|of|is)?\s*$/i.test(before) ||
                /^\s*(?:峰值|振幅|peak)/i.test(after);
            const rms = /(?:有效值|rms)\s*(?:为|是|=|取|of|is)?\s*$/i.test(before) || /^\s*(?:有效值|rms)/i.test(after);
            if (peak && rms)
                invalid('同一电源的峰值与有效值不能混用 / specify RMS or peak per source');
            if (item.peak === undefined)
                item.peak = peak ? true : rms ? false : undefined;
        }
    }
    if (pins.size)
        invalid('有些端点没有对应到元件 / orphan endpoints');
    g.rest = s.replace(new RegExp(`${divider}${divider}`, 'g'), ',');
    return g;
}
//# sourceMappingURL=phasor-text.js.map