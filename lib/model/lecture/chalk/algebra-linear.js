import { add, div, mul, neg, num, one, repr, sub, tidy, zero } from './algebra-q.js';
const scalar = (c) => ({ c, terms: new Map() });
const variable = (name) => ({ c: zero, terms: new Map([[name, one]]) });
function sum(a, b) {
    const terms = new Map(a.terms);
    for (const [k, v] of b.terms)
        terms.set(k, add(terms.get(k) ?? zero, v));
    return { c: add(a.c, b.c), terms };
}
function times(a, v) {
    return { c: mul(a.c, v), terms: new Map([...a.terms].map(([k, x]) => [k, mul(x, v)])) };
}
function product(a, b) {
    if (a.terms.size && b.terms.size)
        throw Error('未知量不能相乘 / only linear terms are supported');
    return a.terms.size ? times(a, b.c) : times(b, a.c);
}
function side(s) {
    const t = s.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z]\d{0,2}|\S/g) ?? [];
    if (!t.length || t.length > 128)
        throw Error('等号两边需要完整的线性式 / supply both sides of a short linear equation');
    let i = 0, depth = 0;
    const bad = () => { throw Error('线性式只用数、单字母未知量、括号和 + − × ÷ / malformed linear expression'); };
    function atom() {
        const v = t[i++];
        if (!v)
            return bad();
        if (v === '+' || v === '-') {
            const child = atom();
            return v === '-' ? times(child, neg(one)) : child;
        }
        if (v === '(') {
            if (++depth > 12)
                return bad();
            const item = expression();
            if (t[i++] !== ')')
                return bad();
            depth--;
            return item;
        }
        if (/^[a-zA-Z]\d{0,2}$/.test(v))
            return variable(v);
        if (/^[\d.]/.test(v))
            return scalar(num(v));
        return bad();
    }
    function term() {
        let a = atom();
        while (i < t.length) {
            const op = t[i];
            if (op === '*' || op === '/') {
                i++;
                const b = atom();
                if (op === '/' && b.terms.size)
                    throw Error('分母不能含未知量 / variables in denominators are not linear');
                a = op === '/' ? times(a, div(one, b.c)) : product(a, b);
            }
            else if ((op === '(' || /^[a-zA-Z]/.test(op)) && (/^[\d.]/.test(t[i - 1]) || t[i - 1] === ')')) {
                a = product(a, atom());
            }
            else
                break;
        }
        return a;
    }
    function expression() {
        let a = term();
        while (t[i] === '+' || t[i] === '-') {
            const sign = t[i++], b = term();
            a = sum(a, sign === '+' ? b : times(b, neg(one)));
        }
        return a;
    }
    const p = expression();
    if (i !== t.length)
        return bad();
    return p;
}
export function equation(raw) {
    if (/[⁰¹²³⁴⁵⁶⁷⁸⁹^]/.test(raw))
        throw Error('暂不处理未知量的幂 / powers are not supported');
    const both = tidy(raw).replace(/[{}]/g, t => t === '{' ? '(' : ')').split('=');
    if (both.length !== 2)
        throw Error('每行需要 1 个等号 / expected one equation per row');
    const l = side(both[0]), r = side(both[1]);
    return { a: sum(l, times(r, neg(one))).terms, b: sub(r.c, l.c), moved: !!l.c.n || r.terms.size > 0 };
}
export function varName(raw) {
    const s = tidy(raw).trim();
    if (!/^[a-zA-Z]\d{0,2}$/.test(s))
        throw Error('未知量用不同的单字母，可带数字下标 / use a letter and optional numeric subscript');
    return s;
}
export function variableOrder(rows) {
    const names = [...new Set(rows.flatMap(x => [...x.a.keys()]))];
    if (names.every(n => /^[xyz]$/.test(n)))
        return names.sort();
    if (names.every(n => /^x\d{1,2}$/.test(n)))
        return names.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    return names;
}
export function rowOf(e, names) {
    if ([...e.a.keys()].some(k => !names.includes(k)))
        throw Error('未知量不在列名中 / unknown not found in column labels');
    return [...names.map(k => e.a.get(k) ?? zero), e.b];
}
export function parseRow(s) {
    const bits = s.replace(/^\s*[\[(]\s*(.*)\s*[\])]\s*$/, '$1').trim().replace(/\s*\/\s*/g, '/');
    const parts = bits.split(/[,，、]/).flatMap(c => c.trim().split(/\s+/));
    if (!bits || parts.some(x => !x))
        throw Error('数组里不能少一项 / missing row entry');
    return parts.map(num);
}
/** Numeric arrays must stay homogeneous for the board schema. */
export function serial(row) { return row.map(repr); }
//# sourceMappingURL=algebra-linear.js.map