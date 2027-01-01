import { listRs, resistance, supplyPart } from './circuit-values.js';
import { layoutRs, parallel } from './circuit-topology.js';
export const follower = /电压跟随|电压缓冲器|单位增益缓冲|voltage follower|unity[- ]gain buffer/i;
export const positive = /非反相|同相|正相放大器|non[- ]?inverting/i;
const negative = /反相|反向(?:比例|放大)|inverting/i;
export const operational = /运放|运算放大器|op(?:erational)?[- ]?amp(?:lifier)?\b|反[相向](?:比例|放大)|同相(?:比例|放大)|(?:non[- ]?)?inverting amplifier/i;
export const rcMode = /(?<![a-z])RC(?![a-z])|阻容|电容(?:器)?(?:充|放|的充|的放)|充放电|capacitor|time constant/i;
export const bridgeWord = /惠斯(?:通|登)桥|惠斯(?:通|登)电桥|电阻电桥|电桥平衡|wheatstone/i;
export const diodeWord = /二极管|diode/i;
const gainOnly = /增益|放大倍数|gain|how much.*amplify/i;
export function ampWiring(inv, v, r, f, op) {
    const parts = [{ ...v, a: 'IN', b: '0' }];
    if (r && f) {
        parts.push({ ...r, a: inv ? 'IN' : 'N', b: inv ? 'N' : '0' }, { ...f, a: 'OUT', b: 'N' });
    }
    parts.push({ ...op, a: 'OUT', b: '0', minus: f ? 'N' : 'OUT', plus: inv ? '0' : 'IN' });
    return parts;
}
function rRole(f) {
    if (/^(?:的)?(?:反馈电阻|反馈|feedback resistor)/i.test(f.right))
        return 'f';
    if (/^(?:的)?(?:接地|输入电阻|到地|input resist|ground)/i.test(f.right))
        return 'in';
    const left = f.left.split(/[,;。、]/).at(-1).slice(-22);
    if (/反馈(?:端|支路的?|电阻)?\s*(?:[Rr]\w*)?\s*(?:取|是|为|等于|=|:)?$|feedback\s*(?:resistor\s*)?(?:[Rr]\w*)?\s*[:=]?\s*$/i.test(left) || /^(?:rf)$/i.test(f.id ?? ''))
        return 'f';
    if (/输入(?:端)?电阻|接地(?:端|电阻)?|对地(?:电阻)?|input resist|ground/i.test(left) || /^r(?:g|in)$/i.test(f.id ?? ''))
        return 'in';
    return '';
}
export function opAmp(text, g, example) {
    if (/正反馈|比较器|积分器|差分(?:运放|放大)|同相.{0,10}反相放大器|开环|迟滞|带宽|相位|positive feedback|hysteresis|open[- ]loop|comparator|integrator|slew rate/i.test(text))
        throw Error('此处只适用闭环负反馈。 / Use a closed negative feedback loop.');
    const pos = positive.test(text), follow = follower.test(text);
    const inv = !pos && !follow && negative.test(text);
    if (!example && !follow && !pos && !inv)
        throw Error('输入接到同相端还是经电阻接反相端？ / Identify the input terminal.');
    if (!g.every(v => v.unit === 'V' || v.unit === 'Ω'))
        throw Error('此处只接受运放两端电压和反馈网络的电阻。 / Only DC voltages and resistors are supported here.');
    const vs = g.filter(v => v.unit === 'V');
    const op = { id: 'U1', kind: 'opamp' };
    const clip = vs.find(v => v.symmetric);
    const single = vs.find(v => /单电源|single[- ]?(supply|rail)/i.test(v.left.slice(-12)));
    let inputs = vs.filter(v => v !== clip && v !== single);
    if (clip && single)
        throw Error('请只给一组限幅 / conflicting rail specifications');
    if (clip) {
        op.high = clip.value;
        op.low = -clip.value;
    }
    else if (single) {
        op.low = 0;
        op.high = single.value;
    }
    else if (example) {
        op.low = -5;
        op.high = 5;
    }
    else {
        const rails = inputs.filter(v => /限幅|电源|电源轨|供电|正负轨|supply|rail|limit/i.test(v.left.split(/[;,。]/).at(-1)));
        if (rails.length === 2) {
            op.low = Math.min(rails[0].value, rails[1].value);
            op.high = Math.max(rails[0].value, rails[1].value);
            inputs = inputs.filter(v => !rails.includes(v));
        }
        else if (rails.length)
            throw Error('请分别写出输出上下限。 / Give low and high output limits.');
    }
    if (inputs.length > 1 || inputs.some(v => v.symmetric || /输出(?:电压)?\s*(?:是|为|=)?$|output\s*[:=]?$/i.test(v.left)))
        throw Error('需要一个确切的输入电压。 / Give a single input voltage.');
    const unitTest = !example && !inputs.length && gainOnly.test(text) && op.low === undefined;
    if (!example && op.low === undefined && /饱和|限幅|saturat|clip/i.test(text))
        throw Error('判断饱和需要上下限。 / Give output limits to decide saturation.');
    if (!example && !inputs.length && !unitTest)
        throw Error('缺少输入电压 / input voltage required');
    const v = supplyPart(inputs[0]?.value ?? (unitTest ? 1 : .5), inputs[0]?.id ?? 'Vin');
    const rs = listRs(g), given = g.filter(q => q.unit === 'Ω');
    if (follow) {
        if (rs.length)
            throw Error('跟随器需要输出直接接负端，附加阻抗请逐个给出节点。 / Specify terminals for any additional resistor.');
        return { parts: ampWiring(false, v, undefined, undefined, op), unitTest };
    }
    if (example) {
        rs.push({ id: inv ? 'Rin' : 'Rg', kind: 'resistor', value: 2000 }, { id: 'Rf', kind: 'resistor', value: 10000 });
    }
    else if (rs.length !== 2)
        throw Error('需要输入或接地电阻，以及反馈电阻。 / Give both the input or ground resistance and the feedback resistance.');
    let f = given.findIndex(x => rRole(x) === 'f');
    if (f < 0) {
        const input = given.findIndex(x => rRole(x) === 'in');
        if (input >= 0)
            f = 1 - input;
        else if (example || /(?:输入|接地)电阻.{0,8}反馈(?:电阻)?(?:分别)?|input.{0,16}feedback.{0,14}respectively/i.test(text))
            f = 1;
        else
            throw Error('请指明哪个是反馈电阻。 / Which resistor provides feedback?');
    }
    return { parts: ampWiring(inv, v, rs[1 - f], rs[f], op), unitTest };
}
export function capacitor(text, g, example) {
    if (!example && /(?:达到|到达|上升到|下降到|reaches?).*[%％]/i.test(text))
        throw Error('按比例求时刻需要明确参照电压。 / Specify the reference for the requested fraction.');
    const discharge = /放电|discharg/i.test(text) && !/充放电|充[、和]放/.test(text);
    if (example) {
        return { parts: [...(discharge ? [] : [supplyPart(6)]), resistance(2000, 'R1', discharge ? 'X' : 'P', discharge ? '0' : 'X'),
                { id: 'C1', kind: 'capacitor', a: 'X', b: '0', value: 100e-6, initial: discharge ? 6 : 0 }] };
    }
    if (/滤波|频率|周期|恒流|并联.{0,5}电容|AC\b|pulse|frequency|capacitors\b/i.test(text) ||
        g.some(x => x.symmetric || x.unit === 'A'))
        throw Error('需要直流阶跃和一个电容。 / A DC step and one capacitor are required.');
    const volts = g.filter(x => x.unit === 'V'), caps = g.filter(x => x.unit === 'F'), times = g.filter(x => x.unit === 's');
    const rs = listRs(g);
    if (caps.length !== 1 || !rs.length || times.length > 1 || times.some(v => v.value < 0))
        throw Error('请给一个电容、电阻网络和一个非负时刻。 / Give one C, the resistor network, and at most one non-negative time.');
    const cap = caps[0];
    const initial = volts.find(v => /初始|初值|起始|原先|最初|起初|已充|原来|预充|从$|initial|precharged|from$/i.test(v.left.split(/[,;。]/).at(-1)) ||
        /^(?:开始|起|放电|的电容放电|到)/.test(v.right)) ?? (discharge && volts.length === 1 ? volts[0] : undefined);
    const supply = volts.filter(v => v !== initial);
    if (supply.length !== (discharge ? 0 : 1) || /到达|达到|after how long|达到终值/i.test(text) && supply.some(v => /达到|到达/.test(v.left.slice(-5))))
        throw Error('请区分初始电压、接入的电源和所求电压。 / Distinguish the initial voltage, supply and requested voltage.');
    const zero = /未充电|没充电|放空|无电荷|无初始电荷|不带电|初始.{0,4}(?:零|0\b)|从(?:零|0\b)[伏V]?开始|uncharged|initially empty|from zero/i.test(text);
    if (!initial && !zero)
        throw Error('请说明电容的初始电压，没充过电就写 0 V。 / State the initial capacitor voltage.');
    if (initial?.value && zero)
        throw Error('初始电压有冲突。 / Conflicting initial conditions.');
    if (rs.length === 1 && parallel.test(text) && !discharge)
        throw Error('电阻与电容如何接到电源？ / Clarify the connection to the supply.');
    const parts = supply.length ? [supplyPart(supply[0].value, supply[0].id)] : [];
    parts.push(...layoutRs(text, rs, g, discharge ? 'X' : 'P', discharge ? '0' : 'X'));
    const c = { id: cap.id ?? 'C1', kind: 'capacitor', a: 'X', b: '0', value: cap.value, initial: initial?.value ?? 0 };
    if (times[0]?.value)
        c.time = times[0].value;
    if (/求.{0,5}(?:时间常数|τ)|time constant\?/i.test(text))
        c.find = 'tau';
    parts.push(c);
    return times[0]?.value === 0 ? { parts, at: 0 } : { parts };
}
export function rectifier(text, g, example) {
    const vs = g.filter(x => x.unit === 'V'), rs = listRs(g);
    const vf = vs.find(v => /压降|正向|导通|Vf|forward|drop/i.test(v.left.split(/[,;。]/).at(-1)));
    const supply = vs.filter(v => v !== vf);
    if (!example && (rs.length !== 1 || supply.length !== 1 || !g.every(x => ['Ω', 'V'].includes(x.unit)) || parallel.test(text) ||
        !/正向偏置|阳极接正|反偏|反向偏置|正接|反接|正偏|forward[- ]biased|reverse[- ]biased/i.test(text)))
        throw Error('请给电源、串联电阻和二极管的偏置方向。 / Specify the DC source, series resistance and diode orientation.');
    const ideal = /理想二极管|ideal diode/i.test(text);
    if (!example && !ideal && !vf)
        throw Error('请说明正向压降，或指定理想二极管。 / Supply the forward drop or specify an ideal diode.');
    if (ideal && vf?.value)
        throw Error('理想二极管导通时的压降应为 0 V。 / An ideal conducting diode has zero forward drop.');
    const reverse = /反接|反偏|反向偏置|reverse[- ]biased/i.test(text);
    return { parts: [supplyPart(supply[0]?.value ?? 5), { ...(rs[0] ?? { kind: 'resistor', id: 'R1', value: 1000 }), a: 'P', b: 'X' },
            { id: 'D1', kind: 'diode', a: reverse ? '0' : 'X', b: reverse ? 'X' : '0', value: vf?.value ?? (ideal ? 0 : .7) }] };
}
//# sourceMappingURL=circuit-analog.js.map