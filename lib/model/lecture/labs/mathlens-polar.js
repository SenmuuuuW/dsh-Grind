import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
// 从内沿向外扫过 u。先积弧长，再乘单位 θ 对应的弧度。分开算两块，薄环不作两大数相减。
export function polarAt(p, t) {
    const r = p.radius, h = p.width, deg = p.angle, theta = deg * Math.PI / 180;
    const u = h * clamp(t / 6), rho = r + u;
    const rectangle = r * (u * deg) / 180, extra = u * u * deg / 360, ratio = (r + u / 2) * u * deg / 180;
    return { r, h, deg, theta, u, rho, rectangle, extra, ratio, area: Math.PI * ratio, arc: rho * theta, inner: r * theta };
}
const polarNote = (p, t, zh) => {
    const a = polarAt(p, t);
    if (a.u === 0)
        return zh ? '从内弧开始。每向外走一步，同一角度截出的弧就长一点。' :
            'Start at the inner arc. Each outward step gives a longer arc at the same angle.';
    if (a.r === 0)
        return zh ? '内沿缩成了一个点。左端弧长为零，沿半径积起来仍有一整块三角形。' :
            'The inner edge is a point. The arc starts at zero length, yet its integral is a whole triangle.';
    return zh ? `弧长随半径线性增加。按内弧算少了约 ${fmt(a.extra, 5)}π，正好是斜线三角形。` :
        `Arc length grows linearly with radius. Using only the inner arc misses about ${fmt(a.extra, 5)}π, the hatched triangle.`;
};
export const polarcell = lab({
    title: ['极坐标换元与面积元', 'Polar area element and Jacobian'],
    cue: /极坐标.{0,12}(?:换元|面积元|雅可比|面积微元|二重积分|下的面积|积分|小格|一格|参数格)|(?:面积元|雅可比|二重积分).{0,9}极坐标|环扇形.{0,8}面积|扇环.{0,6}面积|\bpolar (?:cell.{0,38}(?:radi|area)|area element|jacobian|coordinates?.{0,24}(?:area|integral|jacobian))|(?:jacobian|area element|double integral).{0,24}polar|area of (?:an? |the )?annular sector/i,
    why: ['角宽相同，外圈为什么占地更多？只用内弧乘厚度，会漏掉哪一块？',
        'What does inner arc times thickness leave out?'],
    controls: [ctl('radius', '内半径 r', 'Inner radius r', 0, 4, 1, .1), ctl('width', '径向宽度 Δr', 'Radial width Δr', .05, 2, 1, .05),
        ctl('angle', '角宽 Δθ', 'Angle Δθ', 5, 120, 30, 5, '°')],
    primary: 'radius', compare: ['radius', 3, 1], duration: 6,
    marks: () => [stop('start', '内弧', 'Inner arc', 0), stop('half', '扫过一半宽度', 'Half the width', 3), stop('end', '外弧', 'Outer arc', 6)],
    frame: (p, t) => 'u = ' + fmt(polarAt(p, t).u, 4),
    fields: [['ratio', '已扫面积 ÷ π', 'Swept area ÷ π', '', 8], ['area', '已扫面积', 'Swept area', '', 6],
        ['arc', '当前弧长', 'Current arc length', '', 6], ['base', '按内弧算的面积', 'Inner-arc estimate', '', 6],
        ['extra', '漏掉的面积', 'Missing area', '', 6], ['swept', '已扫宽度 u', 'Swept width u', '', 5]],
    data: (p, t) => { const a = polarAt(p, t); return [a.ratio, a.area, a.arc, a.rectangle * Math.PI, a.extra * Math.PI, a.u]; },
    inline: ['swept'],
    given: (p, zh) => zh ? `环扇形的内半径 ${p.radius}，径向宽度 ${p.width}，角宽 ${p.angle}°。长度用同一单位。` :
        `An annular sector has inner radius ${p.radius}, radial width ${p.width} and angle ${p.angle}°. Lengths use the same unit.`,
    forecast: { at: 'end', direct: true, label: '整格面积除以 π', en: 'Total area divided by π', unit: '', digits: 8,
        scale: p => {
            // 外弧长乘宽度是上界。刻度跟题目的量级走，薄环也能在尺子上看清。
            const bound = (p.radius + p.width) * p.width * p.angle / 180;
            const step = 10 ** Math.floor(Math.log10(bound));
            const max = Number((Math.ceil(bound / step) * step).toPrecision(6));
            return { min: 0, max, start: 0, step: max / 200 };
        }, read: (p, t) => polarAt(p, t).ratio, explain: polarNote },
    hint: ['拖蓝点换半径，拖菱形改角宽。左右拖紫点，比较紫弧和右图同色竖线。',
        'Drag the round handle to change the inner radius or the diamond for the angle. Match the swept arc to the vertical line.'],
    note: polarNote, feedback: polarNote,
    assume: ['长度用同一单位，面积用其平方。角度输入用度，公式中 Δθ 用弧度。左图沿半径扫过宽度 u，右图横轴为已扫宽度 u，纵轴为半径 r+u 处的弧长。两图独立定标。',
        'Lengths share a unit and area uses its square. Enter degrees. The formulas use radians. Sweep width u on the left. The right plot gives arc length at radius r+u against swept width u, with separate scales.'],
    math: [tex `dA=\rho\,d\rho\,d\theta`, tex `S=\int_r^{r+\Delta r}\rho\,\Delta\theta\,d\rho`,
        tex `S=(r+\tfrac12\Delta r)\Delta r\,\Delta\theta`],
    source: 'MIT 18.02SC · Session 50, Double Integrals in Polar Coordinates · Mattuck, Changing Variables in Multiple Integrals, Part 2',
});
//# sourceMappingURL=mathlens-polar.js.map