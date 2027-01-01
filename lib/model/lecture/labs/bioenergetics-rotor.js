/** 结合变构的三站示意。每圈均分为三个 120° 段，只在整圈边界结算 H⁺。 */
import { clamp, ctl, fmt, lab, pick, stop, tex, trend } from './lab-kit.js';
const states = ['O', 'L', 'T'];
export function rotorAt(p, time) {
    const n = p.ring === 0 ? 8 : 10;
    const t = clamp(time, 0, 6 * p.turns), angle = 60 * t;
    const atp = Math.floor(t / 2), whole = Math.floor(t / 6);
    // 初始处于持续运转的一个定格。先已有一处结合 ATP，另一处结合 ADP 和 Pi。
    const site = (i) => states[(atp + 3 - i) % 3];
    const open = atp % 3;
    return { n, t, whole, angle, atp, open, site, protons: whole * n, phase: (t - whole * 6) / 6 };
}
export function stateName(s, zh) {
    return s === 'O' ? zh ? '开放' : 'Open' : s === 'L' ? zh ? '松弛' : 'Loose' : zh ? '紧密' : 'Tight';
}
function rotorNote(p, t, zh) {
    const a = rotorAt(p, t);
    if (!a.atp)
        return zh ? '盯住上方的 β₁。它现在开放。另两处分别结合 ATP 和 ADP 与无机磷酸。' :
            'Watch the top site, β₁. It starts open. One other site holds ATP and the third holds ADP plus inorganic phosphate.';
    if (a.atp === 1)
        return zh ? '第一段转过 120° 后，β₁ 松弛地结合 ADP 与无机磷酸。另一处打开，释放一个 ATP。' :
            'After 120°, β₁ loosely binds ADP and phosphate. Another site opens to release one ATP.';
    if (a.atp === 2)
        return zh ? 'β₁ 紧密结合 ATP。先别把它算作已释放，等这个位点再次打开。' :
            'β₁ holds ATP tightly. Wait for that site to open before counting its ATP as released.';
    if (a.t !== 6 * a.whole)
        return zh ? '每转过 120° 有一个位点打开。H⁺ 按整圈累计，当前一圈结束后再入账。' :
            'One site opens every 120°. The H⁺ count updates only as a whole turn ends.';
    const h = a.n + ' × ' + a.whole + ' = ' + a.protons;
    const atp = '3 × ' + a.whole + ' = ' + a.atp;
    return zh ? '回流 ' + h + ' 个 H⁺，释放 ' + atp + ' 个 ATP。换环大小只改变每圈的质子数。' :
        h + ' H⁺ pass through and ' + atp + ' ATP are released. Ring size changes the protons per turn.';
}
export const atprotor = lab({
    cue: /ATP\s*(?:合酶|合成酶|合成酵素)|F[0₀o]\s*[-–·]?\s*F[1₁]|[cC]\s*环.{0,14}(?:转|质子)|ATP synth(?:ase|etase)|binding[- ]change mechanism|c[- ]ring.{0,20}(?:proton|turn)/i,
    title: ['ATP 合酶的转子与三个位点', 'ATP synthase rotor and three sites'],
    why: ['把 c 环从八个位点换成十个，每圈就能多做 ATP 吗？', 'Does a larger c-ring mean more ATP per turn?'],
    controls: [
        pick('ring', 'c 环大小', 'c-ring size', [['c₈', 'c₈'], ['c₁₀', 'c₁₀']]),
        ctl('turns', '整圈数', 'Whole turns', 1, 3, 2, 1, '', true),
    ],
    inline: ['atp', 'through', 'pocket', 'angle'],
    primary: 'ring', compare: ['ring', 0, 1], duration: p => 6 * p.turns, speed: 1, pairHeight: 368,
    fields: [['atp', '已释放 ATP', 'ATP released', '', 0], ['through', '完整圈回流', 'H⁺ for complete turns', 'H⁺', 0],
        ['whole', '已完成整圈', 'Turns completed', '', 0], ['angle', '轴累计转角', 'Total shaft angle', '°', 1],
        ['pocket', '上方 β₁ 位点', 'Top site β₁'], ['size', 'c 亚基数', 'c subunits', '', 0]],
    data(p, t, zh) {
        const a = rotorAt(p, t);
        return [a.atp, !a.whole && a.t > 0 ? zh ? '首圈未满' : 'Turn in progress' : a.protons, a.whole, a.angle, a.site(0) + ' · ' + stateName(a.site(0), zh), a.n];
    },
    marks: (p, end) => [stop('start', '初始', 'Start', 0), stop('loose', '松弛', 'Loose', 2), stop('tight', '紧密', 'Tight', 4),
        ...(p.turns > 1 ? [stop('one', '第一圈', 'First turn', 6)] : []), ...(p.turns > 2 ? [stop('two', '第二圈', 'Second turn', 12)] : []),
        stop('finish', '转完', 'Finish', end)],
    frame: (p, t, zh) => {
        const a = rotorAt(p, t);
        return (zh ? '转过 ' : 'Turned ') + fmt(a.angle, 1) + '°';
    },
    given: (p, zh) => {
        const n = rotorAt(p, 0).n;
        return zh ? 'c 环有 ' + n + ' 个位点。让合酶在合成方向转 ' + p.turns + ' 整圈。' :
            'A ring with ' + n + ' c subunits turns ' + p.turns + ' full revolution' + (p.turns === 1 ? '' : 's') + ' in the synthesis direction.';
    },
    hint: ['只看上方 β₁，从开放走到松弛、紧密，再回到开放。换大环后，变的是哪项计数？',
        'Watch β₁ go from open to loose to tight and back to open. Which count changes with the larger ring?'],
    feedback: rotorNote, note: rotorNote,
    caption: ['左、右是同一根轴的两端 · H⁺ 只按完整圈结算', 'Two views of one shaft · H⁺ counted at whole turns'],
    math: [tex `N_{\rm ATP}=3N_{\rm turns}`, tex `N_{\rm H^+}=n_cN_{\rm turns}`],
    assume: ['理想稳态合成，电化学驱动力充足。左为 F₀ 的 c 环，右只画 F₁ 的三个催化位点。按同一方向看，均分为 120° 教学帧，不刻画弹性和子步。左图加号只标经过参考线的位点，省略半通道。c₈ 取牛线粒体，c₁₀ 作对照。只计合酶，未计磷酸导入和 ATP 输出。不能把整圈平均数当作单次通过的分数质子。',
        'Steady synthesis with sufficient driving force. F₀ and the three catalytic sites of F₁ share one viewing direction. Equal 120° phases omit elasticity and substeps. The plus sign marks a passing site, omitting half-channels. Compare bovine c₈ with c₁₀. Count synthase alone, excluding phosphate uptake and ATP export. A whole-turn average does not imply fractional protons.'],
    source: 'Watt et al., PNAS 2010 (PMID 20847295) · MIT 7.05 Lecture 25 · MIT 5.07SC binding change',
    trace: [trend('atp', '释放 ATP', 'ATP released', '', 'green', (p, t) => rotorAt(p, t).atp, true),
        trend('through', '完整圈 H⁺', 'Whole turns H⁺', 'H⁺', 'warm', (p, t) => rotorAt(p, t).protons, true)],
    forecast: { at: 'finish', label: '释放数量', en: 'Released', unit: 'ATP', digits: 0,
        scale: p => ({ min: 0, max: 12 * p.turns, step: 1, start: 0 }), read: (p, t) => rotorAt(p, t).atp, explain: rotorNote },
});
//# sourceMappingURL=bioenergetics-rotor.js.map