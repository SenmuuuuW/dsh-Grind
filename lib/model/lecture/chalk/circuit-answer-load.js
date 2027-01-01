/** An ordinary question can replace one parallel load. Never change the board
 * while asking, or infer a new resistor from a distractor or learner reply. */
import { stepActions, stepKey } from '../types.js';
import { metric, nodeName } from './circuit-net.js';
import { solve } from './circuit-solve.js';
import { clean, givens } from './circuit-values.js';
import { inspect, revise } from './state.js';
const edit = /换[成为到]|改[成为到]|调(?:整)?[到为]|增至|降至|\b(?:replace|change|swap|set)(?:d|s|ing)?\b/i;
const to = /(?:替?换[成为到]|改[成为到]|调(?:整)?[到为]|增至|降至|\b(?:with|for|to)\b)\s*(?:一(?:个|只)|an?\b)?$/i;
const total = /总(?:的)?电流|干路|总共流出|电源(?:的|输出的?|送出的?|流出的?)?电流|\b(?:supply|total|source|overall) current\b/i;
const normalize = (s) => clean(s.replace(/\\[dt]?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1/$2'))
    .replace(/(\d)\s*(毫|微)?安(?:培)?(?![装全])/g, '$1$2A').replace(/\\div|÷/g, '/');
const same = (a, b) => Math.abs(a - b) <= 1e-8 * Math.max(Math.abs(a), Math.abs(b));
const flow = (s, e) => Math.abs(s.branch.get(e.id).i);
/** Eligibility for concealment is intentionally broader than safe replay. */
export function loadQuestion(scene, q) {
    if (scene.domain !== 'circuit' || scene.guess || scene.parts.length < 3 || !edit.test(q) ||
        !/电流|干路|几安|多少安|current|amperes?|\bamps?\b/i.test(q) || !/欧|Ω|电阻|[Rr]\d|ohms?|resistor/i.test(q))
        return false;
    const src = scene.parts.find(p => ['source', 'battery', 'v', 'voltage'].includes(p.kind));
    if (!src)
        return false;
    const pair = [nodeName(String(src.a)), nodeName(String(src.b))];
    return scene.parts.every(p => p === src || ['resistor', 'r'].includes(p.kind) &&
        pair.includes(nodeName(String(p.a))) && pair.includes(nodeName(String(p.b))));
}
// null = no reference; undefined = contradictory or ambiguous reference.
function which(text, rs, update) {
    const names = text.match(/[a-z][a-z0-9_]*/gi)?.map(x => x.toLowerCase()) ?? [];
    if (names.some(name => /^r\d+$/.test(name) && !rs.some(p => p.id.toLowerCase() === name)))
        return;
    const named = rs.filter(p => names.includes(p.id.toLowerCase()));
    const values = givens(text).filter(g => g.unit === 'Ω');
    if (!named.length && !values.length)
        return null;
    const found = (named.length ? named : rs).filter(p => values.every(g => same(g.value, p.value) ||
        update?.part === p && same(g.value, update.value)));
    if (named.length <= 1 && found.length === 1)
        return found[0];
}
function replacement(net, q) {
    const { edges } = net.net;
    const source = edges.find(p => p.kind === 'source');
    const rs = edges.filter(p => p.kind === 'resistor');
    if (!source || !(source.value > 0) || rs.length < 2 || rs.length + 1 !== edges.length ||
        rs.some(p => ![source.a, source.b].includes(p.a) || ![source.a, source.b].includes(p.b)))
        return;
    if (/(?:不|别|勿|没|未|禁止)[^。？！，,;；!?\n]{0,15}(?:换|改|调)|之前|换前|改前|原先的电流|改接|串联|开关|增接|加上|再接|拆|断开|反接|翻倍|减半|功率|哪个|哪条|分别|各自|或者|\b(?:not|never|without|before|which|instead|and then|or|add|remove|series|rewire|power|voltage)\b|don['’]t/i.test(q))
        return;
    const values = givens(q);
    if (values.some(g => g.symmetric || g.value <= 0 || !(g.unit === 'Ω' || g.unit === 'V' && same(g.value, source.value))))
        return;
    const replacements = values.filter(g => g.unit === 'Ω' && to.test(g.left));
    const change = replacements[0];
    if (!change || replacements.length !== 1 || edit.test(change.right))
        return;
    const part = which(change.left.replace(to, ''), rs);
    if (!part || same(part.value, change.value) || /增至$/.test(change.left) && change.value < part.value ||
        /降至$/.test(change.left) && change.value > part.value)
        return;
    const asked = which(change.right, rs, { part, value: change.value });
    if (asked === undefined)
        return;
    const other = /另(?:一|外)|没换|未换|不换|other|unchanged branch/i.test(change.right);
    const target = total.test(change.right) ? (!asked && !other ? source : undefined) :
        other ? (!asked && rs.length === 2 ? rs.find(r => r !== part) : asked !== part ? asked : undefined) :
            asked ?? (/(?:这|该)(?:只|个|条|电阻|支路)|换[过后]的|its current/i.test(change.right) ? part : undefined);
    if (target)
        return { source, rs, part, value: change.value, target };
}
const prior = /原来|原先|换(?:之)?前|改(?:之)?前|起初|最初|以前|\b(?:before|previously|originally|was)\b/i;
const unchanged = /不变|没(?:有)?变|保持原|没有变化|不会变|unchanged|stays? the same/i;
const more = /变大|增大|增加|升高|上升|涨到|升至|升到|增到|增至|increases?|rises?/i;
const less = /变小|减小|减少|降低|下降|减至|降到|降至|decreases?|drops?/i;
/** Numeric claims belong to a specific branch and a particular side of
 * the edit. Do not accept a correct result attached to a different U/R. */
function evidence(raw, r, before, after) {
    const { source, part, target, rs, value } = r;
    let backed = false, subject = target;
    const line = normalize(raw).replace(/(\d+(?:\.\d+)?)\s*((?:变|升|增|降|减)?[到至]|→|->|to)\s*(\d+(?:\.\d+)?)\s*([mμ]?A)\b/gi, '$1 $4 $2 $3 $4');
    for (const clause of line.split(/[,;\n]|(?=[。!?])/)) {
        if (/^[。!?]/.test(clause))
            subject = target;
        const text = clause.replace(/^[。!?]/, '').trim();
        if (!text || /^(?:不是|并非|别以为|很容易想成|很容易以为)|误会|误以为/.test(text))
            continue;
        const inputs = givens(text);
        if (inputs.some(g => g.unit === 'V' && !same(g.value, source.value)))
            return false;
        const currents = inputs.filter(g => g.unit === 'A');
        const branch = which(text, rs, { part, value });
        if (total.test(text))
            subject = source;
        else if (branch)
            subject = branch;
        else if (branch === undefined && (currents.length || inputs.some(g => g.unit === 'Ω')))
            return false;
        else if (/另一条|另一支|other branch/i.test(text) && rs.length === 2 && target !== source)
            subject = rs.find(p => p !== target);
        const old = flow(before, subject), next = flow(after, subject);
        const oldOnly = prior.test(text) && !/(?:变|改|换|降|升|减小|增加)[为成到至]|现在|\bnow\b/i.test(text);
        const sign = same(old, next) ? 0 : Math.sign(next - old);
        const claim = unchanged.test(text) ? 0 : more.test(text) ? 1 : less.test(text) ? -1 : undefined;
        if (claim !== undefined && !/电压|阻值|电阻(?:变|增|减)|voltage|resistance/i.test(text)) {
            if (sign !== claim)
                return false;
            if (subject === target)
                backed = true;
        }
        for (const [j, g] of currents.entries()) {
            const nextLabel = currents[j + 1];
            const from = nextLabel && (/(?:从|由|\bfrom)$/i.test(g.left) || /^(?:→|->)/.test(g.right));
            if (!same(g.value, from || oldOnly ? old : next))
                return false;
            if (!from && !oldOnly && subject === target)
                backed = true;
        }
        const expr = /(?<![.\d])(\d+(?:\.\d+)?)\s*(V)?\s*([/+])\s*(\d+(?:\.\d+)?)\s*([kKm]?Ω)?\s*=\s*(\d+(?:\.\d+)?)\s*([mμ]?A)?/gi;
        for (const m of text.matchAll(expr)) {
            const a = Number(m[1]), b = Number(m[4]), x = Number(m[6]);
            const net = oldOnly ? before : after;
            const scale = m[7] === 'mA' ? 1e-3 : m[7] === 'μA' ? 1e-6 : 1;
            const result = x * scale, expected = flow(net, subject);
            if (!same(result, expected))
                return false;
            if (m[3] === '/') {
                const d = m[5] ? b * (m[5] === 'mΩ' ? .001 : m[5] === 'Ω' ? 1 : 1000) : b;
                const resistance = subject === part && !oldOnly ? value : subject.value;
                if (subject === source || !same(a, source.value) || !same(d, resistance) || !same(a / d, result))
                    return false;
            }
            else {
                const readings = rs.map(p => flow(net, p));
                if (subject !== source || rs.length !== 2 || !same(a + b, x) || ![a, b].every(n => readings.some(i => same(n * scale, i))))
                    return false;
            }
            if (subject === target && !oldOnly)
                backed = true;
        }
    }
    return backed;
}
function changeLoad(scene, resolved, ask, reply) {
    const q = normalize(ask.question);
    if (!loadQuestion(resolved, q) || !reply.trim() || ask.question.length > 600 || reply.length > 2000 || scene.id !== resolved.id || scene.domain !== 'circuit' || scene.guess)
        return;
    const before = solve(resolved);
    const request = replacement(before, q);
    if (!request)
        return;
    const { target, source, rs, part, value } = request;
    const action = { type: 'revise', target: scene.id,
        title: part.id + ' · ' + metric(part.value, 'Ω', 7) + ' → ' + metric(value, 'Ω', 7),
        focus: target === source ? [source.id, ...rs.map(p => p.id)] : [target.id, source.id],
        set: before.net.edges.filter(p => p === part || p === target || p.find).map(p => ({
            id: p.id, ...(p === part ? { value } : {}), ...(p === target ? { find: 'current' } : p.find ? { find: undefined } : {})
        })) };
    const changed = revise(scene, action);
    if (!changed.ok || changed.study.prediction?.unit !== 'A')
        return;
    const after = solve(changed.resolved);
    // A shared knob could also have moved the supply or a second resistor.
    if (before.net.edges.some((p, i) => {
        const n = after.net.edges[i];
        return !n || n.id !== p.id || p.a !== n.a || p.b !== n.b || p.kind !== n.kind || n.value !== (p === part ? value : p.value);
    }))
        return;
    if (!evidence(ask.answer ?? '', request, before, after) || !evidence(reply, request, before, after))
        return;
    return { scene: changed.scene, action };
}
export function loadAnswer(scene, resolved, ask, reply) {
    return changeLoad(scene, resolved, ask, reply)?.scene;
}
/** Match the answered picture when a hand refers to this exact instant.
 * The instructor's lesson and later segments keep their original conditions. */
export function loadAtAnswer(played, answer) {
    if (!answer.instant || answer.kind !== 'answer' || !answer.anchor || answer.steps.some(s => stepActions(s).length))
        return;
    const parent = played.find(p => p.kind === 'lesson' && stepKey(p.id, p.steps.length - 1) === answer.anchor);
    const ask = parent?.steps.at(-1)?.do;
    if (!parent || parent.reply === undefined || ask?.type !== 'ask' || !edit.test(ask.question))
        return;
    const touched = new Set(parent.steps.flatMap(stepActions).flatMap(a => 'id' in a ? [a.id] : 'target' in a ? [a.target] : []));
    const actions = played.filter(p => p.seq <= parent.seq).flatMap(p => p.steps.flatMap(stepActions));
    const pictures = actions.filter(a => 'id' in a && touched.has(a.id) &&
        (a.type === 'chalk' || a.type === 'scene' || a.type === 'physics' || a.type === 'diagram' || a.type === 'schematic'));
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
        return changeLoad(snap.scene, snap.resolved, ask, answer.steps.map(s => s.say).join(' '))?.action;
}
//# sourceMappingURL=circuit-answer-load.js.map