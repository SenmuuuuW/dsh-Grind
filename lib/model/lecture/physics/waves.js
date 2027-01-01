import { sinRad, cosRad } from './angles.js';
import { domain } from './controls.js';
const TURN = 2 * Math.PI;
const AIR = 343; // 约 20 °C 的空气，m/s
/** 横波中，x 是质点的平衡位置（m），y 是竖直位移（cm）。 */
export function transverse(p, t) {
    const wavelength = p.speed / p.frequency;
    const y = (x) => p.amplitude * sinRad(TURN * (t * p.frequency - x / wavelength));
    return { wavelength, y };
}
/** 追踪从红结出发的一个波峰。每过一周期，交给下一座刚到 2 m 处的峰。 */
export function knotPhase(p, t) {
    const f = p.frequency, speed = p.speed;
    const offset = (2 * f / speed + 0.25) % 1;
    const cycles = f * t - offset;
    const cycle = Math.floor(cycles + 1e-8);
    const fraction = Math.max(0, cycles - cycle);
    const step = Math.round(4 * fraction);
    const mark = step < 3 && Math.abs(4 * fraction - step) < 1e-8 ? step : -1;
    return { offset, cycle, fraction, mark, first: offset / f, crestAt: 2 + speed * fraction / f };
}
/** 声波的质点位移与压缩程度相差 1/4 周期。横坐标是平衡位置（m），位移用 μm。 */
export function longitudinal(p, t) {
    const wavelength = AIR / p.frequency;
    const phase = (x) => TURN * (t * p.frequency - x / wavelength);
    const shift = (x) => p.amplitude * sinRad(phase(x));
    const compression = (x) => cosRad(phase(x));
    return { wavelength, shift, compression };
}
/** 两列同向、同频、同波长的简谐波，f = 0.5 Hz，λ = 4 m。 */
export function superpose(p, t) {
    const angle = p.phase * Math.PI / 180;
    const phase = (x) => TURN * (0.5 * t - x / 4);
    const first = (x) => p.a * sinRad(phase(x));
    // 相差整半圈时用同一个相位，任意位置都能精确抵消。
    const second = (x) => p.b * (p.phase === 180 ? -sinRad(phase(x)) : sinRad(phase(x) + angle));
    const amplitude = Math.hypot(p.a + p.b * cosRad(angle), p.b * sinRad(angle));
    return { first, second, sum: (x) => first(x) + second(x), amplitude };
}
/** 薄透镜的有符号交接。朝光前进方向量像距，入射侧实物的物距为正。
 * 课堂的单镜画面只接收实物。表格还可算虚物以及中间像恰在下一片上的极限。 */
export function imageOf(p) {
    const u = p.distance, f = p.focal;
    if (u === f)
        return null;
    if (u === 0)
        return { v: 0, m: 1 };
    return { v: f * u / (u - f), m: -f / (u - f) };
}
/** 分清有限物交接、孔径问题和只求平行入射等效焦距的实验。 */
export function imagingTask(text) {
    const optics = /透镜|镜片|焦距|物距|像距|像面|\blens(?:es)?\b|focal length|image plane/i.test(text);
    const pair = optics && /透镜组|组合透镜|两片|第二片|片距|双透镜|中间像|two (?:\w+ )*lenses|second lens|lens (?:pair|combination)|intermediate image/i.test(text);
    const imaging = optics && /物距|物点|实物|虚物|箭头|光屏|中间像|最终像|终像|像距|物体.{0,8}镜|object (?:distance|point)|(?:real|finite|virtual) object|image distance|final image|screen/i.test(text);
    const aperture = optics && /孔径|光阑|圆孔|通光量|aperture|light throughput/i.test(text);
    return { pair, imaging, aperture };
}
/** 点电荷在原点，试探电荷在 x 正半轴，电量单位 nC。 */
export function coulomb(p) {
    const field = 8.99 * p.source / (p.radius ** 2);
    return { field, force: field * p.probe }; // N/C 和 nN，正值向右
}
const PROTON = 1.67262e-27;
const E = 1.60218e-19;
/** 质子初速向上，B > 0 指向读者。坐标以米计，y 向上。 */
export function orbit(p, t) {
    const v = p.speed * 1000;
    const b = p.field / 1000;
    const omega = E * b / PROTON;
    const angle = omega * t;
    const ux = Math.sin(angle), uy = Math.cos(angle);
    if (omega === 0)
        return { radius: null, period: null, force: 0, x: 0, y: v * t, ux, uy };
    const r = v / omega;
    return {
        radius: Math.abs(r), period: TURN / Math.abs(omega), force: E * v * Math.abs(b),
        x: r * (1 - uy), y: r * ux, ux, uy,
    };
}
/** 单匝固定线圈，向纸外为正，逆时针电流为正。忽略自感。
 * mT × m² = mWb，mWb/s = mV，mV / Ω = mA。
 */
