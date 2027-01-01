import { material } from './chance-bind.js';
import { follow } from './chance-follow.js';
import { conflict } from './chance-conflict.js';
import { evaluate, end } from './chance-model.js';
import { message } from './chance-mass.js';
import { askLabel, describe, prediction, study } from './chance-report.js';
import { score } from './chance-read.js';
export { conflict };
const guide = 'chance 离散样本/列联表/贝叶斯。col 逐列命名，row 按列给 counts 频数或 joint 联合概率，或 prior 来源份额 + rates 行内概率（也可 units 原始件数，二列可 hit 首列率，末行可 rest:true 取余）。也可 point 各点等可能或全给 prob / count / weight，event.members 引用点或行id:列id。两个 event.prob 和 pair{left,right,both} 可给交集。一个 ask 指明所求 target、条件 given 和 op=conditional/event/joint/union/independent，可 not、notGiven 取补。at 0题设 1交集 2分母 3比较。例 parts:[{kind:"col",id:"红"},{kind:"col",id:"白"},{kind:"row",id:"甲",counts:[6,2]},{kind:"row",id:"乙",counts:[3,9]},{kind:"ask",id:"问",target:"甲",given:"红"}]。追问 revise 改同表。';
function title(a, zh) {
    if (a.op === 'independent')
        return zh ? '事件独立性 · Independence' : 'Independence';
    if (a.mode === 'tree')
        return a.op === 'event' ? zh ? '全概率 · Total probability' : 'Total probability'
            : a.op === 'conditional' && a.target.kind === 'row' && a.given?.kind === 'col' ? zh ? '贝叶斯公式 · Bayes’ rule' : 'Bayes’ rule'
                : zh ? '分支概率 · Probability tree' : 'Probability tree';
    return a.op === 'conditional' ? zh ? '条件概率 · Conditional probability' : 'Conditional probability'
        : zh ? '样本空间 · Sample space' : 'Sample space';
}
function plan(q) {
    if (!score(q))
        return;
    try {
        const updated = follow(q), m = updated ? undefined : material(q);
        if (!updated && !m)
            return;
        const scene = updated?.scene ?? { type: 'chalk', id: q.id, domain: 'chance', parts: m.parts, ...m?.example ? { example: true } : {} };
        const a = evaluate(scene), name = title(a, q.zh);
        const guess = prediction(a, q.zh);
        const prompt = askLabel(a, q.zh);
        const alreadyGiven = a.op === 'conditional' && (a.mode === 'tree' && a.target.kind === 'col' && a.given?.kind === 'row' && !a.branches.some(r => r.units)
            || a.pair && ((a.pair.kind === 'aGivenB' && a.target.id === a.pair.a.id) || (a.pair.kind === 'bGivenA' && a.target.id === a.pair.b.id)));
        const shouldAsk = guess && !alreadyGiven && (a.op === 'conditional' || a.op === 'independent' || a.mode === 'tree') && a.target.id !== a.given?.id;
        const first = updated ? { ...updated.first, title: name, focus: [] } : { ...scene, title: name, at: 0, ...shouldAsk ? { guess: prompt } : {} };
        const line = updated ? (q.zh ? '沿用同一张图。' : 'Keep the same diagram. ') : m?.intro ?? describe(a, 0, q.zh);
        const prefix = m?.example ? q.zh ? '举个例子。' : 'For example, ' : '';
        const steps = [{ say: prefix + line + (q.zh ? '' : ' ') + prompt, do: first }];
        for (let at = 1; at <= end; at++) {
            if (a.issue && at === end)
                break;
            const focus = at === 1 ? [a.target.id] : at === 2 && a.given && a.op === 'conditional' ? [a.given.id] : [a.askId];
            steps.push({ say: describe(a, at, q.zh), do: { type: 'revise', target: scene.id, at, focus } });
        }
        return { steps };
    }
    catch (e) {
        return { steps: [], why: message(e) };
    }
}
export const engine = {
    domain: 'chance', guide, score, plan, conflict,
    check(scene) { try {
        evaluate(scene);
        return [];
    }
    catch (e) {
        return [message(e)];
    } },
    study,
};
//# sourceMappingURL=chance.js.map