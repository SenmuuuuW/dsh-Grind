/** 只认中文词后面的英文括注。公式和代码里的括号不碰。 */
const PIECES = /(\$\$[^$]*\$\$|\$[^$]*\$|`[^`]*`)/;
const NAME = /(?<=[㐀-鿿”」》])\s*[（(]\s*([A-Za-z][A-Za-z0-9 .,'’&\-–éö]{2,60}?)\s*[)）]/g;
function dropSeen(text, seen) {
    return text.split(PIECES).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(NAME, (all, name) => {
        const key = name.toLowerCase();
        if (seen.has(key))
            return '';
        seen.add(key);
        return all;
    }))).join('');
}
export function namedOnce(one) {
    const seen = new Set();
    const question = dropSeen(one.question, seen);
    const options = one.options.map((option) => dropSeen(option, seen));
    const why = dropSeen(one.why, seen);
    // 去掉以后两个选项变得一样，说明考的就是这个英文名：选项不动
    if (new Set(options).size !== new Set(one.options).size)
        return { ...one, question, why };
    // 选项的字改了，答案跟着改
    const renamed = (answer) => options[one.options.indexOf(answer)] ?? answer;
    return { ...one, question, options, answer: typeof one.answer === 'string' ? renamed(one.answer) : one.answer.map(renamed), why };
}
//# sourceMappingURL=once.js.map