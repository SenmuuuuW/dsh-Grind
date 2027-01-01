import { ctl, lab, pick, stop, clamp, fmt, tex } from './lab-kit.js';
export const hexByte = (n) => '0x' + n.toString(16).toUpperCase().padStart(2, '0');
export const bitsOf = (n, width = 8) => n.toString(2).padStart(width, '0');
// 每格 1/10 周期。先空闲 6 格，SDA 在 SCL 高时下降。每拍低 6 格、高 4 格。
// 进入低电平后 2 格交接 SDA，高电平中点采样。末次下降后准备 P，不再记为数据拍。
export function writePlan(p) {
    const address = p.address, target = p.target, byte = address * 2, data = p.data, match = address === target;
    const khz = p.fast ? 400 : 100, unit = 100 / khz;
    const count = match ? 18 : 9, tail = 12 + count * 10, stopAt = tail + 12, end = tail + 18;
    const bits = Array.from({ length: count }, (_, i) => {
        const low = 12 + 10 * i, ack = i % 9 === 8, word = i >= 9 ? data : byte;
        const value = ack ? Number(!(i === 8 ? match : p.accept)) : word >> (7 - i % 9) & 1;
        return { i, ack, value, low, set: low + 2, rise: low + 6, sample: low + 8, fall: low + 10 };
    });
    return { address, target, byte, data, match, khz, unit, bits, count, tail, stopAt, end };
}
export function linesAt(plan, q) {
    const { tail, stopAt, bits } = plan;
    const slot = Math.floor((q - 12) / 10);
    // 在第 9 拍低电平开始处保留上个数据位，交换控制权时 SDA 可以始终为低。
    const driver = bits[Math.floor((q - 14) / 10)];
    const master = q >= 6 && q < 14 || q >= tail + 2 && q < stopAt || !!driver && !driver.ack && driver.value === 0;
    const device = !!driver && driver.ack && driver.value === 0;
    const scl = Number(q < 12 || q >= tail + 6 || q >= 12 && q < tail && (q - 12) % 10 >= 6);
    const sda = Number(!master && !device);
    const samples = clamp(Math.floor((q - 20) / 10) + 1, 0, plan.count);
    return { scl, sda, master, device, samples, slot: bits[slot], driver };
}
export function writeAt(p, t) {
    const a = writePlan(p), time = clamp(t, 0, a.end * a.unit), q = time / a.unit;
    const b = linesAt(a, q);
    const addrAck = b.samples >= 9 ? (a.match ? 'ACK' : 'NACK') : '—';
    const dataAck = b.samples >= 18 ? (p.accept ? 'ACK' : 'NACK') : '—';
    return { ...a, ...b, q, time, addrAck, dataAck, wire: b.samples >= 8 ? hexByte(a.byte) : '—',
        payload: b.samples >= 17 ? hexByte(a.data) : '—', accepted: Number(dataAck === 'ACK') };
}
export function wireState(a, zh) {
    if (a.q < a.bits[0].low)
        return a.q < 6 ? zh ? '总线空闲' : 'Idle' : zh ? '起始 S' : 'Start S';
    if (a.q >= a.end)
        return zh ? '总线空闲' : 'Idle';
    if (a.q >= a.stopAt)
        return zh ? '停止 P' : 'Stop P';
    if (a.q >= a.tail)
        return zh ? '准备停止' : 'Set up P';
    const b = a.slot;
    if (b.ack) {
        const what = b.i === 8 ? zh ? '地址' : 'Address' : zh ? '数据' : 'Data';
        if (a.q < b.sample)
            return what + (zh ? '应答位' : ' ACK slot');
        return what + ' ' + (b.i === 8 ? a.addrAck : a.dataAck);
    }
    if (b.i === 7)
        return zh ? '写位 W = 0' : 'Write W = 0';
    return b.i < 7 ? (zh ? '地址位 ' : 'Address ') + (6 - b.i) : (zh ? '数据位 ' : 'Data ') + (16 - b.i);
}
const explain = (p, t, zh) => {
    const a = writeAt(p, t);
    if (a.q >= a.stopAt) {
        const end = a.addrAck === 'NACK' ?
            zh ? '地址未应答，控制器直接停止，没发数据。' : 'Address NACK. The controller stopped without sending data.' :
            a.accepted ? zh ? '两个字节各有一次应答，数据已被接收。' : 'Both bytes were acknowledged. The data byte was accepted.' :
                zh ? '数据位虽然都已发完，器件却没有应答。' : 'All data bits were clocked, but the target did not acknowledge the data.';
        return end + (zh ? '起始与停止条件不占数据位。' : ' START and STOP are not data bits.');
    }
    if (a.q >= a.tail)
        return zh ? '控制器先让 SDA 保持低，再释放 SCL，最后在 SCL 高时释放 SDA。' :
            'The controller holds SDA low, releases SCL, then releases SDA while SCL is high.';
    if (a.slot?.ack) {
        if (a.q < a.slot.set)
            return zh ? 'SCL 刚降下来，前一位刚结束。控制器将释放 SDA，准备听应答。' :
                'SCL has just fallen. The controller is about to release SDA and listen for an acknowledgment.';
        if (!a.scl)
            return zh ? '控制器已松开 SDA。现在处在时钟低电平，等高电平再读。' :
                'The controller has released SDA. Wait for the high clock interval to read it.';
        if (a.device)
            return zh ? '控制器负责时钟，接收器拉低 SDA 表示应答。没有新数据位。' :
                'The controller supplies the clock. The receiver pulls SDA low to acknowledge. This is not another data bit.';
        return a.match ? zh ? '接收器拒收这个数据字节，双方都松开 SDA，上拉电阻让它保持高电平。' :
            'The target declines the data. Both release SDA and the pull-up holds it high.' :
            zh ? '地址不匹配，器件没有拉低 SDA。两端都松开时，由上拉电阻给出高电平。' :
                'The address does not match. Both devices release SDA, so the pull-up holds it high.';
    }
    if (a.q < 12)
        return zh ? '空闲时两线都高。SCL 高时 SDA 从高转低，标志开始。' : 'Both lines idle high. SDA falling while SCL is high signals START.';
    if (a.slot?.i === 7)
        return zh ? `七位地址左移一位，最低位填写方向 0，首字节为 ${hexByte(a.byte)}。` :
            `Shift the seven-bit address left once and append 0 for a write. The first byte is ${hexByte(a.byte)}.`;
    return zh ? '从最高位开始。低电平期间准备 SDA，高电平期间保持稳定，圆点是采样值。' :
        'Most significant bit first. Set SDA during SCL low and hold it during SCL high. Dots mark samples.';
};
export const bus = lab({
    cue: /I(?:²|\^?2|I)C(?:\s*(?:总线|写|时序|应答)|.{0,32}(?:SDA|SCL|地址|设备|器件|时钟|帧|写入|\b(?:writes?|address|bus|ack|signal|timing)\b)|\s*$)|SDA.{0,25}SCL|SCL.{0,25}SDA/i,
    title: ['I²C 写时序与开漏应答', 'I²C write timing and open-drain ACK'],
    why: ['第九拍控制器已经松开 SDA，为什么线上还是低电平？', 'Who holds SDA low on the ninth clock?'],
    controls: [
        ctl('address', '写往地址', 'Write to', 8, 119, 80, 1, '', true),
        ctl('target', '器件地址', 'Target address', 8, 119, 80, 1, '', true),
        ctl('data', '数据字节', 'Data byte', 0, 255, 165, 1, '', true),
        pick('accept', '器件接收数据', 'Data response', [['拒收', 'NACK'], ['接收', 'ACK']], 1),
        pick('fast', '时钟', 'SCL', [['100 kHz', '100 kHz'], ['400 kHz', '400 kHz']]),
    ],
    compare: p => ({ ...p, target: p.target === p.address ? (p.address === 119 ? 118 : p.address + 1) : p.address }), primary: 'target',
    duration: p => { const a = writePlan(p); return a.end * a.unit; }, speed: 10,
    fields: [['samples', '已采样位数', 'Sampled bits', '', 0], ['wire', '线上首字节', 'First byte'], ['addressAck', '地址应答', 'Address response'],
        ['payload', '线上数据', 'Data on wire'], ['dataAck', '数据应答', 'Data response'], ['accepted', '获应答的数据字节数', 'Acknowledged data bytes', '', 0],
        ['scl', 'SCL 电平', 'SCL level', '', 0], ['sda', 'SDA 电平', 'SDA level', '', 0], ['time', '时刻', 'Time', 'μs', 5]],
    inline: ['samples', 'wire', 'addressAck', 'payload', 'dataAck', 'sda', 'time'],
    data: (p, t) => { const a = writeAt(p, t); return [a.samples, a.wire, a.addrAck, a.payload, a.dataAck, a.accepted, a.scl, a.sda, a.time]; },
    frame: (p, t, zh) => fmt(t, 3) + ' μs · ' + wireState(writeAt(p, t), zh),
    marks: (p, end) => {
        const a = writePlan(p);
        return [stop('start', '起始', 'START', 6 * a.unit), stop('write', '方向位', 'Write bit', 90 * a.unit),
            stop('ack', '地址应答', 'Address ACK?', 100 * a.unit), ...(a.match ? [stop('data', '数据末位', 'Last data bit', 180 * a.unit),
                stop('reply', '数据应答', 'Data ACK?', 190 * a.unit)] : []),
            stop('stop', '停止', 'STOP', a.stopAt * a.unit), stop('end', '空闲', 'Idle', end)];
    },
    forecast: { direct: true, at: 'end', label: '含应答的总采样位数', en: 'Bits sampled including ACK slots', unit: '', digits: 0,
        scale: () => ({ min: 0, max: 24, step: 1, start: 0 }), read: (p, t) => writeAt(p, t).samples, explain },
    given: (p, zh) => zh ? `以 ${p.fast ? 400 : 100} kHz 向 7 位地址 ${hexByte(p.address)} 写 ${hexByte(p.data)}。总线上只有 ${hexByte(p.target)} 一个器件，地址匹配就应答，数据${p.accept ? '接收' : '拒收'}。` :
        `Write ${hexByte(p.data)} to the 7-bit address ${hexByte(p.address)} at ${p.fast ? 400 : 100} kHz. The only target is ${hexByte(p.target)}. It acknowledges its own address and ${p.accept ? 'accepts' : 'declines'} data.`,
    hint: ['点波形看采样。点器件切换地址匹配，点数据应答切换接收。手柄可拖到低电平看交接。', 'Tap the clock to sample. Tap the target to toggle the address match, or the data response to change it. Drag the cursor to inspect handover.'],
    note: explain, feedback: explain,
    assume: ['7 位地址一次写 1 字节，高位先行。一主一从，理想开漏带上拉。无仲裁、拉伸或重试。拒绝应答后主机选择停止。SCL 低占 60%，高电平中点采样，起止和空闲不计入采样位数。控件中的字节为十进制，图中 0x 表示十六进制。',
        'Single controller and target, one byte, 7-bit addressing, MSB first. Ideal open drains with pull-up. No arbitration, stretching or retries. STOP on NACK. SCL low 60%. Sample mid-high. Exclude START, STOP and idle. Decimal controls, 0x hexadecimal.'],
    math: [tex `B_0=2A+0`],
    source: 'NXP UM10204 · I²C-bus specification · 3.1, Tables 4 and 11 · https://www.nxp.com/docs/en/user-guide/UM10204.pdf',
});
//# sourceMappingURL=sysarch-iic.js.map