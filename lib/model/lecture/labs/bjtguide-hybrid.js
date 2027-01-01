const reference = {
    name: ['交流参考', 'AC reference'], why: ['理想电源电压不变', 'Fixed supply voltage'], rule: 'ΔVCC = 0',
    effect: ['E 通过 RE 接地', 'E reaches ground via RE'],
    note: ['理想电源没有交流增量，所以 RC 的电源端接交流地。RE 没有被旁路，E 和地之间仍隔着这个电阻。', 'The ideal supply has no AC increment, so the supply end of RC is at AC ground. RE is not bypassed. The emitter reaches ground through RE.'],
};
const input = {
    name: ['输入支路', 'Input branch'], why: ['以 B 为正、E 为负', '+ at B, − at E'], rule: 'vπ = vb − ve',
    effect: ['rπ 跨接 B、E', 'rπ spans B and E'],
    note: ['把表笔分别放到 B 和 E。rπ 两端的电压要用基极对地电压减去射极对地电压。', 'Measure across rπ with the positive probe at B and the negative probe at E. Subtract the emitter voltage from the base voltage.'],
};
const source = {
    name: ['受控电流源', 'Dependent source'], why: ['vπ 控制菱形源', 'vπ controls the source'], rule: 'im = gm·vπ',
    effect: ['参考方向从 C 到 E', 'Reference from C to E'],
    note: ['菱形里的箭头规定这条支路电流的正方向。vπ 为正时从 C 流向 E。给 C 节点列电流方程时，还要计入其他相连的支路。', 'The diamond sets the positive reference. A positive vπ drives current from C to E. This is one branch current. Include the other branches at C in the node equation.'],
};
const bridge = {
    name: ['跨接电容', 'Feedback capacitor'], why: ['左端为 B，右端为 C', 'B on left, C on right'], rule: 'vμ = vb − vc',
    effect: ['Cμ 跨接输入和输出', 'Cμ bridges input and output'],
    note: ['顺着 Cμ 的两块极板追线。一端接 B，另一端接 C。以左端为正，它两端的电压随输入和输出一起变化。', 'Trace both plates of Cμ. One meets B, the other C. With B as the positive reference, both the input and the output set the voltage across this capacitor.'],
};
const capacitive = {
    ...input, effect: ['Cπ 与 rπ 并联', 'Cπ is parallel to rπ'],
    note: ['Cπ 与 rπ 的上端都接 B，下端都接 E，因此它们有相同的电压 vπ。若 E 随输入变化，vπ 就要扣掉 ve。', 'Cπ and rπ share B at the top and E at the bottom. Their common voltage is vπ. When E moves with the input, subtract ve from vb.'],
};
// 编号接在原有的 0–10 后面。五个停点沿用 start / drive / middle / reverse / end。
export const hybridPages = [
    {
        wiring: 'mid', title: ['共射 · 未旁路 RE', 'CE · Unbypassed RE'],
        given: ['中频共射，RE 未旁路。基极直接给定小信号，集电极只接 RC。忽略 ro 和管内电容。', 'Midband CE with unbypassed RE. Drive the base directly and use RC alone at the collector. Neglect ro and internal capacitances.'],
        steps: [reference, input, source, {
                name: ['射极反馈', 'Emitter feedback'], why: ['RE 上保留交流压降', 'RE carries AC current'], rule: 'vπ = vb − ve',
                effect: ['ve 抵消部分输入', 've offsets part of vb'],
                note: ['基极电压升高，射极电流增大。RE 上的压降也增大，E 点电位跟着升高，抵消了一部分基极电压的变化。', 'As the base voltage rises, emitter current increases. The larger drop across RE lifts the emitter voltage and offsets part of the change at the base.'],
            }, {
                name: ['集电极输出', 'Collector output'], why: ['由实际 vπ 求输出', 'Use the voltage across rπ'], rule: 'vc = −gm·vπ·RC',
                effect: ['RE 减小电压增益幅值', 'RE reduces gain magnitude'],
                note: ['这里集电极外部只有 RC，且忽略 ro。vπ 增大，受控源电流增大，集电极电位下降。算输入到输出的增益时要保留射极反馈。', 'With RC alone and ro neglected, increasing vπ draws more current and lowers vc. Include the emitter feedback when finding gain from the base.'],
            }],
    },
    {
        wiring: 'basic', title: ['共射 · 高频混合 π', 'CE · HF hybrid π'],
        given: ['基本高频共射。E 交流接地，B 口直接给定电压。保留 Cπ、Cμ，集电极外部只接 RC，忽略 ro。', 'Basic high-frequency CE. Ground E for AC and drive B directly. Include Cπ and Cμ. Use RC as the only external collector load and neglect ro.'],
        steps: [{
                ...reference, effect: ['E 直接接交流地', 'E is at AC ground'],
                note: ['发射极在交流地上，所以 ve 为零。理想电源电压不变，RC 原来接电源的一端也在交流地上。', 'The emitter is at AC ground, so ve is zero. The supply is fixed, placing the supply end of RC at AC ground as well.'],
            }, {
                ...capacitive, rule: 'vπ = vb', why: ['射极电压增量为零', 'No AC voltage at E'],
                note: ['Cπ 和 rπ 都跨接 B、E。这里 E 交流接地，两条支路各自承受全部基极交流电压。', 'Cπ and rπ both span B and E. With E at AC ground, each branch sees the full AC base voltage.'],
            }, source, bridge, {
                name: ['输出节点', 'Output node'], why: ['E 直接接交流地', 'E is at AC ground'], rule: 'Cπ ∥ rπ',
                effect: ['Cμ 跨 B、C', 'Cμ spans B and C'],
                note: ['Cπ 从基极接到交流地，Cμ 却把基极和集电极连起来。看 C 节点时，除了 RC 和受控源，还要算流过 Cμ 的电流。', 'Cπ reaches AC ground from B, while Cμ bridges B and C. At the collector, include current through Cμ along with RC and the controlled source.'],
            }],
    },
    {
        wiring: 'loaded', title: ['共射 · 高频带负载', 'CE · HF with load'],
        given: ['高频共射，B 口直接给定电压。RE 未旁路，外接独立 RL。保留 ro、Cπ 和 Cμ。', 'High-frequency CE with a directly driven base, unbypassed RE and a separate load RL. Retain ro, Cπ and Cμ.'],
        steps: [reference, capacitive, source, bridge, {
                name: ['负载与内阻', 'Load and ro'], why: ['E 的电位可以变化', 'Emitter voltage can vary'], rule: 'RC ∥ RL',
                effect: ['ro 与受控源并联', 'ro parallels the source'],
                note: ['RC 和 RL 都从 C 接到交流地。ro 的下端却在 E，和受控源并联。RE 没有旁路，E 电位能变，不能把 ro 也直接并到地。', 'Both RC and RL connect C to AC ground. The lower end of ro is E, shared with the controlled source. RE is unbypassed, so E can move. Keep ro between C and E.'],
            }],
    },
];
export const hybridPage = (m) => hybridPages[m - 11];
//# sourceMappingURL=bjtguide-hybrid.js.map