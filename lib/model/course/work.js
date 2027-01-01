/**
 * 课后题：一节课后面留一道要写出过程的题。选择题只看得出选对选错，看不出是从哪一步想歪的。
 *
 * - 学习者一行一步地写，写不下去就停。导师从上往下看，只说第一处不对的，或者停住的那一步。
 * - 下一节的开头就从那一步讲起，并且直接说出来，让学习者知道课是照他写的来的。
 * - 概念课不留题，由导师决定；整门课能关掉，单独一道也能跳过，都不挡着上下一节。
 *
 * 这里只有类型和小函数，两边都能直接用；zod 定义在 `schema.ts`。
 */
import { hasPicture, pictureLine } from './figure.js';
import { wrongSums } from '../sums/check.js';
import { isWalk } from './gauge.js';
import { isSprint } from './sprint.js';
/** `right`：每一步都对；`wrong`：第 `line` 步不对；`stuck`：写到第 `line` 步停住了；`unread`：第 `line` 步认不出写的是什么。 */
export const VERDICTS = ['right', 'wrong', 'stuck', 'unread'];
export const LINES_MAX = 60;
export const LINE_MAX = 400;
/** 长期自学和普通复习默认留；想马上搞懂一件事、读论文、赶时间的，默认不留。学习者自己说了算。 */
export const wantsWork = (course) => course.homework ?? (course.kind === 'long' || (course.kind === 'review' && !isSprint(course)));
/** 这一节后面能不能留题：考试本来就是做题，带着过一遍的有自己的那一道。 */
export const takesWork = (course, lesson) => wantsWork(course) && lesson.kind === 'lesson' && !isWalk(lesson);
export const lastTurn = ({ turns }) => turns.at(-1);
/** 交上去了，导师还没看完。 */
export const isHandedIn = (work) => { const turn = work && lastTurn(work); return turn !== undefined && turn.review === undefined; };
const hadTrouble = (review) => review?.verdict === 'wrong' || review?.verdict === 'stuck';
/** 停在哪一步，还没自己改对。 */
export const troubleIn = (work) => { const review = work && lastTurn(work)?.review; return hadTrouble(review) ? review : undefined; };
/** 正问着他要不要先补一节。 */
export const asksBridge = (work) => troubleIn(work)?.before !== undefined && work?.bridge === undefined;
/**
 * 停住的那一步，由后面第一节还来得及的课来讲：还没写的，或者写好了还没人听的。
 * 已经听过的不动，往后顺延。他后来自己改对了，开头却还写着「你停在第几步」的，也要重写。
 */
export function beginnings(lessons, begunOf) {
    const out = new Map();
    lessons.forEach(({ id, work }, i) => {
        const review = work && lastTurn(work)?.review;
        if (!work || !review)
            return;
        const told = work.turns.flatMap(({ review: one }) => (hadTrouble(one) ? [one.at] : []));
        if (told.length === 0)
            return;
        const target = lessons.slice(i + 1).find((one) => { const { at, heard } = begunOf(one.id); return one.kind === 'lesson' && (!heard || (at !== undefined && at > told[0])); });
        if (!target)
            return;
        const { at, heard } = begunOf(target.id);
        const early = !heard && at !== undefined && at < review.at;
        if (hadTrouble(review))
            out.set(target.id, { lesson: id, line: review.line ?? 0, ...(early ? { stale: true } : {}) });
        else if (early && at > told[0])
            out.set(target.id, { stale: true });
    });
    return out;
}
/* ------------------------------------------------------------- 写给导师看 */
/** 一行里只有数的等式，程序先替导师算一遍。前后还连着字母、单位的不管。 */
const PLAIN_SUM = /(?<=^|[=：:，,；;。\p{Script=Han}]\s*)[\d.()+\-−×÷*/·^²³√\s]*\d[\d.()+\-−×÷*/·^²³√\s]*(?:=[\d.()+\-−×÷*/·^²³√\s]*\d[\d.()²³]*)+(?!\s*[\p{L}\d.+\-−×÷*/·^(°%²³])/gu;
export const badSums = (line) => (line.match(PLAIN_SUM) ?? []).flatMap((sum) => (wrongSums(sum.trim()).length > 0 ? [sum.trim()] : []));
const quoted = (lines) => lines.map((line, i) => { const bad = badSums(line); return `${i + 1}) ${JSON.stringify(line)}${bad.length ? ` [the program finds that ${bad.map((sum) => JSON.stringify(sum)).join(' and ')} does not hold]` : ''}`; });
const where = ({ line = 0 }) => (line === 0 ? 'before the first line' : `at line ${line}`);
/** 交上来等着看的那一份。 */
const given = (work) => JSON.stringify(work.question) + (hasPicture(work) ? ` [${pictureLine(work)}]` : '');
function handedLines(work) {
    const { lessonId, turns } = work;
    const [turn, before] = [turns.at(-1), turns.at(-2)?.review];
    return [
        `Homework of ${lessonId}, handed in and waiting for you. The problem: ${given(work)}`,
        ...(before ? [`You already looked at an earlier version and told them: ${JSON.stringify(before.say)}. This is what they have now.`] : []),
        turn.lines.length ? 'Their work, one line for each step:' : 'They wrote no line.', ...quoted(turn.lines),
        ...(turn.stuck ? [`They stopped ${turn.lines.length ? `after line ${turn.lines.length}` : 'before the first line'} and say they do not know how to go on.`] : []),
    ];
}
/** 摘要里一节课后面跟着的一小句。 */
export function workNote({ work }) {
    const review = work && lastTurn(work)?.review;
    if (!work || !review)
        return work?.skippedAt ? '; homework: skipped' : '';
    if (review.verdict === 'right')
        return `; homework: ${work.turns.length > 1 ? 'right after correcting it' : 'every step right'}`;
    return review.verdict === 'unread' ? '' : `; homework: ${review.verdict === 'stuck' ? 'could not go on' : 'went wrong'} ${where(review)}${review.cause ? ` (${review.cause})` : ''}`;
}
/** `next`：要讲的那一节。 */
export function workLines({ lessons }, next) {
    const handed = lessons.flatMap(({ work }) => (work && isHandedIn(work) ? handedLines(work) : []));
    const from = next?.begins && lessons.find(({ id }) => id === next.begins.lesson)?.work;
    const [turn, review] = [from && lastTurn(from), troubleIn(from)];
    if (!next || !from || !turn || !review)
        return handed;
    return [
        ...handed,
        `Begin ${next.id} with the homework of ${from.lessonId} (see HOMEWORK): they ${review.verdict === 'stuck' ? 'could not go on' : 'went wrong'} ${where(review)}. The problem: ${given(from)} Their work:`, ...quoted(turn.lines),
        `You told them: ${JSON.stringify(review.say)}${review.cause ? ` Your note to yourself: ${JSON.stringify(review.cause)}` : ''}`,
    ];
}
/** 有交上来的，先看它。 */
export const workHint = ({ lessons }) => {
    const handed = lessons.find(({ work }) => isHandedIn(work));
    return handed && `The learner handed in the homework of lesson ${handed.id}. Read it line by line and call course_work now for lesson ${handed.id}. Do not answer in chat and do not teach it on the board now.`;
};
/** 接在「该出小测了」后面。 */
export const setHint = (course, lesson) => (takesWork(course, lesson) && !lesson.work ? ' If this lesson taught something one does in several steps, give it one problem in "work" as well (see HOMEWORK); otherwise leave "work" out.' : '');
//# sourceMappingURL=work.js.map