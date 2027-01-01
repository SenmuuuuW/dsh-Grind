/**
 * 小抄：一门课里听过的重点收成一页。
 *
 * - 最前面是课后笔记：术语对着定义，中英文都有，再是学了什么、哪里容易错。规则在 `../lecture/sheet.ts`。
 * - 只收白板上真讲过的：贴成便签的、推出来的式子、对照表；一段里这些都没有，就收那段的第一条板书。
 * - 停下来过的地方（猜偏的图、圈着或举手问过的、自己讲时没讲清的）和小测答错过的题也放进来。没听到的不提前露出来。
 * - 学习者自己讲过一遍的，他的原话也收着：考前先看自己是怎么说明白的。
 * - 导师更正时划掉的不收，收更正里写的那一份。
 */
import { hasPicture, pictureOf, pictureWords } from './figure.js';
import { dollared } from '../lecture/loose.js';
import { sheetMarkdown, sheetOf } from '../lecture/sheet.js';
import { lastHeard, needsReview, piecesOf } from '../lecture/retell.js';
import { pointsByPlace } from '../options.js';
import { isRight, textOf } from './picks.js';
const PER_LESSON = 14;
function slipsOf({ id, steps }, crossed) {
    const all = steps.flatMap(({ do: action }) => {
        if (action && 'id' in action && crossed.has(action.id))
            return [];
        if (action?.type === 'write')
            return [{ kind: action.style ?? 'plain', text: action.text, part: id }];
        if (action?.type === 'derive')
            return [{ kind: 'derive', text: action.lines.map(({ tex, why }) => `$${tex}$${why ? `  ${why}` : ''}`).join('\n'), part: id }];
        if (action?.type === 'table' && (action.style ?? 'table') === 'table')
            return [{ kind: 'table', text: action.label ?? '', rows: action.rows, part: id }];
        if (action?.type === 'brace')
            return [{ kind: 'table', text: '', rows: [[action.title, ''], ...action.items.map(({ label, note }) => [label, note ?? ''])], part: id }];
        if (action?.type === 'versus')
            return [{ kind: 'table', text: '', rows: [[action.left.title, action.right.title], ...Array.from({ length: Math.max(action.left.points.length, action.right.points.length) }, (_, i) => [action.left.points[i] ?? '', action.right.points[i] ?? ''])], part: id }];
        return [];
    });
    const chosen = all.filter(({ kind }) => kind !== 'plain');
    return chosen.length > 0 ? chosen : all.slice(0, 1);
}
/** 听到过的段落。插进来的回答是学习者自己问出来的，也算。 */
function heardParts({ taught }, { lecture, segments }) {
    const at = segments.find(({ id }) => id === lecture.cursor?.segmentId);
    const reached = Math.max(lecture.heardTo ?? 0, at?.kind === 'lesson' ? at.seq : 0);
    const shown = new Set(segments.filter(({ kind, dropped, seq }) => kind === 'lesson' && !dropped && (taught || seq <= reached)).map(({ id }) => id));
    return segments.filter(({ id, kind, anchor }) => shown.has(id) || (kind === 'answer' && anchor !== undefined && shown.has(anchor.split(':')[0] ?? '')));
}
function missedOf({ quiz }) {
    return (quiz?.items ?? []).flatMap(({ question, options, chosen, right, why, astray, ...rest }) => (right === undefined || isRight(chosen, right) ? [] : [{ question, ...pictureOf(rest), answer: textOf(options, right), why: why ?? '', ...(astray ? { astray } : pointsByPlace(why ?? '', options.length) ? { options } : {}) }]));
}
export function notesOf(view, lectureOf) {
    return view.lessons.flatMap((lesson, i) => {
        const lecture = lectureOf(lesson.id);
        const parts = lecture ? heardParts(lesson, lecture) : [];
        const crossed = new Set(parts.flatMap(({ steps }) => steps.flatMap(({ do: action }) => (action?.type === 'cross' ? [action.target] : []))));
        const slips = parts.flatMap((part) => slipsOf(part, crossed)).slice(0, PER_LESSON);
        const sheet = parts.length > 0 ? sheetOf(parts, lesson.taught ? lesson.points : []) : undefined;
        const missed = missedOf(lesson);
        const { pauses } = lesson;
        const told = lecture && lastHeard(lecture.lecture);
        const own = told?.lines.map(({ text }, line) => piecesOf(text, told.back.marks.filter((mark) => mark.line === line + 1)));
        if (slips.length + pauses.length + missed.length === 0 && !own && !sheet)
            return [];
        return [{ id: lesson.id, no: i + 1, ...(lesson.heardIn ? { heardIn: lesson.heardIn } : {}), title: lesson.title, ...(lesson.en ? { en: lesson.en } : {}), ...(lesson.unit ? { unit: lesson.unit } : {}), ...(sheet ? { sheet } : {}), slips, ...(own ? { own } : {}), pauses, missed }];
    });
}
const LABELS = {
    zh: {
        page: '考前这一页', step: '第一步：', mixed: '当时选成了：', notGone: '（没过，只看第一步）',
        key: '记住', example: '举例', careful: '容易错', plain: '', term: '术语', def: '定义', learned: '学了什么', slipsCareful: '容易弄错的地方', derive: '推导', table: '', missed: '小测答错过', answer: '答案：', astray: '（解析里的 A、B、C 是出题时的选项顺序）', paused: '停下来的地方', own: '我自己是这么讲的', pending: '（未核对完整）',
        told: (what, said) => `自己讲的时候说「${what}」，没讲清${said && `：${said}`}`, left: (what, said) => `自己讲的时候漏了「${what}」${said && `：${said}`}`,
        guess: (what, said) => `先猜「${what}」，猜偏了：${said}`, pick: (what, said) => `「${what}」${said}`, wrote: (what, said) => `「${what}」自己写的时候写错了${said && `：${said}`}`, circle: (what, said) => `圈着问过${what}${said && `：${said}`}`, ask: (what, during) => `${during && `讲到「${during}」时`}问过：${what}`, taught: (title) => `导师讲了：${title}`,
        lesson: (no, title) => `第 ${no} 节 ${title}`, from: (date) => `从白板和小测里整理，${date}`,
    },
    en: {
        page: 'The page before the exam', step: 'First step: ', mixed: 'You had chosen: ', notGone: ' (not gone over, first step only)',
        key: 'Remember', example: 'Example', careful: 'Watch out', plain: '', term: 'Term', def: 'Definition', learned: 'What it covered', slipsCareful: 'Easy to get wrong', derive: 'Working', table: '', missed: 'Missed in a quiz', answer: 'Answer: ', astray: ' (A, B, C in this explanation follow the order the question was written in)', paused: 'Where you paused', own: 'How I explained it', pending: ' (not reviewed in full)',
        told: (what, said) => `Said “${what}”, which was not clear${said && `: ${said}`}`, left: (what, said) => `Left out “${what}”${said && `: ${said}`}`,
        guess: (what, said) => `Guessed “${what}” and was off: ${said}`, pick: (what, said) => `“${what}” ${said}`, wrote: (what, said) => `“${what}” went wrong when you wrote it out${said && `: ${said}`}`, circle: (what, said) => `Circled ${what}${said && `: ${said}`}`, ask: (what, during) => `Asked${during && ` during “${during}”`}: ${what}`, taught: (title) => `The tutor explained: ${title}`,
        lesson: (no, title) => `Lesson ${no}: ${title}`, from: (date) => `Collected from the board and quizzes, ${date}`,
    },
};
const cell = (text) => text.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const AS_IS = new Set(['id', 'part', 'kind', 'tex', 'circuit', 'lab', 'figure']);
/** 没写 $ 的式子补上，别的软件打开时才排得出来。图的数据和本来就是公式的不动。 */
const typeset = (value) => (typeof value === 'string' ? dollared(value)
    : Array.isArray(value) ? value.map(typeset)
        : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, AS_IS.has(key) ? one : typeset(one)])) : value);
