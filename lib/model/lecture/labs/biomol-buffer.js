import { ctl, fmt, lab, tex } from './lab-kit.js';
import { signed, span, stations, sweep } from './biomol-curve.js';
const ln10 = Math.LN10;
/** C、q 与各物种浓度一律用 mmol/L。ratio 是初态平衡浓度比，不是名义投料比。 */
export function pairAt(total, pka, ph) {
    const r = 10 ** (ph - pka), ha = total / (1 + r), base = ha * r;
    const h = 10 ** (3 - ph), oh = 10 ** (ph - 11);
    const beta = ln10 * base * ha / total;
    return { ph, ha, base, h, oh, beta, all: beta + ln10 * (h + oh) };
}
export const initialPH = (p) => p.pka + Math.log10(p.ratio);
// 相对于起点的电荷守恒。用 expm1 留住极小负载的方向，避免相近浓度相减。
function response(p) {
    const r = p.ratio, ph0 = initialPH(p), h0 = 10 ** (3 - ph0), oh0 = 10 ** (ph0 - 11);
    return (d) => {
        const x = d * ln10;
        const pair = p.total * r * Math.expm1(x) / ((1 + r) * (1 + r * Math.exp(x)));
        return pair + oh0 * Math.expm1(x) - h0 * Math.expm1(-x);
    };
}
export function equivalent(p, ph) {
    return response(p)(ph - initialPH(p));
}
/** dq/dpH = β_pair + ln(10)([H⁺]+[OH⁻]) 恒正。越过缓冲区仍可求解。 */
export function bufferAt(p, q) {
    const start = initialPH(p), by = response(p);
    let change = 0;
    if (q !== 0) {
        if (q === by(p.pka - start))
            change = p.pka - start;
        else {
            // 以起始切线估计为中心缩小小量区间，再二分。模型域内两端水项都超过 |q|。
            const bound = Math.min(14, 2 * Math.abs(q) / pairAt(p.total, p.pka, start).all);
            let lo = q > 0 ? 0 : Math.max(-start, -bound), hi = q > 0 ? Math.min(14 - start, bound) : 0;
            if (by(lo) > q)
                lo = -start;
            if (by(hi) < q)
                hi = 14 - start;
            for (let i = 0; i < 58; i++) {
                const mid = (lo + hi) / 2;
                if (by(mid) < q)
                    lo = mid;
                else
                    hi = mid;
            }
            change = (lo + hi) / 2;
        }
    }
    const current = pairAt(p.total, p.pka, start + change);
    return { ...current, q, start, change, before: pairAt(p.total, p.pka, start) };
}
function stops(p) {
    return [['half', '一半当量', 'Half the load', p.load / 2], ['equal', '酸碱等量', 'Equal pair', equivalent(p, p.pka)]];
}
export const bufferFrame = (p, t) => bufferAt(p, sweep(p.load, t, stops(p)));
function explain(p, t, zh) {
    const a = bufferFrame(p, t);
    if (!a.q)
        return zh ? '起始 pH 由 pKa 和共轭碱与酸的比值决定。比值不变，将两者同时放大，缓冲对的容量随总浓度增加。' :
            'The initial pH follows the ratio and pKa. Scale both partners together and the pair contribution to capacity grows with total concentration.';
    if (Math.abs(a.ph - p.pka) > 1)
        return zh ? `此处 pH 和 pKa 相差超过 1。少数一方占比已低于 1/11，水的贡献仍计入电荷守恒。当前 pH 为 ${fmt(a.ph, 5)}。` :
            `More than one pH unit from pKa, the minor partner is below 1/11 of the pair. The water terms remain in the balance. Current pH is ${fmt(a.ph, 5)}.`;
    return zh ? `${a.q > 0 ? '碱当量增加，HA 减少' : '酸当量增加，A⁻ 减少'}。pH 从 ${fmt(a.start, 5)} 到 ${fmt(a.ph, 5)}。蓝线只算缓冲对对局部容量的贡献。` :
        `${a.q > 0 ? 'Base equivalents reduce HA' : 'Acid equivalents reduce A⁻'}. The pH moves from ${fmt(a.start, 5)} to ${fmt(a.ph, 5)}. Blue shows the pair contribution to local capacity.`;
}
export const bufferpair = lab({
    title: ['缓冲溶液的 pH 与缓冲容量', 'Buffer pH and buffer capacity'],
    cue: /缓冲(?:溶液|体系|对|液|区间).{0,14}(?:pH|容量|酸碱|共轭|浓度|作用|范围)|(?:pH|浓度|酸碱|化学).{0,14}缓冲(?:容量|液|体系|对|溶液)|^(?!.*(?:字节|字长|缓存|存储|数据包|网络|队列|内存|缓冲区|[KMGT]i?B\b|\b(?:TCP|UDP|FIFO|bytes?|packets?|queues?|memory|socket|router|network|cache)\b)).*(?:缓冲容量|\bbuffer(?:ing)? capacity\b)|酸碱缓冲|亨德森.{0,6}哈塞尔|Henderson[-– ]Hasselbalch|\b(?:pH buffer|buffer pH|buffer solution|acid.base buffer)\b/i,
    why: ['两组缓冲液的 pH 一样，承受同样的酸碱扰动后还一样吗？', 'Does the same pH mean the same buffer capacity?'],
    controls: [
        ctl('total', '共轭对总浓度 C', 'Total pair concentration C', 1, 200, 20, 2, 'mmol/L'),
        ctl('pka', '弱酸的 pKa', 'Acid pKa', 3, 11, 7, .1),
        ctl('ratio', '起始 [A⁻]/[HA]', 'Initial [A⁻]/[HA]', .1, 10, 1, .1),
        ctl('load', '净碱当量 q（负为酸）', 'Base equivalents q (− for acid)', -40, 40, 5, 1, 'mmol/L'),
    ],
    duration: span, compare: ['total', 20, 100],
    fields: [['ph', '当前 pH', 'Current pH', '', 5], ['change', 'pH 变化', 'pH shift', '', 6],
        ['beta', '缓冲对的局部容量', 'Pair capacity', 'mmol/(L·pH)', 5], ['all', '总局部容量（含水）', 'Capacity incl. water', 'mmol/(L·pH)', 5],
        ['ha', '弱酸 HA', 'Weak acid HA', 'mmol/L', 5], ['base', '共轭碱 A⁻', 'Conjugate base A⁻', 'mmol/L', 5],
        ['load', '净碱当量 q', 'Base equivalents q', 'mmol/L', 5], ['start', '起始 pH', 'Starting pH', '', 5]],
    inline: ['ph', 'change', 'beta', 'load', 'start'],
    data: (p, t) => { const s = bufferFrame(p, t); return [s.ph, s.change, s.beta, s.all, s.ha, s.base, s.q, s.start]; },
    given: (p, zh) => zh ? `一元弱酸，pKa = ${p.pka}，起始 [A⁻]/[HA] = ${p.ratio}，总浓度 ${p.total} mmol/L。净碱当量 ${p.load} mmol/L，负号表示酸。` :
        `Monoprotic acid, pKa = ${p.pka}, initial [A⁻]/[HA] = ${p.ratio}, total ${p.total} mmol/L. Net base load ${p.load} mmol/L, negative for acid.`,
    marks: p => stations(p.load, stops(p), ['初始比值', 'Initial ratio']),
    frame: (p, t) => 'q = ' + signed(sweep(p.load, t, stops(p)), 5) + ' mmol/L',
    hint: ['把金色手柄向左拖到酸端，再向右拖到碱端。换总浓度，比较同一当量下的 pH。', 'Move the gold handle left for acid or right for base. Compare pH at the same load after changing the total concentration.'],
    note: explain, feedback: explain,
    still: p => p.load === 0 ? 'Zero net load leaves the starting buffer unchanged.' : undefined,
    caption: ['虚线标起点。蓝线是缓冲对本身的局部容量，pH 另计水的贡献。', 'Dashes mark the start. Blue shows the local capacity of the pair alone. The pH calculation includes water.'],
    math: [tex `\mathrm{pH}=\mathrm{p}K_a+\log_{10}\frac{[\mathrm{A^-}]}{[\mathrm{HA}]}`,
        tex `q=\Delta[\mathrm{A^-}]+\Delta[\mathrm{OH^-}]-\Delta[\mathrm{H^+}]`,
        tex `\beta_{\rm pair}=\ln(10)\frac{[\mathrm{A^-}][\mathrm{HA}]}{C},\qquad \frac{dq}{d\mathrm{pH}}=\beta_{\rm pair}+\ln(10)([\mathrm{H^+}]+[\mathrm{OH^-}])`],
    assume: ['理想稀溶液，恒容、25 °C，Kw = 10⁻¹⁴ (mol/L)²，忽略其他酸碱对。q 为每升净碱当量，β 为每单位 pH 的微分容量。横轴扫描平衡态。', 'Ideal solution at fixed volume and 25 °C. Kw = 10⁻¹⁴ (mol/L)². One conjugate pair. q is net base equivalents per litre. β measures local capacity per pH unit. The scan follows equilibrium states.'],
    forecast: { at: 'end', direct: true, label: '当前 pH', en: 'Current pH', unit: '', digits: 5,
        scale: () => ({ min: 0, max: 14, start: 7, step: .05 }), read: (p, t) => bufferFrame(p, t).ph, explain },
    source: 'OpenStax Chemistry 2e, sec. 14.6 · A general approach for calculating polyprotic acid speciation and buffer capacity, p. 2.',
});
//# sourceMappingURL=biomol-buffer.js.map