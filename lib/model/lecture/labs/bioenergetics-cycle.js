/** 柠檬酸循环只追第一圈的碳来源。再绕一圈时不能照抄这组标记。 */
import { clamp, lab, pick, stop, tex, trend } from './lab-kit.js';
const stages = [
    ['丙酮酸', 'Pyruvate'], ['乙酰辅酶 A', 'Acetyl-CoA'], ['柠檬酸', 'Citrate'], ['α-酮戊二酸', 'α-Ketoglutarate'],
    ['琥珀酰辅酶 A', 'Succinyl-CoA'], ['琥珀酸', 'Succinate'], ['延胡索酸', 'Fumarate'], ['草酰乙酸', 'Oxaloacetate'],
];
export function cycleAt(p, time) {
    const t = clamp(time, 0, 7), stage = Math.floor(t), link = p.entry === 1;
    const fromLink = Number(link && stage >= 1);
    const fromCycle = clamp(stage - 2, 0, 2);
    const co2 = fromCycle + fromLink;
    const nadh = co2 + Number(stage >= 7);
    const gtp = Number(stage >= 5), fad = Number(stage >= 6);
    const inPath = 6 + Number(link) - co2;
    const label = stages[link ? stage : Math.max(stage, 1)];
    return { t, stage, link, fromLink, fromCycle, co2, nadh, gtp, fad, inPath, label };
}
function carbonNote(p, t, zh) {
    const a = cycleAt(p, t);
    if (a.stage === 0 && a.link)
        return zh ? '丙酮酸的三个碳中，有两个带菱形。先看哪一个在入环前离开。' : 'Two incoming carbons have diamonds. Which one leaves before the cycle?';
    if (a.stage < 2)
        return a.link ?
            zh ? '丙酮酸变成乙酰辅酶 A，先释放一个 CO₂，生成一个 NADH。' : 'Pyruvate gives acetyl-CoA, one CO₂ and one NADH before the cycle.'
            : zh ? '这次从乙酰辅酶 A 算起，入环前的反应不计。' : 'Starting with acetyl-CoA leaves out the preceding reaction.';
    if (a.stage === 2)
        return zh ? '只数碳骨架。乙酰基带来两个碳，草酰乙酸提供四个。' : 'Count the skeleton. Acetyl brings two carbons and oxaloacetate supplies four.';
    if (a.stage < 5)
        return zh ? '循环内已放出 ' + a.fromCycle + ' 个 CO₂。追一下菱形标记，它们都还在碳骨架上。' :
            'The cycle has released ' + a.fromCycle + ' CO₂. Both diamonds remain in the skeleton.';
    if (a.stage === 5)
        return zh ? '这一站通过底物水平磷酸化生成 GTP，碳数没变。' : 'Substrate-level phosphorylation gives GTP here. The carbon count stays the same.';
    if (a.stage === 6)
        return zh ? '琥珀酸氧化时，电子先交给酶上的 FAD，接着交给辅酶 Q。' : 'Succinate oxidation passes electrons through enzyme-bound FAD to coenzyme Q.';
    return a.link ?
        zh ? '连接步骤放出 1 个 CO₂，第一圈放出 2 个，共 3 个。再生的草酰乙酸里还有两个菱形标记。' :
            'One CO₂ before the cycle plus two in it gives three. The regenerated oxaloacetate still contains both marked carbons.'
        : zh ? '只算第一圈，共放出 2 个 CO₂。它们都来自起初的草酰乙酸。' :
            'The first turn alone releases two CO₂. Both carbons came from the initial oxaloacetate.';
}
export const citriccycle = lab({
    cue: /三羧酸循环|柠檬酸循环|克雷布斯循环|丙酮酸.{0,8}(?:脱羧|乙酰辅酶)|草酰乙酸.{0,10}再生|\b(?:TCA|citric acid|tricarboxylic acid|Krebs['’]?)\s*(?:cycle|循环)|pyruvate (?:oxidation|decarboxylation)/i,
    title: ['三羧酸循环的第一圈', 'The first turn of the citric acid cycle'],
    why: ['乙酰基带来两个碳，第一圈放走的就是它们吗？', 'Do the two incoming carbons leave on the first turn?'],
    controls: [pick('entry', '从哪里算起', 'Start with', [['乙酰辅酶 A', 'Acetyl-CoA'], ['丙酮酸', 'Pyruvate']], 1)],
    inline: ['co2', 'nadh', 'fad', 'gtp'],
    compare: ['entry', 1, 0], duration: 7, speed: .8, pairHeight: 334,
    fields: [['co2', '共放出 CO₂', 'Total CO₂', '', 0], ['fromLink', '入环前 CO₂', 'CO₂ before cycle', '', 0], ['fromCycle', '环内 CO₂', 'CO₂ within cycle', '', 0],
        ['skeleton', '未放出的碳', 'Carbons retained', '', 0], ['nadh', '生成 NADH', 'NADH made', '', 0], ['fad', 'FADH₂ 当量', 'FADH₂ equivalents', '', 0], ['gtp', '生成 GTP', 'GTP made', '', 0]],
    data(p, t) { const a = cycleAt(p, t); return [a.co2, a.fromLink, a.fromCycle, a.inPath, a.nadh, a.fad, a.gtp]; },
    marks: (_, end) => [stop('entry', '入口', 'Entry', 1), stop('join', '合成柠檬酸', 'Citrate', 2), stop('five', '五碳', 'Five carbons', 3),
        stop('four', '四碳', 'Four carbons', 4), stop('gtp', '生成 GTP', 'GTP', 5), stop('fad', '还原 FAD', 'FAD', 6), stop('return', '再生', 'Regenerate', end)],
    frame: (p, t, zh) => cycleAt(p, t).label[zh ? 0 : 1],
    given: (p, zh) => p.entry === 1 ?
        zh ? '从一个丙酮酸开始，算到第一圈草酰乙酸再生。' : 'Start with one pyruvate and count through the first regeneration of oxaloacetate.'
        : zh ? '从一个乙酰辅酶 A 开始，只计第一圈。' : 'Start with one acetyl-CoA and count just the first turn.',
    hint: ['跟住两枚带菱形的碳。换起点后，少算了哪一步？', 'Follow the two diamonds. Which step drops out when you change the starting point?'],
    feedback: carbonNote, note: carbonNote,
    caption: ['菱形标出将要入环的两个乙酰碳 · 只追第一圈', 'Diamonds mark the two acetyl carbons · first turn only'],
    math: [tex `C_2+C_4\longrightarrow C_6\longrightarrow C_5\longrightarrow C_4`],
    assume: ['线粒体中一次完整的氧化型循环。计入反应碳骨架，不计辅酶的碳。入口可另计丙酮酸氧化。按生成 GTP 的形式记账。FADH₂ 表示酶结合的还原当量。按碳来源分组，略去部分中间体，不标碳位。',
        'One oxidative mitochondrial turn. Count skeleton carbons only. Starting from pyruvate includes its oxidation. We use the GTP-forming variant and count enzyme-bound FADH₂ equivalents. Grouping shows origin, omitting positions and some intermediates.'],
    source: 'MIT 7.05 · Lecture 23 · OpenStax Biology 2e 7.3 · Boston University TCA Cycle p. 4',
    trace: [trend('co2', 'CO₂', 'CO₂', '', 'warm', (p, t) => cycleAt(p, t).co2, true), trend('nadh', 'NADH', 'NADH', '', 'blue', (p, t) => cycleAt(p, t).nadh, true)],
    forecast: { at: 'return', label: '总释放量', en: 'Total released', unit: 'CO₂', digits: 0, scale: () => ({ min: 0, max: 4, step: 1, start: 0 }),
        read: (p, t) => cycleAt(p, t).co2, explain: carbonNote },
});
//# sourceMappingURL=bioenergetics-cycle.js.map