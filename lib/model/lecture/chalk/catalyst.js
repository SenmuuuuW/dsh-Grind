import { check, close, domain, frames, resolve, solve, times } from './catalyst-state.js';
import { isCatalysis, numeric, parse, plain, routeMode, score } from './catalyst-language.js';
import { changeReason, energyFacts, num, pair, percent, study, timeLabel, unchanged } from './catalyst-reading.js';
const timed = /多久|时间|何时|快慢|多快|过了|几秒|这时|此时|占比|过一会|一段时间|when|how fast|how much|after|time|fraction/i;
const balance = /平衡|终点|最终|最后|equilibrium|eventual|at the end/i;
function inputs(q, old) {
    const text = plain(q.text);
    const v = parse(text, q.zh, old);
    const context = plain(q.context.slice(-700));
    if (old || !isCatalysis(context) || text === context)
        return v;
    // The initial problem may be the only place a quantity is stated.
    const base = parse(context, q.zh);
    const out = { ...v };
    for (const [key, value] of Object.entries(base))
        if (value !== undefined)
            Object.assign(out, { [key]: value });
    return out;
}
function fields(v) {
    const reaction = { from: v.from, to: v.to, kf: v.kf, kr: v.kr, K: v.K, unit: v.unit, order: v.order };
    const catalyst = { factor: v.factor, side: v.side };
    const mixture = { initial: v.initial, time: v.time, unit: v.clock };
    return { reaction, catalyst, mixture, profile: v.profile };
}
const defined = (v) => Object.fromEntries(Object.entries(v).filter(([, value]) => value !== undefined));
function firstScene(q, v) {
    const f = fields(v);
    const reaction = { id: 'pair', kind: 'reaction', from: 'A', to: 'B', ...defined(f.reaction) };
    const mode = routeMode(q.text) ?? (!v.from && !numeric(v) ? routeMode(q.context) : undefined);
    const withRoute = mode !== 'off' && !!(v.profile || mode === 'on' || v.factor !== undefined);
    const parts = [reaction];
    if (withRoute)
        parts.push({ id: 'route', kind: 'catalyst', of: reaction.id, side: 'forward', ...defined(f.catalyst) });
    if (v.time !== undefined || v.initial !== undefined)
        parts.push({ id: 'mix', kind: 'mixture', of: reaction.id, ...defined(f.mixture) });
    if (v.profile && withRoute)
        parts.push({ id: 'levels', kind: 'profile', of: reaction.id, ...v.profile });
    const title = withRoute ? (q.zh ? '催化与平衡' : 'Catalysis and equilibrium') : (q.zh ? '双向一级反应' : 'Reversible first-order reaction');
    const scene = { type: 'chalk', domain, id: q.id, title, parts, focus: [withRoute ? 'route' : parts.at(-1).id] };
    if (!numeric(v) && !v.from && !v.order)
        scene.example = true;
    return scene;
}
function missing(r, zh) {
    const fields = [];
    if (r.kf === undefined)
        fields.push(zh ? '正向速率常数' : 'forward rate');
    if (r.kr === undefined)
        fields.push(zh ? '逆向速率常数' : 'reverse rate');
    if (r.cat && r.factor === undefined)
        fields.push(zh ? '共同倍数' : 'common multiplier');
    if (r.initial === undefined)
        fields.push(zh ? '初始占比' : 'initial fraction');
    if (r.duration === undefined)
        fields.push(zh ? '观察时间' : 'observation time');
    if (!fields.length)
        return '';
    if (!r.cat)
        return zh ? '还缺' + fields.join('、') + '，不能算某一时刻的比例。' : 'To get a timed fraction, specify the ' + fields.join(', ') + '.';
    return zh ? '还缺' + fields.join('、') + '，不能报出催化后某一时刻的占比。' :
        'For a timed result with catalyst we still need the ' + fields.join(', ') + '.';
}
function amounts(s, zh) {
    if (!s.now)
        return missing(s, zh);
    const t = timeLabel(s, s.now.time, zh), a = percent(s.now.regular.b);
    if (!s.cat)
        return zh ? t + ' 时，' + s.to + ' 约占 ' + a + '。' : 'At ' + t + ', ' + s.to + ' accounts for about ' + a + '.';
    if (!s.now.faster)
        return zh ? t + ' 时未催化的 ' + s.to + ' 占 ' + a + '。' + missing(s, zh) :
            'At ' + t + ', ' + s.to + ' is ' + a + ' without catalyst. ' + missing(s, zh);
    const b = percent(s.now.faster.b);
    return zh ? t + ' 时 ' + s.to + ' 的占比，未催化约 ' + a + '，催化后约 ' + b + '。' :
        'At ' + t + ', ' + s.to + ' accounts for about ' + a + ' without and ' + b + ' with catalyst.';
}
function equilibrium(s, zh) {
    const ratio = s.eq === undefined ? (zh ? '平衡时正逆速率相等，两个方向仍在转化。' : 'The two directions still run at equal rates at equilibrium.') :
        (zh ? '平衡时 ' + s.to + ' 约占 ' + percent(s.eq) + '。' : s.to + ' at equilibrium ≈ ' + percent(s.eq) + '.');
    if (!s.cat)
        return s.eq === undefined ? ratio : ratio + (zh ? '两个方向继续转化，速率相等。' : ' Both directions continue at equal rates.');
    if (unchanged(s))
        return ratio;
    return (zh ? '正逆速率常数乘同一倍数，比值 K 保持不变。' : 'The same factor cancels from the ratio K. ') + ratio;
}
function lesson(q, v) {
    const zh = q.zh, text = plain(q.text), first = firstScene(q, v);
    const s = solve(first);
    const wantGuess = /先猜|猜一|预测|先试|predict|let me try|guess/i.test(text);
    const common = s.factor === undefined ? (zh ? '两个方向一起看。' : 'Consider both directions. ') :
        (zh ? '正逆速率常数都乘 ' + num(s.factor) + '。' : 'Multiply both rate constants by ' + num(s.factor) + '. ');
    const askEnd = /(?:平衡时|最终|最后|达到平衡|平衡后|at equilibrium|eventual|final(?:ly)?).{0,20}(?:占|比例|百分|多少|fraction|percent|proportion)/i.test(text);
    if (!s.cat) {
        const watch = s.mix && !askEnd;
        first.focus = [watch ? s.mix.id : s.r.id];
        if (s.end)
            first.at = wantGuess ? s.end : 0;
        if (wantGuess && watch && s.end) {
            const t = timeLabel(s, s.duration, zh);
            first.guess = zh ? t + ' 时 ' + s.to + ' 占百分之几？' : 'What percentage will be ' + s.to + ' at ' + t + '?';
        }
        else if (wantGuess && !watch && s.eq !== undefined)
            first.guess = zh ? '平衡时 ' + s.to + ' 占百分之几？' : 'What percentage will be ' + s.to + ' at equilibrium?';
        const intro = (first.example ? (zh ? '举个例子。' : 'For example, ') : '') + pair(s) + (zh ? ' 是双向一级反应。两个方向都可以发生转化。' : ' follows reversible first-order kinetics.');
        const steps = [{ do: first, say: intro }];
        const say = watch ? amounts(s, zh) : equilibrium(s, zh);
        steps.push({ do: { type: 'revise', target: q.id, at: s.end, focus: first.focus }, say });
        return { steps };
    }
    const cat = s.cat;
    const askTime = s.end > 0 && !!s.final?.faster && !askEnd && (timed.test(text) || !balance.test(text));
    const askFraction = (balance.test(text) || askEnd) && s.eq !== undefined;
    const askBarrier = s.energies && /势垒|能垒|barrier/i.test(text);
    if (wantGuess) {
        if (askTime) {
            first.focus = [s.mix.id];
            const t = timeLabel(s, s.duration, zh);
            first.guess = zh ? '到 ' + t + ' 时，催化后 ' + s.to + ' 约占百分之几？' : 'What percentage will be ' + s.to + ' after ' + t + ' with catalyst?';
        }
        else if (askFraction) {
            first.focus = [s.r.id];
            first.guess = zh ? '平衡时 ' + s.to + ' 占百分之几？' : 'What percentage will be ' + s.to + ' at equilibrium?';
        }
        else if (askBarrier) {
            first.focus = [s.energies.id];
            const reverse = s.side === 'reverse';
            first.guess = zh ? '催化后的' + (reverse ? '逆向' : '正向') + '势垒是多少？' :
                'How high is the ' + (reverse ? 'reverse' : 'forward') + ' barrier after catalysis?';
        }
        else
            first.guess = zh ? '加入催化剂，平衡组成会向哪一侧移动？' : 'Which side will equilibrium favor more with a catalyst?';
    }
    if (s.end)
        first.at = wantGuess ? frames : 0;
    const prefix = first.example ? (zh ? '举个例子。' : 'For example, ') : '';
    const setup = zh ? pair(s) + '，温度相同，体系封闭。' : pair(s) + ' at fixed temperature in a closed system. ';
    const left = s.side === 'reverse' ? s.to : s.from;
    const read = zh ? '先从 ' + left + ' 的高度量到两条路径的峰顶。' : 'Measure from ' + left + ' to each peak.';
    const observation = unchanged(s) ? changeReason(s, zh) : s.side === 'reverse' ?
        (zh ? '再从 ' + s.from + ' 出发看正反应，势垒也变低了。' : 'From ' + s.from + ' the forward barrier drops too.') :
        (zh ? '换到 ' + s.to + ' 这一侧，逆反应也只需跨过较低的峰。' : 'Look back from ' + s.to + '. The reverse reaction also has a lower barrier.');
    const steps = [{ do: first, say: prefix + setup + (wantGuess ? '' : read) }];
    const next = (side, focus, say, at) => {
        const step = { type: 'revise', target: q.id, set: [{ id: cat.id, side }], focus: [focus] };
        if (at !== undefined)
            step.at = at;
        steps.push({ say, do: step });
    };
    const switchSide = s.side === 'reverse' ? 'forward' : 'reverse';
    if (s.energies)
        next(switchSide, s.energies.id, observation + ' ' + energyFacts(s, zh));
    else
        next(switchSide, cat.id, observation);
    if (s.now) {
        next('both', s.mix.id, common + amounts(s, zh), s.end);
        if (s.end && s.factor && s.initial !== undefined && s.eq !== undefined && (s.initial > s.eq || close(s.initial, s.eq)))
            next('both', s.mix.id, changeReason({ ...s, focus: s.mix.id }, zh), s.end);
    }
    const specific = timed.test(text) && !balance.test(text);
    let note = !s.now && (specific || s.mix && s.duration !== undefined) ? missing(s, zh) : '';
    if (!note && s.eq === undefined && /多少|百分之|具体比例|what (?:percentage|fraction)/i.test(text))
        note = zh ? '要算具体占比，还需平衡常数或正逆速率常数之比。' : 'To find a percentage we still need K or the ratio of the two rate constants.';
    if (!note && /自发|反应方向|spontaneous/i.test(text))
        note = zh ? '催化不改变同一组成下的反应自由能 ΔG，不能单靠催化把 ΔG > 0 的方向变成自发。' :
            'Catalysis does not change ΔG at the same composition. It cannot make a direction with positive ΔG spontaneous.';
    next('both', s.r.id, equilibrium(s, zh) + (note ? (zh ? '' : ' ') + note : ''));
    return { steps };
}
/** Patch only the named input. Preserve any shared-variable binding supplied
 * by the teacher and recompute the time end after adding missing conditions. */
