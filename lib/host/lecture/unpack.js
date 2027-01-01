/** Some drafts put a complete board action in a single chalk.parts/revise.add
 * slot. This is a transport mistake, not a new kind of programmable part.
 * Recover only a lossless one-action-per-utterance sequence, atomically. */
import { z } from 'zod';
import { ChalkSchema } from '../../model/lecture/chalk-schema.js';
import { ActionSchema, MAX_STEPS, StepSchema } from '../../model/lecture/schema.js';
const root = z.strictObject({ type: z.literal('chalk'), id: ChalkSchema.shape.id, domain: ChalkSchema.shape.domain, parts: z.tuple([z.unknown()]) });
const addition = z.strictObject({ type: z.literal('revise'), target: ChalkSchema.shape.id, add: z.tuple([z.unknown()]) });
const selfContained = new Set(['plane', 'table', 'term', 'write', 'derive', 'bars', 'diagram', 'timeline', 'brace', 'versus', 'ask']);
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
function nested(v) {
    if (!record(v))
        return;
    const { kind, type, id, ...content } = v;
    const tag = kind ?? type;
    if (typeof tag !== 'string' || !selfContained.has(tag) || kind !== undefined && type !== undefined)
        return;
    // A part normally needs an id. An ask is never placed on the board.
    if (id !== undefined && !ChalkSchema.shape.id.safeParse(id).success)
        return;
    const parsed = ActionSchema.safeParse(tag === 'ask' ? { type: tag, ...content } : { type: tag, id, ...content });
    return parsed.success ? parsed.data : undefined;
}
export function unpackDraft(raw) {
    if (!record(raw) || !Array.isArray(raw.steps) || !raw.steps.length || raw.steps.length > MAX_STEPS.lesson)
        return raw;
    try {
        if (!raw.steps.some(s => {
            if (!record(s) || !record(s.do) || s.do.type !== 'chalk' || !Array.isArray(s.do.parts) || s.do.parts.length !== 1)
                return false;
            const item = s.do.parts[0];
            const tag = record(item) ? item.kind ?? item.type : undefined;
            return typeof tag === 'string' && selfContained.has(tag);
        }))
            return raw;
        const steps = [], ids = new Set();
        let wrapper;
        for (const entry of raw.steps) {
            if (!record(entry))
                return raw;
            let action = entry.do;
            if (record(action) && action.type === 'chalk') {
                const shell = root.safeParse(action);
                if (!shell.success || wrapper)
                    return raw;
                const part = nested(shell.data.parts[0]);
                if (!part)
                    return raw;
                wrapper = shell.data.id;
                action = part;
            }
            else if (record(action) && action.type === 'revise') {
                const shell = addition.safeParse(action);
                if (!shell.success || shell.data.target !== wrapper)
                    return raw;
                action = nested(shell.data.add[0]);
                if (!action)
                    return raw;
            }
            const checked = StepSchema.safeParse({ ...entry, do: action });
            if (!checked.success)
                return raw;
            const a = checked.data.do;
            if (a && 'id' in a) {
                if (ids.has(a.id))
                    return raw;
                ids.add(a.id);
            }
            if (a?.type === 'ask' && (raw.kind === 'answer' || steps.length !== raw.steps.length - 1 ||
                a.options && a.answer && !a.options.includes(a.answer) ||
                a.replies && (!a.options || a.replies.length < a.options.length || a.replies.length > a.options.length + 1)))
                return raw;
            steps.push(checked.data);
        }
        if (!wrapper || steps.some(s => s.do && 'target' in s.do && s.do.target === wrapper))
            return raw;
        return { ...raw, steps };
    }
    catch {
        return raw;
    }
}
//# sourceMappingURL=unpack.js.map