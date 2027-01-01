import { buoyancyAt, tank } from './fluids.js';
import { projectileAt, springAt } from './mechanics.js';
import { checkModel, decimal, modelOf, studies, settings, stopTime } from './registry.js';
/** 尺长只用已给条件定，与角度、真实落点、飞行时间无关。保留猜过头的余地。 */
export function landingScale(p) {
    const v = p.speed, g = p.gravity, h = p.height;
    // 任意仰角的水平射程都不超过 v·√(v² + 2gh)/g。
    const span = Math.max(1, h, 1.05 * v * Math.hypot(v, Math.sqrt(2 * g * h)) / g);
    const base = 10 ** Math.floor(Math.log10(span));
    const max = Math.ceil(span / base) * base;
    return { min: 0, max, step: base / 100, start: 0, unit: 'm' };
}
export function scaleOf(name, p) {
    const q = studies[name]?.forecast;
    if (q)
        return { ...q.scale(p), unit: q.unit };
    switch (name) {
        case 'buoyancy': return { min: -Math.round((tank.bottom - tank.height / 2) * 100), max: tank.height * 50, start: p.centre ?? -tank.start * 100, step: 0.05, unit: 'cm' };
        case 'spring': {
            const span = Math.max(.01, 10 ** Math.ceil(Math.log10(p.amplitude)));
            return { min: -span, max: span, start: p.amplitude, step: span / 100, unit: 'm' };
        }
        case 'projectile': return landingScale(p);
        default: return undefined;
    }
}
export function checkPrediction(action) {
    const spec = modelOf(action.model);
    if (!spec?.predictAt)
        return 'This demonstration does not take a position. Omit guess here. To keep a prediction, end the part with ask before revealing anything, then show the outcome in the next part.';
    if (checkModel(action).length)
        return null; // 参数问题由 checkModel 说明，不带着错误值求解。
    const p = settings(spec, action);
    if (action.model === 'buoyancy') {
        const timed = action.at === 5 || action.at === 'five';
        const mentionsFive = /(?:^|[^\d.])(?:5|五|five)\s*(?:秒|s\b|seconds?\b)/i.test(action.guess ?? '');
        if (timed !== mentionsFive)
            return 'For the final position omit at. To ask about motion at 5 seconds, say 5 seconds in guess and use at:5';
        if (timed)
            return null;
    }
    const fastest = /最快|速[度率].{0,5}最[大快]|fastest|max(?:imum)?.{0,5}speed/i.test(action.guess ?? '');
    if (action.model === 'spring' && fastest && action.at !== 'equilibrium')
        return 'For maximum speed use at: equilibrium';
    if (action.model === 'spring' && action.at === 'equilibrium') {
        return fastest ? null :
            'To predict a reversal, use compressed. For equilibrium, ask where the speed is greatest';
    }
    const target = stopTime({ ...action, at: spec.predictAt }, p, spec);
    if (!Number.isFinite(target) || target <= 0)
        return 'guess needs motion. A ball already on the ground with no upward velocity has no landing to predict';
    if (Math.abs(stopTime(action, p, spec) - target) > 1e-9) {
        return `For a ${action.model} guess, omit at or use "${spec.predictAt}". Show other moments later with tune`;
    }
    return null;
}
export function predictionFits(action, values) {
    const spec = modelOf(action.model);
    if (!action.guess || !spec || values.length !== 1 || checkModel(action).length || checkPrediction(action))
        return false;
    const scale = scaleOf(action.model, settings(spec, action));
    return !!scale && Number.isFinite(values[0]) && values[0] >= scale.min && values[0] <= scale.max;
}
/** y 从水面起算，向上为正。用语言描述方向，避免负的「水深」。 */
export function positionText(model, value, zh, fluid = 1000) {
    const forecast = studies[model]?.forecast;
    if (forecast) {
        const unit = zh && forecast.unit === 'd' ? '天' : forecast.unit;
        return [decimal(value, forecast.digits), unit].join(unit === '%' ? '' : ' ').trim();
    }
    if (model !== 'buoyancy')
        return `${decimal(value)} m`;
    const surface = fluid === 1000 ? '水面' : '液面';
    if (decimal(value) === '0')
        return zh ? surface + '处' : 'at the surface';
    const amount = `${decimal(Math.abs(value), 2)} cm`;
    return zh ? `${surface}${value > 0 ? '上方' : '下方'} ${amount}` : `${amount} ${value > 0 ? 'above' : 'below'} the surface`;
}
/** 偏了才解释这一组条件下的原因。猜对时只报眼前看到的结果。 */
function reason(model, p, t, zh) {
    const say = (cn, en) => zh ? cn : en;
    if (model === 'spring')
        return say('水平面没有摩擦，弹簧压短的距离和原来拉长的一样。', 'It coasts past the centre. Without friction, the spring compresses as far as it was stretched.');
    if (model === 'projectile') {
        const { vx, flight } = projectileAt(p, t);
        return vx === 0 ? say('它没有水平初速度，所以落在出发点的正下方。', 'Without horizontal velocity it lands directly below the launch point.')
            : say(`球每秒向前走约 ${decimal(vx)} m，在空中飞了约 ${decimal(flight)} s。用原来的数相乘，最后再取近似值。`, `Horizontal speed is constant at about ${decimal(vx)} m/s. Flight time is about ${decimal(flight)} s. Multiply the unrounded values for the range.`);
    }
    const s = buoyancyAt(p, t);
    if (s.resting)
        return say('物块全浸在液体里，浮力也托不住它，底下的网架补上了这股力。', 'Even fully submerged, buoyancy is too small. The grate supplies the rest.');
    if ((p.centre ?? -10) > -5 && s.density === s.liquid)
        return say('刚松手时还没有全浸入，浮力小于重力。全浸入后，阻力才慢慢让它停下来。', 'It initially displaces too little liquid. After immersion drag brings it to rest.');
    if (s.density === s.liquid)
        return say('两者密度相同，浮力正好抵住重力，松手时物块就没动。', 'The densities match. Buoyancy balances weight from the start.');
    if (!s.settled)
        return s.density > s.liquid
            ? say('重力较大，物块还在往下沉。', 'Weight exceeds buoyancy. The block is still sinking.')
            : s.ratio === 1 ? say('浮力比重力大，物块还在往上走。', 'Buoyancy exceeds weight. The block is still rising.')
                : say('露出液面后排液变少，浮力也变小，这时还没停稳。', 'It displaces less as it emerges. Buoyancy drops and the block is still settling.');
    if (100 * s.depth > -(p.centre ?? -10))
        return say('松手时排液太少。往下沉，排开的液体增多，浮力也跟着增大。', 'It first displaces too little liquid. As it sinks, the displaced volume and buoyancy grow.');
    return say(s.liquid === 1000 ? '露出水面后，排开的水变少，浮力减小到刚好托住物块。' : '露出液面后，排开的液体变少，浮力减小到刚好托住物块。', 'As the block emerges it displaces less liquid, until buoyancy just balances its weight.');
}
export function comparePosition(action, values, locale) {
    if (!predictionFits(action, values))
        return { close: false, text: '' };
    const zh = locale === 'zh', spec = modelOf(action.model);
    const p = settings(spec, action), t = stopTime(action, p, spec);
    const water = action.model === 'buoyancy', ball = action.model === 'projectile';
    const timed = action.at === 5 || action.at === 'five';
    const forecast = studies[action.model]?.forecast;
    if (forecast) {
        const result = forecast.read(p, t), { unit, digits } = forecast;
        // 差值用两边实际显示的数，容差仍按原坐标上的半小格。
        const gap = Number(decimal(result, digits)) - Number(decimal(values[0], digits));
        const close = gap === 0 || Math.abs(result - values[0]) <= forecast.scale(p).step / 2 + 1e-9;
        const actual = positionText(action.model, result, zh);
        const differenceUnit = unit === '%' ? zh ? '个百分点' : 'percentage points' : zh && unit === 'd' ? '天' : unit;
        const size = `${decimal(Math.abs(gap), digits)} ${differenceUnit}`.trim();
        const delta = gap === 0 ? zh ? '与你的标记重合。' : 'Right on your mark.'
            : zh ? `比你标的${gap > 0 ? '大' : '小'} ${size}。` : `${size} ${gap > 0 ? 'above' : 'below'} your mark.`;
        const because = close ? '' : forecast.explain(p, t, zh);
        const label = /[A-Za-z0-9]$/.test(forecast.label) ? forecast.label + ' ' : forecast.label;
        return { close, text: zh ? `${label}是 ${actual}，${delta}${because}` : `${forecast.en} · ${actual}. ${delta} ${because}`.trim() };
    }
    const arrived = water ? -100 * buoyancyAt(p, t).depth : ball ? projectileAt(p, t).x : springAt(p, t).x;
    // 先用尺上能读到的精度，再相减。显示相同的两个数不报微小误差。
    const mine = Number(decimal(values[0]));
    const gap = Number(decimal(arrived)) - mine;
    const actual = positionText(action.model, arrived, zh, p.fluid);
    if (action.model === 'spring' && action.at === 'equilibrium') {
        const speed = decimal(Math.abs(springAt(p, t).v));
        const where = zh ? `在 0 m 处最快，速率为 ${speed} m/s` : `Peak speed is ${speed} m/s at 0 m`;
        if (!gap)
            return { close: true, text: where + (zh ? '，和你标的位置重合。' : ', right on your mark.') };
        const direction = zh ? gap > 0 ? '右' : '左' : gap > 0 ? 'right' : 'left';
        return { close: Math.abs(gap) <= .005, text: zh
                ? `${where}，在你标记的${direction}边 ${decimal(Math.abs(gap))} m。到这里弹簧恢复原长，弹性势能全变成了动能。`
                : `${where}, ${decimal(Math.abs(gap))} m to the ${direction} of your mark. The spring is relaxed and all its energy is kinetic.` };
    }
    const where = zh ? water ? `${timed ? '5 秒后' : '停稳后'}，物块中心在${actual}` : ball ? `小球落在 ${actual} 处` : `木块在 ${actual} 处第一次掉头`
        : water ? `${timed ? 'After 5 s' : 'At rest'}, the centre is ${actual}` : ball ? `The ball lands at ${actual}` : `The block first turns around at ${actual}`;
    const close = gap === 0 || Math.abs(arrived - values[0]) <= scaleOf(action.model, p).step / 2 + 1e-9;
    if (gap === 0)
        return { close, text: zh ? `${where}，和你标的位置重合。` : `${where}, right on your mark.` };
    const distance = `${decimal(Math.abs(gap))} ${water ? 'cm' : 'm'}`;
    const direction = zh ? water ? gap > 0 ? '高' : '低' : gap > 0 ? '靠右' : '靠左'
        : water ? gap > 0 ? 'above' : 'below' : gap > 0 ? 'right of' : 'left of';
    if (!water && !ball && mine === 0) {
        const text = zh ? `你标在平衡位置。木块还往左走了 ${distance} 才掉头。` : `You marked equilibrium. The block travels ${distance} further left before turning. `;
        return { close, text: text + (zh ? '到中点时弹力变成了 0，木块的速度还没变成 0。' : 'The force is zero at the centre, but the block still has speed.') };
    }
    const what = zh ? `${where}，比你标的${direction} ${distance}。` : `${where}, ${distance} ${direction} your mark.`;
    return { close, text: what + (zh ? '' : ' ') + reason(action.model, p, t, zh) };
}
//# sourceMappingURL=prediction.js.map