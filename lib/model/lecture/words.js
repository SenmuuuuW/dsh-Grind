/**
 * 公式里连着的几个字母，是一个词还是几个量相乘：`key` 是词，`abc` 是 a 乘 b 乘 c。
 * 导师讲程序和数据结构时常把 key、low、next 写进公式，一个字母一个字母念就听不懂了。
 */
/** 三个字母和更短的，说不准，只认单子上的。 */
const SHORT = new Set(('key val row col map set get put top pop end out old new sum max min avg std var cov len add sub mul mid low cur pre num acc err bit sgn pos neg ref tag ptr idx ans net sup inf lim arg fan sat obs act env gas hot tot vol abs mod age day win one two all any not and for ' +
    'dog cat car bus red log exp sin cos tan cot sec csc det dim gcd opt dot bad big eps dir fit bin bag box off').split(' '));
/** 字母正好从小到大排着，看着像 `abcd`，其实是词。 */
const RISING = new Set(('cost begin first most almost film copy empty dirty accept access effort chip chop knot ghost below floor floors abort amp cell cells deep fill flow glow hint host loop loops loss lost best boot city dist port post dirt fort bell hill door foot').split(' '));
/** 英文单词开头不会连着这样的辅音：`mgsin` 不是词。 */
const HEAD = /^(?:[^aeiouy]{0,2}|str|thr|sch|scr|spl|spr|shr|chr|phr|squ)[aeiouy]/;
const rising = (word) => [...word].every((ch, i) => i === 0 || word[i - 1] <= ch);
export function isWord(run) {
    const low = run.toLowerCase();
    if (SHORT.has(low))
        return true;
    if (run.length < 4 || !/^[A-Z]?[a-z]+$/.test(run))
        return false;
    if (rising(low))
        return RISING.has(low);
    // 元音太少太多、或者一串辅音的，是几个量写在一起
    return HEAD.test(low) && /[aeiou]/.test(low) && !/[^aeiouy]{5}|[aeiou]{4}|(.)\1\1/.test(low);
}
//# sourceMappingURL=words.js.map