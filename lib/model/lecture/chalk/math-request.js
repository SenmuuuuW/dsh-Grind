/** Two '=' signs can be two graph definitions, equations to solve, or a
 * function plus a value to check. Classify the requested operation first.
 * Nothing here turns an unrelated question into a graph request. */
const system = /方程组|[二三多]元一次|消元|初等行变换|行消元|增广矩阵|高斯消去|线性方程.{0,6}求解|system of (?:linear )?equations|linear system|simultaneous equations|gaussian elimination|row reduction|augmented matrix/i;
const area = /面积|积分|所围|围[成住起出]|围的|夹[出成]|封闭区域|∫|\b(?:area|integrals?|integrat\w*|enclos\w*|bounded by)\b/i;
const crossing = /交点|相交|交于|零点|\b(?:intersect\w*|crossings?|zeros?)\b/i;
const graphOperation = /相切|截距|斜率|切线|割线|导数|求导|顶点|对称轴|\b(?:tangent|derivative|slope|vertex)\b/i;
const definition = /(?:^|[^a-z\d.+\-−*^/])(?:y[12₁₂]?|[a-z]\s*\(\s*x\s*\))\s*(?:[=＝]|等于|为)/i;
const nonlinear = /[xX)]\s*(?:[²³⁴⁵⁶⁷⁸⁹^＾]|\*\*|的?平方|的?立方)|(?:[a-z]\s*\(\s*x\s*\))\s*[=＝]/i;
// Read a sum on the left as a whole. In particular the y in 2x + y = c
// must never make the curve reader draw the horizontal line y = c.
export const equationSeparator = /[,，;；、。！？\n]|(?:以及|和|跟|与|及)|\b(?:and|versus|vs)\b/i;
export function combinedLeft(s) {
    if (/[+\-−*/]\s*y\s*[=＝]/i.test(s))
        return true;
    return s.split(equationSeparator).some(clause => {
        const at = clause.search(/[=＝]/);
        if (at < 0)
            return false;
        const left = clause.slice(0, at).trimEnd();
        const pair = /(?:^|[^a-z])([xyz])\s*[+\-−＋－]\s*(?:[\d.]+\s*\*?\s*)?([xyz])$/i.exec(left);
        return /[\d*/]\s*y$/i.test(left) || !!pair && pair[1].toLowerCase() !== pair[2].toLowerCase();
    });
}
export function equationUse(s) {
    if (area.test(s) && (!system.test(s) || definition.test(s)))
        return 'curve';
    if (system.test(s))
        return 'system';
    if (crossing.test(s) || graphOperation.test(s))
        return 'curve';
    if (/[=＝][\s\S]*[=＝]/.test(s) && combinedLeft(s))
        return 'system';
    if (definition.test(s) && nonlinear.test(s))
        return 'curve';
}
const value = String.raw `[±+\-]?\s*(?:\d+(?:\.\d+)?|\.\d+)(?:\s*\/\s*\d+)?`;
const rhs = String.raw `\s*=\s*${value}(?!\d|\.\d|\s*[-+*/^(]|\s*[a-z]\b)`;
const coordinates = String.raw `x${rhs}(?:\s*(?:[,、]|和|与|跟|到|至|或|and|or|to)\s*[xy]${rhs}){0,11}`;
const candidate = new RegExp(String.raw `(?<![a-z0-9])(?:${coordinates}|[a-wyz]${rhs}|\[\s*${value}\s*[,、]\s*${value}\s*\])`, 'ig');
const attempt = /(?:我(?:自己|刚才|先|试着)?(?:算|解|猜|估|代|试|取|选|觉得|认为|得|求)|算出|算到|解出|猜测|算得|代入|代了|代进|试代|试取|试了|试过|验算|核对|检验|答案|结果|猜的|可能是|是不是|应该是|\b(?:i|we) (?:got|get|found|think|tried|used|calculated|guessed)|\b(?:my answer|substitut\w*|plug\w* in|checking))[^,;。=!?？！]{0,18}$|代\s*$/i;
const claim = /(?:算出|算到|算得|解出|猜|答案|结果|应该是|\b(?:i|we) (?:got|get|found|think)|\bmy answer)[^,;。=!?？！]{0,12}$/i;
const sample = /^\s*(?:时|的时候|处谁|处哪)/;
const checking = /^\s*,?\s*(?:代入|代进|试一下|验算|验证|来检验|是不是交点|是交点吗|对不对|对吗|对吧|吗[？?]|correct\b|right\b)/i;
const boundary = /(?:区间|边界|竖线|直线|上限|下限|从|between|from|interval|bounded by)\s*(?:为|是|取|:|=)?\s*$/i;
const delimiter = /^\s*处?\s*(?:为界|之间|的(?:定?积分|面积)|上(?:的|求|算|[xy])|(?:作?为|当作)(?:[上下]限|上下限|边界)|所围|围[成起出]|as (?:the )?(?:limits?|bounds?))/i;
/** Mask only a claimed result or trial substitution for the curve reader.
 * Keep the actual assignment and the original question intact for the tutor. */
export function curveGivens(s) {
    if (!area.test(s) && !crossing.test(s))
        return s;
    return s.replace(candidate, (part, index) => {
        const before = s.slice(Math.max(0, index - 46), index), after = s.slice(index + part.length);
        if (boundary.test(before) || delimiter.test(after))
            return part;
        // A horizontal line y = c and an interval [a,b] are often givens even
        // after "I calculated ...". Require explicit reported-answer language.
        if (/^x/i.test(part)) {
            // A pair of limits like "x=0 到 x=1 时" is not a point probe.
            const range = /[xX]\s*=/.test(part.slice(1));
            if (range && (/到|至|\bto\b/i.test(part) || sample.test(after)) && !claim.test(before))
                return part;
            return attempt.test(before) || !range && sample.test(after) || checking.test(after) ? ' ' : part;
        }
        if (/^y/i.test(part) && /^\s*(?:和|与|跟|及|and\b)/i.test(after))
            return part;
        return claim.test(before) ? ' ' : part;
    });
}
//# sourceMappingURL=math-request.js.map