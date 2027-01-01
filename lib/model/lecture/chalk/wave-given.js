import { amount, clean, distance, equations, number, scalar, unitOf } from './wave-equation.js';
import { bad, factor, signed as turn, tau } from './wave-units.js';
const article = String.raw `\s*(?:=|:|是|为|取|设为|等于|各为|均为|均是|都为|都是|都改成|都改为|分别是|分别为?|同为|各|均|调到|换成|改成|改为|变为|变成|改到|变到|调成|设成|移到|挪到|放到|放在|移动到|变成了|设|到|to|of|is|are)?\s*`;
const index = String.raw `(?:\s*(\d{1,2})(?=\s*(?:=|:|为|改|变|调|换|设)))?`;
const freqUnit = String.raw `(?:[mkKMG]?Hz|(?:千|兆)?赫兹|赫)(?![a-z])`;
const timeUnit = String.raw `(?:[mμun]?s|(?:微|毫|纳)?秒)(?![a-z])`;
const speedUnit = String.raw `${distance}\s*(?:/\s*s|/\s*秒|每秒|\*\s*s\^?-1)(?![a-z])`;
function seconds(v, u) {
    return amount(v) * (/^(?:m|毫)/.test(u) ? 1e-3 : /^(?:μ|u|微)/.test(u) ? 1e-6 : /^(?:n|纳)/.test(u) ? 1e-9 : 1);
}
function hertz(n, u) {
    return amount(n) * (/^(?:k|K|千)/.test(u) ? 1e3 : /^(?:M|兆)/.test(u) ? 1e6 : /^G/.test(u) ? 1e9 : /^m/.test(u) ? 1e-3 : 1);
}
function degrees(n, u) {
    return amount(n) * (/π/.test(n) || /rad|弧度/i.test(u ?? '') ? 360 / tau : 1);
}
const signed = String.raw `[+-]?\s*${scalar}`;
const left = String.raw `(?:向左|左行|往左|自右向左|沿(?:着)?\s*(?:-x|x\s*轴?负(?:向|方向)?)|向\s*x\s*轴?负方向|left(?:ward|wards|.moving|.going)?\b|toward(?:s)?\s*-x)`;
const right = String.raw `(?:向右|右行|往右|自左向右|沿(?:着)?\s*(?:\+x|x\s*轴?正(?:向|方向)?)|向\s*x\s*轴?正方向|right(?:ward|wards|.moving|.going)?\b|toward(?:s)?\s*\+x)`;
export const standingCue = /驻波|波节|波腹|standing waves?|stationary waves?|\bantinodes?\b/i;
export const beatCue = /拍频|拍音|拍的产生|声波的拍|忽大忽小|忽强忽弱|拍的周期|拍现象|差频|形成拍|有拍|产生拍|几次拍|拍数|音叉.{0,10}拍|\bbeats?\b/i;
export const interferenceCue = /相长干涉|相消干涉|两(?:个|列|路|束|组|支)?(?:反向|同向|同频|相向|等幅|简谐|余弦|正弦|相同)*波|波[的形]?(?:叠加|干涉)|(?:波源|行波|振动).{0,12}(?:相加|叠加|干涉)|叠加|干涉|superpos|interferen|two (?:sine |harmonic |sinusoidal )?waves/i;
function pairUnits(s) {
    // Only expand an adjacent numerical list carrying one common unit, e.g. 440、443 Hz.
    const rx = new RegExp(String.raw `(?<![\da-z.])(${number})\s*(,|和|与|及|、|and|&)\s*(${number})\s*(${freqUnit}|${speedUnit}|${distance}|°|度)`, 'ig');
    return s.replace(rx, (_m, a, _delim, b, u) => a + u + ', ' + b + u);
}
export function given(raw) {
    const text = clean(raw);
    if (text.length > 1400)
        bad('请分别给出波源、测点和时刻 / describe the sources and probe separately');
    if (/\bx\s*(?:以|单位(?:为|是)?|in)\s*(?:[cmun]m|[毫厘微]米)|\bt\s*(?:以|单位(?:为|是)?|in)\s*(?:[mμu]s|[毫微]秒)/i.test(text))
        bad('行波式中的 x、t 请分别换成米和秒 / use metres and seconds inside the phase');
    const eq = equations(text);
    let s = pairUnits(eq.rest).replace(/(振幅|幅度|波长)(.{0,18}?)(另(?:一列|一束|一路|一个|一波)?)(?=(?:是|为|=)?\s*[.\d])/g, '$1$2$3$1');
    const lengthPair = new RegExp(String.raw `(振幅|幅度|波长|amplitudes?|wavelengths?)${article}(${signed}\s*${distance})\s*(?:,|和|与|及|and)\s*(${signed}\s*${distance})(?!\s*[/每])`, 'ig');
    s = s.replace(lengthPair, (_m, label, a, b) => label + ' ' + a + ', ' + label + ' ' + b)
        .replace(/(?<![a-z])x\s*=\s*0(?![.\d])\s*(?:m|米)?(?:处|点)?\s*的?\s*(?=相差|初相)/gi, '原点');
    const g = { items: [], parts: eq.parts, unit: eq.unit, names: [], count: 0, rest: '', forms: [], directions: [],
        opposed: /反向|相反方向|方向相反|相向|背向|opposite directions?|counter.?propagating/i.test(s),
        same: /同向|同一方向|方向相同|same direction|co.?propagating/i.test(s),
        standing: standingCue.test(text), beats: beatCue.test(text), interference: interferenceCue.test(text) };
    function value(key, v, rawIndex, unit) {
        const i = rawIndex ? +rawIndex : undefined;
        if (i !== undefined && (i < 1 || i > 12))
            bad('波源编号用 1–12 / source index 1–12');
        g.items.push({ key, value: v, index: i, unit });
    }
    function point(v, name) {
        if (g.x !== undefined)
            bad('请把多个测点分别命名为 probe / name multiple probe objects');
        g.x = v;
        if (name)
            g.probe = name;
    }
    const startCondition = s.match(/(?:t\s*=\s*0(?![\d.])\s*(?:s|秒)?(?:时)?[, ]*|初始时|开始时)(?:x\s*=\s*0(?![\d.])\s*(?:m|米)?(?:处)?|原点)(?:的)?(?:质点)?(?:初始|开始时|恰好)?(?:在|位于|处于|经过|通过|从)?(正最大位移|正向最大位移|负最大位移|负向最大位移|最高点|最低点|(?:位移为?0[，,]?(?:且)?(?:速度|运动)?|平衡位置)向上|(?:位移为?0[，,]?(?:且)?(?:速度|运动)?|平衡位置)向下)/i);
    if (startCondition) {
        const what = startCondition[1];
        const phase = /^正|最高/.test(what) ? 90 : /^负|最低/.test(what) ? -90 : /向上/.test(what) ? 0 : 180;
        value('phase', phase - (/余弦|cosine/i.test(text) ? 90 : 0));
        s = s.replace(startCondition[0], ' ');
    }
    if (!startCondition && /(?:t\s*=\s*0(?![\d.])\s*(?:s|秒)?(?:时)?[, ]*|初始时|开始时)(?:x\s*=\s*0(?![\d.])\s*(?:m|米)?(?:处)?|原点)(?:的)?(?:质点)?(?:位移为?0|在平衡位置)/i.test(s) &&
        !/初相|φ|向上|向下/.test(s))
        bad('原点从零位出发时，先向上还是先向下？请给出方向或初相 / give the initial direction at the zero crossing');
    const named = s.match(/(?<![a-z])([A-Z])(?:点)?\s*(?:位于|在)\s*x\s*=/);
    if (named)
        g.probe = named[1];
    s = s.replace(new RegExp(String.raw `(?:测点|观察点|质点|绳结|探头|probe|point)\s*([a-z][a-z0-9]{0,5})?\s*(?:在|位于|at|to|放在|移到)?\s*(?:x\s*)?${article}(${signed})\s*(${distance})(?!\s*[/每])`, 'ig'), (_m, name, v, u) => { point(amount(v) * factor(unitOf(u)), /^(?:x|at|to|in|is)$/i.test(name ?? '') ? undefined : name); return ' '; });
    s = s.replace(new RegExp(String.raw `(?<![a-z])(?:x|位置|距离原点|坐标)${article}(${signed})\s*(${distance})(?!\s*[/每])`, 'ig'), (_m, v, u) => { point(amount(v) * factor(unitOf(u))); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:时刻|时间|(?<![a-zA-Z])t|time|at|在)${article}(${signed})\s*(${timeUnit})`, 'g'), (_m, v, u) => { if (g.t !== undefined)
        bad('一次指定一个时刻 / specify a single time'); g.t = seconds(v, u); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:过|经过|等待|after)?\s*(${signed})\s*(${timeUnit})(?=\s*(?:后|时|到哪|later))`, 'ig'), (_m, v, u) => { if (g.t !== undefined)
        bad('一次指定一个时刻 / specify a single time'); g.t = seconds(v, u); return ' '; });
    s = s.replace(/(?<![a-z])([xt])\s*=\s*0(?![.\da-z])/g, (_m, key) => {
        if (key === 'x')
            point(0);
        else {
            if (g.t !== undefined)
                bad('一次指定一个时刻 / specify a single time');
            g.t = 0;
        }
        return ' ';
    });
    s = s.replace(new RegExp(String.raw `(?:初?相位?差|相差|phase (?:difference|gap)|Δφ)${article}(${signed})\s*(°|度|弧度|deg(?:rees?)?|rad(?:ians?)?)?`, 'ig'), (_m, v, u) => { if (g.gap !== undefined)
        bad('请给出每列波的初相 / assign phases separately'); g.gap = degrees(v, u); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:初相(?:位|角)?|相位|φ|initial phase|phase)${index}${article}(${signed})\s*(°|度|弧度|deg(?:rees?)?|rad(?:ians?)?)?`, 'ig'), (_m, i, v, u) => { value('phase', degrees(v, u), i); return ' '; });
    s = s.replace(new RegExp(String.raw `(${signed})\s*(°|度|弧度|deg(?:rees?)?|rad(?:ians?)?)(?![a-z]|\s*\/)`, 'ig'), (_m, v, u) => { value('phase', degrees(v, u)); return ' '; });
    function gap(v) {
        if (g.gap !== undefined && Math.abs(turn((g.gap - v) / 360)) > 1e-10)
            bad('给出的相位差互相矛盾 / contradictory phase differences');
        g.gap = v;
    }
    if (/反相|初?相位相反|相位相差半(?:周|圈)|out of phase by half/i.test(s))
        gap(180);
    if (/同相|相位相同|in phase\b/i.test(s) && !/不同相|不再同相|not in phase/i.test(s))
        gap(0);
    s = s.replace(new RegExp(String.raw `(?:角频率|ω|omega|angular frequency)${index}${article}(${signed})\s*(?:rad\s*\/\s*s|弧度每秒)?`, 'ig'), (_m, i, v) => { value('hz', amount(v) / tau, i); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:(?<![a-z])(?:f|频率|频数|frequency)${index}${article})?(${signed})\s*(${freqUnit})`, 'ig'), (_m, i, v, u) => { value('hz', hertz(v, u), i); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:周期|period|(?<![a-zA-Z])T)${index}${article}(${signed})\s*(${timeUnit})`, 'g'), (_m, i, v, u) => { value('hz', 1 / seconds(v, u), i); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:(?<![a-z])(?:v|c|传播速度|速度|波速|speed)${index}${article})?(${signed})\s*(${speedUnit})`, 'ig'), (_m, i, v, u) => { value('speed', amount(v) * factor(unitOf(u)), i); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:波数|波矢|(?<![a-z])k|wavenumber)${index}${article}(${signed})\s*(?:rad\s*\/\s*m)?`, 'ig'), (_m, i, v) => { value('wavelength', tau / amount(v), i); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:波长|λ|wavelengths?|lambda)${index}${article}(${signed})\s*(${distance})`, 'ig'), (_m, i, v, u) => { value('wavelength', amount(v) * factor(unitOf(u)), i); return ' '; });
    s = s.replace(new RegExp(String.raw `(?:振幅|幅度|amplitudes?|(?<![a-z])a)${index}${article}(${signed})\s*(${distance})?(?![\d.a-z])`, 'ig'), (_m, i, v, u) => { const k = u ? unitOf(u) : 'relative'; value('amplitude', amount(v) * factor(k), i, k); return ' '; });
    s = s.replace(new RegExp(String.raw `(${signed})\s*(${distance})\s*(?:的)?\s*(振幅|幅度|波长|处|位置|wavelength|amplitude)`, 'ig'), (_m, v, u, what) => {
        const k = unitOf(u), a = amount(v) * factor(k);
        if (/波长|wavelength/i.test(what))
            value('wavelength', a);
        else if (/处|位置/.test(what))
            point(a);
        else
            value('amplitude', a, undefined, k);
        return ' ';
    });
    // The second length of an adjoining pair inherits its explicit quantity.
    const extraLength = new RegExp(String.raw `(${signed})\s*(${distance})`, 'ig');
    const lengths = g.items.filter(it => it.key === 'wavelength' || it.key === 'amplitude');
    if (lengths.length && lengths.every(it => it.key === lengths[0].key) && /分别|各为|,\s*\d| and \d|和\s*\d|与\s*\d|amplitudes|wavelengths/i.test(s))
        s = s.replace(extraLength, (_m, v, u) => { const k = unitOf(u); value(lengths[0].key, amount(v) * factor(k), undefined, k); return ' '; });
    const dir = new RegExp(`(${left})|(${right})`, 'ig');
    s = s.replace(dir, (_m, l) => { g.directions.push(l ? 'left' : 'right'); return ' '; });
    for (const m of s.matchAll(/正弦|余弦|sine waves?|cosine waves?|(?<![a-z])(?:sin|cos)\b/ig))
        g.forms.push(/余弦|cos/i.test(m[0]) ? 'cos' : 'sin');
    const labels = [...s.matchAll(/(?:波源|声源|波|[Ss]ource|[Ww]ave)\s*([A-Z][0-9]{0,2}|[甲乙丙丁])(?=$|[\s:、，,。;振频向初波相的发从在沿以])/g)];
    for (const l of labels)
        if (!g.names.includes(l[1]))
            g.names.push(l[1]);
    const paired = s.match(/(?:^|[\s,;])([甲乙丙丁])(?:和|与|,)?([甲乙丙丁])(?:两|2)\s*(?:列|个|支|路)/);
    if (!g.names.length && paired)
        g.names.push(paired[1], paired[2]);
    if (/(?:两|二|2)\s*(?:列|个|支|路|束)|\btwo\b/i.test(s))
        g.count = 2;
    if (/(?:三|3)\s*(?:列|个|路|束)|\bthree\b/i.test(s))
        g.count = 3;
    s = s.replace(/(?:第)?(?:[一二两三四五六七八九十]|[1-9]|1[0-2])\s*(?:列|个|支|路|束)|(?:波源|波|source|wave)\s*(?:[A-Z]?\d{1,2})(?!\d)/g, ' ');
    g.rest = s.replaceAll('−', '-');
    return g;
}
export function rejectExtra(g) {
    if (/\d|π|√|∠/.test(g.rest))
        bad('还没有分清其中的数，请标出振幅、频率、波长、测点与单位 / label the unmatched values and units');
}
//# sourceMappingURL=wave-given.js.map