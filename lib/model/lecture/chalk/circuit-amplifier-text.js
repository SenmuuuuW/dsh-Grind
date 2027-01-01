/** Bind one ideal, resistively fed inverting amplifier. "The non-inverting
 * input is grounded" describes a pin, not a non-inverting amplifier. */
import { clean, givens } from './circuit-values.js';
const named = /(?<!非)反[相向](?:比例|放大|运放|运算)|\binverting\s+(?:amplifier|op[- ]?amp)/i;
const other = /非反相|同相(?:比例|放大|运放)|正相放大|non[- ]?inverting\s+(?:amplifier|op[- ]?amp)/i;
const minus = /反相(?:输入)?端|反向输入端|负(?:输入)?端|[-−]\s*(?:输入)?端|inverting input|minus (?:input|pin)/i;
const grounded = /(?:同相(?:输入)?端?|正(?:输入)?端|\+\s*(?:输入)?端?|非反相(?:输入)?端?|non[- ]?inverting (?:pin|input)|plus (?:pin|input)|[UV]\+)(?:\s|\(\+\)|直接|是|为|接到?|连接|连到?|置于|=|is|connected|tied|to)*(?:地|0\s*[V伏]|gnd|ground)/i;
const opposite = /(?<!非)反相(?:输入)?端(?:\(-\))?\s*(?:直接)?(?:接地|接到地|连到地)|接(?:到|回|在)?(?:运放的?)?同相(?:输入)?端|正反馈|反相端反馈到同相端|\bpositive feedback|\bto the non[- ]?inverting input/i;
const unsupported = /有限增益|非理想|开环|比较器|差分放大|迟滞|交流|积分器|微分器|电容|电感|二极管|晶体管|共射|信号源内阻|正弦|方波|三角波|脉冲|波特图|频率|赫兹|噪声|偏置电流|失调|带宽|摆率|传递函数|负载电阻|Hz\b|slew rate|bandwidth|offset|finite.gain|non.?ideal|comparator|integrator|frequency|capacitor|inductor|sine|sinusoid|open.loop/i;
const bounds = /限幅|限(?:定|制)|范围|电源|供电|电源轨|上下限|上限|下限|饱和|rail|supply|saturat|clip|limit/i;
const inputName = /输入|[VU]in\b|input/i;
export const ampText = (s) => clean(s.replace(/op(?:erational)?[- ]?amp(?:lifier)?\b/gi, '运放')
    .replace(/\+\s*\/\s*[-−]|\\pm\b/g, '±')
    .replace(/([−+-]?\d+(?:\.\d+)?)\s*(?:至|到|~|～|to)\s*([+−-]?\d+(?:\.\d+)?)\s*(m?[V伏])/gi, '$1 $3 到 $2 $3'));
