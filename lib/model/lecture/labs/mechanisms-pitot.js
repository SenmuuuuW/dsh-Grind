import { domain, niceTop } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex, trend } from './lab-kit.js';
export const sweepEnd = 8;
const g = 9.81;
// Each instant is a separate steady flow, not a transient manometer
// calculation. Pressures are gauge kPa. Head means interface gap in mm.
export const dynamic = (v, rho) => rho * v * v / 2000;
export function speedAtHead(p, mm) {
    const d = p.liquid - p.density;
    if (!(d > 0 && p.density > 0 && mm >= 0))
        return null;
    return Math.sqrt(2 * d * g * (mm / 1000) / p.density);
}
export function pitot(p, t) {
    const rho = p.density, liquid = p.liquid, base = p.static, target = p.speed;
    if (!(liquid > rho && rho > 0 && target >= 0))
        return null;
    const v = target * clamp(t / sweepEnd);
    // Compute q directly. Subtracting two large pressure readouts would
    // lose the small dynamic pressure near rest.
    const q = dynamic(v, rho), total = base + q, head = q * 1e6 / ((liquid - rho) * g);
    return { rho, liquid, base, target, v, q, total, head, up: head / 2, down: head ? -head / 2 : 0 };
}
const invalid = (zh) => zh ? 'U 形管底部的测压液须比来流密度大。密度相等时没有回复压差，更轻时要换倒置仪表。' :
    'A bottom-filled U-tube requires a denser manometer liquid. Equal densities give no restoring pressure. A lighter liquid needs an inverted gauge.';