function follow(q, old, v) {
    const s = solve(resolve(old)), f = fields(v), zh = q.zh, text = plain(q.text);
    const set = [], add = [], vars = old.vars?.map(k => ({ ...k }));
    let changedVars = false;
    const apply = (p, kind, id, bits) => {
        const next = defined(bits);
        if (!Object.keys(next).length)
            return;
        if (p) {
            const source = old.parts.find(t => t.id === p.id);
            for (const [key, value] of Object.entries(next)) {
                const field = source[key];
                if (typeof field !== 'string' || !field.startsWith('$') || typeof value !== 'number')
                    continue;
                const knob = vars?.find(k => k.name === field.slice(1));
                if (!knob)
                    continue;
                knob.value = value;
                knob.min = Math.min(knob.min, value);
                knob.max = Math.max(knob.max, value);
                changedVars = true;
                delete next[key];
            }
            if (Object.keys(next).length)
                set.push({ id: p.id, ...next });
        }
        else {
            while ([...old.parts, ...add].some(t => t.id === id))
                id += '_';
            add.push({ id, kind, of: s.r.id, ...next });
        }
    };
    if (v.unit && s.unit && v.unit !== s.unit && (v.kf === undefined || v.kr === undefined))
        throw Error(zh ? '单独改速率时，请沿用 ' + s.unit + '⁻¹，避免换掉另一个方向的时间单位。' : 'Change both rates together or keep the original unit.');
    apply(s.r, 'reaction', 'pair', f.reaction);
    const mode = routeMode(text);
    const drop = mode === 'off' ? [s.cat, s.energies].flatMap(p => p ? [p.id] : []) : [];
    if (mode !== 'off' && (s.cat || mode === 'on' || v.factor !== undefined || v.profile))
        apply(s.cat, 'catalyst', 'route', { ...f.catalyst, side: v.side ?? (s.cat ? undefined : 'both') });
    apply(s.mix, 'mixture', 'mix', f.mixture);
    if (v.profile && mode !== 'off')
        apply(s.energies, 'profile', 'levels', v.profile);
    const parts = [...old.parts.filter(p => !drop.includes(p.id)).map(p => ({ ...p, ...set.find(t => t.id === p.id) })), ...add];
    const snap = { ...old, parts, vars, at: undefined, guess: undefined };
    let updated = solve(resolve(snap));
    const watch = updated.mix && (timed.test(text) || v.time !== undefined || v.initial !== undefined || v.factor !== undefined && updated.now);
    const focus = updated.cat && v.side ? updated.cat.id : watch ? updated.mix.id : balance.test(text) || numeric(v) ? updated.r.id : updated.cat?.id ?? updated.r.id;
    const at = updated.end && (v.time !== undefined || !s.end) ? updated.end : Math.min(updated.end, s.at);
    updated = solve(resolve({ ...snap, at, focus: [focus] }));
    const d = { type: 'revise', target: old.id, focus: [focus], at };
    if (set.length)
        d.set = set;
    if (add.length)
        d.add = add;
    if (changedVars)
        d.vars = vars;
    if (drop.length)
        d.drop = drop;
    if (!drop.length && !set.length && !add.length && !changedVars && !balance.test(text) && !timed.test(text) && !isCatalysis(text))
        return { steps: [], why: zh ? '想改哪一个速率、占比或时刻？' : 'Which rate, fraction or time should change?' };
    const say = focus === updated.mix?.id ? amounts(updated, zh) : focus === updated.r.id ? equilibrium(updated, zh) : changeReason(updated, zh);
    return { steps: [{ do: d, say }] };
}
function plan(q) {
    if (!score(q))
        return;
    try {
        const old = q.previous?.domain === domain ? q.previous : undefined;
        const v = inputs(q, old && solve(resolve(old)));
        return old ? follow(q, old, v) : lesson(q, v);
    }
    catch (e) {
        return { steps: [], why: e instanceof Error ? e.message : 'Check the reaction data.' };
    }
}
/** Compare stated physical quantities rather than their numeric spellings.
 * Partial construction is fine, but a missing time scale cannot be invented. */
