/** 板上现在有哪些东西、各是什么样。后来动过它的，记的是最新的样子。 */
import { revise } from './chalk/state.js';
import { rewired } from '../circuit/lesson.js';
import { adjusted, isLive } from './live.js';
import { startOf, step as movePlane } from './plane.js';
import { tuned } from './physics/registry.js';
import { grown } from './scene.js';
import { opened } from './solid.js';
import { stepActions } from './types.js';
/** 上板的记下来；活模型被动过、主图又长了以后，记的是最新的样子。 */
export function noteElement(known, action) {
    if (!action)
        return;
    if (action.type === 'scene') {
        known.set(action.id, { ...action, parts: action.parts.flatMap(opened) });
        return;
    }
    if ('id' in action) {
        known.set(action.id, action);
        return;
    }
    if (action.type === 'vector' || action.type === 'transform') {
        const plane = known.get(action.target);
        if (plane?.type !== 'plane')
            return;
        // 同一向量经过变换后，后文“沿这个方向”看见的是现在的箭头。组合仍保留依赖关系。
        const after = movePlane(startOf(plane), action);
        const vectors = after.arrows.map(({ x, y, ...rest }) => rest.combo ? rest : { ...rest, x, y });
        known.set(plane.id, { ...plane, vectors });
        return;
    }
    if (action.type === 'revise') {
        const drawing = known.get(action.target);
        if (drawing?.type === 'chalk') {
            const next = revise(drawing, action);
            if (next.ok)
                known.set(drawing.id, next.scene);
        }
        return;
    }
    if (action.type === 'rewire') {
        const diagram = known.get(action.target);
        if (diagram?.type === 'schematic')
            known.set(diagram.id, rewired(diagram, action));
        return;
    }
    const experiment = action.type === 'tune' ? known.get(action.target) : undefined;
    if (action.type === 'tune' && experiment?.type === 'physics')
        known.set(experiment.id, tuned(experiment, action));
    const target = action.type === 'adjust' ? known.get(action.target) : undefined;
    if (action.type === 'adjust' && isLive(target))
        known.set(target.id, adjusted(target, action));
    const scene = action.type === 'grow' ? known.get(action.target) : undefined;
    if (action.type === 'grow' && scene?.type === 'scene')
        known.set(scene.id, { ...scene, parts: grown(scene.parts, action) });
}
/** 课上现在是什么样。插话的回答里对课上的图做的改动，只留在那份回答里，不算进来，和白板上一样。 */
export function elementsOf(segments, alongCursor = false) {
    const out = new Map();
    for (const { kind, steps } of segments.filter(({ dropped }) => !dropped)) {
        // Only the already-played ancestor chain can lend an edited drawing to another interruption.
        const lesson = kind === 'answer' && !alongCursor ? new Set(out.keys()) : undefined;
        for (const action of steps.flatMap(stepActions)) {
            if ('target' in action && lesson?.has(action.target))
                continue;
            noteElement(out, action);
        }
    }
    return out;
}
export const actionsOf = (segments) => segments.flatMap(({ steps, dropped }) => (dropped ? [] : steps.flatMap(stepActions)));
//# sourceMappingURL=elements.js.map