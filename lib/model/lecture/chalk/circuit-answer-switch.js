import { stepActions, stepKey } from '../types.js';
import { solve } from './circuit-solve.js';
import { clean, givens } from './circuit-values.js';
import { inspect, revise } from './state.js';
export const questionSplit = (s) => /分流|支路.{0,24}(?:电流|多少|哪条)|(?:电流|安|分成).{0,28}(?:分到|各分|怎么分|一半|哪条|各是)|current split|branch currents?|split (?:the )?current/i.test(s);
const closing = /闭合|合上|接通|\bclos(?:e[ds]?|ing)\b/i;
const opening = /断开|拉开|打开|\bopen(?:s|ing|ed)?\b/i;
const amps = /电流|几安|多少安|\b(?:current|amps?|amperes?)\b/i;
/** Hide the measured result even if a switch or branch is ambiguous.
 * Ambiguity must never be a reason to reveal the pre-change reading. */
export function switchQuestion(scene, q) {
    return scene.domain === 'circuit' && scene.parts.some(p => p.kind === 'switch') &&
        scene.parts.every(p => ['resistor', 'r', 'source', 'battery', 'v', 'voltage', 'switch'].includes(p.kind)) &&
        (closing.test(q) || opening.test(q)) && (amps.test(q) || questionSplit(q));
}
const normalize = (s) => clean(s.replace(/(\d)\s*(毫|微)?安(?:培)?(?![装全])/g, '$1$2A'));
const same = (x, y) => Math.abs(x - y) <= 1e-8 * Math.max(Math.abs(x), Math.abs(y));
/** Check the answer, never the learner's selection or distractors. Stop at a
 * change of subject: a later reading may belong to another branch or supply. */
function agrees(text, old, next) {
    const target = normalize(text).split(/另一(?:条|支|路)|其[他余]支路|总电流|电源一共|the other (?:branch|path)|total current/i)[0];
    const readings = givens(target).filter(v => v.unit === 'A');
    const relation = /^(?:电流)?(?:变大|增大|上升|增加|increases?|rises?|变小|减小|下降|减少|decreases?|drops?)[.!。！\s]*$/i;
    if (relation.test(target.trim())) {
        const up = /变大|增大|上升|增加|increases?|rises?/i.test(target);
        return !same(old, next) && up === (next > old);
    }
    for (const [i, v] of readings.entries()) {
        const to = readings[i + 1];
        // “从 2 A 增到 6 A” gives two conditions, not two competing results.
        const link = to && /(?:从|由|\bfrom)$/i.test(v.left) ? target.slice(v.end, to.start).trim() : '';
        if (/^(?:(?:变|增大?|涨|升高?|上升|降低?|减小?|下降|增加|减少)?[到至]|to)$/i.test(link)) {
            if (!same(v.value, old) || /增|升|涨/.test(link) && next <= old || /降|减/.test(link) && next >= old)
                return false;
        }
        else if (!same(v.value, next))
            return false;
    }
    if (/不变|没(?:有)?变|保持原|unchanged|stays? the same/i.test(target) && !same(old, next))
        return false;
    return true;
}
/** A verbal switch operation is not a change of resistance. Resolve the named
 * branch on the actual board, toggle only its one switch in a copy, then ask
 * the same solver used by the interactive drawing. */
