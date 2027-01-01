class Unknown extends Error {
}
const no = () => { throw new Unknown(); };
const GREEK = /^\\(alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|kappa|lambda|mu|nu|xi|rho|sigma|tau|chi|omega|Delta|Omega|Lambda)(?![a-zA-Z])/;
/** 后面跟着括号时多半是函数，不是乘。 */
const FUNCTIONS = new Set(['f', 'g', 'h', 'F', 'G', 'H', 'P', 'E', 'D', 'V', 'L', 'O', 'T', 'u', '\\Omega']);
const SUPER = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const tidy = (source) => source
    .replace(/\\(?:left|right|displaystyle|textstyle|big[lr]?|Big[lr]?|[,;:! ])/g, ' ').replace(/\\[dt]frac/g, '\\frac')
    .replace(/\\(?:times|cdot|ast)(?![a-zA-Z])|[×✕·∙]/g, '*').replace(/\\div(?![a-zA-Z])|÷/g, '/').replace(/[−–﹣－]/g, '-').replace(/＋/g, '+').replace(/（/g, '(').replace(/）/g, ')')
    .replace(/\\%|％/g, '%').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (all) => `^{${[...all].map((ch) => SUPER[ch]).join('')}}`)
    .replace(/√/g, '\\sqrt ').replace(/\\pi(?![a-zA-Z])|π/g, ' π ').replace(/\{,\}/g, ',').replace(/(?<![\d.])\d{1,3}(?:,\d{3})+(?![\d,])/g, (all) => all.replace(/,/g, ''));
