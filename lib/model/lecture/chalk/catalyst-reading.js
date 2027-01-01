import { readable } from './readable.js';
import { close, solve } from './catalyst-state.js';
export const num = (x, digits) => String(digits ? Number(x.toPrecision(digits)) : readable(x)).replaceAll('-', '−');
export function percent(v) {
    if (v < 1 && v > .99999)
        return '>99.999%';
    return num(100 * v, 6) + '%';
}
export const unitName = (u, zh) => u ?? (zh ? '题设时间单位' : 'time units');
export const rateSuffix = (s, zh) => s.unit ? ' ' + s.unit + '⁻¹' : (zh ? ' / 题设时间单位' : ' / time unit');
export const timeLabel = (s, t, zh) => num(t) + ' ' + unitName(s.clock, zh);
export const pair = (s) => s.from + ' ⇌ ' + s.to;
export const unchanged = (s) => s.profile.peak === s.profile.via;
export const measured = (s) => s.focus === s.mix?.id;
export const energy = (s) => s.focus === s.energies?.id;
export const focusK = (s) => s.focus === s.r.id;
export function predict(s, zh) {
    const to = s.to;
    if (s.end && measured(s) && s.final && !s.cat) {
        const t = timeLabel(s, s.final.time, zh);
        return { label: zh ? t + ' 时 ' + to + ' 占比' : to + ' at ' + t, value: s.final.regular.b * 100, unit: '%' };
    }
    if (s.end && measured(s) && s.final?.faster) {
        const t = timeLabel(s, s.final.time, zh);
        return { label: zh ? t + ' 催化后 ' + to + ' 占比' : to + ' with catalyst at ' + t, value: s.final.faster.b * 100, unit: '%' };
    }
    if (focusK(s) && s.eq !== undefined)
        return { label: zh ? '平衡时 ' + to + ' 占比' : to + ' at equilibrium', value: s.eq * 100, unit: '%' };
    if (!s.cat)
        return;
    if (energy(s) && s.profile.unit) {
        const p = s.profile, reverse = s.side === 'reverse';
        return { label: zh ? '催化后的' + (reverse ? '逆向' : '正向') + '势垒' : (reverse ? 'Reverse' : 'Forward') + ' barrier with catalyst',
            value: p.via - (reverse ? p.right : p.left), unit: s.profile.unit };
    }
    const choices = zh ? ['偏向 ' + s.from, '比例不变', '偏向 ' + s.to] : ['Toward ' + s.from, 'Unchanged', 'Toward ' + s.to];
    return { label: zh ? '平衡组成' : 'Equilibrium composition', choices, value: 1,
        reason: unchanged(s) ? (zh ? '两条路径重合，平衡组成相同。' : 'Both paths coincide. The equilibrium composition is the same.') :
            (zh ? '催化同时加快两个方向，平衡时的比例不变。' : 'Both directions speed up. The equilibrium proportions stay the same.') };
}
export function changeReason(s, zh) {
    const say = (a, b) => zh ? a : b;
    if (!s.cat) {
        if (s.eq === undefined)
            return say('两支箭头表示两个反应方向。还需要两边的速率常数或比值，才能算平衡组成。', 'The arrows show the two directions. Both rate constants or their ratio determine the equilibrium composition.');
        if (!s.now || s.initial === undefined || close(s.initial, s.eq) || focusK(s))
            return say('平衡时，两个方向仍在反应。单位时间里生成和消耗的量相等，比例才不变。', 'At equilibrium both directions continue. Equal gains and losses keep the composition constant.');
        const rising = s.initial < s.eq;
        return say(s.to + ' 的比例' + (rising ? '上升' : '下降') + '，越靠近平衡，两个方向的速率差就越小。', 'The ' + s.to + ' fraction ' + (rising ? 'rises' : 'falls') + '. The two fluxes get closer as equilibrium approaches.');
    }
    if (unchanged(s))
        return say('两组的势垒一样高，这次没有加速。', 'The barriers are identical. There is no speedup here.');
    if (measured(s) && s.now && s.eq !== undefined && s.initial !== undefined) {
        if (!s.factor)
            return say('未给催化倍数，只能算原来的时间曲线。', 'No multiplier was supplied. Only the original time course is determined.');
        if (close(s.initial, s.eq))
            return say('一开始就在平衡点。两个方向仍在反应，加速后正逆速率仍相等，组成不变。', 'The mixture starts at equilibrium. Both fluxes increase equally. Composition stays fixed.');
        if (!s.end)
            return say('观察时间为 0，两组还处在相同的起点。', 'At time zero both mixtures still have their starting composition.');
        if (s.now.time === 0)
            return say('两组从同一份组成出发。沿时间轴往右拖，看哪组先靠近平衡。', 'Both start at the same composition. Move along time to compare their approach.');
        if (s.initial > s.eq)
            return say('起初 ' + s.to + ' 多于平衡时。加快两个方向，' + s.to + ' 就更快减少，最后的比例不改。', 'There is initially excess ' + s.to + '. Faster relaxation means less of it early on, with the same limit.');
        return say('两组都在趋近同一个平衡比例。催化让 ' + s.to + ' 更快接近它。', 'Both approach the same limiting proportion. The catalyst gets ' + s.to + ' closer sooner.');
    }
    if (focusK(s))
        return say('平衡时，两个方向每一刻转化的量相等，反应还在继续。', 'At equilibrium the forward and reverse fluxes match. Both reactions continue.');
    if (s.side === 'reverse')
        return say('从右边的 ' + s.to + ' 往回看。起点没变，走催化路径需要跨过的势垒也降低了。', 'Start at ' + s.to + ' on the right. The return path has a lower barrier too.');
    if (s.side === 'forward')
        return say('从 ' + s.from + ' 的高度量到峰顶。换条路径，峰顶降低，起点和终点都没挪。', 'Measure from ' + s.from + ' up to the peak. The alternative path lowers the peak and keeps both endpoints.');
    return say('从两端分别看峰顶，两边的势垒都降低了。两端的高度差 ΔG° 保持不变。', 'Look up to the peak from either side. Both barriers fall. The endpoint difference ΔG° stays fixed.');
}
export function energyFacts(s, zh) {
    const p = s.profile;
    if (!p.unit)
        return zh ? '自由能示意，无能量刻度。' : 'Free energy schematic. No numerical energy scale.';
    const delta = num(p.right - p.left), before = num(p.peak - p.left) + ' → ' + num(p.via - p.left);
    const back = num(p.peak - p.right) + ' → ' + num(p.via - p.right);
    return 'ΔG° = ' + delta + (zh ? '，正向势垒 ' : ', forward barrier ') + before + (zh ? '，逆向势垒 ' : ', reverse barrier ') + back + ' ' + p.unit;
}
export function timingFacts(s, zh) {
    const parts = [];
    if (s.initial !== undefined)
        parts.push((zh ? '起初 ' : 'Initial ') + s.to + ' ' + percent(s.initial));
    if (s.duration !== undefined)
        parts.push((zh ? '观察到 ' : 'Observe to ') + timeLabel(s, s.duration, zh));
    if (s.now) {
        parts.push(timeLabel(s, s.now.time, zh) + ' · ' + s.to + (s.cat ? (zh ? ' 未催化 ' : ' without ') : ' ') + percent(s.now.regular.b));
        if (s.now.faster)
            parts.push((zh ? '催化后 ' : 'with catalyst ') + percent(s.now.faster.b));
    }
    else if (!s.kf || !s.kr || s.initial === undefined || s.duration === undefined) {
        parts.push(zh ? '条件不够，不能算某一时刻的比例。' : 'Insufficient data for a time course.');
    }
    return parts.join(' · ');
}
export function equilibriumFacts(s, zh) {
    const parts = [pair(s), zh ? '同温、封闭、双向一级' : 'Fixed temperature · closed · reversible first order'];
    if (s.kf)
        parts.push('k₊ = ' + num(s.kf) + rateSuffix(s, zh));
    if (s.kr)
        parts.push('k₋ = ' + num(s.kr) + rateSuffix(s, zh));
    if (s.K !== undefined && s.eq !== undefined)
        parts.push('K ≈ ' + num(s.K), (zh ? '平衡时 ' : 'At equilibrium ') + s.to + ' ≈ ' + percent(s.eq));
    return parts.join(' · ');
}
export function study(scene, zh) {
    const s = solve(scene);
    const facts = scene.parts.map(p => {
        const info = p.kind === 'reaction' ? equilibriumFacts(s, zh) : p.kind === 'mixture' ? timingFacts(s, zh) : p.kind === 'profile' ?
            energyFacts(s, zh) : (s.factor === undefined ? (unchanged(s) ? (zh ? '两条路径重合' : 'Same profile') :
            (zh ? '两个方向都加快，倍数未给' : 'Both directions faster. Multiplier unspecified')) :
            (zh ? '正逆速率常数同时 × ' : 'Both rate constants × ') + num(s.factor)) +
            (zh ? ' · 同温下 K 不变' : ' · unchanged K at fixed temperature');
        return p.id + ' · ' + info;
    });
    return { facts, caption: changeReason(s, zh), end: s.end, prediction: predict(s, zh) };
}
//# sourceMappingURL=catalyst-reading.js.map