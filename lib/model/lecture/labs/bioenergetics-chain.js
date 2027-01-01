/** 线粒体内膜上的教材净计量。以一对电子为单位，III 的跨膜贡献含 Q 循环。 */
import { clamp, ctl, lab, pick, stop, tex, trend } from './lab-kit.js';
export const WATER = 5.5, COMPLETE = 8.5;
export const FLOW_IN = .26, FLOW_OUT = .68;
const pump = (site, n, end) => Array.from({ length: n }, (_, index) => {
    const arrive = end - (n - 1 - index) * .25;
    return { site, index, start: arrive - .5, arrive };
});
const downstream = [...pump('III', 4, 3.5), ...pump('IV', 2, 5.25)];
const all = [...pump('I', 4, 1.5), ...downstream];
export function chainAt(p, time) {
    const t = clamp(time, 0, COMPLETE), viaII = p.donor === 1;
    const path = viaII ? downstream : all;
    const count = (site) => path.filter(s => s.site === site && t >= s.arrive).length;
    const first = count('I'), third = count('III'), fourth = count('IV');
    const out = first + third + fourth;
    const water = Number(t >= WATER), chemical = water * 2;
    // 先完成这一对电子的账，再慢放一部分回流。每个质子通过时转子随之转动。
    const progress = p.back * clamp((t - WATER) / (COMPLETE - WATER));
    // 0.26 至 0.68 是穿过 F₀ 的一段。其余时间图标还在水相平移，轴不随它空转。
    const full = Math.floor(progress);
    const crossing = clamp((progress - full - FLOW_IN) / (FLOW_OUT - FLOW_IN));
    const back = full + Number(crossing === 1), outside = out - back;
    const angle = 45 * (full + crossing * crossing * (3 - 2 * crossing));
    return { t, path, viaII, first, third, fourth, out, water, chemical, progress, back, outside, angle };
}
function chainNote(p, t, zh) {
    const a = chainAt(p, t);
    if (t < 1.5)
        return a.viaII ? (zh ? '电子从琥珀酸经复合体 II 上的 FAD 进入。' : 'Succinate passes electrons through FAD on complex II.')
            : zh ? '一对电子从基质 NADH 进入复合体 I。' : 'A pair of electrons enters complex I from matrix NADH.';
    if (t < 2.25)
        return a.viaII ? (zh ? '复合体 II 把电子交给 Q，自身不泵质子。' : 'Complex II transfers electrons to Q without pumping protons.')
            : zh ? '复合体 I 把电子交给 Q，同时向外转移四个 H⁺。' : 'Complex I hands electrons to Q and moves four H⁺ outward.';
    if (t < 3.5)
        return zh ? 'Q 在膜内运送一对电子。III 处的箭头合计 Q 循环的净转移。' :
            'Q carries a pair of electrons in the membrane. The arrow at III sums the net effect of the Q cycle.';
    if (t < WATER)
        return zh ? '细胞色素 c 一次带一个电子。IV 把电子交给氧。' :
            'Cytochrome c carries one electron at a time. Complex IV passes the electrons to oxygen.';
    const sum = a.first + ' + 4 + 2 = ' + a.out;
    if (t === WATER)
        return zh ? '每对电子向外净转移 ' + sum + ' 个 H⁺。另有两个基质侧 H⁺ 参与形成水。' :
            'Net outward transfers per electron pair are ' + sum + ' H⁺. Two other matrix H⁺ go into water.';
    if (p.back === 0)
        return zh ? '暂不展示回流。转子不转，本批向外转移的 H⁺ 仍在膜间隙。' :
            'No return is shown. The rotor stays still and the transferred H⁺ remain outside.';
    return zh ? '已回流 ' + a.back + ' 个 H⁺。只计这一批，膜间隙还剩 ' + a.out + ' − ' + a.back + ' = ' + a.outside + ' 个。' :
        'After the return, this batch leaves ' + a.out + ' − ' + a.back + ' = ' + a.outside + ' H⁺ outside.';
}
export const respchain = lab({
    cue: /电子传递链|电子传递系统|电子传输链|线粒体呼吸链|呼吸链|氧化磷酸化|质子(?:电化学)?梯度|线粒体内膜.{0,15}(?:泵|H\+|质子)|electron (?:transport|transfer) chain|respiratory chain|oxidative phosphorylation|proton gradient/i,
    title: ['电子传递链与质子回流', 'Electron transport chain and proton return'],
    why: ['一对电子从哪里进入，会改变多少个质子跨膜吗？', 'Does the entry point change how many protons move out?'],
    controls: [pick('donor', '电子来源', 'Electron source', [['基质 NADH', 'Matrix NADH'], ['琥珀酸', 'Succinate']]),
        ctl('back', '计划回流', 'Planned return', 0, 6, 4, 1, 'H⁺', true)],
    inline: ['out', 'first', 'third', 'fourth', 'back', 'outside', 'angle'],
    primary: 'donor', compare: ['donor', 0, 1], duration: COMPLETE, speed: .75, pairHeight: 370,
    fields: [['out', '向外转移', 'Moved out', 'H⁺', 0], ['first', '入口转移', 'At entry', 'H⁺', 0], ['third', 'III 净转移', 'Net at III', 'H⁺', 0],
        ['fourth', 'IV 跨膜转移', 'Moved by IV', 'H⁺', 0], ['chemical', '成水另用', 'Used in water', 'H⁺', 0], ['back', '已回流', 'Returned', 'H⁺', 0],
        ['outside', '本批留在膜间隙', 'Still outside', 'H⁺', 0], ['angle', 'c₈ 环转角', 'c₈ ring angle', '°', 1]],
    data(p, t) { const a = chainAt(p, t); return [a.out, a.first, a.third, a.fourth, a.chemical, a.back, a.outside, a.angle]; },
    marks: (_, end) => [stop('entry', '入口', 'Entry', 1.5), stop('q', '辅酶 Q', 'CoQ', 2.25), stop('third', '复合体 III', 'Complex III', 3.5),
        stop('cytc', '细胞色素 c', 'Cytochrome c', 4), stop('water', '形成水', 'Water', WATER), stop('return', '回流', 'Return', end)],
    frame: (p, t, zh) => t < 1.5 ? p.donor === 1 ? 'II' : 'I' : t < 2.25 ? 'Q' : t < 3.5 ? 'III' : t < 4.5 ? (zh ? '细胞色素 c' : 'Cytochrome c')
        : t < WATER ? 'IV' : t === WATER ? 'H₂O' : zh ? 'ATP 合酶' : 'ATP synthase',
    given: (p, zh) => zh ? '一对电子，从' + (p.donor === 1 ? '琥珀酸经 II' : '基质 NADH 经 I') + '到氧。先算回流前。' :
        'One pair of electrons from ' + (p.donor === 1 ? 'succinate via II' : 'matrix NADH via I') + ' to oxygen. Count before any return.',
    hint: ['换一个电子入口，再拖右上方圆点。哪一支箭头消失了，哪一支仍指向基质？',
        'Switch donors and drag the upper right dot. Which arrows persist and which disappear?'],
    feedback: chainNote, note: chainNote,
    caption: ['蓝色负号是电子 · 加号是 H⁺ · 只追这一批的净转移', 'Blue minus signs track electrons · plus signs track H⁺ · one batch'],
    math: [tex `\tfrac12\mathrm{O_2}+2e^-+2\mathrm{H^+}_{\rm matrix}\rightarrow\mathrm{H_2O}`,
        tex `N_{\rm out}=N_{\rm I/II}+N_{\rm III}+N_{\rm IV}`],
    assume: ['线粒体内膜，一对电子的净收支。Q 循环合记在 III，细胞色素 c 单电子接力。只画净跨膜转移及 IV 成水另用的质子，省略部分反应物。先积累后回流是分镜。假设已有电化学梯度且可供合成。展示回流 0–6 个，按 c₈ 环平均转角，不从计数推算膜电位或 ATP 产量。',
        'One electron pair across the mitochondrial chain. III includes the Q cycle. Cytochrome c carries one electron. Net transfers and the chemical protons at IV are shown in separate beats. Assume a sufficient electrochemical gradient. Return 0–6 protons using an ideal c₈ angle. Counts alone give neither voltage nor ATP yield.'],
    source: 'OpenStax Biology 2e 7.4 · Harvard Life Sciences 1a Ch. 19 p. 6 · MIT 7.05 Lecture 25 · Watt et al. (2010)',
    trace: [trend('out', '向外', 'Outward', 'H⁺', 'warm', (p, t) => chainAt(p, t).out, true),
        trend('back', '已回流', 'Returned', 'H⁺', 'blue', (p, t) => chainAt(p, t).back, true),
        trend('outside', '本批留在外侧', 'Still outside', 'H⁺', 'green', (p, t) => chainAt(p, t).outside, true)],
    forecast: { at: 'water', label: '回流前向外转移', en: 'Moved out before return', unit: 'H⁺', digits: 0,
        scale: () => ({ min: 0, max: 12, start: 0, step: 1 }), read: (p, t) => chainAt(p, t).out, explain: chainNote },
});
//# sourceMappingURL=bioenergetics-chain.js.map