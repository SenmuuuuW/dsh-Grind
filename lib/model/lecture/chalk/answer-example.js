/** Two temporary views of a solved example. The same transaction is used
 * when the student raises a hand on that frame. Never mutate a lesson or
 * invent a new problem from a choice, from student text or from a guess. */
import { preparedReply, skipExplanation } from '../instant.js';
import { rightOf, judged, verdictFirst } from '../ask.js';
import { grown } from '../scene.js';
import { checkGrow } from '../scene-check.js';
import { stepActions, stepKey } from '../types.js';
import { exampleTitle, neighbourShape } from './graph-premise.js';
import { network } from './graph-data.js';
import { revise } from './state.js';
/** Start only with the *example* path we supplied at the local rule.
 * Cutting alternate links leaves pairs, or a final triple for odd n.
 * Verify both invariants on the resulting graph before showing it. */
function counterexample(scene, reply) {
    if (scene.domain !== 'graph' || !scene.example || scene.title !== exampleTitle(true) || scene.guess ||
        scene.vars?.length || !/(?:不一定|互不相连|互相不连|几摊|几组|几块|没法互通)/.test(reply))
        return;
    const { vertices, edges, algorithm, walk } = network(scene);
    const count = vertices.length;
    if (count < 4 || algorithm !== 'none' || walk?.property && walk.property !== 'none' || edges.length !== count - 1 ||
        edges.some((e, i) => e.u !== i || e.v !== i + 1))
        return;
    const drop = edges.filter(e => e.u % 2 === 1 && e.u < count - 2).map(e => e.id);
    const action = { type: 'revise', target: scene.id, drop, focus: [] };
    const next = revise(scene, action);
    if (!next.ok)
        return;
    const shape = neighbourShape(next.resolved);
    if (!shape || shape.isolated.length || shape.groups.length < 2)
        return;
    const names = shape.groups.flat();
    if (new Set(names).size !== count)
        return;
    // If the explanation names particular pairs or groups, honour those
    // claims. Decline ambiguous prose rather than illustrate another example.
    const text = reply.replace(/[\s$]/gu, '');
    if (/(?:两|二|三|四|五|六|[0-9])(?:组|摊|块|个分量)|[→←↔]|甲|乙|丙|丁/.test(text))
        return;
    const labels = shape.groups.flatMap((group, k) => group.map(name => [name, k]));
    const owner = new Map(labels);
    const mentioned = text.replace(/([A-Za-z])(?:就|也|则)?(?:始终|永远|根本|无论如何)?(只连|只接|连着|走不到|到不了|不能到达|不通)([A-Za-z])/gu, (_, a, word, b) => {
        const same = owner.get(a) === owner.get(b);
        const adjacent = /连|接/.test(word);
        return a !== b && owner.has(a) && owner.has(b) && same === adjacent &&
            (!adjacent || shape.groups[owner.get(a)].length === 2) ? '' : '?';
    });
    if (/[?A-Za-z\d]/.test(mentioned))
        return;
    return { ...action, title: '反例 · 每个点都有邻居，却分成 ' + shape.groups.length + ' 组' };
}
const vector = /^(\d+(?:\.\d+)?) N 向([左右])$/;
function equilibrium(parts, target, right, reply) {
    const arrows = parts.filter(p => p.is === 'line' && p.arrow);
    const applied = arrows.find(p => p.look === 'plain'), trial = arrows.find(p => p.look === 'ghost');
    const load = vector.exec(parts.find(p => p.text === '推力')?.note ?? '');
    const label = parts.find(p => p.text === '假设摩擦'), cap = vector.exec(label?.note ?? '');
    if (!label || !trial || !applied || !cap || !load || arrows.length !== 2 || !parts.some(p => p.note === '静止') ||
        !parts.some(p => p.text === '地面最多可提供 ' + cap[1] + ' N 摩擦力'))
        return;
    const F = Number(load[1]), max = Number(cap[1]), dir = cap[2];
    const key = right.replace(/[\s$，,]/g, '').match(/^(\d+(?:\.\d+)?)(?:N|牛顿?)(?:方向)?向([左右])$/u);
    if (!(max > F && F > 0) || dir === load[2] || !key || Number(key[1]) !== F || key[2] !== dir)
        return;
    const { x, y, x2 } = applied;
    if (x === undefined || y === undefined || x2 === undefined || trial.x2 === undefined || x !== trial.x || y !== trial.y ||
        applied.y2 !== y || trial.y2 !== y || Math.sign(x2 - x) !== (dir === '左' ? 1 : -1) ||
        Math.abs((trial.x2 - x) * F + (x2 - x) * max) > 1e-7 * max)
        return;
    // A wrong option can be discussed first. Only endorse a consistent
    // conclusion, and never read an equation's terms as measured forces.
    const end = reply.split(/答案是|所以|因此|只能是|必须/).at(-1).replace(/[\s$]/g, '');
    const forces = [...end.matchAll(/(\d+(?:\.\d+)?)(?:N|牛顿?)/gu)];
    if (!forces.length || Number(forces[0][1]) !== F || end.includes('向' + load[2]) ||
        !reply.includes('向' + dir) || /不(?:是|等于|能是|会是)$/.test(end.slice(0, forces[0].index)))
        return;
    const ids = new Set(parts.map(p => p.id));
    let id = 'friction';
    while (ids.has(id))
        id += 'a';
    const change = { type: 'grow', target,
        change: [{ id: trial.id, look: 'gone' }, { id: label.id, text: '静摩擦力', note: load[1] + ' N 向' + dir, look: 'bright', tone: 'right' }],
        add: [{ id, is: 'line', x, y, x2: 2 * x - x2, y2: y, arrow: true, look: 'bright', tone: 'right' }] };
    return checkGrow(parts, change).length ? undefined : change;
}
export function solvedExample(parent, reply) {
    const ask = parent.steps.at(-1)?.do;
    if (parent.kind !== 'lesson' || parent.dropped || parent.reply === undefined || ask?.type !== 'ask' || !reply.trim())
        return;
    const right = rightOf(ask);
    if (!right || !ask.replies)
        return;
    // A wrong choice may have acquired a verdict prefix; a skipped choice may
    // use the correct explanation. Match the spoken reply, not a distractor.
    const ready = preparedReply(parent, parent.reply);
    const expected = parent.reply === null ? skipExplanation(ask) :
        ready && verdictFirst(ready, judged(ask, parent.reply), 'zh');
    if (!expected || expected.trim() !== reply.trim())
        return;
    const actions = parent.steps.flatMap(stepActions);
    const pictures = actions.filter(a => a.type === 'scene' || a.type === 'chalk' || a.type === 'physics' || a.type === 'diagram' || a.type === 'schematic');
    const base = pictures[0];
    if (pictures.length !== 1 || !base || actions.some(a => a.type === 'cross' && a.target === base.id))
        return;
    if (base.type === 'chalk' && base.domain === 'graph' && base.example && !base.guess &&
        !base.parts.some(p => p.kind === 'edge') && /^(?:不一定|未必|不保证)/.test(right) && /连通|走到|走得到|到达|走通/.test(ask.question)) {
        const edits = actions.filter(a => a.type === 'revise' && a.target === base.id);
        const turn = edits[0];
        if (edits.length !== 1 || turn?.type !== 'revise' || turn.title !== exampleTitle(true))
            return;
        const next = revise(base, turn);
        if (next.ok)
            return counterexample(next.scene, reply);
    }
    if (base.type === 'scene' && parent.steps[0]?.beside === base && /摩擦力/.test(ask.question) &&
        base.label === '静止的箱子 · 水平推力和地面摩擦力的上限') {
        const edits = actions.filter(a => a.type === 'grow' && a.target === base.id);
        const turn = edits[0];
        if (edits.length === 1 && turn?.type === 'grow')
            return equilibrium(grown(base.parts, turn), base.id, right, reply);
    }
}
export function exampleAtAnswer(played, answer) {
    if (!answer.instant || answer.kind !== 'answer' || !answer.anchor || answer.steps.some(s => stepActions(s).length))
        return;
    const parent = played.find(s => s.kind === 'lesson' && stepKey(s.id, s.steps.length - 1) === answer.anchor);
    return parent && solvedExample(parent, answer.steps.map(s => s.say).join(' '));
}
//# sourceMappingURL=answer-example.js.map