function switchChange(scene, resolved, ask, reply) {
    const q = normalize(ask.question);
    if (!switchQuestion(resolved, q) || !amps.test(q) || opening.test(q) === closing.test(q))
        return;
    if (!/开关|\bswitch\b|(?:^|[^a-z0-9])(?:sw|s|k)\d+\b/i.test(q))
        return;
    if (/(?:不|别|勿|没|未|禁止)[^。？！，,;；!?\n]{0,18}(?:闭合|合上|接通|打开|断开|拉开)|\b(?:don['’]t|isn['’]t|without|never)\b/i.test(q))
        return;
    if (/之前|以前|(?:闭合|合上|接通|打开|断开|开关)\s*(?:开关\s*)?(?:[SK]\d+\s*)?前|改接|换[成为掉]|改[成为]|拆|加上|再接|反接|短接|翻倍|减半|总电流|干路|电压|功率|哪[条只]|两条|各自|分别|before|instead|replace|remove|rewire|double|halve|total current|voltage|power|which (?:branch|resistor)|\bnot\b/i.test(q))
        return;
    const initial = solve(resolved);
    const parts = initial.net.edges, switches = parts.filter(p => p.kind === 'switch'), sw = switches[0];
    if (!sw || switches.length !== 1 || parts.filter(p => p.kind === 'source').length !== 1)
        return;
    const words = q.match(/[A-Za-z][A-Za-z0-9_]*/g)?.map(w => w.toLowerCase()) ?? [];
    if (words.some(w => /^(?:(?:sw|s|k)\d*|r\d+)$/.test(w) && !parts.some(p => p.id.toLowerCase() === w)))
        return;
    const values = givens(q);
    if (values.some(v => v.unit !== 'Ω' || v.symmetric) || values.length > 1)
        return;
    const rs = parts.filter(p => p.kind === 'resistor');
    const named = rs.filter(p => words.includes(p.id.toLowerCase()));
    const matches = named.length ? named : rs.filter(p => p.value === values[0]?.value);
    const r = matches[0];
    if (!r || matches.length !== 1 || values.length && values[0].value !== r.value)
        return;
    const marked = parts.filter(p => p.find && p.id !== r.id && p !== sw).map(p => ({ id: p.id, find: undefined }));
    const action = { type: 'revise', target: scene.id, focus: [r.id],
        set: [...marked, { id: r.id, find: 'current' }, { id: sw.id, closed: closing.test(q), ...(sw.find ? { find: undefined } : {}) }] };
    const changed = revise(scene, action);
    if (!changed.ok || changed.study.prediction?.unit !== 'A')
        return;
    const old = Math.abs(initial.branch.get(r.id).i), next = Math.abs(changed.study.prediction.value);
    if (agrees(ask.answer ?? '', old, next) && agrees(reply, old, next))
        return { scene: changed.scene, action };
}
export function switchedAnswer(scene, resolved, ask, reply) {
    return switchChange(scene, resolved, ask, reply)?.scene;
}
/** An instant answer stores speech only. Replay the same local change the
 * learner sees when raising a hand or adjusting the revealed circuit. Never
 * append it to the original question or to later lesson segments. */
export function switchAtAnswer(played, answer) {
    if (!answer.instant || answer.kind !== 'answer' || !answer.anchor || answer.steps.some(s => stepActions(s).length))
        return;
    const parent = played.find(p => p.kind === 'lesson' && stepKey(p.id, p.steps.length - 1) === answer.anchor);
    const ask = parent?.steps.at(-1)?.do;
    if (!parent || parent.reply === undefined || ask?.type !== 'ask' || !amps.test(ask.question) ||
        !(closing.test(ask.question) || opening.test(ask.question)))
        return;
    // The question may show a drawing from a previous segment. Include only
    // drawings actually used here, with edits already played up to the question.
    const touched = new Set(parent.steps.flatMap(stepActions).flatMap(a => 'id' in a ? [a.id] : 'target' in a ? [a.target] : []));
    const actions = played.filter(p => p.seq <= parent.seq).flatMap(p => p.steps.flatMap(stepActions));
    const pictures = actions.filter(a => 'id' in a && touched.has(a.id) &&
        (a.type === 'chalk' || a.type === 'scene' || a.type === 'physics' || a.type === 'diagram'));
    const pic = pictures[0];
    if (pictures.length !== 1 || pic?.type !== 'chalk' || pic.domain !== 'circuit' || pic.guess)
        return;
    let snap = inspect(pic);
    for (const a of actions) {
        if (!('target' in a) || a.target !== pic.id)
            continue;
        if (a.type === 'cross' || !snap.ok)
            return;
        if (a.type === 'revise')
            snap = revise(snap.scene, a);
    }
    if (snap.ok)
        return switchChange(snap.scene, snap.resolved, ask, answer.steps.map(s => s.say).join(' '))?.action;
}
//# sourceMappingURL=circuit-answer-switch.js.map