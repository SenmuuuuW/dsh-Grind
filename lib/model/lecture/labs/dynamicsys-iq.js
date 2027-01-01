import { clamp, ctl, fmt, lab, pick, stop, tex } from './lab-kit.js';
import { decimalSum } from './digital-float.js';
export const symbolTime = .001;
export function symbolClock(z) {
    const ms = fmt(z, 4);
    return z < 1 && ms === '1' ? 't < 1 ms' : `t = ${ms} ms`;
}
export const points = [0, 1, 2, 3].map(k => ({
    k, bits: k.toString(2).padStart(2, '0'), i: k < 2 ? 1 : -1, q: k % 2 ? -1 : 1,
}));
const omega = 4 * Math.PI;
// 一个符号内恰好两周。正交载波在四分之一周处的零点和正负号可精确给出。
const carrier = (z) => {
    const eighth = z * 8;
    if (Number.isInteger(eighth))
        return { c: [1, 0, -1, 0][eighth % 4], s: [0, 1, 0, -1][eighth % 4] };
    return { c: Math.cos(omega * z), s: Math.sin(omega * z) };
};
export function voltage(v, z) {
    const { c, s } = carrier(z);
    return v.i * c - v.q * s || 0;
}
// 与波形求内积，分母固定为整段 T。部分积分还带有交叉项，不拿来提前判决。
export function project(v, z) {
    const { c, s } = carrier(z), edge = c * s / omega, mix = s * s / omega;
    return { i: v.i * (z + edge) - v.q * mix || 0, q: v.q * (z - edge) - v.i * mix || 0 };
}
export function receive(p) {
    const sent = points[p.symbol];
    const received = { i: Number(decimalSum(sent.i, p.di)), q: Number(decimalSum(sent.q, p.dq)) };
    return { sent, received };
}
export function decode(v, symbol) {
    // 定位最近点等价于逐轴取符号，避免先算四个近乎相等的平方距离再舍入。
    const candidates = points.filter(pt => (!v.i || pt.i * v.i > 0) && (!v.q || pt.q * v.q > 0));
    const chosen = points[(v.i < 0 ? 2 : 0) + (v.q < 0 ? 1 : 0)];
    const sent = points[symbol];
    const changes = [chosen.i !== sent.i, chosen.q !== sent.q];
    return { chosen, candidates, changes, errors: changes.filter(Boolean).length, distance: Math.hypot(v.i - chosen.i, v.q - chosen.q) };
}
export function iqAt(p, t) {
    const { sent, received } = receive(p), z = clamp(t / symbolTime);
    const tx = voltage(sent, z), rx = voltage(received, z), estimate = project(received, z);
    const decision = t >= symbolTime ? decode(received, p.symbol) : undefined;
    return { sent, received, z, tx, rx, estimate, decision };
}
const adjust = (p) => {
    const boundary = -points[p.symbol].i;
    return { ...p, di: p.di === boundary ? 1.4 * boundary : boundary };
};
function reason(p, t, zh) {
    const { decision: d, estimate: v, sent } = iqAt(p, t);
    if (!d)
        return zh ? '接收波与余弦、负正弦分别相乘并累积。现在看到的是部分投影，到 1 ms 才作决定。' :
            'Multiply the received wave by cosine and negative sine and accumulate. These projections are partial. Decide only at 1 ms.';
    if (d.candidates.length > 1) {
        const names = d.candidates.map(pt => pt.bits).join(' / ');
        return zh ? `${names} 距离相同。约定投影为零的那一位取 0，因此判为 ${d.chosen.bits}。` :
            `${names} are equally close. We assign bit 0 on each tied axis, selecting ${d.chosen.bits}.`;
    }
    const change = d.errors === 2 ? (zh ? '两位都变了' : 'Both bits changed') : d.errors ? (zh ? `只改变了 ${d.changes[0] ? 'I' : 'Q'} 位` : `Only the ${d.changes[0] ? 'I' : 'Q'} bit changed`) : (zh ? '两位都保留' : 'Both bits are unchanged');
    return zh ? `先读 I、再读 Q，正取 0，负取 1。投影为 (${fmt(v.i)}, ${fmt(v.q)}) V，发 ${sent.bits}，判 ${d.chosen.bits}。${change}。` :
        `Read I then Q. Positive gives 0, negative gives 1. At (${fmt(v.i)}, ${fmt(v.q)}) V, ${sent.bits} decodes to ${d.chosen.bits}. ${change}.`;
}
export const iqdecision = lab({
    cue: /\bQPSK\b|(?<![a-z])QPSK(?:星座|相干|调制|解调|判决)|四相(?:相移键控|移相键控|调制|PSK)|正交相移键控|四点星座|quadrature phase.shift keying/i,
    title: ['QPSK 星座与相干判决', 'QPSK constellation and coherent detection'],
    why: ['星座点偏了，就一定判错吗？', 'Does a displaced QPSK point always cause a bit error?'],
    controls: [
        pick('symbol', '发送比特 I Q', 'Sent bits I Q', points.map(pt => [pt.bits, pt.bits])),
        ctl('di', 'I 路偏移 ΔI', 'I offset ΔI', -2, 2, -1.4, .1, 'V'),
        ctl('dq', 'Q 路偏移 ΔQ', 'Q offset ΔQ', -2, 2, -.2, .1, 'V'),
    ],
    duration: symbolTime, speed: .0002, primary: 'di', compare: adjust,
    fields: [['errors', '本符号误比特数', 'Bit errors this symbol', '', 0], ['bits', '判决比特', 'Decoded bits'],
        ['projI', '累计 I', 'I projection', 'V', 6], ['projQ', '累计 Q', 'Q projection', 'V', 6],
        ['tx', '发送电压', 'Sent voltage', 'V', 6], ['rx', '接收电压', 'Received voltage', 'V', 6],
        ['near', '最近候选', 'Nearest candidates'], ['distance', '最近距离', 'Nearest distance', 'V', 6]],
    data: (p, t) => {
        const { tx, rx, estimate: v, decision: d } = iqAt(p, t);
        return [d?.errors ?? '—', d?.chosen.bits ?? '—', v.i, v.q, tx, rx, d?.candidates.map(pt => pt.bits).join(' / ') ?? '—', d?.distance ?? '—'];
    },
    inline: ['errors', 'bits', 'projI', 'projQ', 'tx', 'rx'],
    marks: () => [stop('start', '符号开始', 'Symbol begins', 0), stop('sine', '四分之一周', 'Quarter carrier cycle', symbolTime / 8),
        stop('half', '半个符号', 'Half a symbol', symbolTime / 2), stop('sample', '完整符号', 'Full symbol', symbolTime)],
    frame: (_p, t) => symbolClock(clamp(t / symbolTime)),
    forecast: { at: 'sample', direct: true, label: '本符号的误比特数', en: 'Bit errors in this symbol', unit: '', digits: 0,
        scale: () => ({ min: 0, max: 2, start: 0, step: 1 }), read: p => decode(receive(p).received, p.symbol).errors, explain: reason },
    given: (p, zh) => {
        const bits = points[p.symbol].bits, delta = `(ΔI, ΔQ) = (${p.di}, ${p.dq}) V`;
        return zh ? `相干 QPSK，先 I 后 Q。0 映到 +1 V，1 映到 −1 V。发 ${bits}，${delta}。1 ms 内两周。末端选最近点，投影为零的位取 0。` :
            `Coherent QPSK, I bit first. 0 maps to +1 V, 1 to −1 V. Send ${bits}, ${delta}. Two cycles in 1 ms. Pick the nearest point at the end. A zero projection gives bit 0.`;
    },
    hint: ['在 1 ms 拖接收点，左右改 I，上下改 Q。点两位比特换发送符号。', 'At 1 ms drag the received point horizontally for I and vertically for Q. Select a bit pair to change the symbol.'],
    assume: ['单个矩形符号，T=1 ms，载波 2 kHz。收发同频同相，用 cos 和 −sin 作正交基。偏移为固定的同相、正交分量，整段积分后按最近点判决。零分量约定取位 0。这里只数一个符号中错了几位，未估计误码率。', 'One rectangular symbol, T=1 ms, carrier 2 kHz. The receiver is coherent, using cosine and negative sine. Offsets are fixed components along those axes. Decide by nearest point at the end, assigning 0 on a tie. The count for one symbol does not estimate a bit error rate.'],
    math: [tex `I_r=I+\Delta I,\quad Q_r=Q+\Delta Q`, tex `r(t)=I_r\cos\omega t-Q_r\sin\omega t,\quad \omega=2\pi f_c`,
        tex `\hat I(t)=\frac{2}{T}\int_0^t r(u)\cos(\omega u)\,du`, tex `\hat Q(t)=-\frac{2}{T}\int_0^t r(u)\sin(\omega u)\,du`,
        tex `\hat b_I=[\hat I(T)<0],\quad\hat b_Q=[\hat Q(T)<0]`],
    source: 'MIT 6.02 Lecture 16, QPSK Modulation · A. Goldsmith, Wireless Communications, Ch. 5, coherent detection and MPSK',
    note: reason, feedback: reason,
});
//# sourceMappingURL=dynamicsys-iq.js.map