/** 存成文件用的 Markdown。 */
export function notesMarkdown(topic, written, locale, date, first = []) {
    const copy = LABELS[locale];
    const [notes, steps] = [typeset(written), typeset(first)];
    const out = [`# ${dollared(topic)}`, copy.from(date)];
    if (steps.length > 0)
        out.push(`## ${copy.page}`, steps.map(({ name, question, step, why, mixed, later }) => `- **${name}**${later ? copy.notGone : ''}\n  - ${question.replace(/\s*\n\s*/g, ' ')}\n  - ${copy.step}${step}\n  - ${why}${mixed === undefined ? '' : `\n  - ${copy.mixed}${mixed}`}`).join('\n'));
    let unit;
    for (const lesson of notes) {
        if (lesson.unit && lesson.unit !== unit)
            out.push(`## ${lesson.unit}`);
        unit = lesson.unit;
        out.push(`### ${copy.lesson(lesson.no, lesson.title)}${lesson.en ? ` ${lesson.en}` : ''}`);
        if (lesson.sheet)
            out.push(...sheetMarkdown(lesson.sheet, { word: copy.term, def: copy.def, learned: copy.learned, careful: copy.slipsCareful }));
        for (const { kind, text, rows } of lesson.slips) {
            const label = copy[kind];
            if (label || text)
                out.push([label && `**${label}**`, text].filter(Boolean).join('\n\n'));
            const [head, ...body] = rows ?? [];
            if (head)
                out.push([head, head.map(() => '---'), ...body].map((row) => `| ${row.map(cell).join(' | ')} |`).join('\n'));
        }
        if (lesson.own)
            out.push(`**${copy.own}**`, lesson.own.map((pieces) => `- ${pieces.map(({ text, mark }) => (mark?.heard === 'wrong' ? `~~${text}~~` : text)).join('')}${needsReview(pieces) ? copy.pending : ''}`).join('\n'));
        if (lesson.pauses.length > 0)
            out.push(`**${copy.paused}**`, ...lesson.pauses.map(({ kind, what, said, during = '', answer }) => `- ${copy[kind](what, kind === 'ask' ? during : said)}${answer ? `\n  - ${copy.taught(answer.title)}` : ''}`));
        if (lesson.missed.length > 0)
            out.push(`**${copy.missed}**`, ...lesson.missed.map(({ question, answer, why, astray, options, ...rest }) => `- ${question}${hasPicture(rest) ? `\n  - ${pictureWords(rest, locale === 'zh')}` : ''}\n  - ${copy.answer}${answer}\n  - ${why}${astray ? copy.astray : ''}${options ? `\n  - ${options.map((option, i) => `${String.fromCharCode(65 + i)}. ${option}`).join('；')}` : ''}`));
    }
    return `${out.join('\n\n')}\n`;
}
//# sourceMappingURL=notes.js.map