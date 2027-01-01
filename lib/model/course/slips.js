/**
 * 每个知识点错过几次，错在哪。
 *
 * 课上选错的、小测答错的、以后的课里考到它又答错的、自己写的回答里讲错的，原来散在四处，谁也看不出是同一个地方在反复错。
 * 这里把它们按「哪一节的第几个知识点」归到一起。只摆事实，不打分。
 */
import { hasPicture, pictureLine, pictureOf } from './figure.js';
import { explicitVerdict, judged, NO_RIGHT, rightOf } from '../lecture/ask.js';
import { isRight, textOf } from './picks.js';
/** 一个知识点的编号，跨课也认得：`l3:2` 是第 3 节的第 2 个。 */
export const pointKey = (lesson, point) => `${lesson}:${point}`;
/** 这个提问问的是哪一节的第几个知识点。没写，而这一段只讲了一个，就是那一个。 */
export function aimOf(ask, { covers = [] }, lesson) {
    const point = ask.point ?? (ask.of === undefined && covers.length === 1 ? covers[0] : undefined);
    return point === undefined ? undefined : { lesson: ask.of ?? lesson, point };
}
const askIn = ({ steps }) => { const last = steps.at(-1)?.do; return last?.type === 'ask' ? last : undefined; };
function affirmations(parts) {
    const live = parts.filter(s => !s.dropped).sort((a, b) => a.seq - b.seq);
    const replies = live.filter(s => s.owed && typeof s.reply === 'string').sort((a, b) => (a.repliedAfter ?? a.seq) - (b.repliedAfter ?? b.seq));
    const waiting = new Set(), approved = new Set();
    let next = 0;
    for (const answer of live) {
        if (answer.kind !== 'answer' || answer.instant)
            continue;
        while (next < replies.length && (replies[next].repliedAfter ?? replies[next].seq) < answer.seq)
            waiting.add(replies[next++].id);
        const ids = answer.replyTo ?? (!answer.question && !answer.circled && waiting.size === 1 ? [...waiting] : []);
        const first = answer.steps[0]?.say ?? '';
        if (ids.length === 1 && waiting.has(ids[0]) && !answer.correction && !answer.more && !answer.question && !answer.circled &&
            explicitVerdict(first) === true && !answer.steps.some(s => explicitVerdict(s.say) === false || /[。.!！]\s*(?:但|不过|可是|but\b)/i.test(s.say)))
            approved.add(ids[0]);
        for (const id of ids)
            waiting.delete(id);
        if (answer.more)
            waiting.add(answer.id);
    }
    return approved;
}
function triesOf(quizzes, boards) {
    const inQuiz = quizzes.flatMap(({ lessonId, no, questions, answers, times = [], answeredAt, createdAt }) => answers.flatMap((choice, index) => {
        const { question, options, right, point, older, ...rest } = questions[index];
        const [of, at] = older ? [older.lesson, older.point] : [lessonId, point];
        if (at === undefined)
            return [];
        const chose = choice === null ? null : textOf(options, choice) || null;
        return [{ of, point: at, ok: chose === null ? undefined : isRight(choice, right), at: times[index] ?? answeredAt ?? createdAt, in: lessonId, on: 'quiz', question, ...pictureOf(rest), chose, right: textOf(options, right), quiz: { no, index } }];
    }));
    const onBoard = [...boards].flatMap(([lesson, tellings]) => tellings.flatMap(({ segments }) => {
        const approved = affirmations(segments);
        return segments.flatMap((segment) => {
            const ask = askIn(segment);
            if (!ask || segment.dropped || typeof segment.reply !== 'string')
                return [];
            const at = segment.repliedAt ?? segment.createdAt;
            const said = { in: lesson, question: ask.question, chose: segment.reply, at };
            if (segment.missed?.length)
                return [...new Set(segment.missed)].map((point) => ({ ...said, of: ask.of ?? lesson, point, ok: false, on: 'words' }));
            const [ok, aim] = [judged(ask, segment.reply), aimOf(ask, segment, lesson)];
            if (!aim)
                return [];
            if (ok !== undefined)
                return [{ ...said, of: aim.lesson, point: aim.point, ok, on: 'board', right: rightOf(ask) }];
            if (!approved.has(segment.id) || ask.answer === NO_RIGHT || ask.options?.includes(segment.reply))
                return [];
            return [{ ...said, of: aim.lesson, point: aim.point, ok: true, on: 'words' }];
        });
    }));
    return [...onBoard, ...inQuiz].sort((a, b) => a.at.localeCompare(b.at));
}
export const OFTEN = 2;
const SETTLED = 2;
/** 单独累计新题。原题回顾不增加这里的次数。 */
export const keepsGoingWrong = ({ slips, recent, since }) => (recent ?? slips.filter(s => s.chose !== null).length) >= OFTEN && since < SETTLED;
/** 新题与专项补讲是两种证据。只认实际的补讲段，分两段的要听到最后一段。 */
function mendsOf(boards) {
    const last = new Map();
    for (const [lesson, tellings] of boards)
        for (const [i, { lecture, segments }] of tellings.entries()) {
            const live = segments.filter(s => !s.dropped && s.kind === 'answer' && !s.instant);
            const heard = (s) => !!s.heard || (lecture.cursor?.segmentId === s.id && lecture.cursor.step === s.steps.length - 1);
            for (const part of live) {
                if (!part.mends || (last.get(part.mends)?.at ?? '') > part.createdAt)
                    continue;
                const rest = part.more ? live.find(s => s.seq > part.seq && (s.replyTo?.includes(part.id) ?? (!s.question && !s.circled))) : undefined;
                const complete = heard(part) && (!part.more || !!rest && !rest.more && heard(rest));
                const mend = { lesson, part: part.id, ...(i + 1 < tellings.length ? { telling: i + 1 } : {}) };
                last.set(part.mends, { at: part.createdAt, mend, heard: complete });
            }
        }
    return last;
}
/** 每个知识点的来历。保留历史，连续做对两道新题后开启下一轮。 */
export function pointTries(lessons, quizzes, boards) {
    const by = new Map();
    for (const one of triesOf(quizzes, boards)) {
        const key = pointKey(one.of, one.point);
        if (!by.has(key))
            by.set(key, []);
        by.get(key).push(one);
    }
    const mends = mendsOf(boards);
    return new Map(lessons.flatMap(({ id, points }) => points.flatMap((_, i) => {
        const key = pointKey(id, i + 1);
        const mine = by.get(key);
        if (!mine)
            return [];
        const slips = [], uncertain = [];
        const seen = new Set();
        let since = 0, recent = 0, missed = false, last = '';
        for (const { ok, of: _of, point: _point, at, ...slip } of mine) {
            const question = slip.question.trim().replace(/\s+/g, ' ') + pictureLine(slip);
            if (ok === undefined)
                uncertain.push(slip);
            else if (!ok) {
                slips.push(slip);
                recent++;
                missed = true;
                since = 0;
                last = at;
            }
            else {
                missed = false;
                if (last && !seen.has(question))
                    since++;
                if (since >= SETTLED)
                    recent = 0;
            }
            seen.add(question);
        }
        const quizzed = mine.filter(({ on }) => on === 'quiz');
        const mend = mends.get(key);
        const after = last && mend && mend.at >= last ? mend : undefined;
        return [[key, {
                    asked: quizzed.length, right: quizzed.filter(({ ok }) => ok).length, missed, slips, uncertain, since, recent,
                    mended: after?.heard ?? false, ...(after ? { mend: after.mend } : {}),
                }]];
    })));
}
const quoted = (text, most = 160) => JSON.stringify(text.length > most ? `${text.slice(0, most)}…` : text);
/** 一次错，写给导师看。 */
export const slipLine = ({ in: lesson, on, question, chose, right, ...rest }) => `${lesson} ${on === 'quiz' ? 'quiz' : on === 'board' ? 'on the board' : 'in their own words'}: ${quoted(question)}${hasPicture(rest) ? ` [${pictureLine(rest)}]` : ''} (${on === 'words' ? 'wrote' : 'chose'} ${chose === null ? '"not sure"' : quoted(chose)}${right === undefined ? '' : `; right: ${quoted(right)}`})`;
//# sourceMappingURL=slips.js.map