export function pitotNote(p, t, zh) {
    const s = pitot(p, t);
    if (!s)
        return invalid(zh);
    if (!s.v)
        return zh ? '流速为零，迎流口和静压孔等压。两个界面齐平，即使表压很高，差压计仍指零。' :
            'At rest the ports have equal pressure. The levels match even if the gauge pressure is large.';
    const q = fmt(s.q, 5), mm = fmt(s.head, 5);
    return zh ? `迎流口让来流停下，总压比静压高 ${q} kPa。右支重液被压低，两侧相差 ${mm} mm。两口同时加上同样的静压，读数差不变。` :
        `Flow stops at the nose. Total pressure exceeds static pressure by ${q} kPa. The right interface drops, giving a ${mm} mm gap. A common pressure shift cancels.`;
}
export const pitothead = lab({
    title: ['皮托管与差压测速', 'Pitot tube and differential pressure'],
    cue: /^(?![\s\S]*(?:超声速|超音速|激波|可压缩气流|马赫数|倒置压差计|supersonic|shock wave|Mach number|inverted manometer))[\s\S]*(?:[皮毕比]托(?:静压)?管|皮托测速|总静压管|迎流口.{0,12}(?:静压|总压)|(?:总压|驻点压强|滞止压强).{0,12}(?:静压|动压|测速)|静压.{0,12}(?:总压|驻点压强|滞止压强)|差压测速|\bpitot(?:[ -]static)?(?: tube| probe)?\b|(?:total|stagnation) pressure.{0,20}static pressure|dynamic pressure.{0,20}(?:airspeed|flow speed))/i,
    why: ['只提高静压，皮托管会读出更高流速吗？', 'Does higher static pressure mean a higher speed reading?'],
    controls: [
        domain(ctl('speed', '目标流速', 'Target speed', 0, 4, 2, .05, 'm/s'), 0, 80),
        domain(ctl('static', '静压 p（表压）', 'Static gauge pressure p', 0, 100, 30, 1, 'kPa'), 0, 5000),
        { ...domain(ctl('density', '来流密度 ρ', 'Stream density ρ', 200, 2000, 1000, 10, 'kg/m³'), .1, 5000), crossing: p => p.liquid },
        { ...domain(ctl('liquid', '测压液密度 ρₘ', 'Gauge liquid density ρₘ', 500, 16000, 13600, 100, 'kg/m³'), 1, 25000), crossing: p => p.density },
    ],
    constraints: (p, zh) => pitot(p, 0) ? [] : [invalid(zh)],
    duration: sweepEnd, primary: 'speed', compare: p => ({ ...p, speed: !p.speed ? 2 : p.speed <= 40 ? p.speed * 2 : p.speed / 2 }),
    fields: [['dynamic', '动压 Δp', 'Dynamic pressure Δp', 'kPa', 7], ['head', '两界面高度差 h', 'Interface gap h', 'mm', 6],
        ['total', '总压 p₀（表压）', 'Total gauge pressure p₀', 'kPa', 7], ['velocity', '当前来流速度', 'Current speed', 'm/s', 6],
        ['base', '静压 p（表压）', 'Static gauge pressure p', 'kPa', 7],
        ['left', '静压侧相对升高', 'Static side displacement', 'mm', 6], ['right', '总压侧相对升高', 'Total side displacement', 'mm', 6]],
    inline: ['velocity', 'head', 'total', 'dynamic', 'base'],
    data: (p, t) => { const s = pitot(p, t); return [s.q, s.head, s.total, s.v, s.base, s.up, s.down]; },
    marks: () => [stop('start', '静止', 'At rest', 0), stop('half', '一半流速', 'Half speed', 4), stop('end', '目标流速', 'Target speed', 8)],
    frame: (p, t, zh) => { const s = pitot(p, t); return s ? `v = ${fmt(s.v, 6)} m/s` : invalid(zh); },
    given: (p, zh) => zh ? `同高的管壁静压孔与迎流口接 U 形管。来流 ${p.speed} m/s，静压 ${p.static} kPa（表压）。来流与测压液密度分别为 ${p.density}、${p.liquid} kg/m³，g = 9.81 m/s²。` :
        `Level wall and Pitot taps feed a U-tube. Speed ${p.speed} m/s, static gauge pressure ${p.static} kPa. Stream and gauge liquid densities ${p.density} and ${p.liquid} kg/m³. g = 9.81 m/s².`,
    hint: ['拖来流箭头改流速，也能上拉左支液面反求流速。再只调静压，看液面差是否改变。', 'Drag the flow arrow, or lift the left interface to infer speed. Then change only static pressure and check the gap.'],
    caption: ['上图为管道俯视，下图为压差计正视。播放逐个比较稳态，虚线标出平液面。', 'Duct in plan, gauge in front view. Playback compares steady states. The dashed datum marks equal levels.'],
    assume: ['同高、均匀、不可压的稳流。每档独立给定流速、静压。迎流口正对来流，管壁静压孔齐平。忽略黏性损失和探头干扰。等截面 U 形管内两种介质互不相溶，导压管充满来流介质，不计毛细效应，管足够长。表压以大气压为零。',
        'Uniform steady incompressible flow. Specify speed and static pressure separately in each case. Aligned nose, flush wall tap at the same elevation. Neglect losses and probe disturbance. Equal limbs, immiscible fluids, stream fluid in both lines, no capillarity, sufficient tube length. Pressures relative to atmosphere.'],
    forecast: { at: 'end', label: '总压减静压', en: 'Total minus static pressure', unit: 'kPa',
        scale: p => { const max = niceTop((dynamic(p.speed, p.density) || 1) * 1.8); return { min: 0, max, step: max / 200, start: 0 }; },
        read: (p, t) => pitot(p, t)?.q ?? 0, explain: pitotNote },
    note: pitotNote, feedback: pitotNote,
    trace: [trend('dynamic', '动压', 'Dynamic pressure', 'kPa', 'blue', (p, t) => pitot(p, t)?.q ?? 0),
        trend('head', '两界面高度差', 'Interface gap', 'mm', 'warm', (p, t) => pitot(p, t)?.head ?? 0)],
    math: [tex `p_0-p=\tfrac12\rho v^2=(\rho_m-\rho)gh`, tex `v=\sqrt{2gh(\rho_m-\rho)/\rho}\qquad(h\ \mathrm{in\ m})`],
    source: 'NASA Glenn, Pitot-Static Tube Speedometer · Penn State ME 320, Lesson 02F, differential U-tube · UT Austin CE 319F Lab 4',
});
//# sourceMappingURL=mechanisms-pitot.js.map