/** 只报能从本次输入核对的错式。讲法建议可只提一次，进白板和复习材料之前仍须复核。 */
import { wrongIn, wrongLines, wrongReply, wrongResult, wrongSums } from '../sums/check.js';
import { mathIn, wrongCalculus, wrongRoots, wrongUnits } from '../sums/calculus.js';
import { optionOf } from '../options.js';
import { stepActions } from './types.js';
/** “没错”和“算错了”意思相反。只有明说这句是错例、或请学生辨错的地方可以展示错式。 */
const EXAMPLE = /错例|误区|常(?:犯|见)(?:的)?错|错(?:误)?[的地]?(?:写法|示范|做法|例子)|(?:算|写|做|想)错了|(?:是|就)错(?:误)?的|[，, ]这(?:样|个式子)?(?:不对|不成立)|(?:找|纠|改|判)错|是否(?:正确|成立)|对不对|对还是错|\b(?:wrong|incorrect) (?:answer|calculation|example)|\b(?:a (?:common )?mistake|is (?:wrong|incorrect)|does not hold|true or false|spot the error)\b/i;
const EXACT = /不(?:要|能|许)?(?:取整|四舍五入|近似|舍入)|精确值|准确值|\b(?:exact(?:ly)?|without rounding|do not round|don['’]t round)\b/i;
const honest = (text) => text.split(/(?<=[。！？!?；;\n])|(?<=\.)\s/).filter(sentence => !EXAMPLE.test(sentence)).join('\n');
const checked = (text, exact = false) => honest(text).split('\n').flatMap(line => wrongIn(line, exact || EXACT.test(line)));
/** 卡片上、图上写的字，学生一样当真。整张在讲错例的，由那句话说清，不逐格查。 */
function written(action) {
    switch (action.type) {
        case 'table': return EXAMPLE.test(`${action.label ?? ''} ${action.rows[0]?.join(' ') ?? ''}`) ? [] : action.rows.flatMap((row) => (row.some((cell) => EXAMPLE.test(cell)) ? [] : row));
        case 'fill': return action.values;
        case 'versus': return [action.left, action.right].flatMap(({ title, points }) => (EXAMPLE.test(title) || /错|误|wrong|mistake/i.test(title) ? [] : points));
        case 'brace': return EXAMPLE.test(action.title) ? [] : action.items.flatMap(({ label, note }) => (EXAMPLE.test(label) ? [] : [label, note ?? '']));
        case 'term': return [action.def, ...(action.tex === undefined ? [] : [`$${action.tex}$`])];
        case 'plot':
        case 'curve':
        case 'area':
        case 'point': return action.label === undefined ? [] : [action.label.includes('$') ? action.label : `$${action.label}$`];
        default: return [];
    }
}
/** 一句话、一张便签里写了 $ 的式子。 */
const formulas = (text) => honest(text).split('\n').flatMap((line) => (EXACT.test(line) ? [] : mathIn(line)));
/** 键先对应到原选项。只将确定的最终量值和明确的数字选项比较，避免把推导的中间量当作答案。 */
export const wrongQuiz = (questions) => questions.flatMap(({ question, options, answer, why }, i) => {
    // 好几项都对的，解析里会轮着说几项，对不出是哪一项算错，只核对算式
    const key = typeof answer === 'string' ? optionOf(options, answer) : undefined;
    const errors = [...checked(question), ...checked(why, EXACT.test(question))];
    if (key !== undefined && errors.length === 0) {
        const explanation = honest(why);
        errors.push(...wrongReply(key, explanation, question), ...wrongResult(options, key, explanation, question));
    }
    return [...new Set(errors)].map(one => 'question ' + (i + 1) + ', "why": ' + one + '. Recheck the full question, key and final value. Mark a deliberate error explicitly in the same sentence.');
});
/** 留下原话。只有真正划过的部分不再是最终结论。 */
export function wrongWork(steps, notes) {
    const visible = (id, text, index) => {
        for (const { do: cross } of steps.slice(index + 1)) {
            if (cross?.type !== 'cross' || cross.target !== id)
                continue;
            if (!cross.snippet)
                return '';
            text = text.replace(cross.snippet, ' ');
        }
        return text;
    };
    const issues = steps.flatMap(({ say, do: action }, i) => {
        const found = checked(say);
        const maths = formulas(say);
        if (!EXAMPLE.test(say)) {
            for (const text of stepActions(steps[i]).flatMap(written)) {
                found.push(...checked(text));
                maths.push(...formulas(text));
            }
        }
        if (action?.type === 'write') {
            const text = visible(action.id, action.text, i);
            found.push(...checked(text));
            maths.push(...formulas(text));
        }
        if (action?.type === 'derive' && !EXAMPLE.test(say)) {
            const lines = action.lines.map(({ tex, why }) => ({ tex: visible(action.id, tex, i), why }));
            found.push(...wrongLines(lines), ...lines.flatMap(({ why }) => checked(why ?? '')), ...wrongRoots(lines));
            maths.push(...lines.map(({ tex }) => tex));
        }
        if (action?.type === 'ask') {
            found.push(...checked(action.question));
            for (const [at, reply] of (action.replies ?? []).entries()) {
                const option = action.options?.[at];
                const errors = checked(reply, EXACT.test(action.question));
                if (option !== undefined)
                    errors.push(...wrongReply(option, honest(reply), action.question));
                found.push(...errors.map(one => 'reply ' + (at + 1) + ': ' + one));
            }
        }
        found.push(...maths.flatMap(wrongUnits), ...wrongCalculus(maths));
        return [...new Set(found)].map(message => ({ step: i + 1, message: message + '. Work it out again. If you show a wrong calculation on purpose, say in the same sentence that it is wrong' }));
    });
    if (notes) {
        const errors = [...notes.learned, ...(notes.careful ?? []), ...notes.words.map(w => w.def)].flatMap(s => checked(s));
        for (const word of notes.words)
            if (word.tex)
                errors.push(...wrongSums(word.tex));
        for (const message of new Set(errors))
            issues.push({ step: 0, message: 'notes: ' + message });
    }
    return issues;
}
//# sourceMappingURL=worked.js.map