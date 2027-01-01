export const isMulti = (right) => Array.isArray(right);
export const picks = (picked, index) => (Array.isArray(picked) ? picked.includes(index) : picked === index);
/** 多选题要一项不多、一项不少才算对。 */
export function isRight(chosen, right) {
    if (chosen === null || chosen === undefined || right === undefined)
        return false;
    if (!Array.isArray(chosen) || !Array.isArray(right))
        return chosen === right;
    return chosen.length === right.length && right.every((index) => chosen.includes(index));
}
/** 选的都对，只是没选全。 */
export const isPartly = (chosen, right) => Array.isArray(chosen) && Array.isArray(right) && chosen.length > 0 && chosen.length < right.length && chosen.every((index) => right.includes(index));
/** 交上来的和这道题对得上：单选题交一个，多选题交一组不重样的。 */
export function fits(chosen, { options, right }) {
    if (chosen === null)
        return true;
    const list = [chosen].flat();
    return Array.isArray(chosen) === isMulti(right) && list.length > 0 && new Set(list).size === list.length && list.every((index) => index < options.length);
}
/** 换一套序号，比如选项打乱过。一组的重新从小到大排。 */
export const moved = (picked, to) => (Array.isArray(picked) ? picked.map(to).sort((a, b) => a - b) : to(picked));
/** 选项的原文。选了几项的连成一句。 */
export function textOf(options, picked) {
    const texts = picked === null || picked === undefined ? [] : [picked].flat().flatMap((index) => options[index] ?? []);
    return texts.join(texts.some((text) => /[\u3400-\u9fff]/.test(text)) ? '；' : '; ');
}
//# sourceMappingURL=picks.js.map