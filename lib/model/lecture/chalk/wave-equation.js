import { bad, factor, finite, match, tau } from './wave-units.js';
export function clean(text) {
    return text.normalize('NFKC').replace(/[−–—]/g, '-').replace(/[，、]/g, ',').replace(/[。；]/g, ';')
        .replace(/\\(?:left|right|,|!|;|quad)\b/g, '').replace(/\\(?:cdot|times)|[×·]/g, '*')
        .replace(/\\(?:mu|micro)|µ/g, 'μ').replace(/\\(?:varphi|phi)|ϕ/g, 'φ')
        .replace(/\\lambda/g, 'λ').replace(/\\omega/g, 'ω').replace(/\\pi|(?<![a-z])pi(?![a-z])/gi, 'π')
        .replace(/\\(?:sin|cos)/g, str => str.slice(1)).replace(/\[|【/g, '(').replace(/\]|】/g, ')')
        .replace(/\\frac\{([-+.\dπ]+)\}\{(\d+)\}/g, '$1/$2').replace(/[ \t]+/g, ' ')
        .replaceAll('$', '').replaceAll('_', '').trim();
}
export const number = String.raw `(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
export const scalar = String.raw `(?:${number}\s*\*?\s*π|π|${number})(?:\s*\/\s*${number})?`;
export const distance = String.raw `(?:[μuncm]?m\b|[μuncm]?m(?![a-z])|(?:厘|毫|微|纳)?米)`;
export function unitOf(raw) {
    const u = raw.toLowerCase();
    if (/cm|厘米/.test(u))
        return 'cm';
    if (/mm|毫米/.test(u))
        return 'mm';
    if (/[μu]m|微米/.test(u))
        return 'μm';
    if (/nm|纳米/.test(u))
        return 'nm';
    return 'm';
}
export function amount(raw) {
    const s = raw.replace(/[\s*]/g, '');
    if (!s || s === '+' || s === '-')
        return s === '-' ? -1 : 1;
    const [a, b] = s.split('/');
    const p = a?.endsWith('π');
    const term = p ? a.slice(0, -1) : a;
    const v = (!term || term === '+' ? 1 : term === '-' ? -1 : +term) * (p ? Math.PI : 1) / (b === undefined ? 1 : +b);
    if (!finite(v) || s.split('/').length > 2)
        bad('请用有限的数或 π 的倍数 / expected a numerical coefficient');
    return v;
}
function angle(raw) {
    const degrees = /度|°|deg/i.test(raw);
    const n = amount(raw.replace(/°|度|deg(?:rees?)?|rad(?:ians?)?/ig, ''));
    return n * (degrees ? Math.PI / 180 : 1);
}
/** A closed numerical grammar for a linear argument such as 2π(t/3−x/2)+π/4.
 * No arbitrary expressions or functions are accepted. */
function expression(raw) {
    let s = raw.replace(/[\s*]/g, '').replaceAll('X', 'x');
    const error = '相位只支持 t、x 的一次式和常数 / the phase must be linear in x and t';
    let outer = 1, offset = 0;
    const grouped = s.match(/^([^()]*)\(([^()]+)\)([+-][^()]*)?$/);
    if (grouped) {
        outer = amount(grouped[1]);
        if (grouped[3])
            offset = angle(grouped[3]);
        s = grouped[2];
    }
    if (!s || /[()]|[+-][+-]|[+-]$/.test(s))
        bad(error);
    const termPattern = new RegExp(String.raw `^(?:${scalar})?(?:[xt])?(?:\/${number})?$`);
    const terms = s.replace(/([eE])([+-])(\d)/g, (_a, _b, c, d) => 'e' + (c === '-' ? '~' : '') + d).match(/[+-]?[^+-]+/g);
    let t = 0, x = 0, c = 0;
    for (const word of terms ?? []) {
        const value = word.replaceAll('~', '-');
        const variable = value.match(/[xt]/);
        if (!variable) {
            if (!new RegExp(String.raw `^[+-]?${scalar}(?:°|度|deg|rad)?$`).test(value))
                bad(error);
            c += angle(value);
            continue;
        }
        const part = value.replace(/^[+-]/, '');
        if (!termPattern.test(part))
            bad(error);
        const [v, div] = value.split(variable[0]);
        const scale = div ? (div.startsWith('/') ? +div.slice(1) : NaN) : 1;
        const k = amount(v) / scale;
        if (!finite(k))
            bad(error);
        if (variable[0] === 'x')
            x += k;
        else
            t += k;
    }
    if (!outer || !t)
        bad('行波表达式需要非零时间频率 / a propagating wave needs nonzero frequency');
    return { omega: outer * t, k: outer * x, phase: outer * c + offset };
}
export function equations(text) {
    const rows = [];
    const pattern = new RegExp(String.raw `(?:(?<![a-z0-9])([yu]\d{0,3})\s*(?:\(\s*[xt](?:\s*,\s*[xt])?\s*\))?\s*(?:=|:|为)\s*)?([+-]?)\s*(?:(${number}(?:\s*\/\s*${number})?)\s*(${distance})?\s*\*?\s*)?(sin|cos)\s*\(\s*((?:[^()]|\([^()]*\))+)\)\s*(${distance})?`, 'gi');
    const rest = text.replace(pattern, (_m, name, sign, size, u, shape, inside, v) => {
        if (rows.length >= 12)
            bad('最多 12 列简谐波 / up to 12 sinusoids');
        if (u && v && unitOf(u) !== unitOf(v))
            bad('同一振幅出现了不同单位 / inconsistent amplitude units');
        const unit = u || v ? unitOf((u ?? v)) : undefined;
        const wave = expression(inside);
        const reversed = wave.omega < 0;
        const orientation = reversed ? -1 : 1;
        const form = shape.toLowerCase();
        // sin(kx−ωt+φ) = sin(ωt−kx−φ+π). Cosine is even.
        const phase = orientation * wave.phase * 360 / tau + (reversed && form === 'sin' ? 180 : 0) + (sign === '-' ? 180 : 0);
        const part = { id: name ?? '', kind: 'wave', amplitude: amount(size ?? '1'), form, hz: Math.abs(wave.omega) / tau, phase };
        if (wave.k) {
            part.wavelength = tau / Math.abs(wave.k);
            part.direction = orientation * wave.k < 0 ? 'right' : 'left';
        }
        rows.push({ part, unit });
        return ' ⟨wave⟩ ';
    });
    if (/(?:sin|cos)\s*\(/i.test(rest))
        bad('请把每列波写成一个带数值的正弦或余弦项 / supply each sinusoid separately');
    if (!rows.length)
        return { rest, parts: [], unit: undefined };
    if (/⟨wave⟩\s*[*\/]|[*\/]\s*⟨wave⟩|[a-zA-Z]\s*⟨wave⟩\s*(?:[+-]|$)/.test(rest.replace(/(?:and|wave|is|plus)\s*⟨wave⟩/gi, '⟨wave⟩')))
        bad('仅支持行波求和，不直接解析乘积调制 / use a linear sum of traveling waves');
    const units = [...new Set(rows.flatMap(row => row.unit ? [row.unit] : []))];
    const local = rows.every(row => row.part.wavelength === undefined);
    if (!local && rows.some(row => row.part.wavelength === undefined))
        bad('不能把没有空间项的测点信号当作行波 / all traveling terms need an x coefficient');
    if (units.length > 1 && rows.some(row => row.unit === undefined))
        bad('请标出各振幅的单位 / give the unit of each amplitude');
    if (units.length === 1 && rows.length > 1 && rows.some(row => !row.unit) && rows.at(-1)?.unit === undefined)
        bad('请标出最后一列波的单位 / missing amplitude unit');
    const si = /国际单位|\bSI\b|(?:[xy]\s*[,和与]?\s*)?y\s*(?:以|单位为|in)\s*(?:m\b|米)/i.test(rest);
    const unitRest = rest.match(new RegExp(String.raw `(?:^|[^\wa-z])(?:y|位移|振幅|displacement)\s*(?:以|的?单位(?:是|为)?|in)\s*(${distance})`, 'i'))?.[1];
    if (unitRest && units.some(k => k !== unitOf(unitRest)))
        bad('振幅与 y 轴单位矛盾 / inconsistent vertical unit');
    const base = units[0] ?? (unitRest ? unitOf(unitRest) : si ? 'm' : 'relative');
    const parts = rows.map(({ part, unit }, i) => ({ ...part, id: part.id || 'S' + (i + 1), amplitude: +part.amplitude * factor(unit ?? base) }));
    return { parts, unit: base, rest: rest.replaceAll('⟨wave⟩', ' ') };
}
export function equalInput(a, b) { return match(a, b, 1e-10); }
//# sourceMappingURL=wave-equation.js.map