export function induction(p, t) {
    const omega = TURN * p.frequency;
    const angle = omega * t;
    const clean = (value) => Math.abs(value) < 1e-12 ? 0 : value;
    const field = clean(p.field * Math.cos(angle));
    const flux = field * 0.01;
    const emf = clean(p.field * 0.01 * omega * Math.sin(angle));
    return { field, flux, emf, current: emf / 10 };
}
export const inductionDuration = (p) => p.frequency > 0 ? 1 / p.frequency : 2;
export const waves = {
    induction: {
        title: '法拉第电磁感应定律', en: 'Faraday’s law of induction',
        controls: [
            domain({ key: 'field', label: '初始磁场 B₀', en: 'Initial field B₀', min: -100, max: 100, step: 10, initial: 80, unit: 'mT' }, -2000, 2000, 'uniform field in mT across a single loop'),
            domain({ key: 'frequency', label: '频率 f', en: 'Frequency f', min: 0, max: 1, step: 0.25, initial: 0.5, unit: 'Hz' }, 0, 1000, 'sinusoidal external field with negligible self-induction'),
        ],
        duration: inductionDuration, speed: 0.4, loop: true,
        sample(p, t, zh) {
            const { flux, emf, current } = induction(p, t);
            const steady = p.frequency === 0 || p.field === 0;
            return {
                metrics: [
                    { label: '磁通量 Φ', en: 'Flux Φ', value: flux, unit: 'mWb', digits: 3 },
                    { label: '感应电动势 ε', en: 'EMF ε', value: emf, unit: 'mV', digits: 3 },
                    { label: '感应电流 I', en: 'Current I', value: current, unit: 'mA', digits: 4 },
                ],
                formula: 'B = B₀ cos(2πft)     Φ = BS     ε = −dΦ/dt     I = ε/R',
                note: (zh ? '固定单匝线圈，忽略自感。向外为正，逆时针电流为正。' : 'Fixed single turn, negligible self-inductance. Positive is out of the page and counterclockwise. ') +
                    (steady ? (zh ? '磁通量不变，没有感应电流。' : 'Constant flux gives no induced current.')
                        : (zh ? '感应电流产生的磁场阻碍磁通量的变化。观察 Φ 过零时的 ε。' : 'The induced field opposes the change in flux. Watch ε as Φ crosses zero.')),
            };
        },
    },
    wave: {
        title: '横波的传播', en: 'Transverse wave',
        controls: [
            domain({ key: 'frequency', label: '频率', en: 'Frequency', min: 0.5, max: 2, step: 0.25, initial: 1, unit: 'Hz' }, 0.01, 1000, 'positive frequency in Hz'),
            domain({ key: 'speed', label: '波速', en: 'Wave speed', min: 2, max: 4, step: 0.5, initial: 3, unit: 'm/s' }, 0.01, 3000, 'positive propagation speed'),
            domain({ key: 'amplitude', label: '振幅', en: 'Amplitude', min: 5, max: 25, step: 5, initial: 20, unit: 'cm' }, 0.01, 100, 'positive transverse displacement amplitude in centimetres'),
        ],
        duration: (p) => 3 / p.frequency, loop: true,
        sample: (p, t, zh) => {
            const { wavelength, y } = transverse(p, t);
            return {
                metrics: [
                    { label: '波长', en: 'Wavelength', value: wavelength, unit: 'm' },
                    { label: '周期', en: 'Period', value: 1 / p.frequency, unit: 's' },
                    { label: '标记点位移', en: 'Marker shift', value: y(2), unit: 'cm' },
                ],
                formula: 'v = fλ     T = 1/f',
                note: zh ? '2 m 处的绳结在原地上下振动。波峰向右走，每过 1 个周期就前进 1 个波长。图中竖直位移已放大。' : 'The knot at 2 m moves up and down. The crest travels one wavelength to the right each period. Vertical motion is magnified.',
            };
        },
    },
    sound: {
        title: '声波的疏密变化', en: 'Longitudinal sound wave',
        controls: [
            domain({ key: 'frequency', label: '频率', en: 'Frequency', min: 250, max: 750, step: 50, initial: 500, unit: 'Hz' }, 20, 20000, 'audible sound in air at about 20 °C'),
            domain({ key: 'amplitude', label: '位移振幅', en: 'Amplitude', min: 5, max: 25, step: 5, initial: 20, unit: 'μm' }, 0.01, 25, 'small air displacements in micrometres, not the travel of the sound wave'),
        ],
        duration: (p) => 3 / p.frequency, speed: 0.001, loop: true,
        sample: (p, t, zh) => ({
            metrics: [
                { label: '波长', en: 'Wavelength', value: longitudinal(p, t).wavelength, unit: 'm' },
                { label: '周期', en: 'Period', value: 1000 / p.frequency, unit: 'ms' },
                { label: '波速', en: 'Wave speed', value: AIR, unit: 'm/s', digits: 0 },
                { label: '红点位移', en: 'Displacement at 1 m', value: longitudinal(p, t).shift(1), unit: 'μm' },
            ],
            formula: 'λ = v/f     T = 1/f',
            note: zh ? '空气约 20 °C。橙点只在原位附近左右振动，向右传的是疏密变化。位移放大，动作已放慢。' : 'Air at 20 °C. The dot moves back and forth as compressions travel right. Motion is enlarged and slowed down.',
        }),
    },
    interference: {
        predictAt: 'cycle', title: '波的叠加与干涉', en: 'Wave interference',
        controls: [
            domain({ key: 'a', label: '振幅 A₁', en: 'Amplitude A₁', min: 0.5, max: 3, step: 0.5, initial: 2.5, unit: 'cm' }, 0, 50, 'nonnegative displacement amplitude, phase is separate'),
            domain({ key: 'b', label: '振幅 A₂', en: 'Amplitude A₂', min: 0.5, max: 3, step: 0.5, initial: 2.5, unit: 'cm' }, 0, 50, 'nonnegative displacement amplitude, phase is separate'),
            { key: 'phase', label: '相位差', en: 'Phase offset', min: 0, max: 360, step: 15, initial: 90, unit: '°', limit: 'phase difference within one full cycle' },
        ],
        duration: () => 4, loop: true,
        sample: (p, t, zh) => {
            const { sum, amplitude } = superpose(p, t);
            return {
                metrics: [
                    { label: '合振幅', en: 'Amplitude', value: amplitude, unit: 'cm' },
                    { label: '标记点合位移', en: 'Net shift', value: sum(2), unit: 'cm' },
                ],
                formula: 'y = y₁ + y₂',
                note: zh ? '两列波同向同频。沿虚线看同一点的位移怎么相加。把振幅调成一样，相位差调到 180°，合波会怎样？' : 'Both waves travel together at the same frequency. Add their shifts at the guide. Try equal amplitudes with a 180° offset.',
            };
        },
    },
    lens: {
        illustrative: true,
        title: '凸透镜成像', en: 'Converging lens',
        controls: [
            domain({ key: 'distance', crossing: p => p.focal, label: '物距 u', en: 'Object distance u', min: 5, max: 50, step: 5, initial: 30, unit: 'cm' }, 0.1, 1000, 'a real object on the incident side of the lens. For a virtual object keep the negative sign and use a signed table instead. For two lenses u2 = spacing − v1'),
            domain({ key: 'focal', label: '焦距 f', en: 'Focal length f', min: 10, max: 20, step: 5, initial: 10, unit: 'cm' }, 0.1, 500, 'positive focal length for a thin converging lens'),
        ],
        duration: () => 3, loop: true,
        sample: (p, _t, zh) => {
            const image = imageOf(p);
            const note = !image ? (zh ? '物体在焦平面上。同一点发出的光通过透镜后互相平行，有限距离内没有清晰的像。' : 'At the focal plane, rays from one point emerge parallel. No sharp image forms at a finite distance.')
                : image.v < 0 ? (zh ? '虚线是光线的反向延长线。它们在物体一侧交出正立虚像，光屏接不到。' : 'Follow the dashed extensions back. They meet at an upright virtual image that cannot be caught on a screen.')
                    : (zh ? '出射光线在右边相交，交点就是旗杆顶端的像。把物体移到焦点以内再看。' : 'The rays meet at the image of the tip of the flagpole. Move the object inside the focal length and compare.');
            return {
                metrics: [
                    { label: '像距 v', en: 'Image distance v', value: image?.v ?? '∞', unit: 'cm' },
                    { label: '放大率 m', en: 'Magnification m', value: image?.m ?? '—', unit: '' },
                ],
                formula: '1/f = 1/u + 1/v     m = −v/u',
                note: note + (zh ? '亮点只示意光的走向。' : ' The dots show direction only.'),
            };
        },
    },
    field: {
        illustrative: true,
        title: '点电荷的电场', en: 'Electric field of a point charge',
        controls: [
            domain({ key: 'source', label: '源电荷 Q', en: 'Source Q', min: -4, max: 4, step: 1, initial: 3, unit: 'nC' }, -1000, 1000),
            domain({ key: 'radius', label: '距离 r', en: 'Distance r', min: 0.25, max: 1, step: 0.05, initial: 0.65, unit: 'm' }, 0.001, 100, 'test point distinct from the source charge'),
            domain({ key: 'probe', label: '试探电荷 q', en: 'Test charge q', min: -2, max: 2, step: 1, initial: 1, unit: 'nC' }, -100, 100),
        ],
        duration: () => 3, loop: true,
        sample: (p, _t, zh) => {
            const { field, force } = coulomb(p);
            return {
                metrics: [
                    { label: '电场强度大小', en: 'Field strength', value: Math.abs(field), unit: 'N/C' },
                    { label: '电场力大小', en: 'Force magnitude', value: Math.abs(force), unit: 'nN' },
                ],
                formula: 'E = k|Q|/r²     F = |q|E',
                note: field === 0 ? (zh ? 'Q 为零，这里没有源电荷产生的电场，试探电荷不受电场力。' : 'With Q at zero there is no source field and no electric force on the test charge.')
                    : zh ? '只看 Q 产生的电场。把 q 从正换成负，电场方向不变，受力方向反过来。箭头示意方向。' : 'Only the field of Q is shown. Reverse q to flip the force without changing the field. Arrows show direction.',
            };
        },
    },
    magnetic: {
        title: '磁场中的质子', en: 'Proton in a magnetic field',
        controls: [
            domain({ key: 'speed', label: '初速 v', en: 'Speed v', min: 100, max: 200, step: 25, initial: 150, unit: 'km/s' }, 1, 3000, 'positive, nonrelativistic proton speed in km/s (up to about 1% of c)'),
            domain({ key: 'field', label: '磁感应强度 B', en: 'Field B', min: -2, max: 2, step: 1, initial: 1, unit: 'mT' }, -5000, 5000, 'uniform perpendicular field in mT'),
        ],
        duration: (p) => orbit(p, 0).period ?? 4 / (p.speed * 1000), speed: 0.000015, loop: true,
        sample: (p, t, zh) => {
            const { radius, period, force } = orbit(p, t);
            return {
                metrics: [
                    { label: '轨道半径', en: 'Radius', value: radius ?? '—', unit: 'm' },
                    { label: '周期', en: 'Period', value: period === null ? '—' : period * 1e6, unit: 'μs' },
                    { label: '磁力大小', en: 'Force', value: force * 1e17, unit: '×10⁻¹⁷ N' },
                ],
                formula: radius === null ? 'B = 0     F = 0' : 'F = ev|B|     r = mₚv/(e|B|)',
                note: radius === null ? (zh ? '磁场为零，质子不受磁力，沿初速度方向做匀速直线运动。' : 'With no magnetic field, the proton keeps moving in a straight line at constant speed.')
                    : (zh ? '初速度垂直于磁场。磁力始终指向圆心，只改变速度方向。把 B 的正负号换一下试试。' : 'The velocity is perpendicular to the field. The inward force turns the proton without changing its speed. Reverse B and compare.'),
            };
        },
    },
};
//# sourceMappingURL=waves.js.map