import { drawnWords } from './chalk/kit-said.js';
import { materialLine, materialOf, materialsIn } from './chalk/kit-shelf.js';
import { SIGHTS } from './seen.js';
import { stepActions } from './types.js';
const NOT_DRAWN = new Set(['table', 'versus', 'brace', 'timeline', 'page', 'exam', 'clip']);
export const isDrawing = (type) => SIGHTS.has(type) && !NOT_DRAWN.has(type);
/** 方框流程图不顶数：常常只是把词框起来，说的那样东西长什么样还是看不见。 */
const shown = (type) => isDrawing(type) && type !== 'diagram';
export const drawingsOn = (onBoard) => [...onBoard.values()].flatMap(({ id, type }) => (shown(type) ? [id] : []));
/** 这一段里画了东西没有，接着旧图往下画也算。`boxes` 为假时，方框流程图和小场景不算：它们常常只是把词框起来。 */
export function drawsHere(steps, onBoard, boxes = true) {
    return steps.flatMap(stepActions).some((action) => {
        const type = 'target' in action ? onBoard.get(action.target)?.type ?? '' : action.type;
        return isDrawing(type) && (boxes || (type !== 'diagram' && type !== 'scene'));
    });
}
/** 这一步里听到的和写在板上的，式子也算：`x^2+2x` 就认得出是哪一样。 */
function wordsOf(step) {
    return [step.say, ...stepActions(step).flatMap((action) => (action.type === 'write' ? [action.text]
            : action.type === 'term' || action.type === 'derive' ? [JSON.stringify(action).replace(/\\\\/g, '\\')]
                : action.type === 'table' ? [action.label ?? '', ...action.rows.map((row) => row.join(' '))]
                    : action.type === 'ask' ? [action.question, ...(action.options ?? [])] : []))].join('\n');
}
const SIDES = /[左右](?:孩子|子树|儿子|旋)|(?:左边|左侧)[^。；]{0,12}(?:小|大)|二叉|完全树|(?:left|right) (?:child|subtree|rotation)|binary (?:search )?tree/i;
/** 拿点和线的图去画二叉树：那种图不分左右，话里说的左孩子，图上可能站在右边。 */
export function sideless({ title, steps, onBoard }) {
    const step = steps.findIndex((one) => stepActions(one).some((action) => {
        const board = 'target' in action ? onBoard.get(action.target) : action;
        return action.type !== 'light' && board?.type === 'chalk' && 'domain' in board && board.domain === 'graph';
    })) + 1;
    const told = [title, steps.map(wordsOf).join('\n')];
    if (!step || !told.some((text) => SIDES.test(text)))
        return undefined;
    const trees = ['search-tree', 'binary-tree', 'heap-steps', 'huffman'], material = materialsIn(told, 9).find(({ name }) => trees.includes(name)) ?? materialOf('binary-tree');
    return `step ${step} draws a binary tree as a graph. A graph has no left and right, so a left child may stand on the right and the picture contradicts your words. Draw it with kit instead, in a new picture:\n${materialLine(material)}`;
}
/** 图画得出来的东西又拿表格抄一遍，图却还停在老样子：他两边看，对不上。 */
export function retold({ steps, onBoard }) {
    const acts = steps.flatMap(stepActions);
    if (acts.some((one) => one.type === 'chalk' && one.domain === 'kit'))
        return undefined;
    const moved = new Set(acts.flatMap((one) => ('target' in one && one.type !== 'show' && one.type !== 'light' ? [one.target] : [])));
    for (const one of onBoard.values()) {
        if (one.type !== 'chalk' || one.domain !== 'kit' || moved.has(one.id))
            continue;
        const drawn = new Set(drawnWords(one));
        const at = steps.findIndex((step) => stepActions(step).some((action) => {
            if (action.type !== 'table')
                return false;
            const cells = [...new Set(action.rows.slice(1).flat().map((cell) => cell.trim()).filter((cell) => /[\p{L}\d]/u.test(cell)))], same = cells.filter((cell) => drawn.has(cell));
            // 光是几个数字撞上不算
            return same.length >= 5 && same.length * 2 >= cells.length && same.filter((cell) => !/^[-−\d.]+$/.test(cell)).length >= 3;
        })) + 1;
        if (at)
            return `step ${at} writes in a table what the picture ${one.id} draws, and ${one.id} still shows the old state, so the two contradict each other. Change the picture itself at that step (revise ${one.id}: set the inputs that changed, or move at), or draw the new case with kit. Keep a table only for what the picture cannot show`;
    }
    return undefined;
}
/** 标题就在说它，或者有两步在说它，才是这一段的正事；顺口提一句的不算。 */
export function undrawnMaterial({ kind, title, steps, onBoard, topic }) {
    if (kind !== 'lesson' || steps.length < 3)
        return undefined;
    if (steps.flatMap(stepActions).some((one) => shown('target' in one ? onBoard.get(one.target)?.type ?? '' : one.type)))
        return undefined;
    const told = steps.map(wordsOf);
    // 说得最多的那一样才是正事
    const times = ({ cue }) => told.filter((text) => cue.test(text)).length + (cue.test(title) ? 1 : 0);
    const named = materialsIn([title, told.join('\n')]).filter((one) => times(one) >= 2 && told.some((text) => one.cue.test(text))).sort((a, b) => times(b) - times(a))[0];
    const meant = named || !topic || drawingsOn(onBoard).length ? undefined : materialsIn([topic])[0], material = named ?? meant;
    if (!material)
        return undefined;
    const step = told.findIndex((text) => material.cue.test(text)) + 1;
    // 前面已经摆过这一样：接着往下推式子就行；要是拿表格把新情形列了一遍，图就该跟着换。轮到他自己做的，不替他画
    const old = [...onBoard.values()].find((one) => one.type === 'chalk' && one.parts.some(({ of }) => of === material.name)), end = steps.at(-1)?.do;
    if (old) {
        if ((end?.type === 'ask' && !end.options) || !steps.flatMap(stepActions).some(({ type }) => type === 'table' || type === 'fill' || type === 'versus'))
            return undefined;
        return { step, material, message: `step ${step} speaks of something with a shape (${material.title[1]}); its picture ${old.id} stays behind on the board, and here the learner has only a table or words. The same case: bring ${old.id} back at this step (show, or revise it to the state you describe). Other values: draw the new case, then speak to it:\n${materialLine(material)}` };
    }
    if (meant)
        return { step: 0, material, message: `the learner has asked about something with a shape (${material.title[1]}) and has seen no picture of it yet, only text, formulas, a table or boxes. The shelf of kit has it. Show this very case in this part with its own values, then speak to it:\n${materialLine(material)}` };
    return {
        step, material,
        message: `step ${step} speaks of something with a shape (${material.title[1]}), and the learner has only text, formulas, boxes or a page in front of them. The shelf of kit has it. Show this very case at step ${step} with its own values, then speak to it:\n${materialLine(material)}`,
    };
}
//# sourceMappingURL=undrawn.js.map