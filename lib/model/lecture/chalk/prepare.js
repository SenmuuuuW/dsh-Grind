/** Shared path for the tutor's missing picture, a local what-if, and a self-contained lesson.
 * Validate every step before showing any of it. There is no code execution or access to the network.
 */
import { inspect, manual, revise } from './state.js';
import { choose } from './rank.js';
import { wordsOnly } from './preference.js';
import { rangeOf, trackRange, separateRange } from './track.js';
import { engineOf } from './registry.js';
export const originalOnly = /(?:不(?:必|要|用)?|别|无需|请勿)\s*(?:(?:另|再|另外)\s*)?(?:举(?:个|新|个新)?例|举出例子|给例子|换(?:个|个新)?例子)|\b(?:no|without) (?:other |new )?examples?\b/i;
export function suggest(match, q, allowed) {
    try {
        const same = q.previous?.domain === match.engine.domain ? q.previous : undefined;
        const sweep = same ? undefined : separateRange(q.text);
        const prompt = sweep ? { ...q, text: sweep.prompt } : q;
        const plan = (same && trackRange(q, same)) ?? match.engine.plan(prompt);
        if (!plan?.steps.length)
            return plan;
        if (originalOnly.test(q.text) && plan.steps.some(step => step.do.type === 'chalk' && step.do.example))
            return { steps: [], why: q.zh ? '只用原题。请说明要用的对象和条件。' : 'Please give the original objects and conditions.' };
        let scene = q.previous;
        if (plan.steps.length > 9)
            return;
        for (const step of plan.steps) {
            if (!step.say || step.say.length > 400 || allowed && !allowed(step.do))
                return;
            const a = step.do;
            const result = a.type === 'chalk' ? inspect(a, q.zh) : scene && scene.id === a.target ? revise(scene, a, q.zh) : undefined;
            if (!result?.ok)
                return { steps: [], why: result?.issues[0] ?? 'Unknown construction target' };
            if (result.scene.domain !== match.engine.domain)
                return;
            scene = result.scene;
        }
        if (scene && sweep) {
            if (scene.example || plan.steps.length >= 9)
                return;
            const extra = trackRange({ ...q, text: sweep.range }, scene);
            if (!extra?.steps.length || allowed && !allowed(extra.steps[0].do))
                return extra?.why ? extra : undefined;
            return { steps: plan.steps.concat(extra.steps) };
        }
        return plan;
    }
    catch {
        return;
    }
}
const unsupported = (zh) => ({ steps: [], why: zh ? '这些条件还拼不成一张确定的图。请说明对象、数值和连接关系。' :
        'Specify objects, values and their connections to build this drawing.' });
export function planQuestion(q) {
    if (wordsOnly(q.text) || /读第?几声|怎么发音|这个词怎么读|how (?:do I|to) pronounce/i.test(q.text))
        return { steps: [], why: q.zh ? '这个问题只需要文字说明。' : 'No illustration was requested here.' };
    const match = choose(q);
    return (match && suggest(match, q)) ?? unsupported(q.zh);
}
function continuing(engine, previous, text, zh) {
    const fail = (why) => ({ ok: false, why: why || (zh ? '没认清要改哪一处。请带上图里的名字和新的值。' : 'Include the object name and the new value.') });
    if (!text.trim() || text.length > 400)
        return fail();
    const q = { id: previous.id, previous, context: previous.title ?? '', text: text.trim(), zh };
    const draft = suggest({ engine, score: engine.score(q) }, q);
    if (!draft?.steps.length)
        return fail(draft?.why);
    let current = inspect(previous, zh);
    for (const { do: action } of draft.steps) {
        // 'Try it' can only edit this drawing. It must never replace it with a new example.
        if (action.type !== 'revise' || !current.ok || action.target !== previous.id)
            return fail();
        current = manual(current.scene, action, zh);
        if (!current.ok)
            return fail(current.issues[0]);
    }
    if (!current.ok)
        return fail();
    const conflict = rangeOf(q.text) ? undefined : engine.conflict?.(q, current.resolved);
    if (conflict)
        return fail(conflict);
    return { ok: true, state: current, words: draft.steps.at(-1).say };
}
export function whatIf(previous, text, zh) {
    const engine = engineOf(previous.domain);
    if (engine) {
        try {
            return continuing(engine, previous, text, zh);
        }
        catch { /* Preserve the last valid state. */ }
    }
    return { ok: false, why: unsupported(zh).why };
}
//# sourceMappingURL=prepare.js.map