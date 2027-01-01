/**
 * 带单位的算式、三角、求导、积分、解方程：`check.ts` 不看的这几样，也由程序代数核对。
 *
 * 和那边一样，只报有十足把握的。换单位、约等于、方程、另起一个例子，都可能让两边对不上，拿不准就不报。
 */
import { envs, MATH, numberText, OTHER_RULES, sameNumber } from './check.js';
import { readExpr } from './read.js';
const NOTHING = new Map();
const valueOf = (expr) => expr.at(NOTHING);
const read = (tex) => readExpr(tex, true);
const SPLIT = /(\\approx(?![a-zA-Z])|≈|\\doteq(?![a-zA-Z])|=)/;
/** 有这些的，= 两边不是普通的数。 */
const NOT_PLAIN = /[<>≠≤≥→⇒∈;；|]|\\(?:ne|neq|le|leq|ge|geq|lt|gt|to|implies|Rightarrow|rightarrow|in|equiv|pm|mp|propto|sim|quad|qquad|begin|sum|prod|lim|vec|mathbf|boldsymbol|cup|cap|oint|iint|log|max|min)(?![a-zA-Z])/;
/* ---------- 单位和三角 ---------- */
const UNIT = /(?:\\[,;:! ]|~|\s)*\\(?:mathrm|text|textrm|rm|operatorname)\s*\{([^{}]*)\}(?:\s*\^\s*(?:\{\s*[-−]?\d\s*\}|\d))?/g;
/** 右边比左边差这么多倍，是换了单位，不是算错。 */
export const switched = (a, b) => {
    if (a === 0 || b === 0)
        return false;
    const ratio = Math.abs(a / b);
    return [1, 6, 3.6, 2.4, 1.44, 8.64].some((base) => [ratio, 1 / ratio].some((r) => { const power = Math.log10(r / base); return Math.abs(power - Math.round(power)) < 0.004 && (base !== 1 || Math.round(power) !== 0); }));
};
const ANGLE = /\\?(?:sin|cos|tan)(?![a-zA-Z])/;
/** 角没写度也没写 π，不知道是度还是弧度。 */
const vague = (tex) => /\\?(?:sin|cos|tan)\s*(?:\(\s*)?\d+(?:\.\d+)?(?!\s*(?:\^\s*\{?\s*\\circ|°|\\pi|π|[\d.]))/.test(tex);
export function wrongUnits(tex) {
    if (!/=|≈|\\approx|\\doteq/.test(tex) || NOT_PLAIN.test(tex) || /[，；]|(?<!\\),/.test(tex) || vague(tex))
        return [];
    const pieces = tex.split(SPLIT);
    const unit = (text) => [...text.matchAll(UNIT)].at(-1)?.[1]?.trim() ?? '';
    const sides = pieces.filter((_, i) => i % 2 === 0).map((text) => ({ text: text.trim(), unit: unit(text), expr: read(text.replace(UNIT, ' ')) }));
    return sides.slice(0, -1).flatMap((left, i) => {
        const right = sides[i + 1];
        const about = pieces[i * 2 + 1] !== '=';
        // 没有单位也没有三角的，check.ts 看过了
        if (!left.expr || !right.expr || left.expr.letters.size + right.expr.letters.size > 0 || (left.expr.lone && right.expr.lone))
            return [];
        if (!left.unit && !right.unit && !ANGLE.test(left.text + right.text))
            return [];
        const [a, b] = [valueOf(left.expr), valueOf(right.expr)];
        if (sameNumber(left.expr, right.expr, about, false) || !Number.isFinite(a) || !Number.isFinite(b))
            return [];
        // sin 37° 常当 0.6 用，√3 常当 1.7 用
        if (Math.abs(a - b) <= 0.035 * Math.max(Math.abs(a), Math.abs(b)) || switched(a, b))
            return [];
        return [`${JSON.stringify(`${left.text} ${about ? '≈' : '='} ${right.text}`)} is wrong: the left side is ${numberText(a)}, the right side is ${numberText(b)}`];
    });
}
/* ---------- 求导和积分 ---------- */
const SAMPLES = [0.37, 0.83, 1.41];
const slope = (expr, by, env, x) => {
    const h = 1e-5;
    const at = (value) => expr.at(new Map([...env, [by, value]]));
    return (at(x + h) - at(x - h)) / (2 * h);
};
const far = (a, b, slack) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) > slack * Math.max(1, Math.abs(a), Math.abs(b));
/** `claim` 是不是 `of` 对 `by` 的导数。拿不准就当是。 */
function isSlope(of, by, claim) {
    const known = new Set([...of.letters, by]);
    if ([...claim.letters].some((letter) => !known.has(letter)))
        return true;
    const slack = [...of.literals, ...claim.literals].some(({ digits }) => digits > 0) ? 0.03 : 1e-3;
    return !envs([...known]).every((env) => SAMPLES.every((x) => far(slope(of, by, env, x), claim.at(new Map([...env, [by, x]])), slack)));
}
/** 一路等下去的几项里，读得出来的都要对。 */
const claims = (tex) => tex.split(SPLIT).filter((_, i) => i % 2 === 0).flatMap((side) => read(side.replace(/[,，.。]\s*$/, '')) ?? []);
const bare = (tex) => tex.replace(/\\left|\\right|\\displaystyle|\\,|\\;|\\!|\\ |&/g, ' ').replace(/\\mathrm\s*\{\s*d\s*\}|\\mathrm\s+d|\\rm\s+d/g, 'd').replace(/\\prime/g, "'").replace(/\^\s*\{?\s*(')\s*\}?/g, '$1').replace(/\s+/g, ' ').trim();
const DEFINED = /^([a-zA-Z])\s*(?:\(\s*([a-zA-Z])\s*\))?\s*=\s*([\s\S]+)$/;
const PRIMED = /^([a-zA-Z])\s*'\s*(?:\(\s*([a-zA-Z]|-?\d+(?:\.\d+)?)\s*\))?\s*=\s*([\s\S]+)$/;
const DYDX = /^\\frac\s*\{\s*d\s*([a-zA-Z])\s*\}\s*\{\s*d\s*([a-zA-Z])\s*\}\s*=\s*([\s\S]+)$/;
const GROUPED = /^\(([^=']+)\)\s*'\s*=\s*([\s\S]+)$/;
const OPERATED = /^\\frac\s*\{\s*d\s*\}\s*\{\s*d\s*([a-zA-Z])\s*\}\s*(?:\(([^=]+)\)|\[([^=]+)\]|([^=()[\]+-]+))\s*=\s*([\s\S]+)$/;
const INTEGRAL = /^(?:[A-Za-z]\s*=\s*)?(?:\\int|∫)\s*(?:_\s*(\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|\\?[a-zA-Z\d]+)\s*\^\s*(\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|\\?[a-zA-Z\d]))?\s*([^=∫]+?)\s*d\s*([a-zA-Z])\s*=\s*([\s\S]+)$/;
function area(expr, by, from, to) {
    const many = 400;
    const step = (to - from) / many;
    let total = 0;
    for (let i = 0; i <= many; i += 1)
        total += expr.at(new Map([[by, from + i * step]])) * (i === 0 || i === many ? 1 : i % 2 === 1 ? 4 : 2);
    return (total * step) / 3;
}
function wrongIntegral(tex) {
    const found = INTEGRAL.exec(tex);
    if (!found)
        return [];
    const [, low, high, inside, by, rest] = found;
    const body = read(inside);
    if (!body || [...body.letters].some((letter) => letter !== by && low !== undefined))
        return [];
    if (low !== undefined && high !== undefined) {
        const [from, to] = [low, high].map((one) => read(one.replace(/^\{|\}$/g, '')));
        if (!from || !to || from.letters.size + to.letters.size > 0)
            return [];
        const real = area(body, by, valueOf(from), valueOf(to));
        const said = claims(rest).filter(({ letters }) => letters.size === 0).map(valueOf);
        return Number.isFinite(real) && said.some((one) => far(one, real, 0.02)) ? [`${JSON.stringify(tex)} is wrong: that integral is ${numberText(Math.abs(real) < 1e-9 ? 0 : real)}`] : [];
    }
    if (!/[+]\s*[cC]\b/.test(rest))
        return [];
    const last = claims(rest).at(-1);
    if (!last)
        return [];
    const known = new Set([...body.letters, by, 'C', 'c']);
    if ([...last.letters].some((letter) => !known.has(letter)))
        return [];
    const wrong = envs([...known]).every((env) => SAMPLES.every((x) => far(slope(last, by, env, x), body.at(new Map([...env, [by, x]])), 1e-3)));
    return wrong ? [`${JSON.stringify(tex)} is wrong: differentiate the right side and it does not give back what is under the integral sign`] : [];
}
/** 一段里写的几条式子。同一个字母只下过一次定义，才拿它的导数去比。 */
export function wrongCalculus(formulas) {
    const texts = formulas.map(bare).filter((tex) => !NOT_PLAIN.test(tex));
    const defined = new Map();
    for (const tex of texts) {
        const [, name, by, rest] = DEFINED.exec(tex) ?? [];
        if (!name || !rest || (by === undefined && name !== 'y') || /\\int|∫|'/.test(rest))
            continue;
        const expr = claims(rest)[0];
        if (!expr || expr.letters.has(name))
            continue;
        const before = defined.get(name);
        const same = before && before.by === (by ?? 'x') && envs([...expr.letters, ...before.expr.letters]).every((env) => !far(expr.at(env), before.expr.at(env), 1e-6));
        defined.set(name, before === undefined || same ? { by: by ?? 'x', expr } : null);
    }
    return [...new Set(texts.flatMap((tex) => {
            const say = (right) => `${JSON.stringify(tex)} is wrong: ${right}`;
            const [, name, at, rest] = PRIMED.exec(tex) ?? [];
            const [, top, under, ratio] = DYDX.exec(tex) ?? [];
            const own = defined.get(name ?? top ?? '');
            const right = rest ?? ratio;
            if (own && right) {
                const { by, expr } = own;
                if (at !== undefined && /\d/.test(at)) {
                    // 参数没有值，算不出一个数
                    if ([...expr.letters].some((letter) => letter !== by))
                        return [];
                    const real = slope(expr, by, NOTHING, Number(at));
                    return claims(right).some((one) => one.letters.size === 0 && far(valueOf(one), real, 0.02)) ? [say(`the slope there is ${numberText(Number(real.toPrecision(6)))}`)] : [];
                }
                if ((at ?? under ?? by) !== by)
                    return [];
                // f'(x) = 0 是在解方程
                return claims(right).filter(({ letters }) => letters.size > 0 && !letters.has(name ?? top)).some((one) => !isSlope(expr, by, one)) ? [say(`differentiate ${name ?? top} again`)] : [];
            }
            const grouped = GROUPED.exec(tex);
            const operated = OPERATED.exec(tex);
            const inside = grouped?.[1] ?? operated?.[2] ?? operated?.[3] ?? operated?.[4];
            const said = grouped?.[2] ?? operated?.[5];
            if (inside !== undefined && said !== undefined) {
                const of = read(inside);
                const by = operated?.[1] ?? (of?.letters.has('x') ? 'x' : of?.letters.size === 1 ? [...of.letters][0] : undefined);
                if (!of || by === undefined)
                    return [];
                return claims(said).filter(({ letters }) => letters.size > 0).some((one) => !isSlope(of, by, one)) ? [say('differentiate it again')] : [];
            }
            return wrongIntegral(tex);
        }))];
}
/* ---------- 解方程 ---------- */
/** 说了「令」「取」「当」的，是另代一个数进去，不是上一行的解。 */
const CHOSEN = /令|取|设|当|代入|代回|试|假|若|如果|已知|给定|\b(?:let|set|take|put|when|try|if|given|suppose|substitut\w*|plug\w*)\b/i;
/** 上一行只有一个未知数，这一行就写出它等于几：代回去要成立。 */
export function wrongRoots(lines) {
    return lines.slice(1).flatMap(({ tex, why = '' }, i) => {
        const before = lines[i];
        if (CHOSEN.test(why) || CHOSEN.test(before.why ?? '') || [tex, before.tex].some((one) => NOT_PLAIN.test(one) || OTHER_RULES.test(one) || one.replace(UNIT, '') !== one || /[，]|(?<!\\),|\\int|∫|'/.test(one)))
            return [];
        const [name, ...rest] = bare(tex).split('=').map((side) => side.trim());
        const equation = bare(before.tex).split('=').map((side) => read(side));
        const [left, right] = equation;
        const value = rest.length > 0 ? read(rest.at(-1)) : undefined;
        if (!name || !/^[a-zA-Z]$/.test(name) || !value || value.letters.size > 0 || equation.length !== 2 || !left || !right)
            return [];
        const letters = new Set([...left.letters, ...right.letters]);
        if (letters.size !== 1 || !letters.has(name) || (left.letters.size > 0 && /^[a-zA-Z]$/.test(bare(before.tex).split('=')[0].trim())))
            return [];
        const env = new Map([[name, valueOf(value)]]);
        const [a, b] = [left.at(env), right.at(env)];
        if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) <= 0.03 * Math.max(1, Math.abs(a), Math.abs(b)))
            return [];
        return [`${JSON.stringify(tex)} does not solve ${JSON.stringify(before.tex)}: put it back and the left side is ${numberText(a)}, the right side is ${numberText(b)}`];
    });
}
/** 一段话里写了 $ 的式子。 */
export const mathIn = (text) => [...text.matchAll(MATH)].map((found) => (found[1] ?? found[2]));
//# sourceMappingURL=calculus.js.map