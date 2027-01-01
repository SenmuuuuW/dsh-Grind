import { invalid, pair } from './phasor-complex.js';
import { setup } from './phasor-net.js';
import { clean, parse, rejectExtra } from './phasor-text.js';
import { available, parallel, serial, wiring } from './phasor-wire.js';
export const noPicture = /不(?:用|要|必|需要)(?:画|图|绘制)|只(?:用|要)文字|无需(?:图|绘制)|without (?:a )?(?:graph|diagram)|no diagrams?/i;
const unsupported = /开关暂态|瞬态|暂态|阶跃|阶跃响应|初始电压|放电|充电|直流电源|平方波|方波|脉冲|调制|三相|星形接法|变压器|互感|耦合电感|二极管|整流|运放|晶体管|非线性|受控源|传输线|PWM|amplitude modulation|transient|square wave|transformer|rectifier|diode|inductively coupled|three.phase|dependent source/i;
const ac = /正弦(?:交流|稳态|电压|电流)|电压相位|电流相位|[交变]流(?:源|电[流压源路]?|稳态|负载|阻抗|串联|并联)|交变电[流压]|(?:电压|电流).{0,12}(?:超前|滞后)|(?:电路|RLC|电压|电流|交流).{0,10}(?:谐振|谐振频率|相量|功率因数)|\b(?:phasors?|AC (?:source|circuits?|voltage|current|power|analysis)|sinusoidal steady.state|power factor|impedance|reactance|admittance)\b|相量(?:法|图|和|分析|叠加|表示|$)|功率因数|无功功率|视在功率|电纳|(?:输入|交流|容性|感性|复|等效|负载)?阻抗|感抗|容抗|串联谐振|并联谐振|RLC|LC\s*谐振/i;
const elements = /(?<![a-z])(?:RC|RL|LC)(?![a-z])|电阻|电容|电感|\d\s*(?:[mμuknp]?[HF](?![a-z])|[kM]?Ω|ohms?\b)|(?:R|L|C)\d?\s*[=(]|[RL]C电路|[RL]C\s*(?:并联|串联)|resistor|inductor|capacitor/i;
const periodic = /\d\s*(?:[kKmMG]?Hz|赫|rad\s*\/\s*s)|ω\s*=|(?:sin|cos)\s*\(|频率|谐振|稳态交流|相位差|扫频|幅频|移相|[uimμ]?[VA]\s*∠|∠\s*[-+\d]|resonan|frequency|sine wave/i;
const blocked = /天线|电机|音响|光学|双缝|激光|量子|阻抗匹配器|感抗器|交流学习|国际交流|孔隙|弹簧振子|图像卷积|电压比较器|相量子|声阻抗|机械阻抗|波阻抗|特性阻抗|生物阻抗|impedance matching|acoustic|characteristic impedance/i;
export function topic(s) {
    if (!s || s.length > 1400 || blocked.test(s) || noPicture.test(s) || unsupported.test(s))
        return 0;
    const element = elements.test(s), period = periodic.test(s);
    if (ac.test(s) || element && period)
        return 4;
    if (/(?<![a-z])(?:RC|RL)\s*(?:低通|高通|low.pass|high.pass|frequency response)|(?:低通|高通)\s*(?:RC|RL)(?![a-z])/i.test(s))
        return 3;
    return 0;
}
export function choose(q) {
    const s = clean(q.text), ctx = clean(q.context);
    if (noPicture.test(s) || blocked.test(s) || unsupported.test(s) || s.length > 1400)
        return;
    const a = topic(s), b = topic(ctx);
    if (!a && !b)
        return;
    const clues = /(?:阻抗|串联|并联|电压|电流|功率|相位|振幅|峰值|相角|电容|电阻|电感|谐振|电源|相量|感抗|容抗|有效值|RLC|[RLC]\d?\s*=|phase|frequency|capacitor|inductor|resistor|current|voltage|circuit|RMS|reactance|power|impedance|Hz)/i;
    if (a >= 2) {
        if (b >= 2 && !/\d|π/.test(s) && /\d|π/.test(ctx))
            return { text: ctx.includes(s) ? ctx : s + ' ' + ctx, score: 3 };
        return { text: s, score: a };
    }
    if (b >= 2 && clues.test(s))
        return { text: ctx.includes(s) ? ctx : s + ' ' + ctx, score: 2 };
}
const resonating = /谐振|共振|resonan|f_?0\b|ω_?0\b/i;
const filterCue = /低通|高通|low.pass|high.pass/i;
const sweepCue = /扫频|幅频|频响|频率响应|随频率|改变频率|半功率|带宽|谐振|resonan|sweep|bandwidth|frequency response/i;
function exampleData(s, g) {
    const parallelNet = parallel.test(s);
    if (parallelNet && serial.test(s))
        invalid('请选一组接法或写清每条支路的端点 / give a topology');
    const parts = [];
    const code = s.match(/(?<![a-z])(?:RLC|LC|RC|RL)(?![a-z])/i)?.[0].toUpperCase() ?? '';
    const l = code.includes('L') || /电感|线圈|感抗|inductor|inductive/i.test(s);
    const c = code.includes('C') || /电容|容抗|capacitor|capacitive/i.test(s);
    const r = code.includes('R') || /电阻|resistor|resistive/i.test(s);
    if (r || !l && !c)
        parts.push('resistor');
    if (l || resonating.test(s) || !l && !c && !r)
        parts.push('inductor');
    if (c || resonating.test(s) || !r && !c && !l && !/功率因数|power factor/i.test(s))
        parts.push('capacitor');
    const current = /电流源|current source/i.test(s);
    g.hz ??= 100;
    const source = current ? 'current' : 'source';
    g.items = [{ kind: source, value: current ? .25 : 10 }, ...parts.map(kind => ({
            kind, value: kind === 'resistor' ? 30 : kind === 'inductor' ? .04 : .0001,
        }))];
    if (!parallelNet && !serial.test(s))
        g.rest += ' 串联';
}
function validate(text, g) {
    if (/电桥|bridge/i.test(text) && !g.items.every(p => p.pins))
        invalid('电桥需要列全每一支路的两个端点 / specify bridge branch terminals');
    if (/含内阻|内阻为|带内阻|ESR|internal resistance|漏电阻|损耗角/i.test(text) && !g.items.every(p => p.pins))
        invalid('请把内阻或损耗电阻单独标为有端点的支路 / give internal resistances their own terminals');
    const kinds = g.items.map(r => r.kind);
    const code = g.rest.match(/(?<![a-z])(?:RLC|RL|RC|LC)(?![a-z])/i)?.[0]?.toUpperCase();
    for (const [letter, key, rx] of [
        ['C', 'capacitor', /电容器|capacitor\b/i], ['L', 'inductor', /电感器|inductor\b/i], ['R', 'resistor', /电阻器|resistor\b/i],
    ]) {
        if ((code?.includes(letter) || rx.test(g.rest)) && !kinds.includes(key))
            invalid(`缺少 ${letter} 的数值与单位 / missing ${letter}`);
    }
    for (const [key, noun] of [['resistor', '电阻'], ['capacitor', '电容'], ['inductor', '电感']]) {
        if (!kinds.includes(key) && new RegExp(`${noun}(?:值|量|器)?\\s*(?:为|是|要|有)?\\s*(?:多少|几|多大|未知|[?])`).test(g.rest))
            invalid(`这道题缺少 ${noun} 条件，先列出各支路再求未知量 / incomplete branch conditions`);
    }
    if (g.items.some(r => r.value < 0))
        invalid('请用非负幅值，负号请写成相位 / use nonnegative magnitudes and a phase');
}
export function askedNode(text) {
    return text.match(/(?:求|看|测量|计算|问|find|what is)\s*(?:节点|结点|node)?\s*([a-z][a-z0-9_]{0,9})\s*(?:节点|结点|点|node)\s*(?:的)?\s*(?:电压|电位|voltage)/i)?.[1]
        ?? text.match(/(?:节点|结点|node)\s*([a-z][a-z0-9_]{0,9})\s*(?:的)?\s*(?:电压|电位|voltage)|(?:voltage|potential) at (?:node )?([a-z][a-z0-9_]{0,9})\b/i)?.slice(1).find(Boolean);
}
function outputOf(text, parts) {
    const node = askedNode(text);
    if (node) {
        const ref = parts.some(p => p.a === '0' || p.b === '0') ? '0' : undefined;
        const hit = parts.find(p => p.a === node && p.b === ref);
        if (hit)
            return hit.id;
    }
    const m = text.match(/(?:求|看|输出[取在]?|观察|测量|find|voltage across|current through)\s*([rlciuve]\d*)\s*(?:两端|上|中|处|电流|电压|的|$)/i);
    if (m)
        return parts.find(p => p.id.toLowerCase() === m[1].toLowerCase())?.id;
    const named = text.match(/(?:电容器?|电感器?|线圈|电阻器?)(?=\s*(?:两端|上|的|支路|中|输出|电流|电压|无功|有功))/)?.[0]
        ?? text.match(/(?:across|through|output at)\s+(?:the )?(resistor|inductor|capacitor)/i)?.[1];
    const rc = parts.some(p => p.kind === 'capacitor') && !parts.some(p => p.kind === 'inductor');
    const rl = parts.some(p => p.kind === 'inductor') && !parts.some(p => p.kind === 'capacitor');
    if (!named && !filterCue.test(text))
        return;
    const kind = named ? /电容|capacitor/i.test(named) ? 'capacitor' : /电感|线圈|inductor/i.test(named) ? 'inductor' : 'resistor' :
        /(?:低通|low.pass)/i.test(text) && rc ? 'capacitor' : /(?:高通|high.pass)/i.test(text) && rl ? 'inductor' : 'resistor';
    const list = parts.filter(p => p.kind === kind);
    return list.length === 1 ? list[0].id : undefined;
}
export function assign(text, q) {
    const z = pair(q.zh), g = parse(text);
    const example = !g.items.length;
    if (example) {
        if (/\d|∠|π|给定|图中|如图|已知|这道题|shown|given/i.test(g.rest) || g.hz !== undefined && !/举例|example/i.test(text))
            invalid(z('需要电源、负载的数值和接线。', 'Supply source and load values and their connections.'));
        exampleData(text, g);
    }
    else {
        rejectExtra(g.rest.replace(/\b(?:f|ω)_?0\s*(?:=\s*)?(?=[?]|$)/gi, ''));
        validate(text, g);
    }
    const normalized = !/(?:求|计算|问|多少|多大|find|calculate|what is).{0,8}(?:总电流|电流(?:值|大小|有效值|峰值)?(?!超前|滞后)|电压值|有功功率|无功功率|current magnitude|rms current|power in watts)/i.test(text) ||
        /相位|相角|相量|超前|滞后|功率因数|phase|power factor/i.test(text);
    const filter = filterCue.test(text);
    if (filter && !serial.test(g.rest) && !parallel.test(g.rest) && !g.items.some(r => r.pins)) {
        const passive = g.items.filter(r => ['resistor', 'capacitor', 'inductor'].includes(r.kind));
        if (passive.length === 2 && passive.filter(r => r.kind === 'resistor').length === 1)
            g.rest += ' 串联';
    }
    const parts = wiring(g, normalized);
    const clock = { id: available(parts.map(p => p.id), 'f'), kind: 'frequency' };
    const mode = filter || sweepCue.test(text) || g.span ? 'sweep' : /功率|power|\bPF\b/i.test(text) ? 'power' : /相量|叠加|KVL|KCL|phasor/i.test(text) ? 'sum' : 'wave';
    clock.mode = mode;
    const first = parts.find(p => ['source', 'current', 'port'].includes(p.kind));
    const focus = outputOf(text, parts) ?? first.id;
    const scene = { id: q.id, type: 'chalk', domain: 'phasor', parts: [clock, ...parts], focus: [focus],
        title: z('正弦稳态 Phasors', 'Sinusoidal steady state'), ...(example ? { example: true } : {}) };
    if (g.time !== undefined) {
        clock.start = g.time;
        scene.at = 0;
    }
    const implicit = g.hz === undefined;
    if (g.span)
        [clock.from, clock.to] = g.span;
    if (g.omega !== undefined)
        clock.omega = g.omega;
    else if (g.hz !== undefined)
        clock.hz = g.hz;
    else if (g.span)
        clock.hz = g.span[0];
    else if (filter) {
        const cutoff = setup({ ...scene, parts: [{ ...clock, hz: 1 }, ...parts] }).cutoff;
        if (!cutoff)
            invalid('需要可确定截止频率的一阶 RC 或 RL 电路 / first-order RC or RL filter required');
        clock.hz = cutoff;
    }
    else if (resonating.test(text)) {
        // The preliminary clock is used only to inspect the topology, never as a teaching value.
        const info = setup({ ...scene, parts: [{ ...clock, hz: 1 }, ...parts] }).resonance;
        if (!info)
            invalid(z('这组接法没有一个能直接确定的 LC 谐振点。请给出工作频率。', 'Supply an operating frequency for this topology.'));
        clock.hz = info.hz;
    }
    else
        invalid(z('还需要频率 f（Hz）或角频率 ω（rad/s）。', 'Give frequency in Hz or angular frequency in rad/s.'));
    const n = setup(scene);
    const node = askedNode(text);
    if (node && !n.nodes.includes(node))
        invalid(`请标明节点 ${node} 的接线 / specify the connections at ${node}`);
    if (filter &&
        (n.shape !== 'series' || n.edges.length !== 3 || n.edges.filter(e => e.kind === 'resistor').length !== 1 || n.source.kind === 'current'))
        invalid('请明确滤波器输出接在哪条支路 / specify the output branch of this filter');
    if (filter) {
        const rc = n.edges.some(e => e.kind === 'capacitor'), low = /低通|low.pass/i.test(text);
        const expected = low === rc ? (rc ? 'capacitor' : 'inductor') : 'resistor';
        if (n.target.kind !== expected)
            invalid('所选输出支路与滤波器类型不符 / filter output does not match the requested response');
    }
    if (filter && n.cutoff && example)
        clock.hz = n.cutoff;
    if (n.resonance && example && mode === 'sweep' && n.resonance.loss > 0)
        clock.hz = n.resonance.hz;
    return { scene, implicit, filter, reactance: g.items.some(r => !!r.reactance) };
}
//# sourceMappingURL=phasor-assign.js.map