export function conflict(q, actual) {
    if (actual.domain !== domain || !score(q))
        return;
    try {
        const old = q.previous?.domain === domain ? solve(resolve(q.previous)) : undefined;
        const given = inputs(q, old), s = solve(actual), expected = fields(given);
        const keep = (key) => q.zh ? '请保留原题的 ' + key + '。' : 'The given ' + key + ' differs from the diagram.';
        const absent = (key) => q.zh ? '题目没有给 ' + key + '，请保留无刻度示意。' : 'No ' + key + ' was given. Keep the unknown part unscaled.';
        const mode = routeMode(q.text);
        const authored = actual.example === true && !numeric(given) && !given.from && !old?.cat && (!old || !!q.previous?.example);
        if (s.cat && (mode === 'off' || !old?.cat && mode !== 'on' && !given.factor && !given.profile &&
            (given.kf !== undefined || given.kr !== undefined) && routeMode(q.context) !== 'on'))
            return q.zh ? '本步没有催化条件。只保留反应和已有的初始组成与时间。' : 'This step has no catalyst. Keep the original pair and supplied mixture only.';
        for (const part of actual.parts) {
            const role = part.kind;
            const prior = role === 'reaction' ? old?.r : role === 'mixture' ? old?.mix : role === 'profile' ? old?.energies : old?.cat;
            const wanted = { ...prior, ...defined(expected[role] ?? {}) };
            for (const [key, actualValue] of Object.entries(part)) {
                if (['id', 'of', 'kind', 'side', 'unit'].includes(key) || actualValue === undefined)
                    continue;
                const v = wanted[key];
                if (v === undefined) {
                    if (authored)
                        continue;
                    if (typeof actualValue === 'number' && key !== 'K')
                        return absent(key);
                    if (key === 'K' && (!wanted.kf || !wanted.kr))
                        return absent('K');
                    continue;
                }
                if (typeof v === 'number' && typeof actualValue === 'number') {
                    let ref = v, show = actualValue;
                    if (key === 'kf' || key === 'kr') {
                        const u = given.unit ?? old?.unit;
                        if (u && s.unit) {
                            ref /= times[u];
                            show /= times[s.unit];
                        }
                    }
                    else if (key === 'time') {
                        const u = given.clock ?? old?.clock ?? given.unit;
                        if (u && s.clock) {
                            ref *= times[u];
                            show *= times[s.clock];
                        }
                    }
                    else if (role === 'profile') {
                        if (wanted.unit === 'kJ/mol')
                            ref *= 1000;
                        if (s.profile.unit === 'kJ/mol')
                            show *= 1000;
                    }
                    if (!close(ref, show))
                        return keep(key);
                }
                else if (v !== actualValue)
                    return keep(key);
            }
        }
        if (given.K !== undefined && s.K !== undefined && !close(given.K, s.K))
            return keep('K');
        if (given.order && !s.illustrated && given.order !== s.order)
            return keep('ΔG°');
    }
    catch {
        return;
    }
}
export const engine = {
    domain, score, plan, check, study, conflict,
    guide: 'Closed reversible first-order pair at fixed temperature. Start with {id:"r",kind:"reaction",from:"A",to:"B"} alone. Optional kf and kr are rate constants in inverse unit:"s|min|ms|h". K=kf/kr. Equilibrium has equal ongoing fluxes. Add {id:"mix",kind:"mixture",of:"r",initial:0,time:0,unit:"s"} using the given product fraction 0–1 and time. Revise mix.time and use differences in B percentage points. Clock 0–120 when complete. Only for an explicit catalyst add {id:"c",kind:"catalyst",of:"r"} with optional side:"forward|reverse|both". Compare timed curves only with a supplied common factor ≥1. Optional profile {of,left,right,peak,via,unit:"kJ/mol"} requires all four supplied Gibbs levels.',
};
//# sourceMappingURL=catalyst.js.map