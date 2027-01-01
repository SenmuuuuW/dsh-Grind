/**
 * 现场造图的说明。
 *
 * 全部图种的写法常驻在讲课规则里，每节课都一样，导师随时能挑一种来画，不靠程序先猜这节课用得上哪种。
 * 随进度变的只有一句：眼前正看着哪块板，这一题大概用得上哪两种。
 */
import { stepActions } from '../../model/lecture/types.js';
import { candidates } from '../../model/lecture/chalk/rank.js';
import { spokenIn, standing } from '../../model/lecture/chalk/kit-said.js';
import { materialLine, materialOf, materialsIn } from '../../model/lecture/chalk/kit-shelf.js';
import { engines } from '../../model/lecture/chalk/registry.js';
import { facts } from '../../model/lecture/chalk/state.js';
import { elementsOf, noteElement } from '../../model/lecture/elements.js';
import { playedParts, progressOf } from '../../model/lecture/guide.js';
import { handsOf } from '../../model/lecture/pending.js';
import { pointedBoard } from '../../model/lecture/pointed-board.js';
export const LIVE_BOARD = `## Live board manual
You can build any instance of the kinds below and change it while you talk. The program does the calculating and the layout, so give only the objects and the givens.
- New board: do={type:"chalk",id,domain,parts:[{kind,id,...}],at?,example?,guess?}. parts are FLAT objects of the kinds listed for that domain. Notes, tables, calculations and questions are their own steps, never parts.
- Same board later: do={type:"revise",target:boardId,add?:[part],set?:[{id,field:value}],drop?:[partId],focus?:[partId],at?,compare?}. Use the ids that are on the board. When you drop an object, drop the links that touch it.
- A process starts at at:0. Move at to the moment you are explaining: seconds when the board has a clock or a capacitor, otherwise the number of the step. Left out, at means the last frame on a new board and no change on a revise.
- If nobody gave you an instance, make one up, set example:true and say aloud that it is an example. Never make up a missing number in a problem the learner brought. Say what is missing.
- A quantity you will vary: vars:[{name,value,min,max,step,unit?}], then "$name" as the whole value of a number field. The learner gets a slider. track:"name" plots the reading against it. track:true follows the clock.
- The syntax examples show form only. Never reuse their data.
- Nothing here fits: use plane, plot, diagram, scene, table or another ordinary action. A sketch of objects outside these laws is a scene (is:"box" for a crate).

${engines.map(({ domain, guide }) => `### ${domain}\n${guide}`).join('\n')}`;
/** 正看着的那块板叫什么、怎么接着改；没有就看题目大概用得上哪两种。 */
export function boardHint(view, scope) {
    if (view?.lecture.cursor) {
        const played = playedParts(view, progressOf(view).current);
        const board = elementsOf(played, true);
        const hand = view.lecture.raised ? handsOf(view.lecture).at(-1) : undefined;
        const actions = played.flatMap(({ steps }) => steps.flatMap(stepActions));
        const crossed = new Set(actions.flatMap((a) => (a.type === 'cross' && !a.snippet ? [a.target] : [])));
        const circled = hand?.edit?.target ?? pointedBoard(played, hand?.asked);
        const ids = circled ? [circled] : actions.flatMap((a) => ('id' in a ? [a.id] : 'target' in a ? [a.target] : [])).reverse();
        for (const id of ids) {
            const item = board.get(id);
            const verb = item?.type === 'chalk' ? 'revise' : item?.type === 'physics' ? 'tune' : item?.type === 'schematic' ? 'rewire' : undefined;
            if (!verb || crossed.has(id))
                continue;
            if (hand?.edit)
                return `\nThe learner changed a copy of board "${id}". That copy is already on your first step, so do not draw it again.`;
            return `\n${circled ? 'The learner circled' : 'The last drawing in front of the learner is'} board "${id}". To change it: ${verb} with target "${id}", only what changes. To look at it again: show.`;
        }
    }
    const likely = new Set();
    for (const text of [scope.now, scope.selected ? scope.points?.[scope.selected - 1] : undefined, scope.ask, scope.title, scope.segment]) {
        if (!text || likely.size > 1)
            continue;
        for (const { engine } of candidates({ text, context: scope.title, id: 'figure', zh: view?.lecture.locale !== 'en' }).slice(0, 2))
            likely.add(engine.domain);
    }
    return likely.size ? `\nLive board kinds that may fit: ${[...likely].slice(0, 2).join(', ')}. Any other kind in the manual is open to you too.` : '';
}
/** 这一节用得上哪几样素材、各要填什么。卡上点了名的排最前，其次是他刚问的和选中的那一点。放不下就只报名字。 */
export function shelfHint(scope, asked, room) {
    const { now, selected, points = [], segment, title, ask } = scope;
    const named = asked.flatMap((name) => materialOf(name) ?? []);
    const found = materialsIn([now, selected ? points[selected - 1] : undefined, segment, title, ask, ...(selected ? [] : points)]);
    const fit = [...new Set([...named, ...found])].slice(0, 4);
    if (!fit.length)
        return '';
    const head = '\nKit materials that fit this lesson. chalk {id, domain:"kit", parts:[{id:"m", kind:"use", of:name, ...inputs}, ...your own parts]}. Fill in the values of the case you teach. Put the one you will use in "see" by its name:';
    const lines = [];
    let left = room - head.length;
    for (const one of fit) {
        const full = materialLine(one), line = full.length + 1 <= left ? full : '- ' + one.name;
        left -= line.length + 1;
        if (left >= 0)
            lines.push(line);
    }
    return lines.length ? [head, ...lines].join('\n') : '';
}
/** 每一步画完以后，图上算出来的是什么。回给导师，下一段照着说，不用自己再算一遍。 */
export function liveFacts(steps, onBoard) {
    const known = new Map(onBoard);
    return steps.flatMap((step, i) => stepActions(step).flatMap((action) => {
        noteElement(known, action);
        if (action.type !== 'chalk' && action.type !== 'revise')
            return [];
        const scene = known.get(action.type === 'chalk' ? action.id : action.target);
        if (scene?.type !== 'chalk')
            return [];
        const left = standing(scene, false, steps.map((one) => spokenIn(one)).join(' ; '));
        // 没说到的数，图上先写成「?」：导师要知道，说出来它才露
        return [`step ${i + 1}: ${facts(scene, false)}${left.length ? `. Nobody says these in this part, so they stand as "?" on the picture until a line does: ${left.join(', ')}` : ''}`];
    }));
}
//# sourceMappingURL=live-board.js.map