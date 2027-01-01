import { normalize, parseFormula } from './matter-formula.js';
export const chargeTopic = /离子方程|电荷守恒|电子守恒|氧化还原配平|ionic equation|charge (?:balance|conservation)/i;
export const equationTopic = /配平|化学方程式|化学式|反应方程式|反应式|化学计量|原子守恒|元素守恒|质量守恒定律|守恒配比|离子反应|酸碱中和反应|离子方程|配系数|化学反应的配平|stoichiometr|balance (?:a |an |the )?(?:chemical )?(?:equation|reaction)|balancing (?:chemical )?(?:equations?|reactions?)|chemical (?:formula|equation|reaction)|atom balance|conservation of (?:mass|atoms)/i;
export const compositionTopic = /化学式|元素组成|(?:含有?|有)?多少(?:个)?(?:[A-Z][a-z]?|.)?原子|[原分]子个数|原子总数|几(?:个|种).?原子|数(?:一数)?.?原子|chemical formula|(?:how many|count).{0,20}atoms/i;
export const structureTopic = /分子的?结构|结构简式|化学键|路易斯(?:点|结构|式|电子)|电子式|共价键|孤(?:对|电子)|单键|双键|三键|同分异构|构造异构|键级|非键电子|形式电荷|价电子|原子怎么连|分子式|lewis (?:diagram|structure|dot)|chemical bonds?|molecular (?:structure|formula)|structural (?:isomer|formula)|covalent bond|valence electrons?|lone pairs?|bond order|formal charge/i;
export const energyTopic = /Δ\s*G|∆\s*G|\\Delta\s*G|自由能|反应偶联|能量偶联|ATP.{0,10}(?:收支|净(?:得|产|值|收)|消耗|投入|产出)|糖酵解.{0,15}(?:ATP|收支)|吉布斯|free energy|reaction coupling|coupled reactions?|ATP (?:budget|balance|yield)|net ATP/i;
export const ledgerTopic = /ATP.{0,15}(?:收支|投|净(?:得|产|值|收)|消耗|产出|生成|产量)|(?:收支|净(?:得|产|值|收)|糖酵解|消耗|投入|产出).{0,15}ATP|ATP (?:budget|balance|yield)|net ATP/i;
export const verifyOnly = /配平了(?:吗|没)|是否(?:已|已经)?配平|已经平衡|配平了吗|配(?:得|的)对|是否守恒|守恒吗|找错|哪里错|有没有配平|检验|核对|检查|只(?:看|算|数)|check|verify|is .+balanced|balanced\?/i;
export const examplesBlocked = /不要举例|不(?:想|要|用)?(?:画|放|给|加|做)(?:图|例子)|只(?:用|讲)(?:文字|定义)|只要定义|without (?:examples?|diagrams?)|no (?:examples?|diagrams?)/i;
export const aliases = new Map([
    ['水', 'H2O'], ['氧气', 'O2'], ['氢气', 'H2'], ['氮气', 'N2'], ['氯气', 'Cl2'], ['氨气', 'NH3'], ['氨', 'NH3'], ['甲烷', 'CH4'], ['甲醇', 'CH3OH'], ['乙醇', 'C2H5OH'], ['二甲醚', 'CH3OCH3'],
    ['二氧化碳', 'CO2'], ['一氧化碳', 'CO'], ['二氧化硫', 'SO2'], ['二氧化氮', 'NO2'], ['一氧化氮', 'NO'], ['二氧化锰', 'MnO2'], ['水蒸气', 'H2O(g)'],
    ['铁', 'Fe'], ['铝', 'Al'], ['锌', 'Zn'], ['钠', 'Na'], ['碳', 'C'], ['镁', 'Mg'], ['铜', 'Cu'], ['钙', 'Ca'], ['硫', 'S'],
    ['氧化铁', 'Fe2O3'], ['三氧化二铁', 'Fe2O3'], ['四氧化三铁', 'Fe3O4'], ['氧化铝', 'Al2O3'], ['氧化铜', 'CuO'], ['氧化镁', 'MgO'], ['氧化钙', 'CaO'],
    ['盐酸', 'HCl'], ['氯化氢', 'HCl'], ['氢氧化钠', 'NaOH'], ['碳酸钙', 'CaCO3'], ['氯化钠', 'NaCl'], ['氯化钙', 'CaCl2'], ['硫酸', 'H2SO4'], ['硫酸铜', 'CuSO4'], ['硫酸钠', 'Na2SO4'],
    ['羟基', 'OH'], ['氢离子', 'H^+'], ['氢氧根离子', 'OH^-'], ['钠离子', 'Na^+'], ['氯离子', 'Cl^-'], ['铵根离子', 'NH4^+'], ['碳酸根离子', 'CO3^2-'],
    ['water', 'H2O'], ['oxygen', 'O2'], ['hydrogen', 'H2'], ['nitrogen', 'N2'], ['carbon dioxide', 'CO2'], ['methane', 'CH4'], ['ethanol', 'C2H5OH'], ['ammonia', 'NH3'], ['carbon monoxide', 'CO'], ['iron', 'Fe'], ['aluminium', 'Al'], ['aluminum', 'Al'],
]);
const names = [...aliases.keys()].sort((a, b) => b.length - a.length);
const firstWords = /^(?:请(?:帮我)?|帮我|能不能|如何|怎么|把|给|让我|看看|说明|讲讲|化学|一下|配平|这个|下列|下面(?:这个)?|检验|核对|检查|离子方程式|方程式|反应式|我想知道|我想学|这题|算算|计算|平衡|写出|请问|我想|问一下|化学反应|配平一下|：|:|\s)+/;
const lastWords = /(?:的(?:反应|配平|方程式|系数)|如何|怎么|配平|是不是|是否|对吗|守恒吗|已配平|这样对|吗|对不对|请问|各有|这里|需要|要写|能不能|该怎么|这题|这个反应|这两边|可以吗|，|。|？|\?|[!！]|[,;]).*$/;
function sideNames(s, left) {
    const t = s.replace(left ? firstWords : lastWords, '').trim().replace(left ? /.*(?:[:;,\n]|(?:balance|check|balance the equation|equation|is|reaction)\s+)/i : /\s+(?:balanced|balance|check|please|what|how|using|in |for |and then).*/i, '').trim();
    const literal = left ? t.match(/(?:^|[:\s])([\dA-Z([e][A-Za-z\d+\-()^\[\]·\s]*)$/)?.[1] : t.match(/^([A-Z\d([e][A-Za-z\d+\-()^\[\]·\s]*)/)?.[1];
    if (literal && /[\u4e00-\u9fff]/.test(t) && !/[和与及加、]/.test(t) && /[+·0-9]/.test(literal) && literal.trim().length > 2)
        return literal.trim();
    const result = t.replace(new RegExp('(?:' + names.join('|') + ')', 'gi'), m => aliases.get(m.toLowerCase()) ?? m)
        .replace(/(?:和|与|及|、|加上|\band\b)/gi, '+').replace(/发生反应|反应后|反应$/g, '').trim();
    if (!/[\u4e00-\u9fff]/.test(result))
        return result;
    // Keep a symbolic equation embedded in prose. Never trim an unknown chemical name to a recognized suffix.
    if (/[\u4e00-\u9fff]/.test(t.replace(new RegExp('(?:' + names.join('|') + ')', 'gi'), '@')) && t !== result)
        return result;
    return left ? result.replace(/^.*[\u4e00-\u9fff]/, '').trim() : result.replace(/[\u4e00-\u9fff].*$/, '').trim();
}
function sideParts(raw, side) {
    const text = sideNames(raw, side === 'left').replace(/\s+/g, '');
    if (!text || /[?？↑↓*]/.test(text))
        throw new Error('请把反应物和产物写全。Supply both sides of the equation.');
    const parts = text.replace(/\+(?=\((?:l|g|s|aq)\))/g, '⊕').split(/\+(?=[^+])/).map(t => t.replace(/⊕/g, '+'));
    if (parts.length > 16)
        throw new Error('一侧太长。Too many species.');
    return parts.map((t, i) => {
        const m = t.match(/^(\d*)(.*)$/);
        if (m[1] && /^0/.test(m[1]))
            throw new Error('系数请用正整数。Use positive integer coefficients.');
        const formula = m[2];
        parseFormula(formula);
        return { id: side[0] + (i + 1), kind: 'species', side, formula, n: m[1] ? Number(m[1]) : 1 };
    });
}
export const eqArrow = /→|⇌|⇄|⟷|(?:反应)?生成(?:了)?|变成|(?:\byields?|\bproduces?)\b/i;
export function equationTokens(sentence) {
    const t = normalize(sentence).replace(/[.。?？!！]$/, '');
    const sep = eqArrow.test(t) ? eqArrow : /=(?!=)/;
    const halves = t.split(sep);
    if (halves.length !== 2)
        return;
    const l = sideParts(halves[0], 'left'), r = sideParts(halves[1], 'right');
    if (/[⇌⇄⟷]/.test(t))
        l[0].arrow = '⇌';
    return [...l, ...r];
}
export function equationLike(raw) {
    const text = normalize(raw);
    if (!eqArrow.test(text) && !text.includes('='))
        return false;
    return /\+|(?:[A-Z][a-z]?){2,}\d|[A-Z][a-z]?\d|[A-Z][a-z]?[+-]|\b(?:balance|check)\b|氧气|氢气|氨气|二氧化|配平|铁.{0,6}生成/.test(text);
}
export const asExample = (q) => q.zh ? '举个例子。' : 'For example, ';
export const stateError = (err) => err instanceof Error ? err.message : '请核对条件。Check the inputs.';
export function conditions(raw) {
    const rest = normalize(raw).replace(/\b(?:[A-Z][a-z]?\d*)+\b/g, m => {
        try {
            parseFormula(m);
            return '#';
        }
        catch {
            return m;
        }
    });
    return /#|\d|[=→⇌]|[±]|[A-Za-z]_[A-Za-z]|[A-Z][A-Z]/.test(rest) || names.some(n => raw.includes(n));
}
export function chemistryMention(q) {
    return /化学|生化|反应式|热力学|守恒|反应物|离子|分子|原子|物质的量|chemical|chemistry|stoichiomet|molecul|atoms?|charge balance/i.test(q.text + ' ' + q.context);
}
//# sourceMappingURL=matter-read.js.map