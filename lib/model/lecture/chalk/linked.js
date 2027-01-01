import { panes } from './linked-panels.js';
import { conflict, plan, rate, score } from './linked-rate.js';
function check(scene) {
    try {
        const pair = panes(scene, true, true);
        if (pair.link?.law)
            rate(pair, true);
        return [];
    }
    catch (err) {
        return [err instanceof Error ? err.message : 'Check the reference between the two views.'];
    }
}
function study(scene, zh) {
    const pair = panes(scene, zh);
    const { left, right, link, end } = pair;
    const a = left.study.prediction;
    const reading = rate(pair, zh);
    const facts = [...left.study.facts, ...(link && a ? [link.to + '.' + link.field + ' ← ' + a.label + ' ' + a.value + ' ' + (a.unit ?? '')] : []), ...right.study.facts];
    if (reading?.reason)
        facts.push(reading.reason);
    return { facts, end, prediction: reading ?? right.study.prediction, caption: reading ? (zh ? '按稳恒直流、阻值不变计算。' : 'Steady DC and constant resistance.') : right.study.caption };
}
export const engine = { domain: 'linked', score, plan, check, study, conflict,
    guide: 'linked = 2 synchronized views. Parts begin with {id:"left",kind:"pane",use:"circuit"} then normal left parts, {id:"right",kind:"pane",use:"math"}, each right part with pane:"right". IDs unique in the pair. Share variables by "$name". To feed the static left numerical reading into curve coefficient p, use {id:"pass",kind:"feed",from:"left",to:curveId,field:"p",unit:"W"} and fn:"p*x" on that curve. With a resistor find:"power", heat is P×t. Use xLabel:"t / s",yLabel:"Q / J", xMin:0,xMax:actual duration. Never extend a changing rate as constant.',
};
//# sourceMappingURL=linked.js.map