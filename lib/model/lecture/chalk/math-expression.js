/**
 * One small expression tree drives the curve, its labels and numerical probes.
 * Inputs are numbers, named scalar parameters, x and the functions below. No TeX
 * commands from the author pass through to the typesetter.
 */
import { readable } from './readable.js';
import * as polynomial from './math-polynomial.js';
const functions = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10,
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
};
export const mathText = (s) => s.normalize('NFC').replaceAll('（', '(').replaceAll('）', ')')
    .replace(/[０-９Ａ-Ｚａ-ｚ＋－＊／．＾]/g, c => c.normalize('NFKC')).replace(/[⁄∕]/g, '/')
    .replace(/[−–—﹣]/g, '-').replace(/[×·⋅]/g, '*').replaceAll('÷', '/').replaceAll('＝', '=')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, s => '^' + s.normalize('NFKC').replace('−', '-'))
    .replace(/([xX)])\s*的?\s*(平方|立方|[一二三四五六七八九十\d]+\s*次(?:方|幂)?)/g, (_, base, e) => {
    const word = e.replace(/次.*$/, '').trim();
    const i = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'].indexOf(word);
    return base + '^' + (e === '平方' ? 2 : e === '立方' ? 3 : i < 0 ? word : i);
})
    .replaceAll('π', 'pi').replaceAll('√', 'sqrt')
    .replaceAll('，', ',').replaceAll('；', ';')
    .replaceAll('［', '[').replaceAll('］', ']').replaceAll('：', ':')
    .replace(/\\int(?=\s*[_({\d])/g, '∫').replace(/\\mathrm\{d\}\s*x/g, 'dx')
    .replace(/\\(?:left|right)\b/g, '').replace(/\\(?:cdot|times)\b/g, '*')
    .replace(/\\(sin|cos|tan|pi|sqrt|ln|log|exp)\b/g, '$1').replace(/\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}/g, '(($1)/($2))')
    .replace(/\{\s*([^\{\}]+)\}/g, '($1)').replace(/\|([^|]+)\|/g, 'abs($1)');
export function numberStr(n, digits) {
    if (!Number.isFinite(n))
        return '—';
    return (digits ? Number(n.toPrecision(digits)) : readable(n)).toString().replace(/-/g, '−');
}
export const texNum = (n) => numberStr(n).replaceAll('−', '-').replace(/e\+?(-?\d+)$/, '\\times 10^{$1}');
export function field(n, name, limit = 1e8) {
    if (typeof n !== 'number' || !Number.isFinite(n) || Math.abs(n) > limit)
        throw Error(name + ' needs a finite number (|value| ≤ ' + limit + ')');
    return n;
}
const constant = (v, tex) => ({ fn: () => v, tex, poly: [v, 0, 0], coefficients: polynomial.scalar(v) });
export const polySum = (a, b, sign = -1) => a && b ? [a[0] + sign * b[0], a[1] + sign * b[1], a[2] + sign * b[2]] : undefined;
function polyProduct(a, b) {
    if (!a || !b || a[2] * b[2] || a[2] * b[1] || b[2] * a[1])
        return;
    return [a[0] * b[0], a[0] * b[1] + a[1] * b[0], a[2] * b[0] + a[1] * b[1] + a[0] * b[2]];
}
const isConstant = (n) => !!n && n[1] === 0 && n[2] === 0;
export function formula(source, vars = new Map()) {
    if (!source || source.length > 160)
        throw Error('Use an expression with 1–160 characters');
    const raw = mathText(source).toLowerCase().replace(/^\s*(?:y|[a-z]\s*\(\s*x\s*\))\s*=\s*/, '');
    const tokens = [];
    const scanner = /\s+|\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|asin|acos|atan|sin|cos|tan|sqrt|abs|exp|ln|log|pi|[a-z]|\*\*|[()+\-*^/]/y;
    let pos = 0;
    while (pos < raw.length) {
        scanner.lastIndex = pos;
        const token = scanner.exec(raw)?.[0];
        if (!token)
            throw Error('Unsupported math symbol at ' + raw.slice(pos, pos + 8));
        pos += token.length;
        if (!token.trim())
            continue;
        if (tokens.length > 96)
            throw Error('Split the formula into shorter expressions');
        tokens.push(token === '**' ? '^' : token);
    }
    const cuts = [], params = new Set();
    let at = 0;
    const take = (t) => tokens[at] === t && ++at > 0;
    const bracket = () => {
        const a = sum();
        if (!take(')'))
            throw Error('Missing closing parenthesis');
        return a;
    };
    function atom() {
        const t = tokens[at++];
        if (!t)
            throw Error('Missing operand');
        if (t === '(') {
            const a = bracket();
            return { ...a, tex: '\\left(' + a.tex + '\\right)' };
        }
        if (t === 'x')
            return { fn: x => x, tex: 'x', poly: [0, 1, 0], coefficients: polynomial.indeterminate };
        if (t === 'pi')
            return constant(Math.PI, '\\pi ');
        if (t === 'e')
            return constant(Math.E, 'e');
        if (/^[.\d]/.test(t))
            return constant(field(Number(t), 'constant', 1e12), t.replace(/e\+?(-?\d+)$/, '\\times 10^{$1}'));
        if (Object.hasOwn(functions, t)) {
            if (!take('('))
                throw Error('Use ' + t + '(x)');
            const a = bracket(), fn = functions[t];
            if (t === 'tan')
                cuts.push(x => Math.cos(a.fn(x)));
            return { fn: x => fn(a.fn(x)), tex: t === 'sqrt' ? '\\sqrt{' + a.tex + '}' : t === 'abs' ? '\\left|' + a.tex + '\\right|' :
                    (t.startsWith('a') ? '\\arc' + t.slice(1) : t === 'log' ? '\\log_{10}' : '\\' + t) + '\\left(' + a.tex + '\\right)' };
        }
        if (!/^[a-z]$/.test(t) || !vars.has(t))
            throw Error('Missing parameter or unsupported token: ' + t);
        params.add(t);
        return constant(field(vars.get(t), 'parameter ' + t), t);
    }
    function unary() {
        if (take('+'))
            return unary();
        if (take('-')) {
            const a = unary();
            return { fn: x => -a.fn(x), tex: '-' + a.tex, poly: polyProduct([-1, 0, 0], a.poly), coefficients: polynomial.product(polynomial.scalar(-1), a.coefficients) };
        }
        const a = atom();
        if (!take('^'))
            return a;
        const b = unary(), n = isConstant(b.poly) ? b.poly[0] : undefined;
        if (n !== undefined && n < 0)
            cuts.push(a.fn);
        return { fn: x => a.fn(x) ** b.fn(x), tex: '{' + a.tex + '}^{' + b.tex + '}',
            coefficients: polynomial.power(a.coefficients, b.coefficients),
            poly: n === 0 ? [1, 0, 0] : n === 1 ? a.poly : n === 2 ? polyProduct(a.poly, a.poly) : undefined };
    }
    function product() {
        let result = unary();
        while (at < tokens.length) {
            const prev = tokens[at - 1], a = result, divide = take('/');
            const explicit = divide || take('*');
            if (!explicit && !/^[a-z(]/.test(tokens[at]))
                break;
            const b = unary();
            if (divide) {
                cuts.push(b.fn);
                result = { fn: x => a.fn(x) / b.fn(x), tex: '\\frac{' + a.tex + '}{' + b.tex + '}', coefficients: polynomial.quotient(a.coefficients, b.coefficients),
                    poly: isConstant(b.poly) && b.poly[0] !== 0 ? polyProduct(a.poly, [1 / b.poly[0], 0, 0]) : undefined };
            }
            else {
                const space = explicit && (/[.\d]$/.test(prev) && /^[.\d]/.test(b.tex) || b.tex.startsWith('-')) ? '\\cdot ' : '\\,';
                result = { fn: x => a.fn(x) * b.fn(x), tex: a.tex + space + b.tex, poly: polyProduct(a.poly, b.poly), coefficients: polynomial.product(a.coefficients, b.coefficients) };
            }
        }
        return result;
    }
    function sum() {
        let result = product();
        while (at < tokens.length) {
            const a = result, plus = take('+');
            if (!plus && !take('-'))
                break;
            const b = product(), sign = plus ? 1 : -1;
            result = { fn: x => a.fn(x) + sign * b.fn(x), tex: a.tex + (plus ? '+' : '-') + b.tex, poly: polySum(a.poly, b.poly, sign), coefficients: polynomial.add(a.coefficients, b.coefficients, sign) };
        }
        return result;
    }
    const out = sum();
    if (at !== tokens.length)
        throw Error('Unexpected operand ' + tokens[at]);
    if (out.poly && out.poly.some(n => !Number.isFinite(n)))
        throw Error('Polynomial overflows');
    const p = out.coefficients;
    // Preserve the original expression's domain for every non-polynomial input.
    if (p && p.n.length > 2)
        out.fn = x => polynomial.stableValue(p, x);
    return { ...out, cuts, params: [...params] };
}
export const constants = (s) => {
    try {
        const a = formula(s);
        if (/\bx\b|x(?!p)/i.test(s.replaceAll('exp', '')))
            return;
        return field(a.fn(0), 'constant');
    }
    catch {
        return;
    }
};
//# sourceMappingURL=math-expression.js.map