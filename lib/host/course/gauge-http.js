/** 复习之前看看忘了多少：答题、挪动、定下来；上课时说快点慢点。学习者做的每件事都从这里进来。 */
import { z } from 'zod';
import { minutesOf, placed } from '../../model/course/gauge.js';
import { BlockId, HeapSchema, LessonId, PutSchema } from '../../model/course/schema.js';
import { isSprint, sprintMinutes } from '../../model/course/sprint.js';
import { lessonKey } from '../../model/course/types.js';
import { halfwayOf } from '../../model/lecture/tellings.js';
import { SAFE_KEY } from '../../model/schema.js';
import { answerBlock, moveBlock, setPace, settleGauge, skipGauge } from './gauge.js';
const Session = z.object({ sessionId: z.string().regex(SAFE_KEY) });
const Answer = Session.extend({ block: BlockId, choice: z.number().int().nonnegative().nullable() });
const Move = Session.extend({ block: BlockId, to: z.union([HeapSchema, PutSchema]) });
const Settle = Session.extend({ more: z.string().trim().min(1).max(300).optional() });
const Pace = Session.extend({ lessonId: LessonId, to: z.enum(['faster', 'slower']) });
const say = ({ course }, zh, en) => (course.locale === 'zh' ? zh : en);
const HEAPS = { kept: ['还记得', 'Still there'], rusty: ['有点忘', 'Rusty'], lost: ['忘光了', 'Gone'], out: ['不考', 'Not on the exam'] };
/** 学习者看完结果说的话：哪几块在哪一堆。 */
function result(view) {
    const { course } = view;
    const { gauge } = course;
    const list = placed(course);
    const named = (own) => own.map(({ block }) => say(view, `「${block.name}」`, `"${block.name}"`)).join(say(view, '', ', '));
    if (isSprint(course) && list.length) {
        const [now, later, out] = [list.filter((one) => one.heap !== 'out' && !one.later), list.filter((one) => one.later), list.filter((one) => one.heap === 'out')];
        const hours = sprintMinutes(course);
        return [
            say(view, `我看完了，要速通。${hours ? `我一共大约有 ${hours} 分钟，` : ''}这次按先后过：${named(now)}，大约 ${minutesOf(list)} 分钟。`, `I went through it. This is a sprint. ${hours ? `I have about ${hours} minutes in all. ` : ''}Go over these in this order: ${named(now)}, about ${minutesOf(list)} minutes.`),
            ...(later.length ? [say(view, `先放下：${named(later)}。`, `Set aside: ${named(later)}.`)] : []), ...(out.length ? [say(view, `不考：${named(out)}。`, `Not on the exam: ${named(out)}.`)] : []),
            ...(gauge?.more ? [say(view, `还要加上：${gauge.more}。`, `Also add: ${gauge.more}.`)] : []), say(view, '请照这个排，带我过。', 'Please plan from this and go over it with me.'),
        ].join(say(view, '', ' '));
    }
    const heaps = Object.keys(HEAPS).flatMap((heap) => {
        const own = list.filter((one) => one.heap === heap).map(({ block }) => say(view, `「${block.name}」`, `"${block.name}"`));
        return own.length ? [say(view, `${HEAPS[heap][0]}：${own.join('')}。`, `${HEAPS[heap][1]}: ${own.join(', ')}.`)] : [];
    });
    const more = gauge?.more ? [say(view, `还要加上：${gauge.more}。`, `Also add: ${gauge.more}.`)] : [];
    const head = list.some(({ block }) => block.said !== undefined || block.moved) ? say(view, '我看完了。', 'I went through it.') : say(view, '不用先看我忘了多少了，都按有点忘来讲。', 'No need to check what I remember. Treat all of it as rusty.');
    return [head, ...heaps, ...more, say(view, '请照这个排一排，带我过一遍。', 'Please plan from this and go over it with me.')].join(say(view, '', ' '));
}
export function gaugeRoutes({ store, lectures, running, wake, reply }) {
    /** 该导师接着做的，就叫他：出看忘了多少的题，或者排课。 */
    const carryOn = (view) => {
        const { sessionId, gauge, intakeSkippedAt } = view.course;
        // 多半开头那句话他还没做完，正在写
        if (view.phase === 'gauging')
            return gauge || running(sessionId) ? {} : wake(sessionId, say(view, '先每一块出一道题，只问第一步做什么，看看我还记得多少。', 'First ask me one question per block, only about the first step, to see how much I still remember.'));
        if (view.phase !== 'planning')
            return {};
        // 复习的课：他说没学过，或者不想答了，导师手上正写着的那些题就用不上了，先放下
        const waits = view.course.kind === 'review' ? 'waits' : undefined;
        return wake(sessionId, gauge ? result(view) : intakeSkippedAt ? say(view, '剩下的摸底问题先跳过，请按已有回答排课。', 'Skip the remaining questions. Plan from the answers I gave.') : say(view, '我都答完了，请按我的回答排课。', 'I have answered everything. Please plan the course.'), waits, true);
    };
    return {
        carryOn,
        routes: {
            '/gauge/answer': async (body) => {
                const { sessionId, block, choice } = Answer.parse(body);
                await store.change(sessionId, (view) => answerBlock(view, block, choice));
                return reply(sessionId);
            },
            '/gauge/move': async (body) => {
                const { sessionId, block, to } = Move.parse(body);
                await store.change(sessionId, (view) => moveBlock(view, block, to));
                return reply(sessionId);
            },
            '/gauge/skip': async (body) => {
                const { sessionId } = Session.parse(body);
                return reply(sessionId, carryOn(await store.change(sessionId, skipGauge)));
            },
            '/gauge/settle': async (body) => {
                const { sessionId, more } = Settle.parse(body);
                return reply(sessionId, carryOn(await store.change(sessionId, (view) => settleGauge(view, more))));
            },
            /** 「没跟上」的那句话由白板举手去问，这里只记下后面要讲细些。「快点」不打断正在听的，后面没听的请导师重写短些。 */
            '/gauge/pace': async (body) => {
                const { sessionId, lessonId, to } = Pace.parse(body);
                const lesson = store.needLesson(sessionId, lessonId);
                const view = await store.change(sessionId, (now) => setPace(now, lesson, to));
                const key = lessonKey(sessionId, lessonId);
                const board = lectures?.view(key);
                const half = board && halfwayOf(board);
                if (to === 'slower' || !lectures || !half || half.upto.last)
                    return reply(sessionId);
                const { lecture, unheard, part } = await lectures.renewRest(key, false);
                const at = view.lessons.findIndex(({ id }) => id === lessonId) + 1;
                const sent = wake(sessionId, say(view, `第 ${at} 节「${lesson.title}」这块我会，讲快点。我听到第 ${part} 段，后面没听的不用了，只留第一步和容易错的地方，一段收尾。`, `I know this block in lesson ${at}, "${lesson.title}", so go faster. I am at part ${part}. Forget what I have not heard; one last part with the first step and where it goes wrong is enough.`), 'waits', say(view, `第 ${at} 节「${lesson.title}」这块我会，讲快点。`, `I know this block in lesson ${at}, "${lesson.title}", so go faster.`));
                if (!sent.prompted) {
                    await lectures.restore(lecture, unheard);
                    await store.change(sessionId, (now) => setPace(now, lesson, { back: lesson.pace }));
                }
                return reply(sessionId, sent);
            },
        },
    };
}
//# sourceMappingURL=gauge-http.js.map