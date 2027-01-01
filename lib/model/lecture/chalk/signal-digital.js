import { invalid } from './signal-network.js';
import { axis, numeric, pair, pickOnly, positive, rejectNumbers, scale, uniqueId, unitHz, unitTime, unitValues } from './signal-language.js';
const labels = [
    ['xnor', /同或(?:门|逻辑)?|\bxnor\b/i], ['xor', /异或(?:门|逻辑)?|\bxor\b/i],
    ['nand', /与非门|\bnand\b/i], ['nor', /或非门|\bnor\b/i],
    ['not', /(?<!与|或)非门|反相器|\bnot\s+gate\b/i], ['and', /与门|\band\s+gate\b/i], ['or', /(?<!异|同)或门|\bor\s+gate\b/i],
];
export const flopRe = /(?:D|T|JK)\s*型?\s*触发器|(?:\bD|\bT|\bJK)[- ]*(?:FF\b|flip[- ]?flop)|时钟(?:上升|下降)沿采样/i;
export const pwmRe = /\bPWM\b|脉宽调制|脉冲宽度调制|占空比|duty cycle|方波|矩形波|square wave|rectangular wave/i;
export const gate = (s) => labels.find(([, re]) => re.test(s))?.[0];
export const outputExpr = /\b([A-Za-z]\w*)\s*=\s*([~!¬(]*[A-Za-z]\w*(?:\s*(?:[()~!¬&+*|^⊕·∧∨']|[A-Za-z]\w*))+)/i;
const assignments = /(?<![a-z0-9_])([a-z]\w*|时钟|数据)\s*(?:=|:|为|是|取)\s*([01]+)(?![a-z0-9]|\.\d)/gi;
const taggedBits = /(?<![a-z0-9_])([a-z]\w*|时钟|数据)\s*(?:=|:|为|是|取)\s*[\[({]\s*([01](?:\s*[, ]\s*[01])*)\s*[\])}]/gi;
export function readBits(s) {
    const tracks = [];
    const add = (_, id, raw) => {
        const bits = raw.replace(/[\s,]/g, '');
        const name = id === '时钟' ? 'CLK' : id === '数据' ? 'D' : id;
        if (!tracks.some(p => p.id === name && p.bits === bits)) {
            if (tracks.some(p => p.id === name))
                invalid(`${id} 有两列输入 / conflicting bit streams`);
            tracks.push({ kind: 'bits', id: name, bits });
        }
        return ' ';
    };
    const unused = s.replace(taggedBits, add).replace(assignments, add);
    return { tracks, unused };
}
function sameWindow(tracks) {
    const ns = tracks.map(p => String(p.bits).length);
    const n = Math.max(...ns);
    if (ns.some(l => l !== n && l !== 1))
        invalid('各路位数不同，请把较短的那列补齐或只给一个常值 / stream lengths must agree, except constants');
    return n;
}
const op = { '&': 'and', '^': 'xor', '|': 'or' };
export function expression(raw, out, tracks, example) {
    const named = raw.match(/^\s*([a-z]\w*)\s+(NAND|NOR|XNOR)\s+([a-z]\w*)\s*$/i);
    const formula = named ? '!(' + named[1] + { NAND: '&', NOR: '|', XNOR: '^' }[named[2].toUpperCase()] + named[3] + ')' : raw;
    const s = formula.replace(/&&/g, '&').replace(/\|\|/g, '|').replace(/·|\*|∧/g, '&').replace(/∨|\+/g, '|').replace(/⊕/g, '^').replace(/[~¬]/g, '!')
        .replace(/\bAND\b/gi, '&').replace(/\bXOR\b/gi, '^').replace(/\bOR\b/gi, '|').replace(/\bNOT\b/gi, '!');
    const words = s.match(/[a-zA-Z]\w*|[()!&^|']/g) ?? [];
    if (!words.length || words.length > 64 || words.join('') !== s.replace(/\s/g, ''))
        invalid('逻辑表达式只支持 ! & ^ | 和括号 / unsupported logic expression');
    let i = 0;
    const parts = [...tracks], ops = [];
    const add = (kind, inputs) => {
        const id = uniqueId([...parts, ...ops, { id: out, kind: 'bits' }], 'g');
        ops.push(kind === 'not' ? { id, kind, input: inputs[0] } : { id, kind, inputs });
        return id;
    };
    const read = (level) => {
        if (level < 3) {
            const operator = ['|', '^', '&'][level];
            let left = read(level + 1);
            while (words[i] === operator) {
                i++;
                left = add(op[operator], [left, read(level + 1)]);
            }
            return left;
        }
        let w = words[i++];
        if (w === '!')
            return add('not', [read(3)]);
        if (w === '(') {
            w = read(0);
            if (words[i++] !== ')')
                invalid('括号没有配对 / unmatched parenthesis');
        }
        else {
            if (!w || !/^[a-z]\w*$/i.test(w) || w === out)
                invalid('检查表达式的输入和输出 / invalid signal reference');
            if (!parts.some(p => p.id === w)) {
                if (!example)
                    invalid(`缺 ${w} 的输入序列 / missing stream`);
                parts.push({ id: w, kind: 'bits', bits: ['00110011', '01010101', '00001111', '01100111'][parts.length] ?? invalid('示例请用 1–4 个输入 / 1–4 example inputs') });
            }
        }
        while (words[i] === "'") {
            i++;
            w = add('not', [w]);
        }
        return w;
    };
    read(0);
    if (i !== words.length || !ops.length)
        invalid('逻辑表达式不完整 / incomplete logic expression');
    ops.at(-1).id = out;
    return [...parts, ...ops];
}
export function logicBuild(text, zh) {
    const z = pair(zh);
    const { tracks, unused } = readBits(text);
    const formula = unused.match(outputExpr);
    const example = !tracks.length;
    const kind = gate(text) ?? (/逻辑门|logic gates?/i.test(text) && example ? 'and' : undefined);
    const target = formula?.[1] ?? uniqueId(tracks, 'Y');
    let parts;
    if (formula) {
        rejectNumbers(unused.replace(formula[0], ''));
        parts = expression(formula[2], target, tracks, example);
    }
    else {
        const basic = unused.replace(/(?:[12]\s*(?:输入|[- ]input))/gi, '');
        rejectNumbers(basic);
        if (!kind || labels.filter(([, re]) => re.test(text)).length > 1 || /三输入|四输入|多输入|[34]\s*输入|延时|传播延迟|串接|级联|接着|先.+再|cascade|propagation|delay/i.test(text))
            invalid('请标明每个门的输入与连接，或给 Y=(A&B)^C 这样的逻辑式 / specify the gate connections');
        if (!tracks.length) {
            tracks.push({ id: 'A', kind: 'bits', bits: '0011' });
            if (kind !== 'not')
                tracks.push({ id: 'B', kind: 'bits', bits: '0101' });
        }
        if ((kind === 'not' && tracks.length !== 1) || (kind !== 'not' && tracks.length < 2))
            invalid('门的输入数不足或多余 / check the input count');
        parts = [...tracks, kind === 'not' ? { kind, id: target, input: tracks[0].id } : { kind, id: target, inputs: tracks.map(p => p.id) }];
    }
    const n = sameWindow(parts.filter(p => p.kind === 'bits'));
    const name = parts.at(-1).kind.toUpperCase();
    return {
        title: z(`${name} · 逻辑时序`, `${name} · timing`), parts, target, example,
        intro: z('对齐同一格的输入，再沿连线走到输出。这里先不计门延迟。', 'Align the inputs at one tick, then follow the wires. Gates have no delay here.'),
        guide: z('移动竖线，找一次只有一路输入变化的时刻。', 'Move the cursor to a tick where only one input changes.'),
        at: Math.min(n - 1, 1), then: n - 1, guess: true,
    };
}
function parseClock(s) {
    const m = s.match(/(?:时钟|CLK|clock)\s*(?:的)?(?:周期|period)\s*(?:=|为|:|是)?\s*(\d+)\s*(?:格|拍|ticks?|steps?)/i);
    if (!m)
        return { unused: s };
    const period = +m[1], width = s.match(/(?:高电平|high)\s*(?:持续|为|:|=)?\s*(\d+)\s*(?:格|拍|ticks?|steps?)/i);
    const delay = s.match(/(?:首次?|第一个)\s*(?:上升沿|rising edge)\s*(?:在|at|=)\s*(?:n\s*=\s*)?(\d+)/i);
    return { clock: { id: 'CLK', kind: 'clock', period, high: width ? +width[1] : period / 2, delay: delay ? +delay[1] : 1 }, unused: s.replace(m[0], '').replace(width?.[0] ?? '', '').replace(delay?.[0] ?? '', '') };
}
export function flopBuild(text, zh) {
    const z = pair(zh);
    const type = /JK/i.test(text) ? 'JK' : /(?:^|[^a-z])T\s*(?:型?触发器|[- ]*FF|[- ]*flip)/i.test(text) ? 'T' : 'D';
    if (/置位|复位|异步|使能|reset|preset|enable|setup|hold time|建立时间|保持时间/i.test(text))
        invalid('需要指定复位、使能或建立保持时间模型，此处只演示理想采样 / only ideal sampling is modeled');
    const initial = text.match(/(?:Q\s*(?:\(\s*0\s*\)|0|初始(?:值)?|起始值|初值|(?=[=:]))|(?:初始(?:输出|值)?|初值|初态)\s*Q?|initial(?:ly)?\s*Q?)\s*(?:=|为|是|:)?\s*([01])(?!\d)/i);
    const parsed = parseClock(text.replace(initial?.[0] ?? '', ''));
    const { tracks, unused } = readBits(parsed.unused);
    rejectNumbers(unused);
    const edge = /下降沿|负沿|falling|negative[- ]edge/i.test(text) ? 'fall' : 'rise';
    const example = !tracks.length && !parsed.clock;
    if (example) {
        tracks.push({ id: 'CLK', kind: 'bits', bits: '0011001100110' });
        for (const [i, id] of [...type].entries())
            tracks.push({ id, kind: 'bits', bits: i ? '0001111110000' : '0111100111111' });
    }
    const find = (pattern) => tracks.find(p => pattern.test(p.id));
    const clk = parsed.clock ?? find(/^(?:C|CK|CP|CLK|clock)$/i);
    const data = [...type].map(x => find(new RegExp(`^${x}$`, 'i')));
    if (!clk || data.some(p => !p) || tracks.length !== type.length + Number(!parsed.clock))
        invalid(z(`请把 ${type} 和 CLK 分别写成同一时间轴的位序列。`, `Specify ${type} and CLK streams on one shared time base.`));
    const n = sameWindow(tracks);
    const bits = clk.kind === 'bits' ? String(clk.bits) : undefined;
    const events = Array.from({ length: n }, (_, i) => i).filter(i => i > 0 && (bits ?
        bits[i - 1] === (edge === 'rise' ? '0' : '1') && bits[i] === (edge === 'rise' ? '1' : '0') :
        i >= Number(clk.delay) && (i - Number(clk.delay)) % Number(clk.period) === (edge === 'rise' ? 0 : Number(clk.high))));
    const parts = [axis(n), ...tracks];
    if (parsed.clock)
        parts.push(clk);
    let input = data[0].id;
    if (type === 'T') {
        parts.push({ id: 'D', kind: 'xor', inputs: ['Q', input] });
        input = 'D';
    }
    else if (type === 'JK') {
        parts.push({ id: 'nQ', kind: 'not', input: 'Q' }, { id: 'nK', kind: 'not', input: data[1].id }, { id: 'set', kind: 'and', inputs: [input, 'nQ'] }, { id: 'keep', kind: 'and', inputs: ['nK', 'Q'] }, { id: 'D', kind: 'or', inputs: ['set', 'keep'] });
        input = 'D';
    }
    parts.push({ id: 'Q', kind: 'dff', input, clock: clk.id, edge, initial: initial ? +initial[1] : example ? 0 : 'X' });
    const word = edge === 'rise' ? z('上升沿', 'rising edges') : z('下降沿', 'falling edges');
    const at = events[0] ?? n - 1;
    return {
        title: z(`${type} 触发器 · ${word}`, `${type} flip-flop · ${word}`), parts, target: 'Q', example,
        intro: z(`从 n = 0 的初态开始，沿 ${clk.id} 找${word}。只有这些时刻会重新取样。`, `Start at n = 0. Only ${word} of ${clk.id} sample the input.`),
        guide: z('把竖线移到下一个采样沿之前，比较输入和 Q。', 'Compare the input and Q just before the next sampling edge.'),
        at, then: events[1] ?? n - 1, guess: true,
    };
}
export function dutyPair(duty) {
    if (duty < 0 || duty > 100)
        invalid('占空比范围 0–100% / duty cycle');
    if (duty === 0 || duty === 100)
        return { period: 20, high: duty / 5 };
    for (let p = 10; p <= 160; p++) {
        const h = duty * p / 100;
        if (Math.abs(h - Math.round(h)) < 1e-12 && h >= 1 && h < p)
            return { period: p, high: Math.round(h) };
    }
    return invalid('这个占空比需要更细的时间格，不能四舍五入 / duty requires finer time resolution');
}
export function pwmBuild(text, zh) {
    const z = pair(zh);
    const freq = pickOnly(unitValues(text, unitHz), 'PWM 频率');
    const period = pickOnly(unitValues(text, unitTime), 'PWM 周期');
    const duties = Array.from(text.matchAll(new RegExp(`(${numeric})\\s*%`, 'g')), m => +m[1]);
    const given = pickOnly(duties, '占空比'), square = /方波|square wave/i.test(text);
    const duty = given ?? (square ? 50 : undefined);
    rejectNumbers(text.replace(new RegExp(`${numeric}\\s*(?:%|${unitTime}|${unitHz})`, 'g'), ''));
    const example = given === undefined && freq === undefined && period === undefined;
    if (!example && duty === undefined || /死区|互补|中心对齐|计数|分频|捕获|compare register|dead time|center[- ]aligned/i.test(text))
        invalid('请明确 PWM 占空比。这里演示边沿对齐，不推断定时器寄存器 / specify edge-aligned duty');
    if (period !== undefined && freq !== undefined && Math.abs(period * freq - 1) > 1e-10)
        invalid('周期和频率不相符 / inconsistent period and frequency');
    const cycle = period !== undefined ? positive(period, 'T') : freq !== undefined ? 1 / positive(freq, 'f') : example ? .001 : undefined;
    const { period: p, high: h } = dutyPair(duty ?? 30);
    const output = h === 0 || h === p ? { id: 'PWM', kind: 'step', value: h === 0 ? 0 : 1 } : { id: 'PWM', kind: 'clock', period: p, high: h };
    return {
        title: square ? z('方波 Square wave', 'Square wave') : z('脉宽调制 PWM', 'Pulse-width modulation'), parts: [axis(3 * p, cycle === undefined ? undefined : cycle / p), output], target: 'PWM', example,
        intro: z(`同一个周期分成 ${p} 格，其中 ${h} 格为高，余下的为低。`, `Split a period into ${p} ticks. ${h} are high and the rest are low.`),
        guide: h === 0 || h === p ? z('高电平占比到达边界后，输出保持不变。', 'At the duty limit, the output remains constant.') : z('比较相邻两次上升沿的间隔，和一次高电平的宽度。', 'Compare the period between rising edges with the width of one high pulse.'),
        at: h, then: p * 2,
    };
}
export const pulseRe = /矩形脉冲|单脉冲|正脉冲|负脉冲|rectangular pulse|single pulse/i;
export function pulseBuild(text, zh) {
    const z = pair(zh);
    let rest = text;
    const start = new RegExp(`(?:从|起点|起始|开始|starts? at|delay)\\s*(?:于|在|=|为)?\\s*(?:n=|第)?(${numeric})\\s*(${unitTime}|格|拍|ticks?)?`, 'i');
    const width = new RegExp(`(?:宽度?|脉宽|持续|width|lasts?)\\s*(?:=|为|是|of)?\\s*(${numeric})\\s*(${unitTime}|格|拍|ticks?)?`, 'i');
    const a = rest.match(start);
    if (a)
        rest = rest.replace(a[0], '');
    const b = rest.match(width);
    if (b)
        rest = rest.replace(b[0], '');
    rejectNumbers(rest);
    const example = !a && !b;
    if (!example && !b)
        invalid('请给脉冲宽度 / pulse width required');
    const timed = (v) => v !== undefined && !/格|拍|tick/i.test(v);
    if (a && timed(a[2]) !== timed(b?.[2]))
        invalid('起点和脉宽必须同用秒或格数 / use seconds or ticks consistently');
    const begin = a ? (Number(a[1]) - (a[0].includes('第') ? 1 : 0)) * scale(a[2]) : example ? 3 : 0;
    const span = b ? positive(Number(b[1]) * scale(b[2]), '脉宽') : 5;
    if (begin < 0)
        invalid('从 t = 0 开始观察 / negative start');
    let i = begin, length = span, dt;
    if (timed(b?.[2])) {
        for (let j = 6; j <= 256; j++) {
            const n = begin * j / span;
            if (Math.abs(n - Math.round(n)) <= 1e-10) {
                i = Math.round(n);
                length = j;
                dt = span / j;
                break;
            }
        }
        if (dt === undefined)
            invalid('脉冲需要更细的时间分辨率 / pulse needs finer time resolution');
    }
    return {
        title: z('矩形脉冲 Pulse', 'Rectangular pulse'), target: 'P', example,
        parts: [axis(i + length + Math.max(2, Math.ceil(length / 2)), dt),
            { id: 'P', kind: 'pulse', start: i, width: length, invert: /负脉冲|negative/i.test(text) }],
        at: i, then: i + length,
        intro: z(`先对齐起点 n = ${i}。两个边沿之间有 ${length} 格。`, `Start at n = ${i}. The edges are ${length} ticks apart.`),
        guide: z('停在结束沿，这一格已经回到原来的电平。', 'At the trailing edge the signal returns to its idle level.'),
    };
}
//# sourceMappingURL=signal-digital.js.map