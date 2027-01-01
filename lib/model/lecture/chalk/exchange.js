import { assemble } from './exchange-input.js';
import { bind } from './exchange-bind.js';
import { compute, frame } from './exchange-model.js';
import { eq, reason } from './exchange-number.js';
import { account, caption, firstRule, firstTransfer, forecast, inspect, period } from './exchange-report.js';
import { changing, score } from './exchange-topic.js';
import { follow } from './exchange-follow.js';
import { timeUnit } from './exchange-read.js';
function plan(q) {
    if (!score(q))
        return;
    try {
        const continuation = follow(q);
        if (continuation)
            return continuation;
        const given = bind(q);
        const zh = q.zh;
        const board = { type: 'chalk', domain: 'exchange', id: q.id, at: 0, parts: given.parts,
            title: zh ? '逐期转移 · State transitions' : 'State transitions' };
        if (given.example)
            board.example = true;
        const a = compute(board), target = a.states[a.target].id;
        const guess = forecast(a, zh);
        if (guess)
            board.guess = guess.label;
        const intro = given.example ? (zh ? '举个例子。' : 'For example, ') : given.column ? (zh ? '原题按列给出，这里把出发状态转到行上。' : 'Here the given columns become source rows. ') : '';
        const explain = !given.givenSteps && !given.example && !a.onlySteady
            ? a.ask === 'limit' ? (zh ? '先看前 8 期，长期结果另算。' : 'Trace 8 steps first. The limit is computed separately. ')
                : (zh ? '先看下一期。' : 'Look at the next period. ') : '';
        const steps = [{ say: intro + explain + firstRule(a, zh), do: board }];
        function next(at, say, focus) {
            steps.push({ say, do: { type: 'revise', target: q.id, at, focus } });
        }
        if (!a.onlySteady && a.steps) {
            const move = a.moves.find(e => e.from === a.target && e.rate.n > 0n) ?? a.moves.find(e => e.rate.n > 0n);
            next(1, firstTransfer(a, frame(a, 1), zh), move ? [move.id] : [target]);
            if (a.steps > 1)
                next(2, account(a, frame(a, 2), a.target, zh), [target]);
            if (a.steps > 2) {
                const cue = zh ? '下一期，按刚才合计的量算。' : 'For the next step, use the latest amounts. ';
                next(3, (a.result.fixed ? '' : cue) + firstTransfer(a, frame(a, 3), zh), move ? [move.id] : [target]);
            }
        }
        if (a.end) {
            const prefix = !a.onlySteady && a.ask !== 'limit' ? period(a, a.steps, zh) + (zh ? '，' : ' · ') : '';
            next(a.end, prefix + caption(a, frame(a), zh), [target]);
        }
        return { steps };
    }
    catch (err) {
        return { why: reason(err), steps: [] };
    }
}
export function conflict(q, actual) {
    if (actual.domain !== 'exchange' || !score(q) || changing.test(q.text) && q.previous)
        return;
    try {
        const given = bind(q);
        if (given.example)
            return;
        const a = assemble({ ...actual, parts: given.parts }), b = assemble(actual);
        const zh = q.zh;
        if (a.measure && b.measure && a.measure !== b.measure)
            return zh ? '数量单位与原题不符。' : 'Amount units differ.';
        const mapping = b.states.map(s => given.statedNames ? a.states.find(x => x.name === s.name) :
            b.states.length === a.states.length ? a.states[s.index] : undefined);
        if (given.statedNames && mapping.some(Boolean) && mapping.some(x => !x))
            return zh ? '有状态名与题设不符。' : 'A state does not match the named states.';
        for (const s of b.states) {
            const old = mapping[s.index];
            if (old?.amount && s.amount && !eq(old.amount, s.amount))
                return zh ? old.name + ' 的初始量和题目不同。' : 'Wrong starting amount for ' + old.name + '.';
        }
        for (const e of b.moves) {
            const from = mapping[e.from], to = mapping[e.to];
            if (from && to && !eq(e.rate, a.matrix[from.index][to.index]))
                return from.name + ' → ' + to.name + (zh ? ' 的方向或转移率与原题不同。' : ' is reversed or has the wrong share.');
        }
        if (given.givenSteps && b.steps > a.steps)
            return zh ? '观察期数已经超过原题。' : 'The horizon exceeds the stated step.';
        if (a.unit && b.unit && timeUnit(a.unit) !== timeUnit(b.unit) && !['step', 'period', 'turn'].includes(timeUnit(a.unit)) && !['step', 'period', 'turn'].includes(timeUnit(b.unit)))
            return zh ? '题目和图的时间单位不同。' : 'Time units differ.';
    }
    catch {
        return;
    }
    return;
}
function check(scene) {
    try {
        assemble(scene);
        return [];
    }
    catch (err) {
        return [reason(err)];
    }
}
function study(scene, zh) {
    try {
        return inspect(scene, zh);
    }
    catch (err) {
        return { caption: reason(err), facts: [], end: 0 };
    }
}
export const engine = {
    domain: 'exchange', check, study, score, plan, conflict,
    guide: 'exchange 按期迁移、马尔可夫链。pool{name,amount:期初量} 2–8 个，move{from,to,rate:0到1或"1/3"}，run{steps:期数,unit:周期单位,measure:数量单位,mode:"probability"或"count",target:所问池id,ask:"value"或"largest"或"limit"} 一个。例 a=80,b=20，a→b 0.25，b→a 0.1。每期同时转移，余量留原处。at=0 期初，1 分流，2 第1期末，依次到 2×steps。'
};
//# sourceMappingURL=exchange.js.map