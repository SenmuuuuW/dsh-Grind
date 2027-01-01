/**
 * 停下来的地方：学习者先猜时猜偏了的图，圈着问过、举手问过的话，自己讲的时候没讲清的几处。照白板的记录整理，不用学习者另外记。
 * 只摆事实：在哪、是什么、当时怎么说的。不打分，也不替他说懂没懂。
 */
import { judged, rightOf } from './ask.js';
import { inviteOf, nailed, verdictText } from './guess.js';
import { gapsOf, lastHeard } from './retell.js';
import { stepKey } from './types.js';
const pickedText = (chose, right, locale) => (locale === 'zh' ? `选了 ${chose}，正确的是 ${right}` : `Chose ${chose}; the right one is ${right}`);
export function pausesOf({ lecture, segments }) {
    const byId = new Map(segments.map((segment) => [segment.id, segment]));
    /** 在课上排第几。回答排在它接着的那一步后面。 */
    const placeOf = (key, hop = 0) => {
        const [id = '', step] = key?.split(':') ?? [];
        const segment = byId.get(id);
        if (!segment || hop > segments.length)
            return Number.MAX_SAFE_INTEGER;
        return segment.kind === 'lesson' ? segment.seq * 1000 + Number(step) * 2 : placeOf(segment.anchor, hop + 1) + 1;
    };
    const found = new Map();
    const answerTo = (id) => { const one = segments.findLast(({ replyTo, dropped }) => !dropped && replyTo?.includes(id)); return one && { id: one.id, title: one.title }; };
    for (const { id, title, steps, guesses = {}, reply, missed, kind, dropped, correction, circled, question, anchor } of segments) {
        if (dropped)
            continue;
        steps.forEach(({ do: action }, step) => {
            const guess = inviteOf(action) === undefined ? undefined : guesses[action.id];
            if (!guess || nailed(action, guess))
                return;
            const at = stepKey(id, step);
            found.set(at, { id: at, kind: 'guess', at, during: title, what: (action && 'label' in action && action.label) || title, said: verdictText(action, guess, lecture.locale), place: placeOf(at) });
        });
        const ask = steps.at(-1)?.do;
        if (ask?.type === 'ask' && judged(ask, reply) === false) {
            const at = stepKey(id, steps.length - 1);
            found.set(at, { id: at, kind: 'pick', at, during: title, what: ask.question, said: pickedText(reply, rightOf(ask), lecture.locale), place: placeOf(at) });
        }
        if (ask?.type === 'ask' && missed?.length && typeof reply === 'string' && judged(ask, reply) === undefined) {
            const [at, answer] = [stepKey(id, steps.length - 1), answerTo(id)];
            found.set(at, { id: at, kind: 'wrote', at, during: title, what: ask.question, said: answer?.title ?? '', answer, place: placeOf(at) });
        }
        // 是导师讲错了，不算学习者没懂
        if (kind !== 'answer' || correction || (!circled && !question))
            continue;
        const place = placeOf(anchor);
        const answer = { id, title };
        const during = byId.get((circled?.at ?? anchor)?.split(':')[0] ?? '')?.title;
        if (!circled) {
            found.set(id, { id, kind: 'ask', at: anchor, during, what: question, said: '', answer, place });
            continue;
        }
        // 同一处问了好几次，算一处，记最近那一次问的
        const key = `${circled.at}|${circled.words}`;
        const before = found.get(key);
        found.set(key, { id: before?.id ?? id, kind: 'circle', at: circled.at, during, what: circled.words, said: question ?? '', answer, place: before?.place ?? place });
    }
    // 只看最近讲的那一遍：后来讲清了的，就不再算
    for (const { id, heard, what, note, shown } of (lastHeard(lecture) ? gapsOf(lastHeard(lecture)) : [])) {
        found.set(id, { id, kind: heard === 'missed' ? 'left' : 'told', at: shown?.at, during: byId.get(shown?.at.split(':')[0] ?? '')?.title, what, said: note, place: placeOf(shown?.at) });
    }
    return [...found.values()].sort((a, b) => a.place - b.place).map(({ place: _, ...pause }) => pause);
}
//# sourceMappingURL=pauses.js.map