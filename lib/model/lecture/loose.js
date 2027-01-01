/** 没写 $ 的公式认出来，$ 没配上对的配好，写坏的补好（`heal.ts`），都理成 $…$ 按公式排。 */
import { COMMANDS, HALF, halves, healed, nearest, unbroken, unswallowed } from './heal.js';
import { aboutCircuits, lowerNames } from './quantity-names.js';
import { formulaRun, upright } from './stretch.js';
const SYMBOL = '[a-zA-Zα-ωΑ-Ω]';
const DOWN = '_(?:\\{[^{}$]*\\}|[+\\-−](?![\\w+\\-−.])|(?:\\d{1,3}|[a-zA-Z][a-zA-Z\\d]{0,5})(?![a-zA-Z\\d]))';
const UP = '\\^(?:\\{[^{}$]*\\}|[-−]?\\d+|[a-zA-Z*](?![a-zA-Z\\d]))';
const SCRIPT = `(?:${DOWN}(?:${UP})?|${UP}(?:${DOWN})?)`;
const COMMAND = '\\\\(?:frac\\{[^{}$]*\\}\\{[^{}$]*\\}|sqrt\\{[^{}$]*\\}|(?:alpha|beta|gamma|[dD]elta|varepsilon|epsilon|eta|theta|lambda|mu|pi|rho|[sS]igma|tau|varphi|phi|psi|[oO]mega|times|cdot|approx|leq?|geq?|neq?|infty|to|pm)(?![a-zA-Z]))';
/** 代码、`$…$`、书名号里的文件名（《L3_memory》）原样留着，只看它们外面的字。《估计 R_0》里的还是公式。 */
const KEPT = /(```[\s\S]*?(?:```|$)|`[^`\n]*`|《[^《》$\\^\n]*(?:_[^\W_]{2}|[^\W_]{2}_|\d_)[^《》$\\^\n]*》|\$\$[^$]*\$\$|\$(?!\s)(?:[^$\n]*[^$\s])\$(?!\d))/;
const LOOSE = new RegExp(`(?<![\\w\\\\.@#]|(?:^|[\\s/~.])[a-zA-Z-]{2,}/|[~.]/)(?:(?:${COMMAND}|[dΔ]?${SYMBOL}|(?!0\\d+_|\\d+_[a-zA-Z]{2})\\d+)${SCRIPT}|${COMMAND})(?![\\w[(]|\\.[a-zA-Z])`, 'g');
/** 下标是几个字母的名字（`R_tail`）排成正体，整个都在下面。 */
export const lowered = (tex) => tex.replace(/_([a-zA-Z\d]{2,})/g, (_, name) => `_{${/^\d+$/.test(name) ? name : `\\mathrm{${name}}`}}`);
/** `\(…\)`、`\[…\]` 也是公式，换成 $。单独占一行的 `\[…\]` 是一整行的公式。 */
const delimited = (text) => text
    .replace(/^([ \t]*)\\\[([\s\S]+?)\\\]([ \t]*)$/gm, (_, before, tex, after) => `${before}$$${tex.trim()}$$${after}`)
    .replace(/\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g, (_, round, square) => `$${(round ?? square).replace(/\s*\n\s*/g, ' ').trim()}$`);
/** 一整条里没有汉字、没有中文标点。 */
const STRETCH = /(?:[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”‘’—$`\n*]|(?<!\*)\*(?!\*)|(?<=\\(?:text|mathrm|textbf|textrm|operatorname)\{[^{}\n]*)[^{}\n$])+/g;
/** 环境（矩阵、分段函数、对齐）可以占几行。 */
const ENVIRONMENT = /\\begin\{([a-zA-Z]+\*?)\}[\s\S]*?\\end\{\1\}/g;
/** 去掉命令和 `\text{…}` 里的字，看还有没有英文单词。 */
const wordy = (tex, long = 3) => new RegExp(`[a-zA-Z]{${long},}`).test(tex.replace(/\\(?:text|textbf|textrm|mathrm|operatorname|begin|end|color|mbox|ce|label|tag)\*?\s*\{[^{}]*\}|\\[a-zA-Z]+|_[a-zA-Z\d]+/g, ' '));
/** 整条都是 LaTeX：命令都认得（差一个字母的也算），去掉命令以后没有英文单词。少个括号不要紧，排的时候会补。 */
function isLatex(tex) {
    const commands = [...tex.matchAll(/\\([a-zA-Z]+)/g)].map(([, name]) => name);
    if (HALF.test(tex) || /(?<![a-zA-Z_])[A-Z]:\\(?!math)/.test(tex))
        return false;
    if (commands.length === 0 ? !/\\[,;!]/.test(tex) && !(/\\[ :{}|]/.test(tex) && /[=^_<>]/.test(tex)) : !commands.some((name) => COMMANDS.has(name) || /[{^_]/.test(tex)))
        return false;
    return commands.every((name) => COMMANDS.has(name) || (name.length > 3 && nearest(name) !== undefined)) && !wordy(tex);
}
const ENGLISH = /(?<![a-zA-Z])(?:if|is|in|to|or|of|an|as|at|be|by|do|go|he|it|me|my|no|on|so|up|us|vs|we)(?![a-zA-Z])/i;
/** 只有字母、数和算符的短式子：`x+1`、`f(x) = 2`。`5`、`20` 这样光有数的，前面的 $ 多半是钱。 */
const isShort = (tex) => !/^[_^]|[=+\-−*/<>(]$|^\d[\d.,]*(?:\s+|\/)[a-zA-Z]{2}/.test(tex) && (/^(?:[([][-−\d.,\s]+[)\]]|[-−]\d[\d.]*|\d+\/\d+|(?!.*,\d{3}(?!\d))-?\d+(?:\s*,\s*-?\d+)+)$/.test(tex) || /^[a-zA-Zα-ωΑ-Ω\d\s+\-−*/=<>≤≥≠≈±×÷·→∞∈()[\]|.,:'′!^_{}√∂∫∑]+$/.test(tex) && /[a-zA-Zα-ω=^_]/.test(tex) && !/^\d[\d,.]*\s*[a-zA-Z]?$/.test(tex) && !wordy(tex) && !ENGLISH.test(tex));
const isFormula = (tex) => isLatex(tex) || isShort(tex) || /^(?:[-−+\d.,()[\]/%\s]|\\[ ,;])+$/.test(tex) || /^\$[^$]*\$$/.test(formulaRun(tex) ?? '');
/** 两头的标点、列表的记号不算在式子里。 */
const cored = (run) => {
    const [, before = '', tex = '', after = ''] = /^((?:\s*(?:#{1,4}|[-*•]|\d{1,2}[.)])\s+)?[\s,.;:!?]*)([\s\S]*?)([\s,.;:!?]*)$/.exec(run) ?? [];
    return [before, tex, after];
};
/** `\(…\)` 有一头少打了反斜杠：`((a^m)^n=a^{mn}\)`，照原样排整行会变红。多出来的那个括号就是少了反斜杠的，两头一起换成 $。 */
function halved(run) {
    const half = halves(run);
    if (!half)
        return run;
    const { at, end, forward } = half;
    const [before, tex, after] = cored(forward ? run.slice(at + 2, end) : run.slice(end + 1, at));
    const math = isLatex(tex) ? `$${lowered(tex)}$` : (/[_^]/.test(tex) ? formulaRun(tex) : undefined) ?? (isFormula(tex) ? `$${tex}$` : undefined);
    return math === undefined ? run : run.slice(0, forward ? at : Math.max(end, 0)) + before + math + after + run.slice(forward ? end + 1 : at + 2);
}
/** 一对 $ 中间的，是不是公式。以前紧贴着的都算；中间说着话的（`$a$ 和 b$ 和 $c$`）是没配上对。 */
function belongs(inner, after) {
    const bare = inner.replace(/\\(?:text|mathrm|textbf|textrm|operatorname|mbox)\s*\{[^{}]*\}/g, '');
    if (inner.trim() === '' || /\n\s*\n|[，。；、：]\s*$/.test(inner))
        return false;
    // `$50 - $30`、`**$5** 和 **$10**`：两头都是钱
    if (/^\d/.test(inner) && /^\d/.test(after) && !/[\\^_]/.test(inner))
        return false;
    if (/[\u3400-\u9fff]/.test(bare))
        return inner.trim() === inner && !inner.includes('\n') && (/\\begin/.test(bare) || !/[，。；：！？、]/.test(bare)) && !/^\d[\d.,]*[\u3400-\u9fff]/.test(bare);
    if (inner.trim() !== inner || inner.includes('\n'))
        return isFormula(inner.replace(/\s+/g, ' ').trim());
    return !/^\d/.test(after) || /[\\^_=]/.test(inner);
}
/** 落单的 $ 旁边的那一条，像式子就包上。后面的步骤自己认得出来的，去掉 $ 就行。 */
function beside(run) {
    const [before, tex, after] = cored(run);
    if (tex === '')
        return undefined;
    if (isLatex(tex) || isShort(tex))
        return `${before}$${tex}$${after}`;
    return formulaRun(run) ?? (oneByOne(run) === run ? undefined : run);
}
/** 英文句子里的：只取挨着 $ 的那一截，`$x > 0 then` 里的 `x > 0`。 */
const near = (run, ahead) => {
    const all = beside(run);
    if (all !== undefined)
        return all;
    const at = ahead ? run.search(/\s+[a-zA-Z]{2,}(?![a-zA-Z{(])/) : (/^.*(?<!\\)\b[a-zA-Z]{2,}\s+/.exec(run)?.[0].length ?? -1);
    if (at <= 0)
        return undefined;
    const [mine, rest] = ahead ? [run.slice(0, at), run.slice(at)] : [run.slice(at), run.slice(0, at)];
    const math = beside(mine);
    return math === undefined ? undefined : ahead ? math + rest : rest + math;
};
/** 命令行、PHP、awk 里的 $ 是变量名的开头。 */
const SCRIPTED = /\$_[A-Z]|\$\{\w+\}(?![_^$])|\$\([a-zA-Z]{3,}|\{\s*print|;\s*\$[a-zA-Z]\w*\s*=|(?:^|\n)\s*\$ [a-z]/;
const RUN = '[^\\u2e80-\\u9fff\\uff00-\\uffef\\u3000-\\u303f“”‘’—$`\\n]+';
const AHEAD = new RegExp(`^${RUN}`);
const BEHIND = new RegExp(`${RUN}$`);
/** $ 配成对：少一头的、里面多空了格的、换了行的、夹在话里的 `$$…$$`，都理成 `$…$`。单独占一行的 `$$…$$` 留着。 */
function paired(text) {
    if (SCRIPTED.test(text))
        return text;
    let [out, i, done] = ['', 0, 0];
    const put = (tex, to) => { out += `$${tex.replace(/\s+/g, ' ').trim()}$${/^\d/.test(text.slice(to)) ? ' ' : ''}`; done = out.length; i = to; };
    for (;;) {
        const at = text.slice(i).search(/(?<!\\)\$/);
        if (at < 0)
            return out + text.slice(i);
        out += text.slice(i, i + at);
        i += at;
        if (text.startsWith('$$', i)) {
            const end = text.indexOf('$$', i + 2);
            const inner = end < 0 ? '' : text.slice(i + 2, end);
            if (inner.trim() !== '' && !inner.includes('$')) {
                if (/(?:^|\n)[ \t]*$/.test(out) && /^[ \t]*(?:\n|$)/.test(text.slice(end + 2))) {
                    out += `$$${inner}$$`;
                    done = out.length;
                    i = end + 2;
                }
                else
                    put(inner, end + 2);
                continue;
            }
        }
        const from = i + (text.startsWith('$$', i) ? 2 : 1);
        const end = text.indexOf('$', from);
        const inner = end < 0 ? '' : unbroken(text.slice(from, end));
        if (belongs(inner, text.slice(end + 1))) {
            put(inner, end + 1);
            continue;
        }
        const [ahead, behind] = [AHEAD.exec(text.slice(from))?.[0] ?? '', BEHIND.exec(out.slice(done))?.[0] ?? ''];
        // `$5` 是钱，跟前面的字没关系
        const [next, last] = [near(ahead, true), /^\d/.test(text.slice(from)) ? undefined : near(behind, false)];
        if (next !== undefined) {
            out += next;
            i = from + ahead.length;
        }
        else if (last !== undefined) {
            out = out.slice(0, out.length - behind.length) + last;
            i = from;
        }
        else {
            if (done !== out.length || done === 0)
                out += text.slice(i, from);
            i = from;
        }
        if (next !== undefined || last !== undefined)
            done = out.length;
    }
}
/** 在教 LaTeX 怎么写，反引号里的就是要看代码。 */
const ABOUT = /(?<![\\a-zA-Z])(?:la|ka)?tex(?![a-zA-Z])|命令|代码|源码|语法|写法|command|code|syntax/i;
/** 公式包在反引号里，会当成代码显示。 */
function unticked(code) {
    const fenced = /^```(?:latex|tex|math|katex)\s*\n([\s\S]*?)\n?```$/.exec(code);
    if (fenced)
        return `$$${fenced[1].replace(/^\s*\$+|\$+\s*$/g, '')}$$`;
    const inner = code.startsWith('```') ? '' : code.slice(1, -1).trim();
    const bare = /^\$+([^$]+)\$+$/.exec(inner)?.[1]?.trim();
    return bare !== undefined && isFormula(bare) ? `$${bare}$` : isLatex(inner) ? `$${inner}$` : code;
}
const raised = (text) => text.replace(/(?<=[\w)\]])<(sup|sub)>([^<>]{1,12})<\/\1>/g, (_, how, inner) => `${how === 'sup' ? '^' : '_'}{${inner}}`);
export const uncoded = (text) => (!text.includes('`') || ABOUT.test(text.replace(/```\w+/g, '')) ? text : text.replace(/```[\s\S]*?```|`[^`\n]+`/g, unticked));
/** 只配对、补好已经写了 $ 的，不去认没写 $ 的。 */
export function repaired(text) {
    if (!/[$`\t\f\b\v\r]|<su[bp]>/.test(text))
        return text;
    return uncoded(text).split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((piece, i) => (i % 2 === 1 ? piece : mendedMath(paired(unswallowed(raised(piece)))))).join('');
}
const mendedMath = (text) => text.split(KEPT).map((piece, i) => (i % 2 === 0 || !piece.startsWith('$') ? piece
    : piece.startsWith('$$') ? `$$${healed(piece.slice(2, -2))}$$` : `$${healed(piece.slice(1, -1))}$`)).join('');
const eachPlain = (text, change) => text.split(KEPT).map((piece, i) => (i % 2 === 1 ? piece : change(piece))).join('');
const latex = (text) => eachPlain(text, (part) => part.replace(ENVIRONMENT, (all) => (isLatex(all.replace(/(?<![\\a-zA-Z])[a-zA-Z]{3,}(?![a-zA-Z]*\*?\})/g, 'x')) ? `$${all.replace(/\s*\n\s*/g, ' ')}$` : all)))
    .split(KEPT).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(STRETCH, (run) => {
    const [before, tex, after] = cored(run);
    return isLatex(tex) ? `${before}$${lowered(tex)}$${after}` : run;
}))).join('');
const TINY = Object.fromEntries([...'₀₁₂₃₄₅₆₇₈₉₊₋₌ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ'].map((ch, i) => [ch, '0123456789+-=aehijklmnoprstuvx'[i]])
    .concat([...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼ᵃᵇᶜᵈᵉᵏᵐⁿᵖᵗˣᵀ'].map((ch, i) => [ch, '0123456789+-=abcdekmnptxT'[i]])));
const LIMITS = new RegExp(`([∫∬∮∑∏])([₀-₉₊₋₌ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+)([⁰¹²³⁴-⁹⁺⁻⁼ᵃᵇᶜᵈᵉᵏᵐⁿᵖᵗˣᵀ]+)?`, 'g');
const full = (tiny) => Array.from(tiny, (ch) => TINY[ch] ?? ch).join('');
/** `∫ₐᵇ`、`∑ᵢ₌₁ⁿ` 的上下限写成了现成的小字符，大小不一，也不在积分号的上下。换回真的上下标，整条按公式排。 */
const limits = (text) => (LIMITS.test(text) ? text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((piece, i) => (i % 2 === 1 ? piece
    : piece.replace(LIMITS, (_, sign, low, high) => `${sign}_{${full(low)}}${high ? `^{${full(high)}}` : ''}`))).join('') : text);
/**
 * 导师有时忘了写 $：`v_id/2`、`R_tail = 10 kΩ`、`\frac{1}{2}mv^2`。原样显示就露出下划线和反斜杠，和写了 $ 的放在一起时好时坏。
 * 整条都是 LaTeX 的整条包上；夹在话里的，只包带上下标的那一个和认得的命令。`snake_case`、`a_b.py`、`f_x(1)` 是代码，不动。
 */
export const dollared = (source) => dollaredIn(source, source);
/** `around`：这句话周围写着什么。表格单独一格的「RE」，要看整张表才知道在讲电路。 */
export function dollaredIn(source, around) {
    const text = limits(unslashed(source));
    const circuit = aboutCircuits(around);
    const whole = eachPlain(repaired(text), (piece) => (piece.includes('$') ? piece : lowerNames(piece, circuit, (head, low) => `$${lowered(`${head}_${low}`)}$`)));
    if (!/[_^\\]/.test(whole))
        return whole;
    const known = eachPlain(whole.includes('\\') ? latex(eachPlain(eachPlain(whole, delimited), (part) => part.replace(STRETCH, halved))) : whole, upright);
    return mendedMath(eachPlain(equations(known), (piece) => piece.replace(STRETCH, (run) => wholeRun(run) ?? oneByOne(run))));
}
/** 照 Markdown 的规矩多写了一个反斜杠的 `X\_L`，和全角的下划线。 */
const unslashed = (text) => (/\\_|＿/.test(text) ? eachPlain(text, (piece) => piece.replace(/(?<=[^\W_])(?:\\_|＿)(?=[\w{])/g, '_')) : text);
/** 数后面跟着单位的，单位要正体，不能一起排成斜的：`r_e≈25 Ω`、`v_0=5 m/s`。 */
const MEASURED = /(?:(?<![\w.^]|\^-)\d+(?:\.\d+)?|10\^\{?-?\d+\}?)(?:\s*(?:[Ω°℃%]|[mkMGnpμµ]?(?:Hz|Pa|eV|mol|Ω)(?![a-zA-Z]))|\s+[a-zA-Zμµ])|(?:(?<![\w./^]|\^-)\d+(?:\.\d+)?|10\^\{?-?\d+\}?)(?:[cmk]?m|k?g|[mμ]?s|k?N|k?J|[mk]?V|[mμ]?A|k?W|K)(?![\w^(])|10\^\{?-?\d+\}?\s*[CTFH](?![\w^(])/;
const EQUATION = /(?:\$(?!\s)(?:[^$\n]*[^$\s])\$(?!\d)|[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”‘’—$`\n*]|(?<!\*)\*(?!\*))+/g;
/**
 * 等号连着的是一条式子，要排就整条排：`X_L=2πfL` 只排前头的 X_L，后面的 2πfL 还是平常的字，看着像两样东西。
 * 导师只给前头写了 $ 的（`$X_L$=2πfL`）也一样。
 */
const equations = (text) => (/[=≈≤≥≠∝]/.test(text) ? text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[^$]*\$\$)/).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(EQUATION, (run) => {
    const bare = run.replace(/\$/g, '');
    const left = run.includes('$') ? run.replace(/\$[^$]*\$/g, '') : oneByOne(run).replace(/\$[^$]*\$/g, '');
    if (!/[_^]/.test(bare) || bare.includes('\\') || !/[=≈≤≥≠∝]/.test(left) || !/[a-zA-Zα-ωΑ-Ω]/.test(left) || MEASURED.test(bare))
        return run;
    const whole = formulaRun(bare);
    // 英文句子里冠词 a 挨着式子，分不清是不是一个量
    return whole === undefined || /[=≈≤≥≠∝]/.test(whole.replace(/\$[^$]*\$/g, '')) || /\$[aAI]\\,/.test(whole) ? run : whole;
}))).join('') : text);
const oneByOne = (run) => run.replace(LOOSE, (one) => `$${lowered(one.replace(/−/g, '-')).replace(/\^(-\d+|\d{2,})/g, '^{$1}')}$`);
/** 逐个认完还露着记号的，是带括号、连着乘的一整条。「(n−1)x^n」不露，但只排后半截，前后字体不一样，也算。 */
const wholeRun = (run) => (run.includes('√') || /\)[a-zα-ω][_^]/i.test(run) || /[_^]/.test(oneByOne(run).replace(/\$[^$]*\$/g, '')) ? formulaRun(run) : undefined);
/** 只包一整条的，单个的 `x^2` 留着。字幕和念的都要先做这一步，不然「(1+1/x)^x 等于 e」「v_t=v_0+at」会从中间拆开。 */
export const wholeRuns = (text) => (/[_^＿]/.test(text) ? eachPlain(equations(unslashed(text)), (piece) => piece.replace(STRETCH, (run) => wholeRun(run) ?? run)) : text);
//# sourceMappingURL=loose.js.map