/** 微积分和三角要用的函数。平时不认：`f = \\sin x` 里的 = 多半是在下定义。 */
const CALLS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, exp: Math.exp, arctan: Math.atan, arcsin: Math.asin, arccos: Math.acos, sec: (x) => 1 / Math.cos(x), csc: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x) };
const DEGREES = /(\d+(?:\.\d+)?)\s*(?:\^\s*(?:\{\s*\\circ\s*\}|\\circ(?![a-zA-Z]))|°)/g;
function tokensOf(source, calls = false) {
    const out = [];
    let rest = tidy(calls ? source.replace(DEGREES, '($1*π/180)') : source).trim();
    const take = (length) => { rest = rest.slice(length); };
    /** 下标、帽子和横线都是名字的一部分。 */
    const subscript = () => { const found = /^\s*_\s*(\{[^{}]*\}|[A-Za-z0-9])/.exec(rest); if (!found)
        return ''; take(found[0].length); return `_${found[1].replace(/[{}\s]/g, '')}`; };
    while ((rest = rest.trimStart()) !== '') {
        const number = /^(?:\d+(?:\.\d+)?|\.\d+)/.exec(rest);
        const greek = GREEK.exec(rest);
        const worn = /^\\(?:bar|hat|tilde|overline|widehat)\s*(?:\{\s*(\\?[A-Za-z]+(?:_\{?\w+\}?)?)\s*\}|([A-Za-z]))/.exec(rest);
        const command = /^\\(frac|sqrt)(?![a-zA-Z])/.exec(rest);
        const call = calls ? /^\\?(arctan|arcsin|arccos|sin|cos|tan|sec|csc|cot|ln|exp)(?![a-zA-Z])/.exec(rest) : null;
        if (call) {
            take(call[0].length);
            out.push({ kind: 'fn', name: call[1] });
        }
        else if (number) {
            take(number[0].length);
            out.push({ kind: 'num', text: number[0] });
        }
        else if (greek) {
            take(greek[0].length);
            out.push({ kind: 'var', name: greek[0] + subscript() });
        }
        else if (worn) {
            take(worn[0].length);
            out.push({ kind: 'var', name: worn[0].replace(/[\s{}]/g, '') + subscript() });
        }
        else if (command) {
            take(command[0].length);
            out.push({ kind: 'cmd', name: command[1] });
        }
        else if (/^[A-Za-z]/.test(rest)) {
            const name = rest[0];
            // dx、dy 是微分，不是 d 乘 x
            if (name === 'd' && /^d\s*(?:[A-Za-z\\}]|$)/.test(rest))
                no();
            take(1);
            out.push({ kind: 'var', name: name + subscript() });
            if (/^\s*'/.test(rest))
                no();
        }
        else if (/^[-+*/^()[\]{}%π]/.test(rest)) {
            out.push({ kind: 'op', text: rest[0] });
            take(1);
        }
        else
            no();
    }
    return out;
}
/** 读不出来就是 undefined。 */
export function readExpr(source, calls = false) {
    try {
        const tokens = tokensOf(source, calls);
        const literals = [];
        const letters = new Set();
        const plainly = new Set(tokens.flatMap((token, i) => { const next = tokens[i + 1]; return token.kind === 'var' && !(next?.kind === 'op' && next.text === '(') ? [token.name] : []; }));
        let at = 0;
        let top = '';
        const peek = (text) => { const token = tokens[at]; return token?.kind === 'op' && token.text === text; };
        const eat = (text) => peek(text) && (at += 1, true);
        const need = (text) => { if (!eat(text))
            no(); };
        const constant = (value) => () => value;
        /** `\frac12` 只拿一个数字，`{…}` 拿整组。 */
        const group = () => {
            if (eat('{')) {
                const inner = sum(1);
                need('}');
                return inner;
            }
            const token = tokens[at];
            if (token?.kind === 'num' && token.text.length > 1 && !token.text.includes('.')) {
                tokens.splice(at, 1, { kind: 'num', text: token.text[0] }, { kind: 'num', text: token.text.slice(1) });
            }
            return atom();
        };
        const atom = () => {
            const token = tokens[at] ?? no();
            at += 1;
            if (token.kind === 'num') {
                const index = literals.length;
                const value = Number(token.text);
                literals.push({ value, digits: token.text.split('.')[1]?.length ?? 0, scale: 1 });
                return (_, nudge) => value + nudge(index);
            }
            if (token.kind === 'fn') {
                // \\sin^2 x 是平方；\\sin^{-1} 有两种读法，不认
                const nth = eat('^') ? (peek('-') ? no() : group()) : undefined;
                const inside = peek('(') || peek('{') ? atom() : (() => {
                    let run = power(1);
                    for (let next = tokens[at]; next && next.kind !== 'fn' && (next.kind !== 'op' || next.text === 'π'); next = tokens[at]) {
                        const [left, right] = [run, power(1)];
                        run = (env, nudge) => left(env, nudge) * right(env, nudge);
                    }
                    return run;
                })();
                const call = CALLS[token.name];
                return (env, nudge) => { const value = call(inside(env, nudge)); return nth ? value ** nth(env, nudge) : value; };
            }
            if (token.kind === 'var') {
                if (calls && token.name === 'e')
                    return constant(Math.E);
                // E[X]、x[n]：紧跟着方括号的是记号，不是乘
                if (peek('['))
                    no();
                if (peek('(') && (FUNCTIONS.has(token.name) || !plainly.has(token.name)))
                    no();
                letters.add(token.name);
                return (env) => env.get(token.name) ?? NaN;
            }
            if (token.kind === 'cmd') {
                if (token.name === 'frac') {
                    const over = group();
                    const under = group();
                    return (env, nudge) => over(env, nudge) / under(env, nudge);
                }
                const nth = eat('[');
                const root = nth ? sum(1) : constant(2);
                if (nth)
                    need(']');
                const inner = group();
                return (env, nudge) => inner(env, nudge) ** (1 / root(env, nudge));
            }
            if (token.text === 'π')
                return constant(Math.PI);
            const close = { '(': ')', '[': ']', '{': '}' }[token.text] ?? no();
            const inner = sum(1);
            need(close);
            return inner;
        };
        const power = (deep) => {
            let base = atom();
            while (peek('^') || peek('%')) {
                if (eat('%')) {
                    const [last, inner] = [literals.at(-1), base];
                    if (last)
                        literals[literals.length - 1] = { ...last, scale: 0.01 };
                    base = (env, nudge) => inner(env, nudge) / 100;
                    continue;
                }
                at += 1;
                // 右上角的 (i)、T、* 是记号，不是次方
                const [open, first] = [tokens[at], tokens[at + 1]];
                if (open?.kind === 'op' && open.text === '{' && first?.kind === 'op' && first.text === '(')
                    no();
                if (open?.kind === 'var' && open.name === 'T')
                    no();
                const minus = eat('-');
                const [inner, raised] = [base, group()];
                base = (env, nudge) => inner(env, nudge) ** (minus ? -raised(env, nudge) : raised(env, nudge));
                if (deep === 0 && top === '')
                    top = '^';
            }
            return base;
        };
        const starts = () => { const token = tokens[at]; return token !== undefined && (token.kind !== 'op' || ['(', '[', '{', 'π'].includes(token.text)); };
        const product = (deep) => {
            let left = power(deep);
            for (;;) {
                const [before, divide] = [left, peek('/')];
                if (!eat('*') && !eat('/')) {
                    if (!starts())
                        return left;
                    // 「3 4」不是相乘，多半是带分数或者两个数挨着
                    if (tokens[at]?.kind === 'num')
                        no();
                }
                const right = signed(deep + 1);
                left = divide ? (env, nudge) => before(env, nudge) / right(env, nudge) : (env, nudge) => before(env, nudge) * right(env, nudge);
                if (deep === 0)
                    top = divide ? '/' : '*';
            }
        };
        const signed = (deep) => { if (eat('-')) {
            const inner = signed(deep);
            return (env, nudge) => -inner(env, nudge);
        } return eat('+') ? signed(deep) : power(deep); };
        const sum = (deep) => {
            const minus = eat('-');
            if (!minus)
                eat('+');
            const first = product(deep);
            let left = minus ? (env, nudge) => -first(env, nudge) : first;
            while (peek('+') || peek('-')) {
                const [less, before] = [peek('-'), left];
                at += 1;
                const right = product(deep);
                left = less ? (env, nudge) => before(env, nudge) - right(env, nudge) : (env, nudge) => before(env, nudge) + right(env, nudge);
                if (deep === 0)
                    top = '+';
            }
            return left;
        };
        const whole = sum(0);
        if (at < tokens.length)
            return undefined;
        const [one] = literals;
        const lone = one && literals.length === 1 && letters.size === 0 && tokens.every((token) => token.kind === 'num' || (token.kind === 'op' && /^[-%]$/.test(token.text))) ? one : undefined;
        const none = () => 0;
        const exact = !tokens.some((token) => token.kind === 'cmd' || token.kind === 'fn' || (token.kind === 'op' && ['/', 'π'].includes(token.text)));
        return { at: (env, nudge = none) => whole(env, nudge), letters, literals, lone, top, exact };
    }
    catch (error) {
        if (error instanceof Unknown)
            return undefined;
        throw error;
    }
}
//# sourceMappingURL=read.js.map