/** Read only literal physical quantities. Keep case for prefixes (mΩ ≠ MΩ).
 * Normalize notation, not algebra. A slash in VCC/RC must never disappear. */
export function normalise(text) {
    return text.replace(/，/g, ', ').replace(/\*\*([^*\n]{1,120})\*\*/g, '$1')
        .replace(/[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu, '^$&').normalize('NFKC')
        .replace(/正负(?= *\d)/g, '±').replace(/(?:负|\bnegative )(?= *\d)/gi, '-')
        .replace(/(?:正|\bpositive )(?= *\d)/gi, '+')
        .replace(/(?<![a-z\d])([vxhy]) +(?:下标 *)?(0)(?= *(?:[=:]|等于|equals\b))/gi, '$1$2')
        .replace(/[−﹣]/g, '-').replace(/\+\s*\/\s*-/g, '±')
        .replace(/\\(?:mathrm|operatorname|text|mathit|textrm|rm|left|right|displaystyle)\b\s*/g, '')
        .replace(/\\(?:,|;|!|:|quad\b|qquad\b| )/g, ' ').replace(/\\[()[\]]|[$`]/g, '')
        .replace(/\\(?:mu|micro)(?![a-z])/g, 'μ').replace(/\\(?:Omega|ohm)\b/g, 'Ω')
        .replace(/\\Delta(?![a-zA-Z])|∆/g, 'Δ')
        .replace(/\\beta(?![a-zA-Z])/g, 'β').replace(/\\rho(?![a-zA-Z])/g, 'ρ').replace(/\\theta(?![a-zA-Z])/g, 'θ')
        .replace(/\\pi(?![a-zA-Z])/g, 'π').replace(/\\sin\b/g, 'sin').replace(/\\pm(?![a-zA-Z])/g, '±')
        .replace(/\\(?:times|cdot)(?![a-zA-Z])/g, '×').replace(/\\(?:approx|simeq)(?![a-zA-Z])/g, '≈')
        .replace(/\\(?:parallel|Vert)\b|\|\|/g, '∥')
        .replace(/[{}]/g, '').replace(/([a-zA-Zρβθ])\s*_\s*/g, '$1')
        .replace(/\^?\\circ\b/g, '°').replace(/(?<=\d)\s*[×x*·]\s*10\s*\^\s*([+-]?\d+)/g, 'e$1')
        .replace(/(?<![\d.])10\s*\^\s*([+-]?\d+)/g, '1e$1')
        .replace(/(\d *[mμu]?[Vv])(?=rms\b|pp\b|p-p\b)/gi, '$1 ')
        .replace(/(?<=\d),(?=\d{3}(?:[.,]\d| *(?:[kK]?Ω|[mnμup]?[AVF]|[kM]?Hz|kg|N\/m|[cm]?m|g)(?![a-zA-Z])))/g, '')
        .replace(/[^\S\n]+/g, ' ');
}
// A readout may use the exact same symbols and units as an input. Stop at
// the end of that statement, or earlier at an explicit change of setup.
// Retain the delimiter so a nearby number cannot attach to a previous label.
const result = /读到|读出|读数|图(?:上|中)(?:显示|可见)|由图可得|示波器显示|仪表显示|计算(?:结果|得到|可得|得出)|计算得|算(?:出|得)|推得|解得|求得|可得(?:到)?\s*[:=]|结果(?:为|是|:)|(?:此刻|此时)(?!\s*(?:设|取|给定|把|将|改|调|令|若|题设))|(?<![a-z])t *= *(?!0(?:\.0+)? *(?:s|秒))\d+(?:\.\d+)? *(?:s\b|秒)|\b(?:(?:meter|display|scope|chart|graph) (?:reads|shows|indicates)|readings?|(?:we |you )(?:obtain|get|calculate)|(?:computed|calculated) (?:result|value)|the result is)\b/i;
const nextStatement = /(?<=[;。!?\n])|(?<=\.)(?!\d)|(?<=,)(?= *(?:再|然后|接着|现在|then )? *(?:题设|条件|已知|给定|设|令|取|改|调|换|将|把|求|请|画|计算|given\b|set\b|switch\b|change\b|find\b|plot\b))/i;
const trailingLabel = /(?:, *)?(?:\(|(?:仅|只|均)?(?:是|为|来自|表示)|\b(?:is|was) ) *(?:(?:当时|此刻|当前|刚才|仪表|图上|图中|示波器|瞬时|实时|显示|实验|的|the |a |meter |displayed |calculated |instantaneous |measured |actual ) *){0,3}$/i;
export function conditionsOnly(text) {
    if (!result.test(text))
        return text;
    return text.split(nextStatement).map(part => {
        const start = part.search(result);
        if (start < 0)
            return part;
        const before = part.slice(0, start);
        // “IB = 20 µA is the meter reading” labels the preceding value.
        const suffix = trailingLabel.exec(before);
        if (!suffix)
            return before + '\n';
        const clause = before.slice(0, suffix.index);
        return clause.slice(0, clause.lastIndexOf(',') + 1) + '\n';
    }).join('');
}
const targets = {
    mV: ['V', -3], mA: ['A', -3], μA: ['A', -6], pA: ['A', -12],
    kN: ['N', 3], kΩ: ['Ω', 3], μF: ['F', -6], cm: ['m', -2],
};
// Longer units have priority, e.g. m/s² over m/s over m. Don't consume a
// prefix of a different unit or a word ("A" in "A gain of", "g" in "gain").
const scales = [
    [/^(?:kg\s*\/\s*m\^?3|kg\s*[·× ]\s*m\^?-3|千克(?:每|\/)立方米|公斤每立方米)/, ['kg/m³', 0]],
    [/^(?:g\s*\/\s*(?:cm\^?3|mL)|g\s*[·× ]\s*cm\^?-3|克(?:每|\/)立方厘米)/, ['kg/m³', 3]],
    [/^(?:m\s*\/\s*s\^?2|m\s*[·× ]\s*s\^?-2|m\s*\/\s*s\s*\/\s*s|N\s*\/\s*kg|米每(?:二次方秒|秒平方|秒每秒)|米\/秒\^?2|牛(?:顿)?每千克)/, ['m/s²', 0]],
    [/^(?:m\s*\/\s*s|m\s*[·× ]\s*s\^?-1|米每秒|米\/秒)/, ['m/s', 0]],
    [/^(?:km\s*\/\s*h|kph|千米每小时|公里每小时)/, ['m/s', 0, 1 / 3.6]],
    [/^(?:N\s*\/\s*m|N\s*[·× ]\s*m\^?-1|牛(?:顿)?每米)/, ['N/m', 0]],
    [/^(?:N\s*\/\s*cm|牛(?:顿)?每厘米)/, ['N/m', 2]],
    [/^kN\s*\/\s*m/, ['N/m', 3]],
    [/^(?:kN|千牛(?:顿)?|kilonewtons?)/, ['N', 3]],
    [/^(?:N|牛(?:顿)?|newtons?)/, ['N', 0]],
    [/^(?:m\^?3|立方米)/, ['L', 3]], [/^(?:lit(?:re|er)s?|L|l|升)/, ['L', 0]],
    [/^(?:m[lL]|cm\^?3|毫升|立方厘米)/, ['L', -3]],
    [/^(?:kg|千克|公斤|kilograms?)/, ['kg', 0]], [/^(?:grams?|g|克)/, ['kg', -3]],
    [/^(?:mm|毫米)/, ['m', -3]], [/^(?:cm|厘米)/, ['m', -2]], [/^(?:met(?:re|er)s?|m|米)/, ['m', 0]],
    [/^(?:°C|摄氏度)/, ['°C', 0]], [/^(?:°|deg(?:rees?)?|度)/i, ['°', 0]],
    [/^rad(?:ians?)?/, ['°', 0, 180 / Math.PI]],
    [/^(?:microvolts?|[uμ] *V|微伏)/, ['V', -6]], [/^(?:millivolts?|m *[Vv]|毫伏)/, ['V', -3]],
    [/^(?:volts?|[Vv]|伏(?:特)?)/, ['V', 0]],
    [/^(?:picoamp(?:ere)?s?|p *[Aa]|皮安)/, ['A', -12]], [/^(?:nanoamp(?:ere)?s?|n *[Aa]|纳安)/, ['A', -9]],
    [/^(?:microamp(?:ere)?s?|[uμ] *[Aa]|微安)/, ['A', -6]], [/^(?:milliamp(?:ere)?s?|m *[Aa]|毫安)/, ['A', -3]],
    [/^(?:amperes?|amps?|A|安(?:培)?)/, ['A', 0]],
    [/^(?:megohms?|M\s*(?:Ω|ohms?)|兆欧(?:姆)?)/, ['Ω', 6]],
    [/^(?:kilohms?|[kK]\s*(?:Ω|[Oo]hms?|欧(?:姆)?)|千欧(?:姆)?)/, ['Ω', 3]],
    [/^(?:Ω|[Oo]hms?|欧(?:姆)?)/, ['Ω', 0]],
    [/^(?:mF|毫法)/, ['F', -3]], [/^(?:microfarads?|[uμ] *[Ff]|微法)/, ['F', -6]],
    [/^(?:n *F|纳法)/, ['F', -9]], [/^(?:p *F|皮法)/, ['F', -12]], [/^(?:F|法拉)/, ['F', 0]],
    [/^GHz/, ['Hz', 9]], [/^mHz/, ['Hz', -3]], [/^(?:MHz|兆赫)/, ['Hz', 6]], [/^(?:kilohertz|khz|千赫(?:兹)?)/i, ['Hz', 3]],
    [/^(?:hertz|Hz|赫兹|赫)/i, ['Hz', 0]], [/^(?:K|开尔文)/, ['K', 0]],
    [/^(?:[k]|%|dB|s|ms|秒|N|J|W|Pa|mΩ|MA|MV|kV|°F)/, ['?', 0]],
];
function readUnit(tail) {
    for (const [re, scale] of scales) {
        const unit = re.exec(tail)?.[0];
        if (unit && !/^[a-zA-ZμΩ0-9^]/.test(tail.slice(unit.length)))
            return [unit, scale];
    }
    return ['', ['', 0]];
}
const join = /(?:[:=≈]|取值为|固定为|设置为|等于|设为|调到|设定为|给到|取为|给定为|约为|改为|改成|换成|恢复到|调回|翻倍到|加倍到|给定|为|是|取|达|约|\b(?:of|is|equals?|as|at|to|are))\s*$/i;
const name = /[a-zA-ZβρηΔθπμ][a-zA-ZβρηΔθπμ0-9]*/g;
export class Quantity {
    left;
    right;
    digits;
    rawUnit;
    scale;
    label;
    symbol;
    constructor(left, right, digits, rawUnit, scale) {
        this.left = left;
        this.right = right;
        this.digits = digits;
        this.rawUnit = rawUnit;
        this.scale = scale;
        // “把偏置升到…” commands a new run. “输出升到…” only describes
        // a movement of the trace. Require the imperative before treating it
        // like an assignment.
        const imperative = /(?:把|将)[^,;。.!?\n]{1,24}$/.test(left);
        const label = imperative ? left.replace(/(?:升|降|加|增|减|提高|降低|推)(?:到|至|为)\s*$/, '') : left;
        this.label = label.replace(join, '').trimEnd();
        const id = this.label.match(name)?.at(-1);
        const prefix = id ? this.label.slice(0, -id.length) : '';
        // The last symbol of a calculation isn't a new assignment (IC=β IB=…).
        this.symbol = id && this.label.endsWith(id) && !/\d$/.test(prefix) &&
            !/(?:[+*×÷/∥·=^Δ-]|β|\b(?:i[cb]|r[cf]|gm))$/i.test(prefix.trimEnd()) ? id.toLowerCase() : '';
    }
    get symmetric() { return this.digits.startsWith('±'); }
    get dimension() { return this.scale[0]; }
    get ambiguous() {
        // Several candidate values for one input. "10 V, 50 Hz" is a pair of
        // dimensions, but "10 V, 12 V" does not single out an experiment.
        const next = /^(?:,|、|和|\band\b)\s*[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(.*)/i.exec(this.right);
        if (next) {
            const [unit, [dim]] = readUnit(next[1]);
            if (dim === this.dimension && /^(?:$|[\s.,;。?!、，)]|可选|任选|分别)/.test(next[1].slice(unit.length).trim()))
                return true;
        }
        if (/^,?\s*(?:改为|改用|换成|调到|改成|改到|changed? to|switch to)\s*[+-]?\d/i.test(this.right))
            return true;
        return /^(?:[*/^×÷∥·±~…]|[+–—-]\s*[\da-zA-Z(]|到|至|以上|以下|左右|以内|以外|(?:或|\bor\b|\bto\b)\s*[-+±]?\d)/i.test(this.right);
    }
    as(unit) {
        const [dim, exponent] = targets[unit] ?? [unit, 0];
        if (this.dimension !== dim) {
            // Plain 10k on a resistor only. Bare K elsewhere still means kelvins.
            if (!(unit === 'kΩ' && /^[kK]$/.test(this.rawUnit)))
                return undefined;
            return Number(this.digits.replace('±', ''));
        }
        const [mantissa, e] = this.digits.replace('±', '').toLowerCase().split('e');
        const shift = Number(e ?? 0) + this.scale[1] - exponent;
        return Number(`${mantissa}e${shift}`) * (this.scale[2] ?? 1);
    }
}
export function quantities(text) {
    const values = [];
    let covered = 0;
    for (const m of text.matchAll(/(?<![\d.])(?:[±+-] *)?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/g)) {
        if (m.index < covered)
            continue;
        const left = text.slice(Math.max(0, m.index - 72), m.index).split('\n').at(-1).trimEnd();
        const end = m.index + m[0].length, raw = text.slice(end, end + 72).split('\n', 1)[0];
        const tail = raw.trimStart();
        // Skip subscripts, e.g. the 0 in v0=… and the 2 in m/s².
        if (/(?:[a-zA-Zρβθπ]|\^)$/.test(left) && /^(?:=|≈|\(|\/|∥|\^)/.test(tail))
            continue;
        const [unit, scale] = readUnit(tail);
        // A=0.1 m = 10 cm restates A. The m is a unit, not an assignment
        // to mass. Reuse the original role so incompatible conversions fail.
        const previous = values.at(-1);
        const converted = previous?.rawUnit && unit && /^ *= *$/.test(text.slice(covered, m.index));
        covered = end + raw.length - tail.length + unit.length;
        values.push(new Quantity(converted ? previous.left : left, tail.slice(unit.length).trimStart(), m[0].replaceAll(' ', ''), unit, scale));
    }
    return values;
}
//# sourceMappingURL=quantity.js.map