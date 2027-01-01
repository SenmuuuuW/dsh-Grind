import { domain } from '../physics/controls.js';
import { lab, pick, ctl, stop, clamp, tex, fmt } from './lab-kit.js';
export function tally(p, t) {
    const h = 2 * p.hydrogen, o = 2 * p.oxygen, goal = p.water;
    const missingH = 2 * goal - h, missingO = goal - o;
    return { h, o, goal, missingH, missingO, ok: !missingH && !missingO, f: clamp((t - 1) / 3) };
}
export function molecule(p, t) {
    const kind = p.species, θ = 104.5 * Math.PI / 360, c = Math.cos(θ), s = Math.sin(θ);
    const base = kind === 0 ? [[-1, 0, 0], [1, 0, 0]] : kind === 1 ? [[-s, c, 0], [s, c, 0]] :
        [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(v => v.map(d => d / Math.sqrt(3)));
    const angle = (p.azimuth + 140 * t / 5) * Math.PI / 180, tilt = (kind === 0 ? 30 : 14) * Math.PI / 180;
    const points = base.map(([x, y, z]) => {
        const a = x * Math.cos(angle) + z * Math.sin(angle), b = z * Math.cos(angle) - x * Math.sin(angle);
        return [a, y * Math.cos(tilt) - b * Math.sin(tilt), y * Math.sin(tilt) + b * Math.cos(tilt)];
    });
    const dot = base[0].reduce((n, x, i) => n + x * base[1][i], 0);
    return { kind, base, points, rotation: angle * 180 / Math.PI, alpha: Math.acos(clamp(dot, -1, 1)) * 180 / Math.PI,
        centre: kind === 1 ? 'O' : 'C', end: kind === 0 ? 'O' : 'H', formula: ['CO₂', 'H₂O', 'CH₄'][kind] };
}
export function balance(p, t) {
    const k = p.forward + p.reverse, d = p.add, tau = 1 / k;
    const b0 = p.forward / k, post = t >= 1;
    const total = 1 + (post ? d : 0);
    const b = b0 * (total - (post ? d * Math.exp(-k * (t - 1)) : 0)), a = total - b;
    return { a, b, b0, endB: b0 * (1 + d), kf: p.forward * a, kr: p.reverse * b, tau, total };
}
export const models = {
    balancing: lab({
        cue: /化学(?:反应)?方程式|配平|原子守恒|chemical (?:reaction )?equations?|balancing equations/i,
        title: ['化学方程式配平', 'Balancing chemical equations'],
        why: ['氢原子数对上了，方程式就配平了吗？', 'Is matching the hydrogen atoms enough to balance this equation?'],
        controls: [
            domain(ctl('hydrogen', '氢分子数', 'Hydrogen molecules', 1, 12, 2, 1, '', true), 1, 12, 'a positive whole coefficient'),
            domain(ctl('oxygen', '氧分子数', 'Oxygen molecules', 1, 12, 1, 1, '', true), 1, 12, 'a positive whole coefficient'),
            domain(ctl('water', '水分子数', 'Water molecules', 1, 12, 2, 1, '', true), 1, 12, 'a positive whole coefficient'),
        ],
        duration: 5, compare: ['water', 1, 2],
        fields: [['ok', '两边原子数', 'Atom counts'], ['h', '还缺 H', 'H deficit'], ['o', '还缺 O', 'O deficit']],
        data: (p, t, zh) => { const a = tally(p, t); return [a.ok ? (zh ? '相同' : 'Match') : (zh ? '不同' : 'Differ'), a.missingH, a.missingO]; },
        marks: (_, e) => [stop('start', '先数两边', 'Inventory', 0), stop('separate', '拆开计数', 'Unpair', 1), stop('arrive', '逐个对上', 'Match', 4), stop('end', '核对余缺', 'Check', e)],
        hint: ['拖下方的点改箭头右边的水分子数。空位表示缺，留在左侧表示多。', 'Change the water coefficient below. Empty slots mean a deficit. Leftover atoms mean excess.'],
        feedback: (p, t, zh) => {
            const a = tally(p, t), word = (n) => zh ? n === 0 ? '正好' : n > 0 ? '缺 ' + n : '多 ' + (-n) : n === 0 ? 'matched' : n > 0 ? 'short ' + n : 'extra ' + (-n);
            return `H ${word(a.missingH)} · O ${word(a.missingO)}`;
        },
        note: ['配平只改前面的系数。把化学式里面的下标改了，就换成别的物质了。', 'Change coefficients. Altering a subscript changes the substance.'],
        caption: ['只核对原子，移动路线不表示反应机理', 'Atom bookkeeping only, no reaction mechanism'],
        math: [tex `a\,\mathrm{H_2}+b\,\mathrm{O_2}\longrightarrow c\,\mathrm{H_2O}`, tex `2a=2c,\quad 2b=c`],
        assume: ['只核对氢、氧和水的原子数。正整数系数。缺数取右边减左边，负数表示左边多。', 'H₂ and O₂ to H₂O only. Positive integer coefficients. Deficits equal right minus left. No reaction kinetics.'],
        source: 'OpenStax Chemistry 2e · 4.1',
    }),
    vsepr: lab({
        cue: /分子形状|分子空间构型|键角|价层电子对互斥|VSEPR|molecular (?:geometry|shape)|bond angles?/i,
        title: ['分子形状与键角', 'Molecular geometry'],
        why: ['把三个原子的分子转个方向看，都是一条直线吗？', 'Are all three-atom molecules straight when viewed from the right angle?'],
        controls: [pick('species', '分子', 'Molecule', [['CO₂', 'CO₂'], ['H₂O', 'H₂O'], ['CH₄', 'CH₄']], 1), ctl('azimuth', '起始视角', 'Initial rotation', -180, 180, 0, 5, '°')],
        duration: 5, compare: ['species', 0, 1],
        fields: [['angle', '空间键角', 'Bond angle in space', '°', 1], ['bonds', '相连原子数', 'Neighbors'], ['lone', '中心原子孤对数', 'Central lone pairs']],
        data: (p, t) => { const m = molecule(p, t); return [m.alpha, m.points.length, m.kind === 1 ? 2 : 0]; },
        marks: (p, e) => {
            const a = p.azimuth, side = 90 + 180 * Math.ceil((a - 90) / 180);
            return [stop('start', '初始视角', 'Start', 0), ...(side > a && side < a + 140 ? [stop('side', '转到侧面', 'Side view', (side - a) / 28)] : []), stop('end', '转过 140°', 'Turned 140°', e)];
        },
        frame: (p, t) => fmt(molecule(p, t).rotation, 1) + '°',
        hint: ['左右拖动分子改变视角。对比 H₂O 和 CO₂，看同样是 3 个原子，形状怎么不同。', 'Turn the molecule by dragging horizontally. Compare H₂O and CO₂.'],
        note: ['键角要在空间里量。水的中心氧有 2 对孤对电子，分子呈折线形。二氧化碳为直线形。', 'Measure the angle in space. Water is bent with two lone pairs on oxygen. Carbon dioxide is linear.'],
        caption: ['正投影，键长和球径示意，背面的键用虚线', 'Orthographic view · sizes schematic · dashed bonds recede'],
        math: [tex `\cos\theta=\frac{\mathbf u\cdot\mathbf v}{\lVert\mathbf u\rVert\,\lVert\mathbf v\rVert}`],
        assume: ['只对比 CO₂、H₂O、CH₄。水的角度近似为 104.5°，甲烷取正四面体。用实测近似值和理想几何建模，不计算分子能量。', 'CO₂, H₂O and CH₄ only. Water uses 104.5°, methane an ideal tetrahedron. Fixed geometry, not energy minimization.'],
        source: 'OpenStax Chemistry 2e · 7.6',
    }),
    equilibrium: lab({
        cue: /化学平衡|可逆反应.{0,5}平衡|勒夏特列|chemical equilibrium|le ch[aâ]telier/i,
        title: ['化学平衡的扰动', 'Chemical equilibrium'],
        why: ['瞬间增加 A，B 的浓度也会跟着跳高吗？', 'Does B jump the instant more A is added?'],
        controls: [
            domain(ctl('add', '增加 A', 'A added', .1, 1.5, .6, .1, 'mol/L'), 0, 5, 'addition only, in mol/L'),
            domain(ctl('forward', '正向速率常数', 'Forward rate', .1, 1.8, .6, .1, 's⁻¹'), 0.001, 10, 'positive rate constant for a reversible reaction'),
            domain(ctl('reverse', '逆向速率常数', 'Reverse rate', .1, 1.8, .4, .1, 's⁻¹'), 0.001, 10, 'positive rate constant for a reversible reaction'),
        ],
        duration: p => 1 + 10 * balance(p, 0).tau, sharedEnd: true, compare: ['add', 1, .6],
        fields: [['concB', 'B 的浓度', 'B', 'mol/L'], ['concA', 'A 的浓度', 'A', 'mol/L'], ['fwd', '正向速率', 'Forward', 'mol/(L·s)'], ['rev', '逆向速率', 'Reverse', 'mol/(L·s)']],
        data: (p, t) => { const v = balance(p, t); return [v.b, v.a, v.kf, v.kr]; },
        marks: (p, e) => [stop('initial', '原平衡', 'Initially', 0), stop('jump', '刚加完 A', 'Added A', 1), stop('half', '变化到一半', 'Half change', 1 + Math.LN2 * balance(p, 0).tau), stop('late', '接近新平衡', 'Near equilibrium', e)],
        frame: (_, t) => fmt(t, 3) + ' s',
        forecast: { at: 'jump', direct: true, label: '刚加完时 B 的浓度', en: 'B immediately after addition', unit: 'mol/L', scale: p => ({ min: 0, max: Math.max(2.5, 1 + p.add), start: .5, step: .001 }), read: (p, t) => balance(p, t).b,
            explain: (p, __, zh) => p.add === 0 ? (zh ? '加入量为 0，B 没有变化。' : 'Nothing was added, so B is unchanged.') : zh ? '体积没变，刚加入的只有 A。之后反应才让 B 逐渐增加。' : 'Volume is fixed and only A was added. Reaction then raises B gradually.' },
        given: (p, zh) => zh ? `原来 B 是 ${fmt(balance(p, 0).b)} mol/L。第 1 s 在体积不变时增加 A，增加量 ${p.add} mol/L。` : `Initial B is ${fmt(balance(p, 0).b)} mol/L. At 1 s add ${p.add} mol/L of A at constant volume.`,
        hint: ['拖动投料标记改增加量。在第 1 s 两侧回看。', 'Drag the addition marker. Scrub across the jump at 1 s.'],
        note: (p, _, zh) => p.add === 0 ? (zh ? '没有加入 A，两种浓度都不变。' : 'Without an addition neither concentration changes.') :
            zh ? 'A 先跳变，正向速率随之改变。新平衡时两向速率相同且都不为 0。' : 'A jumps first, changing the forward rate. At equilibrium the two nonzero rates are equal.',
        math: [tex `A\rightleftharpoons B,\quad \frac{dB}{dt}=k_f A-k_r B`, tex `B=B_\infty+(B_0-B_\infty)e^{-(k_f+k_r)(t-1)}\quad(t\ge1)`, tex `B_\infty=(A+B)k_f/(k_f+k_r)`],
        assume: ['抽象的双向一级反应，定温定容。初始总浓度 1 mol/L，1 s 瞬时增加 A，之后总浓度守恒。末帧在扰动后 10 个时间常数。', 'Reversible first order A to B at fixed temperature and volume, initial total 1 mol/L. Add only A at 1 s. Stop ten time constants later.'],
        source: 'OpenStax Chemistry 2e · 12.4, 13; LibreTexts · Shifting equilibria',
    }),
};
/** 滴定管里装的是酸：把酸滴进碱。以前的课没写这一项，都是碱滴进酸。 */
export const acidIn = (p) => p.order === 1;
/** 电荷平衡 [H⁺]−[OH⁻]=D。碱过量时改用等价的共轭式，避免相消。 */
export function pH(p, t) {
    const flip = acidIn(p), sample = flip ? p.base : p.acid, titrant = flip ? p.acid : p.base;
    const eq = p.initial * sample / titrant, tEq = eq / p.maxVolume * 6, kw = 1e-14;
    const dose = t === tEq ? eq : p.maxVolume * clamp(t / 6);
    const left = t === tEq ? 0 : p.initial * sample - dose * titrant, extra = flip && left ? -left : left, d = extra / (dose + p.initial), q = Math.sqrt(d * d + 4 * kw);
    const hydrogen = d >= 0 ? (d + q) / 2 : 2 * kw / (q - d);
    return { dose, eq, extra, hydrogen, oh: kw / hydrogen, ph: -Math.log10(hydrogen), tEq };
}
/** 保留旧课的 12 s 时间点。超出旧半衰期窗口时改看前 4 个半衰期。 */
export const decaySpan = (p) => p.half >= .5 && p.half <= 6 ? 12 : 4 * p.half;
export function decay(p, t) {
    const fraction = 2 ** (-t / p.half), left = p.initial * fraction;
    return { fraction, left, made: p.initial - left, rate: Math.LN2 * left / p.half };
}
const mixture = [
    domain(ctl('acid', '酸浓度', 'Acid', .01, .2, .1, .01, 'mol/L'), 0.0001, 1, 'monoprotic strong acid, ideal concentrations only'),
    domain(ctl('base', '碱浓度', 'Base', .01, .2, .1, .01, 'mol/L'), 0.0001, 1, 'strong monobasic base, ideal concentrations only'),
    domain(ctl('initial', '锥形瓶里的体积', 'Volume in the flask', 10, 50, 25, 1, 'mL'), 1, 1000, 'a positive initial volume in mL'),
];
// 旧课保留 50 mL 时间轴。新量级仅在题目未给滴定上限时，把当量点放在图中段。
const doseWindow = (p) => {
    const legacy = mixture.every(c => p[c.key] >= c.slider.min && p[c.key] <= c.slider.max);
    const [sample, titrant] = acidIn(p) ? [p.base, p.acid] : [p.acid, p.base];
    return legacy ? 50 : 2 * p.initial * sample / titrant;
};
models.titration = lab({
    cue: /滴定|\btitrations?\b/i,
    title: ['酸碱滴定曲线', 'Acid–base titration curve'],
    why: ['每次滴进同样多，pH 也会每次变一样多吗？', 'Do equal additions change pH by equal amounts?'],
    controls: [
        ...mixture,
        { ...domain(ctl('maxVolume', '最多加到', 'Added up to', 10, 150, 50, 5, 'mL'), .0001, 2000, 'positive scale for added titrant in mL'),
            windowFor: doseWindow },
        pick('order', '谁滴进谁', 'Burette and flask', [['碱滴进酸', 'base into acid'], ['酸滴进碱', 'acid into base']]),
    ],
    compare: ['base', .05, .1], duration: 6, art: ['chemistry/stand'],
    fields: [['ph', 'pH', 'pH', '', 3], ['dose', '加入体积', 'Added', 'mL'], ['eq', '当量体积', 'Equivalence volume', 'mL'], ['excess', '酸的过量', 'Excess acid', 'mmol']],
    data: (p, t) => { const f = pH(p, t); return [f.ph, f.dose, f.eq, f.extra]; },
    marks: (p, e) => {
        const f = pH(p, 0);
        return [stop('start', '还没滴', 'Initial', 0), ...(f.tEq <= e ? [stop('before', '差 1%', '99%', .99 * f.tEq), stop('eq', '当量点', 'Equivalence', f.tEq)] : []), ...(1.01 * f.tEq <= e ? [stop('after', '多 1%', '101%', 1.01 * f.tEq)] : []), stop('end', '加到上限', 'Limit', e)];
    },
    frame: (p, t) => fmt(pH(p, t).dose) + ' mL',
    hint: ['拖动曲线上的点改加入量。用回看停在当量点前后。', 'Drag the point horizontally. Use the stops on either side of equivalence.'],
    feedback: (p, t, zh) => {
        const f = pH(p, t);
        return f.tEq > 6 ? (zh ? '给定的体积上限还到不了当量点。' : 'This volume limit falls short of equivalence.') :
            zh ? `当量点在 ${fmt(f.eq)} mL，当前加了 ${fmt(f.dose)} mL。` : `Equivalence at ${fmt(f.eq)} mL. Added ${fmt(f.dose)} mL.`;
    },
    note: ['接近当量点时，再滴一点点，氢离子浓度就会大变。', 'Near equivalence, one small addition greatly changes the hydrogen ion concentration.'],
    caption: ['按理想溶液算，高浓度时会有偏差 · 液面示意', 'Ideal solution · less accurate at high concentration · schematic levels'],
    math: [tex `D=\frac{c_a V_a-c_b V_b}{V_a+V_b}`, tex `[H^+]=\frac{D+\sqrt{D^2+4K_w}}{2}`, tex `\mathrm{pH}=-\log_{10}([H^+]/1\,\mathrm{M})`],
    assume: ['一元强酸、强碱等物质的量反应。25 °C，Kw=10⁻¹⁴ (mol/L)²，浓度代替活度，体积可加。只画计算曲线。', 'Monoprotic strong acid and strong base at 25 °C. Kw=1e−14, ideal molar concentrations and additive volumes.'],
    source: 'OpenStax Chemistry 2e · 14.7',
});
models.firstorder = lab({
    cue: /一级反应|一级动力学|半衰期|first.order (?:kinetics|reaction)|\bhalf[- ]li(?:fe|ves)\b/i,
    title: ['一级反应与半衰期', 'First-order reaction'],
    why: ['过了 2 个半衰期，剩下的量会变成 0 吗？', 'Is everything gone after two half-lives?'],
    controls: [
        domain(ctl('half', '半衰期', 'Half-life', .5, 6, 2, .1, 's'), 0.001, 86400, 'positive half-life of first-order decay, in seconds'),
        domain(ctl('initial', '初始 A', 'Initial A', .1, 2, 1, .1, 'mol/L'), 0.001, 10, 'positive starting concentration, in mol/L'),
    ],
    duration: decaySpan, sharedEnd: true, compare: p => ({ ...p, half: p.half <= 43200 ? p.half * 2 : p.half / 2 }),
    fields: [['left', 'A 剩余', 'Remaining A', 'mol/L', 5], ['made', '已生成 B', 'B formed', 'mol/L', 5], ['rate', '反应速率', 'Reaction rate', 'mol/(L·s)', 5]],
    data: (p, t) => { const v = decay(p, t); return [v.left, v.made, v.rate]; },
    marks: (p, e) => [stop('initial', '开始', 'Initial', 0), stop('first', '过 1 个半衰期', 'One half-life', p.half), stop('second', '过 2 个半衰期', 'Two half-lives', 2 * p.half), stop('end', fmt(e, 6) + ' s', fmt(e, 6) + ' s', e)],
    frame: (_, t) => fmt(t) + ' s',
    forecast: { at: 'second', direct: true, label: '还剩的 A', en: 'A remaining', unit: 'mol/L', scale: p => ({ min: 0, max: p.initial, step: p.initial / 400, start: 0 }),
        read: (p, t) => decay(p, t).left, explain: (_, __, zh) => zh ? '第 2 次只减去剩余量的一半。原来的一半再取一半，留下四分之一。' : 'Each interval halves what remains. Half of a half is a quarter.' },
    given: (p, zh) => zh ? `初始 ${p.initial} mol/L，半衰期 ${p.half} s。在 ${fmt(2 * p.half)} s 的竖线上标出剩余浓度。` :
        `Start with ${p.initial} mol/L. Half-life ${p.half} s. Mark what remains at ${fmt(2 * p.half)} s.`,
    hint: ['沿曲线拖动取样。把半衰期加倍，再看相同秒数的浓度。', 'Scrub the curve. Double the half-life and compare at the same time.'],
    note: ['每个半衰期损失的比例相同，减少的绝对量越来越小。', 'Each half-life removes the same fraction but a smaller amount.'],
    math: [tex `[A](t)=[A]_0\,2^{-t/t_{1/2}}`, tex `v=\ln(2)[A]/t_{1/2}`],
    assume: ['定容、恒温、不可逆的一级反应 A → B，初始 B 为 0。图中时间单位 s。', 'First-order irreversible A to B at fixed volume and temperature. Initially no B. Time in seconds.'],
    source: 'OpenStax Chemistry 2e · 12.4',
});
//# sourceMappingURL=chemistry.js.map