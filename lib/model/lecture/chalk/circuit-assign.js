import { connected, givens, listRs, resistance, supplyPart } from './circuit-values.js';
import { bridge, layoutRs, parallel } from './circuit-topology.js';
import { bridgeWord, capacitor, diodeWord, follower, opAmp, operational, rcMode, rectifier } from './circuit-analog.js';
export const passive = /等效电阻|总阻值|总电阻|等效阻值|合电阻|equivalent resistance|total resistance/i;
export const topology = /串[并联接]|并[联接]|[串并](?=\s*[(\dR])|分压(?:器|电路)?|分流(?:器|电路)?|∥|parallel\b|series\b|voltage divider/i;
const singleKey = /电阻|阻值|电源|电流|电压|电路|欧姆|电桥|电表|电池|节点|[Ω]|ohms?|resist(?:or|ance)|circuit|current source|battery|divider|ammeter|voltmeter/i;
const lab = /叠加定理|戴维南|诺顿|惠斯通|基尔霍夫|电桥平衡|电阻电桥|直流电路|欧姆定律|节点电压法|节点分析法|伏安法|分压器|(?:串联|并联|串并联)电路|kirchhoff|wheatstone|ohm.s law|nodal analysis|voltage divider|current divider/i;
const blocked = /有限增益|有限开环|非理想运放|finite[- ]gain|差分运算|交流|微分电路|积分电路|整流|正弦|方波|三相|三极管|共射|共基|共集|MOS[Ff][Ee][Tt]|RLC|探头|RC滤波|RC振荡|PN结|载流子|LED|发光二极管|稳压管|齐纳|电感|带通|带阻|低通|高通|(?:Hz|赫兹)|失真|削波|小信号|大信号|频率响应|波特图|负反馈系数|阻抗|共模|闭环传递|储能元件|输出纹波|clipping|common emitter|rectifier|inductor|zener|frequency response|\bac circuit\b|filter|resonance|reactance|three.phase/i;
export function scoreTopic(text) {
    if (blocked.test(text))
        return 0;
    if (/^(?:电路|电路基础|模电|模拟电子技术|电路原理|模拟电路|电阻|串联|并联|负反馈|resistors?|circuits?|negative feedback)[.。?!？\s]*$/i.test(text))
        return 2;
    if (/(?<![a-z])R\d{0,2}\s*[(（]?[A-Z0-9]+\s*[,→-]\s*[A-Z0-9]+|(?<![a-z])[RVI](?:\d+|in|out|f|g)\s+[a-z0-9]+\s+[a-z0-9]+\s+[+\-\d.]/i.test(text) && /\d\s*(?:k?Ω|V|ohm|欧|[μm]?A)/i.test(text))
        return 4;
    if (/正反馈|开环|比较器|差分放大|positive feedback|comparator/i.test(text))
        return 0;
    if (operational.test(text) || follower.test(text) || bridgeWord.test(text) || rcMode.test(text) && /RC|电容|阻容|capacitor/i.test(text))
        return 3;
    if ((topology.test(text) || /电阻|resistor/i.test(text)) && (/(?:Ω|欧姆?|ohms?|kΩ|k欧|[mμ]?[vV]\b)/i.test(text) || singleKey.test(text) && topology.test(text)))
        return 3;
    if (diodeWord.test(text))
        return /偏置|正偏|反偏|电阻|偏压|偏置|正接|反接|导通|压降|forward|reverse|resistor/i.test(text) ? 3 : 1;
    if (/(?:Ω|欧|ohm)/i.test(text) && /\d+\s*(?:m?[Vv]|伏|m?A|安)/.test(text))
        return 3;
    if (lab.test(text) || /电压表.*电流表|电流表.*电压表|开关.{0,5}电路|串并联|(?:并联|串联)(?:分压|分流)/.test(text))
        return 2;
    return singleKey.test(text) ? 1 : 0;
}
const divider = /分压|voltage divider/i;
const network = /基尔霍夫|节点电压法|节点分析法|kirchhoff|nodal analysis/i;
const currentSource = /电流源|current source/i;
const meters = /电流表|电压表|ammeter|voltmeter/i;
function demo(text) {
    if (bridgeWord.test(text)) {
        const rs = [2, 3, 4, 6, 1].map((value, i) => ({ kind: 'resistor', id: 'R' + (i + 1), value }));
        const arms = bridge(rs);
        arms.at(-1).find = 'current';
        return { parts: [supplyPart(10), ...arms] };
    }
    if (network.test(text))
        return { parts: [supplyPart(12), supplyPart(5, 'V2', 'Q'), resistance(1000, 'R1', 'P', 'A'),
                resistance(2200, 'R2', 'Q', 'A'), resistance(1000, 'R3', 'A', '0')] };
    const split = parallel.test(text) && !/串并联/.test(text);
    const source = (passive.test(text) || split && /更小|比.*小|越小/.test(text)) ? { id: 'test', kind: 'port', a: 'P', b: '0' } : currentSource.test(text) ? { id: 'I1', kind: 'current', a: '0', b: 'P', value: .003 } : supplyPart(9);
    const result = [source];
    let up = 'P', down = '0';
    if (/开关|switch\b/i.test(text)) {
        result.push({ kind: 'switch', id: 'S1', a: up, b: 'K', closed: true });
        up = 'K';
    }
    if (/电流表|伏安法|ammeter/i.test(text)) {
        result.push({ kind: 'ammeter', id: 'M1', a: up, b: 'B' });
        up = 'B';
    }
    const one = meters.test(text) || /伏安法/.test(text) || /Ω定律|ohm.s law/.test(text);
    if (!split && !one) {
        const r1 = resistance(divider.test(text) ? 1000 : 3, 'R1', up, 'A');
        result.push(r1);
        up = 'A';
    }
    const branch = resistance(divider.test(text) ? 2000 : 6, split || one ? 'R1' : 'R2', up, down);
    if (divider.test(text))
        branch.find = 'voltage';
    result.push(branch);
    if (split || /串并联/.test(text))
        result.push(resistance(3, split ? 'R2' : 'R3', up, down));
    if (/电压表|伏安法|voltmeter/i.test(text))
        result.push({ kind: 'voltmeter', id: 'M2', a: up, b: down });
    return { parts: result };
}
function released(text, g) {
    const rs = listRs(g);
    const volts = g.filter(v => v.unit === 'V'), amps = g.filter(v => v.unit === 'A');
    const v = volts[0], i = amps[0];
    if (!rs.length || g.some(x => x.symmetric) || rs.length + volts.length + amps.length !== g.length)
        throw Error('需要直流电源和以 Ω 为单位的阻值。 / Give the DC source and resistances in ohms.');
    if (volts.length + amps.length > 1 || i && !currentSource.test(text))
        throw Error('请区分独立电源和待测读数。多电源请标注两个端点。 / List the two terminals of each independent source.');
    if (/内阻|可变电阻|变阻器|灯泡|晶体管|internal resistance|lamp|transistor|potentiometer/i.test(text.replace(/(?:忽略|不计)(?:测量|电源|电池|电表)?内阻|内阻忽略不计/g, '')))
        throw Error('请单独说明内阻、变阻器或其他负载的接法。 / Separate the source resistance or extra load and identify its terminals.');
    const test = !v && !i;
    if (test && !passive.test(text) && /电流|电压|功率|current|voltage|power/i.test(text))
        throw Error('求实际电流、电压或功率还需要电源条件。 / Give the source for an actual current, voltage or power.');
    const parts = [v ? supplyPart(v.value, v.id) : i ? { kind: 'current', id: i.id ?? 'I1', a: '0', b: 'P', value: i.value } : { kind: 'port', id: 'test', a: 'P', b: '0' }];
    let up = 'P';
    if (/开关|switch\b/i.test(text)) {
        const open = /断开|打开|open/i.test(text), closed = /闭合|合上|接通|closed/i.test(text);
        if (open === closed || rs.length > 1 && !/总开关|干路|主开关|main switch/i.test(text))
            throw Error('开关接在哪一支、现在是否闭合？ / Which path contains the switch and is it closed?');
        const id = text.match(/(?<![a-z])S\d{0,2}(?![a-zA-Z0-9])/i)?.[0] ?? 'S1';
        parts.push({ kind: 'switch', id, a: up, b: 'K', closed });
        up = 'K';
    }
    if (/电流表|ammeter/i.test(text)) {
        if (/并联.{0,5}电流表|电流表.{0,5}并联|ammeter.{0,8}parallel/i.test(text) || rs.length > 1 && !/干路|总电流|main|total/i.test(text))
            throw Error('请指明电流表串入哪一支路。 / Identify the branch in series with the ammeter.');
        parts.push({ kind: 'ammeter', id: 'M1', a: up, b: 'M' });
        up = 'M';
    }
    if (bridgeWord.test(text)) {
        if (up !== 'P' || !/上.{0,6}下|左.{0,12}右|桥臂.*依次|arms.*order/i.test(text) || !rs.every((x, k) => x.id.toUpperCase() === 'R' + (k + 1)))
            throw Error('请标出电桥各臂两端的节点。 / Identify the two nodes of each bridge arm.');
        parts.push(...bridge(rs));
        if (rs.length === 4)
            parts.push({ kind: 'voltmeter', id: 'M2', a: 'A', b: 'B', find: 'voltage' });
        return { parts };
    }
    parts.push(...layoutRs(text, rs, g, up));
    if (/电压表|voltmeter/i.test(text)) {
        const near = text.match(/(?:电压表|voltmeter)[^,;。]{0,16}(R\d+)/i)?.[1];
        const p = parts.find(x => x.id.toLowerCase() === near?.toLowerCase()) ?? (rs.length === 1 ? parts.at(-1) : undefined);
        if (!p || /串联.{0,5}电压表|电压表.{0,5}串联/.test(text))
            throw Error('请说明电压表并在哪两个节点间。 / Identify both voltmeter terminals.');
        parts.push({ kind: 'voltmeter', id: 'M2', a: p.a, b: p.b });
    }
    return { parts };
}
export function assign(t, g, example) {
    if (!example) {
        const parts = connected(g);
        if (parts)
            return { parts };
    }
    if (operational.test(t) || follower.test(t) || /^(?:模电|模拟电子技术|模拟电路|负反馈|negative feedback)$/i.test(t))
        return opAmp(t, g, example);
    if (rcMode.test(t) || g.some(v => v.unit === 'F'))
        return capacitor(t, g, example);
    if (diodeWord.test(t))
        return rectifier(t, g, example);
    if (example)
        return demo(t);
    return released(t, g);
}
/** Prefer explicit question labels. Do not turn a known voltage into a second
 * supply or replace a voltmeter by an ammeter merely to obtain an answer. */
export function markQuestion(text, parts) {
    if (parts.some(p => p.find || p.kind === 'port'))
        return;
    const pieces = text.split(/[,;。?？]|\.\s|求|计算|算(?:一下|出)?(?=\s*[\dR])|\b(?:find|calculate|determine|what is)\b/i).map(v => v.trim()).filter(Boolean);
    const measure = /功率|电压|电位差|压降|电流|\b(?:power|voltage|current|drop across|potential drop)\b/i;
    // "How much current goes through that resistor? Which voltage should I
    // use?" The method question does not move the probe to the supply.
    const query = pieces.filter(x => measure.test(x));
    const last = query.at(-1);
    const method = last && /哪(?:个|一个|处|段)|用(?:什么|多大)|怎么求|为什么|which|why|what should/i.test(last) && !/[Ω\d]/.test(last);
    const q = (method ? query.at(-2) : undefined) ?? last ?? pieces.at(-1) ?? '';
    const quantity = /功率|power/i.test(q) ? 'power' : /电压|电位差|压降|voltage|drop across|potential drop/i.test(q) ? 'voltage' : /电流|current/i.test(q) ? 'current' : '';
    if (quantity) {
        const id = q.match(/(?<![a-zA-Z0-9])([RVUICD]\d+|R(?:in|f|g|L))(?![a-zA-Z0-9])/i)?.[1];
        const byValue = givens(q).find(x => x.unit === 'Ω' && /^(?:的|上|这|那|支路|分支|那一支|两端|电阻|resistor|branch|电流|压降|电压|功率|$)/i.test(x.right) && (!x.left || /通过|流过|经过|看|沿|(?:原来|之前|刚才)(?:的)?(?:那|这)?(?:一)?(?:条|只|支|个)?$|across|through|in|the$/i.test(x.left)));
        const pins = parts.filter(p => p.kind === 'resistor' && p.value === byValue?.value);
        const named = parts.find(p => p.id.toLowerCase() === id?.toLowerCase());
        if (byValue && !named && pins.length !== 1)
            throw Error('给出这条支路的元件编号。 / Identify this branch by its component label.');
        const p = named ?? (pins.length === 1 ? pins[0] : undefined);
        if (!p && !id && quantity === 'power' && parts.filter(x => x.kind === 'source').length === 1 && parts.every(x => ['source', 'resistor', 'wire', 'switch'].includes(x.kind))) {
            const loads = parts.filter(x => x.kind === 'resistor');
            if (loads.length === 1) {
                loads[0].find = quantity;
                return;
            }
            if (loads.length > 1)
                throw Error('有多个负载，请明确要算哪个电阻的功率。 / Specify the resistor whose power is required.');
        }
        if (id && !named)
            throw Error('电路里找不到 ' + id + '。 / No such part: ' + id);
        if (p && !/总电流|总功率|total/i.test(q)) {
            p.find = quantity;
            return;
        }
        if (quantity === 'current' && parts.some(p => p.kind === 'capacitor')) {
            const cap = parts.find(p => p.kind === 'capacitor'), r = parts.find(p => p.kind === 'resistor');
            if (/电容电流|电容的电流|capacitor current/i.test(q) || !r)
                cap.find = 'current';
            else
                r.find = 'current';
            return;
        }
        if (quantity === 'voltage' && /节点|中点|中间点|output|node|midpoint|输出/.test(q) && parts.length === 3 && parts.filter(p => p.kind === 'resistor').length === 2) {
            const low = parts.find(p => p.kind === 'resistor' && p.b === '0');
            if (low) {
                low.find = 'voltage';
                return;
            }
        }
        if (/(?:总电流|干路电流|total current)/i.test(q)) {
            const source = parts.find(p => p.kind === 'source');
            if (source)
                source.find = 'current';
        }
    }
    if (divider.test(text) && !parts.some(p => p.find || p.kind === 'opamp')) {
        const low = parts.find(p => p.kind === 'resistor' && p.b === '0');
        if (low)
            low.find = 'voltage';
    }
}
//# sourceMappingURL=circuit-assign.js.map