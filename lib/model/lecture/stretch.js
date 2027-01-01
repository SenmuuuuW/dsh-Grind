/**
 * 没写 $ 的一整条式子：`(1+1/x)^x`、`nx^(n−1)`、`y=e^(−∫P dx)`、`[uv]_a^b`。
 * 逐个认上下标的办法（`loose.ts`）碰到括号就认不全，剩下的归这里：整条看，像式子才整条包上。
 * 宁可漏掉，不可认错：`snake_case`、`a_b.py`、`arr[i]^arr[j]` 都不动。
 */
const FUNCTIONS = 'arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|lim|log|ln|lg|exp|max|min|det|dim|sup|inf|gcd';
const NAMED = new RegExp(`(?<![a-zA-Z\\\\]|\\\\mathrm\\{)(${FUNCTIONS})(?![a-zA-Z])`, 'g');
/** 论文和统计里写成一个词的函数，后面紧跟着括号的才算：`softmax(QK^T/√d_k)V`、`FFN(x)=max(0, xW_1+b_1)W_2+b_2`。 */
const CALLED = /(?<![a-zA-Z\\_])(?:softmax|Softmax|sigmoid|Sigmoid|softplus|ReLU|relu|GELU|arg\s?max|arg\s?min|Attention|MultiHead|Concat|LayerNorm|BatchNorm|FFN|MLP|PE|Var|Cov|Corr|KL|MSE|rank|diag|sgn|sign|erf)(?=\s*\()/g;
/** 有上面那些函数的式子里，这几个也是量的名字：`head_i`、`QW_i^Q`、`pos`。别处的可能是代码。 */
const HEAD = /(?<![a-zA-Z\\_])head(?=_[\da-zA-Z](?![a-zA-Z]))/g;
const TWO = /(?<![a-zA-Z\\_])[A-Z]W(?=_[a-z\d](?![a-zA-Z\d]))/g;
const POS = /(?<![a-zA-Z\\_])pos(?![a-zA-Z_(])/g;
/** 三个量连着乘的，物理化学里就这些常见的：`E_p=mgh`、`P_1V_1=nRT_1`。 */
const THREE = /(?<![a-zA-Z\\_])(?:mg[hHRLlrdx]|[nm]RT|[qe]vB|B[IL][Llv]|Blv|qEd|UIt)(?![a-zA-Z])/g;
const ENGLISH = 'if|is|in|to|or|of|an|as|at|be|by|do|go|he|it|me|my|no|on|so|up|us|we|vs|ok';
/** 夹在里面的英文单词，把一条切开。后面接着 _ ^ ( 的可能是代码里的名字，不切；`v_0+at` 的 at 紧挨着算符，是 a 乘 t。 */
const WORDS = new RegExp(`((?<![\\w^\\\\.+=*/·×−½²³-]|[=+*/·×−]\\s|[_^][({])(?:(?!(?:${FUNCTIONS})(?![a-zA-Z]))[a-zA-Z]{3,}|${ENGLISH})(?!(?<=\\([a-zA-Z]{2})\\))(?![\\w^(²³]|\\.[a-zA-Z]))`, 'gi');
const LETTER = 'a-zA-Zα-ωΑ-Ω';
const SCRIPT = new RegExp(`[\\d${LETTER})\\]}|!'∞∫∑∏\\u0300-\\u036f][_^]`);
/**
 * 两个量相乘，后一个带下标：`cR_i`、`Au_k` 一大一小；`p=mv_0`、`=IX_L`、`ax_1+by_1` 挨着算符；`kq_1q_2` 连着两个。
 * `id_1`、`df_1` 是代码里常见的名字，不算。
 */
const PRODUCT = '[a-z][A-Z]_|[A-Z][a-z]_|(?!(?:id|ip|my|os|db|df|fn|io|tb|ch|ex|np|pd|tf|is|to|no|in|on|up)_)(?:(?<=[=≈+\\-−*·×/(½²³\\dα-ωΑ-Ω]\\s*)[a-zA-Z]{2}_[a-zA-Z\\d](?![a-zA-Z\\d_])|[a-z]{2}_\\d(?=\\s*[+\\-−·×/²³]|[a-z]_\\d)|(?<=[=≈+\\-−*·×/(½²³\\d]\\s*)[a-z]{2}_\\d(?=[a-z]_\\d)|(?:mv|qv|vt|kq|kx)_[a-z\\d](?![a-zA-Z\\d_]))';
/** 代码、网址、正则。两个字母以上的名字带下划线的也是，除非是上面那种两个量相乘。 */
const CODE = new RegExp(`(?<![a-zA-Z_])(?!${PRODUCT})[a-zA-Z]{2,}_|` + /[a-zA-Z]{3,}_|_[a-zA-Z\d]{3,}_|__|^[a-z]_[a-z]\w*\([^()_]*\)$|\.[a-zA-Z]{2,}|[@#"&;?~%\\]|:\/|\/\/|[=!<>]=|=>|\w\(\)|[a-z]\[[^\]]*\]\s*\^/.source);
/** `max_len`、`log_file` 是代码里的名字，`log_2`、`lim_x` 才是式子。 */
const NAMES = new RegExp(`(?<![a-zA-Z])(?:${FUNCTIONS})_[a-zA-Z]{2,}`);
/** `01_whyparallelism`、`2023_final` 是文件名：光是数字，下面不会再写一个词。`1_A`、`10_2` 才是式子。 */
export const NUMBERED = /(?<![a-zA-Zα-ωΑ-Ω\d.^_)\]}])(?:\d+_[a-zA-Z]{2}|0\d+_)/;
const SIGNS = { '−': '-', '·': '\\cdot ', '⋅': '\\cdot ', '×': '\\times ', '÷': '\\div ' };
const pairs = (text) => {
    const open = [];
    for (const ch of text) {
        if ('([{'.includes(ch))
            open.push(ch);
        else if (')]}'.includes(ch) && open.pop() !== '([{'[')]}'.indexOf(ch)])
            return false;
    }
    return open.length === 0;
};
/** `at` 是左括号，返回和它配对的右括号。 */
function closing(text, at) {
    for (let [i, depth] = [at, 0]; i < text.length; i += 1) {
        if ('({'.includes(text[i]))
            depth += 1;
        else if (')}'.includes(text[i]) && (depth -= 1) === 0)
            return i;
    }
    return -1;
}
const UPPER = new RegExp(`^(?:[-+−]?(?:\\d+(?:\\.\\d+)?|[${LETTER}∞])|[*+'−-])`);
/** 下标是一个词的（`R_feedback`）整个放低，多长都一样；`a_ncosnx` 是 aₙ 乘 cos。 */
const LOWER = new RegExp(`^(?:\\d{1,3}(?!\\d)|[a-zA-Z](?=[_^])|[ijkmnN](?=(?:sin|cos|tan|ln|log|exp)(?!e))|[a-zA-Z][a-zA-Z\\d]*(?![a-zA-Z\\d_^])|[${LETTER}∞])`);
/** 上下标都放进花括号。同一个字底下写了两个下标的排不出来，返回 undefined。 */
function scripted(text) {
    let [out, i, had] = ['', 0, ''];
    while (i < text.length) {
        const ch = text[i];
        if (ch !== '_' && ch !== '^') {
            out += ch;
            if (ch !== ' ')
                had = '';
            i += 1;
            continue;
        }
        if (had.includes(ch))
            return undefined;
        had += ch;
        const rest = text.slice(i + 1);
        let [inner, end] = [undefined, 0];
        if (/^[({]/.test(rest)) {
            const close = closing(rest, 0);
            if (close < 0)
                return undefined;
            const inside = rest.slice(1, close);
            [inner, end] = [ch === '^' && rest[0] === '(' && /^[a-zA-Z]$/.test(inside) ? `(${inside})` : scripted(inside), close + 1];
        }
        else {
            inner = (ch === '^' ? UPPER : LOWER).exec(rest)?.[0];
            end = inner?.length ?? 0;
        }
        if (inner === undefined || inner.trim() === '')
            return undefined;
        out += `${ch}{${ch === '_' && /^[a-zA-Z][a-zA-Z\d]+$/.test(inner) ? `\\mathrm{${inner}}` : inner}}`;
        i += 1 + end;
    }
    return out;
}
/** 一段里没有英文单词的字，是式子就写成 LaTeX。 */
function asFormula(body) {
    const calls = new RegExp(CALLED).test(body);
    const said = (calls ? body.replace(CALLED, ' ').replace(HEAD, 'h').replace(TWO, 'W') : body).replace(THREE, 'g');
    if (!SCRIPT.test(body) || NUMBERED.test(body) || NAMES.test(said) || CODE.test(said.replace(NAMED, ' ')) || !pairs(body))
        return undefined;
    // 两个字母连着的是两个量相乘，三个字母的只认后面带指数的 abc^2
    const bare = said.replace(NAMED, ' ').replace(/[_^](?:[({][^(){}]*[)}]|[a-zA-Z\d]+)/g, (all, at, whole) => (all.startsWith('^') && /[a-zA-Z]{3}$/.test(whole.slice(0, at)) ? '²' : ' '));
    if (/[a-zA-Z]{4,}|[a-zA-Z]{3}(?!²)/.test(bare))
        return undefined;
    const spaced = body.replace(new RegExp(`(?<=[\\d${LETTER})\\]}]) +(?=[\\d${LETTER}(\\[])`, 'g'), '\u2009');
    const tex = scripted(spaced);
    const upright = calls ? tex?.replace(CALLED, (name) => `\\operatorname{${name}}`).replace(/(?<![a-zA-Z\\])head(?=_\{)/g, '\\mathrm{head}').replace(/ς/g, '\\mathrm{pos}') : tex;
    return upright?.replace(NAMED, '\\$1 ').replace(/√\s*(?:\(([^()]*)\)|([\da-zA-Zα-ω](?:_\{(?:[^{}]|\{[^{}]*\})*\})?))/g, (_, many, one) => `\\sqrt{${many ?? one}}`)
        .replace(/½/g, '\\frac{1}{2}').replace(/″/g, "''").replace(/′/g, "'").replace(/[−·⋅×÷]/g, (ch) => SIGNS[ch]).replace(/\u2009/g, '\\,').replace(/ {2,}/g, ' ').trim();
}
/** 两头的空格、标点、标题和列表的记号，还有不配对的括号，不算在式子里。 */
function trimmed(piece) {
    let [, head = '', body = '', tail = ''] = /^((?:\s*(?:#{1,4}|[-*•]|\d{1,2}[.)])\s+)?[\s,.:;!?]*)([\s\S]*?)([\s,.:;!?]*)$/.exec(piece) ?? [];
    while (!pairs(body) && /^[([]/.test(body) && pairs(body.slice(1))) {
        head += body[0];
        body = body.slice(1);
    }
    while (!pairs(body) && /[)\]]$/.test(body) && pairs(body.slice(0, -1))) {
        tail = body.at(-1) + tail;
        body = body.slice(0, -1);
    }
    return [head, body, tail];
}
/** 给进来的字里没有 `$`、没有汉字。认不出来返回 undefined。 */
export function formulaRun(run) {
    let found = false;
    // `pos` 是三个字母的词，先换成一个用不着的字母，免得从那里切开
    const out = (new RegExp(CALLED).test(run) ? run.replace(POS, 'ς') : run).split(WORDS).map((piece, i) => {
        if (i % 2 === 1)
            return piece;
        const [head, body, tail] = trimmed(piece);
        const tex = asFormula(body);
        if (tex === undefined)
            return piece.replace(/ς/g, 'pos');
        found = true;
        return `${head}$${tex}$${tail}`;
    }).join('');
    return found ? out : undefined;
}
const HIGH = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const raised = (text) => Array.from(text, (ch) => ({ '+': '⁺', '-': '⁻', '−': '⁻' })[ch] ?? HIGH[Number(ch)] ?? ch).join('');
const sunk = (text) => Array.from(text, (ch) => '₀₁₂₃₄₅₆₇₈₉'[Number(ch)] ?? ch).join('');
const ELEMENT = 'He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|As|Se|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I';
const COUNT = '(?:_(?:\\d+|\\{\\d+\\}))?';
const CHARGE = '\\^(?:\\{(?:\\d*[+−-])\\}|\\d?[+−-])';
/** 两种以上的元素连着，才是化学式：`H_2O`、`SO_4^2-`。`H_0`、`V_1` 是一个量，按公式排。 */
const CHEMICAL = new RegExp(`(?<![\\w^\\\\])(?:(?:${ELEMENT})${COUNT}|\\((?:(?:${ELEMENT})${COUNT})+\\)${COUNT}){2,}(?:${CHARGE})?(?![\\w^_])|(?<![\\w^\\\\])(?:${ELEMENT.replace(/\|H\|.*$/, '')})${COUNT}${CHARGE}(?!\\d)|(?<![\\w^\\\\])(?:H|F|K|I|O|S|N)${COUNT}${CHARGE}(?!\\s*[\\w(\\\\])`, 'g');
const UNIT = /(?<![a-zA-Z])((?:rad|mol|kg|Pa|lx|cd|[mgNWJAVCTK])\/(?:[cmdk]?m|s|K))\^\{?(-?\d)\}?(?![\w.])|(\d\s*(?:[cdkn]m|mm|μm)|\d\s+m)\^\{?([23])\}?(?![\w.])/g;
/** 单位和化学式是正体的字，不排成公式：`m/s^2` 写 m/s²，`H_2O` 写 H₂O。 */
export const upright = (text) => text
    .replace(UNIT, (_, rate, many, size, power) => `${rate ?? size}${raised(many ?? power)}`)
    .replace(CHEMICAL, (all) => (/[_^]/.test(all) ? all.replace(/\^\{?([\d+−-]+)\}?/g, (_, charge) => raised(charge)).replace(/_\{?(\d+)\}?/g, (_, count) => sunk(count)) : all));
//# sourceMappingURL=stretch.js.map