import { preview } from './rig-edit.js';
import { followEdit } from './rig-follow.js';
import { isCouple, mul, n, sub, text } from './rig-geo.js';
import { draft } from './rig-input.js';
import { canPredict, reading, solve, validate } from './rig-solve.js';
import { facts, insight, predictLabel, reactionName } from './rig-teach.js';
import { follow, score } from './rig-words.js';
const guide = 'rig 平面刚体的力臂/力矩、支反力。setup{about:"A",length:"m"/"cm"/"mm",force:"N"/"kN",ask:"arm"/"moment"/"sum"/"reaction",target:"R"}，target 必须填相应支座或力的真实 id（例如 roller 的 id 是 R 才填 R）。point{x,y} 或 point{on:"AB",d:2} 距梁起点，t 表比例。beam{from:"A",to:"B"} 多杆刚接。pin/roller/fixed{at:"A"}，force{at:"P",value:10,angle:30} 角从 +x 逆时针度，或 fx,fy，load 默认向下。weight{at,mass,g}，couple{at,value}，distributed{from,to,w,w2?}，cable{from,to,tension?}、spring{from,to,k,rest} 的 to 是外部挂点。at:1 垂距，2 力矩，3 支反力。猜题省略 at。例 parts:[{id:"A",kind:"point",x:0,y:0},{id:"B",kind:"point",x:3,y:0},{id:"AB",kind:"beam",from:"A",to:"B"},{id:"F",kind:"force",at:"B",value:8,angle:30}]';
function speech(r, zh) {
    const t = text(zh), why = insight(r, zh);
    if (r.final && r.ask === 'reaction' && r.result)
        return why + t(' 所以 ', ' So ') + reactionName(r.result, zh, r) + (zh ? '。' : '.');
    if (r.at === 1 && r.selected?.offset !== undefined && r.selected.start)
        return why + t(`合力 ${n(r.selected.magnitude)} ${r.u}。`, ` Resultant ${n(r.selected.magnitude)} ${r.u}.`);
    return why;
}
function variation(r, zh) {
    const a = r.selected, b = r.beams[0];
    if (!a || !b)
        return;
    const t = text(zh);
    let edit, reason = '';
    if (r.ask === 'balance') {
        edit = { set: [{ id: 'ref', about: b.b.id }] };
        reason = t('把矩心挪到另一端。合力为 0，换点后力偶矩仍相同。', 'Move the reference to the other end. Zero net force makes the couple independent of that choice.');
    }
    else if (a.p.kind === 'force' && a.p.angle === 30) {
        edit = { set: [{ id: a.id, angle: 90 }], focus: [a.id] };
        reason = t('杆长和力都没变，改成垂直拉。现在力臂等于整段杆长。', 'Keep the rod length and force. Pull perpendicularly and the full length becomes the moment arm.');
    }
    else if (a.p.kind === 'spring') {
        edit = { set: [{ id: 'C', x: 4 }] };
        reason = t('把外部挂点靠近，距离小于原长，拉力就变成推力。', 'Move the anchor closer than the rest length. The spring now pushes.');
    }
    else if (r.result?.channel.p.kind === 'roller' && a.a.on) {
        edit = { set: [{ id: a.a.id, d: b.len / 2 }], focus: [a.id] };
        reason = t('把同一个力挪到正中，左右力臂相等，两端各分担一半。', 'Move the same force to the middle. Equal arms make the two supports share it equally.');
    }
    if (!edit)
        return;
    const again = solve(preview(r.source, edit)), x = reading(again);
    return { do: { type: 'revise', target: r.source.id, ...edit, at: again.end },
        say: reason + (x && r.ask !== 'balance' ? ' ' + n(x.value) + ' ' + x.unit + (zh ? '。' : '.') : '') };
}
function opening(r, zh) {
    const t = text(zh), b = r.beams[0], a = r.selected;
    if (!b || !a)
        return t('举个例子。', 'For example, ');
    const L = n(b.len) + ' ' + r.l, F = n(a.magnitude) + ' ' + r.u;
    const intro = t('举个例子。', 'For example, ');
    if (a.start)
        return intro + (a.w0 === a.w1 ?
            t(`这段 ${L} 的梁，每米承受 ${a.w0} ${r.u}。`, `The ${L} beam carries ${a.w0} ${r.u} per metre. `) :
            t(`这段 ${L} 的梁，每米承受的力一路变大。`, `The load intensity increases along this ${L} beam. `));
    if (a.p.kind === 'spring')
        return intro + t(`这根弹簧原长 ${a.p.rest} ${r.l}，两头分别挂在 ${a.a.id} 和 ${a.b.id}。`, `A spring of rest length ${a.p.rest} ${r.l} joins ${a.a.id} to ${a.b.id}. `);
    if (r.ask === 'balance')
        return intro + t(`杆的两端各受 ${F} 的力，一个朝上，一个朝下。`, `Two ${F} forces act in opposite directions at the ends. `);
    if (a.p.angle === 30)
        return intro + t(`杆长 ${L}，用 ${F} 的力斜拉 ${a.a.id} 端。`, `Pull at ${a.a.id} on a ${L} rod with ${F}. `);
    return intro + t(`长 ${L} 的杆在 ${a.a.id} 受向下的力 ${F}。`, `A ${F} load pushes down at ${a.a.id} on a ${L} beam. `);
}
function plan(q) {
    if (!score(q))
        return;
    const zh = q.zh, t = text(zh);
    try {
        if (q.previous && follow(q)) {
            const edit = followEdit(q);
            if (edit) {
                const now = solve(preview(q.previous, edit));
                const clue = edit.set?.some(x => x.about) ? t('换了矩心，重新量垂距。', 'Measure the arms from the new reference. ') :
                    edit.add?.some(x => x.kind === 'force') ? t('把这支力也算进去。', 'Include this additional force. ') : '';
                return { steps: [{ do: { type: 'revise', target: q.previous.id, ...edit }, say: clue + speech(now, zh) }] };
            }
            return;
        }
        const scene = draft(q), r = solve(scene);
        const useGuess = /先猜|我先试|预测|猜猜|先试试|let me try|predict/i.test(q.text) && canPredict(r);
        const intro = scene.example ? opening(r, zh) : '';
        if (useGuess) {
            const guess = predictLabel(r, zh);
            return { steps: [{ do: { ...scene, guess }, say: intro + guess }] };
        }
        const steps = [];
        const stop = /先别算|先不要算|不(?:要)?给答案|只(?:看|列)受力|without solving|do not solve|no answer/i.test(q.text) ? 0 : r.end;
        for (let at = stop ? 1 : 0; at <= stop; at++) {
            const current = { ...scene, at };
            const step = steps.length ? { type: 'revise', target: scene.id, at } : current;
            const say = (steps.length ? '' : intro) + speech(solve(current), zh);
            if (steps.at(-1)?.say === say && at !== stop)
                continue;
            steps.push({ do: step, say });
        }
        if (scene.example && stop) {
            const extra = variation(r, zh);
            if (extra)
                steps.push(extra);
        }
        return { steps };
    }
    catch (e) {
        return { steps: [], why: e instanceof Error ? e.message : t('请检查载荷和锚点。', 'Check loads and anchors.') };
    }
}
const close = (a, b) => Math.abs(a - b) <= 1e-8 * Math.max(1e-7, Math.abs(a), Math.abs(b));
const same = (a, b) => close(a.x, b.x) && close(a.y, b.y);
function sameLoad(w, a, r, b, position) {
    if (isCouple(a.p) || isCouple(b.p))
        return isCouple(a.p) && isCouple(b.p) && close(a.couple * w.un * w.lm, b.couple * r.un * r.lm);
    if (!same(mul(a.force, w.un), mul(b.force, r.un)))
        return false;
    if (position && !same(mul(sub(a.a, w.origin), w.lm), mul(sub(b.a, r.origin), r.lm)))
        return false;
    if (a.p.kind === 'spring' && b.p.kind === 'spring' && (!close(a.delta * w.lm, b.delta * r.lm) || !close(a.span * w.lm, b.span * r.lm)))
        return false;
    if (a.start && b.start && (!close(a.span * w.lm, b.span * r.lm) || !close(a.w0 * w.un / w.lm, b.w0 * r.un / r.lm)))
        return false;
    return true;
}
export function conflict(q, actual) {
    if (actual.domain !== 'rig' || !score(q))
        return;
    try {
        const edit = follow(q) ? followEdit(q) : undefined;
        if (follow(q) && !edit)
            return;
        const expected = edit && q.previous ? preview(q.previous, edit) : draft(q);
        if (expected.example && !edit)
            return;
        const t = text(q.zh), w = solve(expected), r = solve(actual);
        if (w.beams.length === 1 && r.beams.length === 1 && !close(w.beams[0].len * w.lm, r.beams[0].len * r.lm))
            return t('这根杆的长度和原题不符，请连单位一起核对。', 'Check beam length and units against the question.');
        const position = r.origin.id === w.origin.id || !!r.config?.about && !!w.config?.about;
        if (edit?.set?.some(x => x.about) && w.nodes.some(a => a.id === r.origin.id) && w.origin.id !== r.origin.id)
            return t('请改用学生指定的矩心。', 'Use the requested moment centre.');
        const other = w.loads.slice();
        for (const seen of r.loads) {
            const j = other.findIndex(a => sameLoad(w, a, r, seen, position));
            if (j < 0) {
                if (r.loads.length > w.loads.length)
                    return;
                return t(`${seen.id} 的大小、方向或位置与题目不符。`, `Check the magnitude, direction and position of ${seen.id}.`);
            }
            other.splice(j, 1);
        }
        if (w.channels.length && r.channels.length && r.channels.length <= w.channels.length) {
            for (const c of r.channels)
                if (!w.channels.some(x => x.p.kind === c.p.kind && x.mode === c.mode && same(x.f, c.f) &&
                    (!position || same(mul(sub(c.a, r.origin), r.lm), mul(sub(x.a, w.origin), w.lm)))))
                    return t('支承位置或约束方向与题目不符。', 'Check support locations and directions.');
        }
    }
    catch { /* Partial constructions may not identify the whole body yet. */ }
}
export const engine = { domain: 'rig', guide, score, plan, conflict, check: validate, study: (scene, zh) => facts(solve(scene), zh) };
//# sourceMappingURL=rig.js.map