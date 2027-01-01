import { z } from 'zod';
import { blueprintStats } from '../model/blueprint.js';
import { BlueprintSchema, LearnerOpsSchema, SAFE_KEY } from '../model/schema.js';
import { StoreError } from './store.js';
import { validateBlueprintChange } from './store-ops.js';
const Session = z.string().regex(SAFE_KEY);
const Rev = BlueprintSchema.shape.rev;
const History = z.strictObject({ sessionId: Session, rev: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(Rev) });
const Preview = z.strictObject({
    sessionId: Session, basedOnRev: z.number().int().nonnegative(), ops: LearnerOpsSchema,
});
const Edit = Preview.extend({ note: BlueprintSchema.shape.changeNote.optional() });
const Confirm = z.strictObject({ sessionId: Session, rev: Rev });
const Replan = z.strictObject({ sessionId: Session, request: z.string().max(500).trim().min(1) });
const Draft = z.strictObject({ sessionId: Session });
export function readBlueprint({ store }, params) {
    const { sessionId, rev } = History.parse(Object.fromEntries(params));
    const link = store.getSessionLink(sessionId);
    const blueprint = link && store.getBlueprint(link.goalId, rev);
    if (!blueprint)
        throw new StoreError('not-found', 'no such blueprint revision for this session');
    return { ok: true, blueprint };
}
export function previewBlueprint({ store }, raw) {
    const { sessionId, basedOnRev, ops } = Preview.parse(raw);
    const view = store.goalViewForSession(sessionId);
    if (!view)
        throw new StoreError('not-found', 'no linked goal found for this session');
    const { modules, warnings } = validateBlueprintChange(view, { basedOnRev, ops });
    return { ok: true, modules, warnings, ...blueprintStats(modules) };
}
/** 诊断已结束、还没有大纲时，请导师起草。导师正在跑就不重复发消息。 */
export function requestDraft({ store, prompt, tutorRunning }, raw) {
    const { sessionId } = Draft.parse(raw);
    const view = store.goalViewForSession(sessionId);
    if (!view)
        throw new StoreError('not-found', 'no linked goal found for this session');
    if (view.phase !== 'ready-for-blueprint') {
        throw new StoreError('phase-error', 'a first draft can only be requested after diagnosis and before a blueprint exists');
    }
    if (tutorRunning(sessionId))
        return { ok: true, prompted: true };
    const text = view.goal.locale === 'zh'
        ? '请总结诊断并起草学习路线。'
        : 'Please summarize the diagnosis and draft my learning route.';
    const { prompted, reason } = prompt(sessionId, text);
    return { ok: true, prompted, ...(reason === undefined ? {} : { promptReason: reason }) };
}
export async function writeBlueprint({ store, prompt }, path, raw) {
    const schema = path === '/blueprint/edit' ? Edit : path === '/blueprint/confirm' ? Confirm : Replan;
    const data = schema.parse(raw);
    const { sessionId } = data;
    const goalId = store.getSessionLink(sessionId)?.goalId;
    if (!goalId)
        throw new StoreError('not-found', 'no linked goal found for this session');
    if ('ops' in data) {
        const { basedOnRev, ops, note } = data;
        const view = await store.editBlueprintByLearner(goalId, { basedOnRev, ops, ...(note === undefined ? {} : { note }) });
        return { ok: true, view };
    }
    if ('rev' in data)
        return { ok: true, view: await store.confirmBlueprint(goalId, data.rev) };
    const view = store.goalView(goalId);
    if (!view)
        throw new StoreError('not-found', 'goal not found');
    if (view.phase !== 'blueprint-draft')
        throw new StoreError('phase-error', 'only a draft blueprint can be replanned');
    const text = view.goal.locale === 'zh'
        ? `请按我的要求重新调整路线：${data.request}`
        : `Please revise my learning route as follows: ${data.request}`;
    const { prompted, reason } = prompt(sessionId, text, true);
    return { ok: true, prompted, ...(reason === undefined ? {} : { promptReason: reason }) };
}
//# sourceMappingURL=http-blueprint.js.map