/** 优先用本段已提供参数的实验。超出假设才退回常规板书。只讲方法，不回显题干。 */
import { irqBoundary, normalizeTopic, powerTransfer, sendAllowance, singleLink, supports } from '../../model/lecture/physics/choose.js';
import { imagingTask } from '../../model/lecture/physics/waves.js';
import { aboutCircuits } from '../../model/lecture/quantity-names.js';
import { analogTopic } from '../../model/lecture/physics/analog.js';
import { gridFrequency } from '../../model/lecture/shelf.js';
/** 给导师照着改的两张：分压偏置共射放大，和它的交流通路。 */
export const COMMON_EMITTER = {
    parts: [
        { id: 'R1', kind: 'resistor', a: 'B1', b: 'B3', note: '47 kΩ' }, { id: 'R2', kind: 'resistor', a: 'B3', b: 'B5', note: '10 kΩ' },
        { id: 'RC', kind: 'resistor', a: 'D1', b: 'D2', note: '3.9 kΩ' }, { id: 'RE', kind: 'resistor', a: 'D4', b: 'D5', note: '1 kΩ' },
        { id: 'Q1', kind: 'npn', a: 'C3', b: 'D2', c: 'D4' }, { id: 'C1', kind: 'capacitor', a: 'A3', b: 'B3', note: '10 μF' },
        { id: 'C2', kind: 'capacitor', a: 'D2', b: 'E2', note: '10 μF' }, { id: 'CE', kind: 'capacitor', a: 'E4', b: 'E5', note: '470 μF' },
    ],
    wires: ['B1-D1', 'B3-C3', 'D4-E4', 'D5-E5'],
    ends: [{ at: 'D1', is: 'supply', name: 'VCC' }, { at: 'B5', is: 'ground' }, { at: 'D5', is: 'ground' }, { at: 'A3', is: 'in', name: 'vi' }, { at: 'E2', is: 'out', name: 'vo' }],
};
export const AC_PATH = {
    parts: [
        { id: 'R1', kind: 'resistor', a: 'B3', b: 'B5' }, { id: 'R2', kind: 'resistor', a: 'C3', b: 'C5' },
        { id: 'Q1', kind: 'npn', a: 'D3', b: 'E2', c: 'E4' }, { id: 'RC', kind: 'resistor', a: 'F2', b: 'F4' },
    ],
    wires: ['A3-D3', 'E2-G2', 'E4-F4'],
    ends: [{ at: 'A3', is: 'in', name: 'vi' }, { at: 'G2', is: 'out', name: 'vo' }, { at: 'B5', is: 'ground' }, { at: 'C5', is: 'ground' }, { at: 'F4', is: 'ground' }],
};
export function boardGuidance({ title, en, ask, now, points = [], selected, segment, topic, unit }, observations, ready) {
    const focus = selected && points[selected - 1];
    const text = normalizeTopic([now, focus, segment, title, en, ask, ...observations, ...(!focus ? points : [])].filter(Boolean).join('、'));
    const lines = [];
    // 只随当前题实际能用的教具给出一句易混处，不向每节课发送整个专业的清单。
    if (ready.has('atpcoupling'))
        lines.push('Compare complete reactions under the same conditions. Breaking a bond costs energy. Show the shared transfer that couples them before adding ΔG. Negative ΔG alone says nothing about speed.');
    if (ready.has('glycolysis'))
        lines.push('Follow one 6-carbon skeleton into two 3-carbon paths. Keep ATP spent, produced and net separate. Count per free glucose and do not convert NADH to ATP here.');
    if (ready.has('citriccycle'))
        lines.push('State the start. Mark the incoming acetyl carbons through the first turn. Separate the CO₂ released before entry from the two released inside the cycle.');
    if (ready.has('respchain'))
        lines.push('Keep electrons along the chain distinct from protons moved across the membrane. State the electron donor. Complex II contributes no pumped protons. Count the extra H⁺ used in water separately.');
    if (ready.has('atprotor'))
        lines.push('Name the c-ring size and the three catalytic sites. Follow a complete turn. The ratio counts protons through this rotor only, excluding transport costs.');
    if (ready.has('aminocharge'))
        lines.push('Show a population of integer charge states. At pI the mean net charge vanishes. The charged groups need not disappear.');
    if (ready.has('bufferpair'))
        lines.push('Hold the starting ratio and the disturbance fixed while comparing total concentrations. The same initial pH does not determine buffer capacity.');
    if (ready.has('oxybind'))
        lines.push('Read fractional saturation at the same oxygen pressure first. Distinguish occupied sites per molecule, number of sites and Hill slope.');
    if (ready.has('enzrate'))
        lines.push('Use the same substrate axis. Compare the two plateaus and find half of each curve’s own plateau. Check units and both inhibition factors.');
    const analog = [now, focus || undefined, segment, title, ask, ...observations, ...(!focus ? points : [])]
        .flatMap(t => t ? [analogTopic(normalizeTopic(t), [text, topic, unit].join(' '))] : []).find(a => a && !a.blocked);
    if (analog && ready.has(analog.guide)) {
        lines.push(`Show ${analog.view} at first use. For a qualitative explanation: ${analog.guide} with mode=${analog.mode}. Use actual parameters for a numerical reading. Do not borrow defaults.`);
    }
    if (ready.has('invamp'))
        lines.push('invamp is a physics.model, never a signal part. For named nets use chalk domain=circuit with source, resistor, opamp. invamp: + terminal grounded. limit=0 means no output clamp. For asymmetric limits use limit for the upper bound and neg for the magnitude of the lower. Omit neg for symmetric limits. Supply rails do not specify output swing.');
    if (ready.has('halfrect'))
        lines.push('halfrect: one diode, no filter. Set drop from the question (0 only for an ideal diode), rl=0 or hz=0 if unspecified.');
    if (aboutCircuits(text) || /放大(?:电路|器|倍数)|耦合电容|旁路|整流|稳压|运放|运算放大|二极管|场效应|(?:直流|交流)通路|小信号|\b(?:amplifier|rectifier|op.?amp|bypass|coupling capacitor|small.signal|(?:ac|dc) path)\b/i.test(text))
        lines.push(`Every circuit you talk about is on the board as wiring, drawn by you with schematic, at the line that needs it. Ready experiments show one fixed circuit. As soon as yours has another part or another value, draw yours. Adding a capacitor means rewire at that line. The DC path (capacitors gone, supply kept) and the AC path (large capacitors replaced by wires, supply end grounded) are each their own schematic next to the words that derive them, and so is the small-signal equivalent. A table, a list of parts or the old picture shown again never stands in for them. A common emitter with everything in place, to copy and change: ${JSON.stringify(COMMON_EMITTER)}. Its AC path: ${JSON.stringify(AC_PATH)}.`);
    // 只有接线问题才给出网格。电容暂态、交流相量和半导体不能拿定阻网络替代。
    const dc = /\bKCL\b/.test(text) || /电路图|直流电路|电桥|电流表|电压表|串并联|基尔霍夫|欧姆定律|并联分流|串联分压|(?:电源|电路|电阻|开关|支路|[RL]\d).{0,40}(?:开关|接线|闭合|断开|电流|电压|电阻|串联|并联|支路)|\b(?:dc circuits?|circuit diagrams?|voltmeter|ammeter|wheatstone|resistor networks?|kirchhoff|ohm.s law|series.parallel|parallel resistors?)\b/i.test(text);
    if (dc && !analog && !/辐射|衍射|氯化钾|黑体|交流|电容|电感|换路|相量|二极管|运放|运算放大器|非线性|整流|\b(?:radiation|diffraction|potassium chloride|ac|rc|rlc|diode|op.amp|cmos|capacitor|inductor)\b/i.test(text))
        lines.push('For actual DC topology use schematic {id,circuit,trace?,guess?}. circuit={parts:[{id,kind,a,b,value?,closed?}],wires:["A1-C1"],nodes:[{at,name}],find?:{id,quantity}}. A..E left to right, 1..6 down. Each part and wire spans distinct pins on one row or column. A terminal on a wire joins it, interior wire crossings do not. One source in V, resistor or fixed lamp in ohms, switch with closed, ideal ammeter in series or voltmeter across two points. a is +. Use unique short labels like R1, S. For a prediction set find.quantity to current, voltage or power. Point with trace (use kcl-A to show the currents meeting at a labelled junction A), then rewire {target,change:{id,closed:false}} or change one value. Keep the same inputs for the quiz.');
    if (ready.has('inertiaresponse'))
        lines.push('Use inertiaresponse only after nominal frequency f0, system MVA base S, initial balance and inertia H are known. A load increase is a positive step. At fixed input, df/dt=−f0*step/(2*H*S). Show continuity at step and the initial tangent only. Never infer the nadir or steady frequency from it.');
    else if (gridFrequency(text))
        lines.push('For the initial frequency slope of one equivalent synchronous area, ask for nominal f0, the common MVA base S and inertia H in seconds if missing. At balance before the step, frequency is continuous. For the initial swing use df/dt = f0*(Pm−Pe)/(2*H*S) in Hz/s, with mechanical input Pm and electrical output Pe in MW. If both are already in pu on the same base, omit S. A positive load step at unchanged input gives a negative initial slope. Show both sides of the step in a table. Plot the short-time tangent only, label its units and compare Δf with f0. A nadir or steady frequency needs further response data.');
    if (ready.has('holeoffset'))
        lines.push('For holeoffset, put the two left references at x=0 in separate rows. Change only the driving width. Read x=width−right against the fixed left offset. Compare at the extreme and return to initial by tuning width.');
    else if (/板宽|加宽|改宽|plate width|change.{0,12}width/i.test(text) && /孔心|边距|孔位|hole cent(?:er|re)|edge offset/i.test(text))
        lines.push('Fix the reference edge and label units per grid step. Use plane points in separate rows, varying only the driving width. Combine width minus the fixed offset for a hole tied to the moving edge. Keep a hole tied to the reference edge fixed. Plan both the extreme and the return with vector. Keep other points and coefficients unchanged. Use scene and grow for a fixed demonstration.');
    if (ready.has('slipmotor'))
        lines.push('For slipmotor use pole pairs, e.g. four poles means pairs=2. Compare two steady loads at the same time. The field keeps 60f/p rpm. The rotor falls behind by the slip fraction. Do not infer an acceleration transient from the load slider.');
    else if (ready.has('rotatingfield'))
        lines.push('Use rotatingfield to sum the signed phase components from a fixed side. Numeric at is physical time in seconds. Divide electrical angle by pole pairs for mechanical angle. Swapping B and C reverses direction. Speed magnitude is 60f/p rpm.');
    else if (/旋转磁场|三相.{0,40}(?:磁场|合场|绕组|电机)|(?:电机|绕组).{0,120}三相|rotating magnetic field|three.phase (?:motor|winding)/i.test(text))
        lines.push('For a balanced rotating field, keep one viewing side and draw the winding axes. At each stated time sum signed phase components with plane and combo. Check the magnitude. Turn the resultant alone in equal-length steps shorter than half a turn. Mark physical time separately from playback. For p pole pairs, electrical angle advances by ±2πfΔt, mechanical angle by that divided by p. Swapping two phases reverses direction. Speed magnitude is 60f/p rpm.');
    const { pair, imaging, aperture } = imagingTask(text);
    if (pair && imaging)
        lines.push('For paraxial thin lenses, make a signed table labelled "x1=0, x2=d". Use columns d, v1, u2, f2, v2, x (same length units), m1, M. Positive x follows the light. From each lens v=f*u/(u−f), m=−f/(u−f). Carry u2=d−v1. A negative u2 is a virtual object. Keep its sign in the table and skip that real-object demo. Final x=d+v2 and M=m1*m2. If u2=f2, rays emerge parallel and no finite screen gives a sharp image. Only v2>0 forms a real image beyond lens 2. If u1=f1 the second lens receives parallel rays, v2=f2, M=−f2/f1.');
    if (aperture)
        lines.push('Compute paraxial image distance from object and focal length separately. For a circular stop use a table labelled "Circular aperture" or "圆孔" with D0, D, A, A/A0, v and units. For diameter D the area is πD²/4. Only with uniform full illumination at the same incident irradiance, unchanged transmission and no additional clipping does the total flux ratio equal (D/D0)². This does not give image-plane irradiance.');
    if (/链路|网络时延|传播时延|存储转发|分组传|首比特|packet|link|network latency|propagation delay|round.trip time/i.test(text) && !singleLink(text))
        lines.push('Use a table or timeline per link. In seconds, serialization is 8 × bytes / bit rate and propagation is distance / signal speed. Keep each given rate and speed. Add only specified processing, queue and overhead costs. For store-and-forward start each next transmission after the complete packet arrives. Distinguish first and last bits and any separate reply.');
    if (ready.has('powerangle'))
        lines.push('For powerangle check export sign. EV sin(δ)/X is pu. Multiply by the three-phase MVA base once. For inverse=1 set target in MW and read solutions at end. The sweep angle is not a solution unless its power matches.');
    else if (powerTransfer(text))
        lines.push('For a generator behind a purely reactive link, use derive and plot. Define the positive export direction and angle difference. With δ = internal angle minus bus angle, P = E V sin(δ)/X in pu on a common base. Convert to MW with the three-phase MVA base once. For degrees plot sin(pi*x/180). Check all roots in the given interval, including the supplementary angle when distinct. Recheck the sign by reversing the angle.');
    if (ready.has('simplebeam'))
        lines.push('Use simplebeam with the actual load positions a,b from A. Check moments about either support using the full span. For shear set diagram=1 and compare before/after at load or, when present, second. For moment use diagram=2. Read the full peak interval, not just one point.');
    else if (supports.test(text))
        lines.push('Draw the whole beam, both reactions and all loads. Make a table of signed moments about a support. For vertical loads F at x from the left support and span L, R_right L = Σ(F x), R_left + R_right = ΣF. Check about the other end with arms L−x and full support separation L. Include any horizontal forces or applied couples separately.');
    if (ready.has('irq'))
        lines.push('In irq, at boundary k evaluate pending and mask after that tick. First handler tick is k+1, main resumes at k+service+1. Set next or service to 0 if unknown. With other overhead or mask ordering use a timeline instead.');
    else if (irqBoundary.test(text) && /中断|挂起|屏蔽|interrupt|\b(?:ISR|IRQ)\b/i.test(text))
        lines.push('Use timeline and table with the given clock. Mark arrival, pending state, mask and instruction ends. Find the first eligible boundary k with a pending, enabled, unmasked request. Separate the tick ending there from the next tick. With zero overhead, service runs k+1 through k+n for n ticks and main resumes at k+n+1. Respect the stated overhead and when unmasking takes effect.');
    if (ready.has('flightcap'))
        lines.push('For flightcap set bytes=1 with MSS in bytes when needed. Use min(rwnd, cwnd) minus flight, clamp at zero, then round down to full segments. A zero receive window alone does not imply congestion. A probe is separate.');
    else if (sendAllowance(text))
        lines.push('Use a table. Put windows and outstanding data in the same units. The cap is min(rwnd, cwnd). Ordinary new data is limited to max(0, cap − flight). For full segments divide the remaining bytes by MSS and round down. Name the binding window or tie. A zero receive window alone does not show congestion. Separate any zero-window probe from ordinary data.');
    if (ready.has('gridbalance'))
        lines.push('If the sign of a tie is missing, use direction=0 to compare both directions before asking. Show the required generation, never treat the trial setting as a given or an answer.');
    if (ready.has('threephase'))
        lines.push('Use phase peak, not RMS. Convert ms to s for numeric at. If only timing is given, explicitly normalize the peak and do not infer voltages.');
    if (ready.has('neutralwire'))
        lines.push('Equal meter readings alone are insufficient. Ask for phases and harmonic content first. Enter fundamental RMS separately from third harmonic. Do not report a phase angle for zero current.');
    if (ready.has('gpio'))
        lines.push('Keep unknown wire, mode and load at 0. Ask what connects to each LED terminal before inferring current direction or light.');
    if (ready.has('pwm'))
        lines.push('For an inclusive 0..top counter, clock is the tick rate in MHz. High means count < compare. Show the last high tick and the next tick, if present. A constant output has no switching frequency.');
    if (ready.has('tonefilter'))
        lines.push('At exact cutoff keep known=0 until the gain is given, then tune known=1 and edge together. Never infer a cutoff gain from the passband.');
    return lines.length ? '\nUse the original conditions on the board:\n' + lines.join('\n') : '';
}
//# sourceMappingURL=demo-guidance.js.map