export function inverseTopic(raw) {
    const text = raw.normalize('NFKC').replaceAll('−', '-');
    if (unsupported.test(text))
        return false;
    if (other.test(text))
        return false;
    return named.test(text) || grounded.test(text) && minus.test(text) ||
        /运放|op[- ]?amp/i.test(text) && minus.test(text) && /反馈电阻|接回|反馈到/i.test(text);
}
export function wrongPins(s) { return other.test(s) || opposite.test(s.replace(/\s+/g, '')) || /\bpositive feedback|\bto the non[- ]?inverting input/i.test(s); }
// Reverse description of the input path ("− pin via R to 0.5 V").
// The voltage has to terminate this very resistor, not the next clause.
function sourceAtEnd(text, r, v) {
    return r.end <= v.start && /(?:反相(?:输入)?端|负输入端)\s*(?:通过|经过?|串(?:联)?)\s*(?:(?:电阻|R(?:in|\d+)?)\s*=?\s*)?$/i.test(r.left) &&
        /^\s*(?:的)?(?:电阻)?\s*(?:连接|接|连)(?:在|至|到|着)?\s*(?:一个|直流|输入|电压|为|是|\s)*$/.test(text.slice(r.end, v.start)) &&
        !/^(?:的)?(?:输出|反馈|电源轨)/.test(v.right);
}
export function role(x) {
    const left = x.left.split(/[,;。、\n]/).at(-1).slice(-42);
    const right = x.right.split(/[,;。、\n]/)[0].slice(0, 36);
    const f = /^rf$/i.test(x.id ?? '') || /(?:反馈(?:端|支路|电阻|阻值)?|feedback(?: resistor| resistance)?|[Rr]f)\s*(?:的|R\d*|取|是|为|等于|=|:|is|of|\s)*$/i.test(left) ||
        /输出(?:端|再|又|电压|通|经|过|串|由|的|从|用|接|电阻|R\d*|=|\s)*$/i.test(left) ||
        /^(?:的|作为|从|把|接到|连到|经|是|由|is |the )?(?:负?反馈电阻|输出(?:端)?(?:接回|到|回|反馈)|feedback resistor|from (?:the )?output)/i.test(right) ||
        /(?:from |the )?output (?:is )?(?:connected )?(?:back )?(?:via|through)\s*$/i.test(left);
    const r = /^r(?:in|i)$/i.test(x.id ?? '') || /(?:输入(?:端|电阻|阻值|电压)?|input(?: voltage| resistor| resistance)?|[Rr]in)\s*(?:[-+.\d]+[mμu]?[Vv]|R\d*|的|取|是|为|等于|=|:|通|经|过|接|串|电阻|is|of|through|via|\s)*$/i.test(left) ||
        /^(?:的)?(?:输入电阻|输入端电阻|input resist)/i.test(right);
    return f && r ? 'conflict' : f ? 'feedback' : r ? 'input' : undefined;
}
const fail = (zh, cn, en) => { throw Error(zh ? cn : en); };
const invalidPins = (zh) => fail(zh, '请核对接法。同相端接地，输入和输出分别经电阻接到反相端。', 'Check the grounded + pin, input path and feedback path to the − pin.');
export function bindAmp(raw, zh) {
    const text = ampText(raw);
    if (wrongPins(raw) || !named.test(raw) && !grounded.test(text))
        return invalidPins(zh);
    const all = givens(text);
    const rs = all.filter(g => g.unit === 'Ω');
    const vs = all.filter(g => g.unit === 'V' && !(g.value === 0 && /(?:同相(?:输入)?端|V\+|正端|非反相端)\s*(?:为|是|接|=)\s*$/i.test(g.left)));
    const rail = vs.filter(g => g.symmetric);
    const inputs = vs.filter(g => !g.symmetric);
    if (all.some(g => g.unit !== 'Ω' && g.unit !== 'V') || rs.length !== 2 || rs.some(g => g.symmetric || !(g.value > 0)))
        return fail(zh, '请给出输入电阻和反馈电阻的正阻值及单位。', 'Give two positive resistances with units, one for input and one for feedback.');
    let low, high;
    const limits = () => fail(zh, '请区分输入电压和输出上下限，写清单位。', 'Distinguish the input voltage from both output limits, with units.');
    if (rail.length) {
        const cap = rail[0];
        if (rail.length !== 1 || !(cap.value > 0) || /(?:输入|Vin|input)(?:电压|幅度|为|=|\s)*$/i.test(cap.left))
            return limits();
        low = -cap.value;
        high = cap.value;
    }
    else if (bounds.test(raw)) {
        if (inputs.length === 3) {
            const start = inputs.findIndex(g => bounds.test(g.left.split(/[,;。]/).at(-1)));
            if (start < 0 || start > 1 || !/^([,、/]|[至到]|和|~|to|and)\s*$/i.test(text.slice(inputs[start].end, inputs[start + 1].start).trim()))
                return limits();
            const pair = inputs.splice(start, 2);
            low = pair[0].value;
            high = pair[1].value;
            if (low >= high)
                return limits();
        }
        else if (inputs.length === 2 && /单电源|single supply/i.test(text)) {
            const j = inputs.findIndex(x => /单电源|single supply/i.test(x.left.slice(-14)));
            if (j < 0)
                return limits();
            low = 0;
            high = inputs.splice(j, 1)[0].value;
            if (!(high > 0))
                return limits();
        }
        else
            return limits();
    }
    const vin = inputs[0];
    const reversed = vin && rs.find(r => sourceAtEnd(text, r, vin));
    if (inputs.length !== 1 || !vin || /输出(?:电压)?\s*(?:是|为|=)?$|(?:output|Vout)\s*[:=]?$/i.test(vin.left) ||
        !reversed && !inputName.test(vin.left.slice(-32) + vin.right.slice(0, 16)) && !/^(?:经|通过|via |through )/i.test(vin.right))
        return fail(zh, '请注明接入输入电阻的直流电压与单位。', 'Give the DC voltage applied through the input resistor, with units.');
    let [a, b] = rs.map(r => {
        const kind = role(r);
        if (r !== reversed)
            return kind;
        return kind && kind !== 'input' ? 'conflict' : 'input';
    });
    if (!a && !b && /(?:输入(?:电阻)?(?:和|与)|输入电阻.{0,5})反馈电阻.{0,6}(?:分别|依次)|input and feedback resistors.*respectively/i.test(text)) {
        a = 'input';
        b = 'feedback';
    }
    if (a === b || a === 'conflict' || b === 'conflict')
        return fail(zh, '哪只电阻从输出接回反相端？请标明 Rin 和 Rf。', 'Identify the resistor from output to the − input. Label Rin and Rf.');
    const i = a === 'feedback' || b === 'input' ? 1 : 0;
    return { vin, rin: rs[i], rf: rs[1 - i], low, high };
}
export function inputChange(raw) {
    // In “change the input to …, does V− remain at …?” only the first
    // value is an assignment. An extra condition is never discarded.
    const text = ampText(raw).replace(/[,;。]\s*(?:(?:反相端|输出(?:端)?|[VU][-−])(?:的?电[压位])?(?:还|仍)(?:会|能|是|保持|为|在|停留|维持|继续|等于|\s)+|(?:will|does|is)\s+(?:the )?(?:output|inverting input|[VU]-)\s+(?:still |stay |remain |at )+)[+-]?(?:\d+(?:\.\d*)?|\.\d+)\s*(?:[mμu]?V|伏)\s*(?:吗|么|呢)?[?]\s*$/i, '');
    if (unsupported.test(raw) || /改接|换成同相|接到|接回|改(?:成|为)同相|换接|电源|上限|下限|放大器|接地|rewire|rail|supply|gain|ground|Rf\b|Rin\b/i.test(text))
        return;
    const values = givens(text);
    const v = values[0];
    if (values.length !== 1 || !v || v.unit !== 'V' || v.symmetric)
        return;
    if (/(?:输出|Vout|output)(?:端|限制|电压|改成|换成|改为|设为|调到|是|为|=|\s)*$/i.test(v.left) ||
        !inputName.test(v.left) && /^(?:的|作为|是|为|as )?(?:输出|输出端|output|限幅|电源|供电|饱和)/i.test(v.right))
        return;
    if (!inputName.test(v.left) && !/^(?:那|如果|若|改成|换成|改为|改到|变成|换到|再|把|现在|呢|试试|[?。!:\s]|what if|what about|now|instead)*$/i.test(v.left))
        return;
    if (/(?:增加|加大|增大|下调|减少|降低|提高|减小|increase|decrease)(?!至|到| to)(?:了|大约| by)?\s*$/i.test(v.left))
        return;
    return v;
}
//# sourceMappingURL=circuit-amplifier-text.js.map