import { axis, numeric, pair, pickOnly, positive, rejectNumbers, scale, unitHz, unitValues } from './signal-language.js';
import { invalid } from './signal-network.js';
export const spiRe = /\bSPI\b|CPOL|CPHA/i;
export const uartRe = /\bUART\b|\bUSART\b|异步串口|串行异步|串口时序|串口帧/i;
export const modRe = /\b(?:BPSK|2PSK|OOK)\b|二进制相移键控|二进制移相键控|通断键控/i;
function payload(s, max = 8, binaryLength) {
    const hex = s.match(/0x([0-9a-f]+)(?![a-z0-9])/i);
    const binary = s.match(/(?:0b)?(?<![0-9])([01]{2,})(?![0-9])/i);
    if (hex) {
        const value = parseInt(hex[1], 16);
        if (value >= 2 ** max)
            invalid('待发数据超出字长 / payload exceeds word size');
        return { bits: value.toString(2).padStart(binaryLength ?? max, '0'), unused: s.replace(hex[0], '') };
    }
    if (binary) {
        const bits = binary[1];
        if (bits.length > max || binaryLength !== undefined && bits.length !== binaryLength)
            invalid('位数和帧格式不相符 / payload length does not fit frame');
        return { bits, unused: s.replace(binary[0], '') };
    }
    return { unused: s };
}
const rates = String.raw `(?:[kKMGm]?(?:[bB]ps|[bB]d|baud|bits?/s|b/s)|波特(?:率)?)`;
export function rateInfo(s) {
    const values = [];
    const record = (_, n, unit) => { values.push(positive(+n * scale(unit), 'bit/s')); return ' '; };
    const text = s.replace(new RegExp(`(${numeric})\\s*(${rates})`, 'gi'), record)
        .replace(new RegExp(`(?:波特率|比特率|码率|baud rate|bit rate|Rb)\\s*(?:是|=|:|为)?\\s*(${numeric})\\s*([kKM]?)`, 'gi'), record);
    return { rate: pickOnly(values, 'bit/s'), text };
}
export function spiParts(bits, mode, hz, lsb = false) {
    const phase = mode % 2, polarity = mode >> 1;
    const tags = Array.from(bits, (_, i) => 'D' + (lsb ? i : bits.length - i - 1));
    return [
        axis(bits.length * 4 + 1, hz === undefined ? undefined : 1 / (4 * hz)),
        { id: 'SCK', kind: 'clock', period: 4, high: 2, delay: 2, invert: !!polarity },
        { id: 'MOSI', kind: 'bits', bits, hold: 4, delay: phase * 2, tags },
        { id: 'RX', kind: 'sample', input: 'MOSI', clock: 'SCK', edge: phase === polarity ? 'rise' : 'fall', initial: 0 },
    ];
}
export function spiMode(text) {
    const code = text.match(/(?:mode|模式|方式)\s*(?:=|为|:|是)?\s*([0-3])(?!\d)/i);
    const pol = text.match(/CPOL\s*(?:=|为|:|是)?\s*([01])(?!\d)/i), pha = text.match(/CPHA\s*(?:=|为|:|是)?\s*([01])(?!\d)/i);
    const mode = code ? +code[1] : pol && pha ? +pol[1] * 2 + +pha[1] : undefined;
    if (pol && mode !== undefined && Number(pol[1]) !== Math.floor(mode / 2) || pha && mode !== undefined && Number(pha[1]) !== mode % 2)
        invalid('SPI 模式与 CPOL/CPHA 有冲突 / inconsistent mode');
    const unused = [code, pol, pha].reduce((s, m) => m ? s.replace(m[0], '') : s, text);
    if (mode === undefined && (/\d/.test(unused) || pol || pha))
        invalid('请给 SPI 模式 0–3，或同时给 CPOL、CPHA / specify both SPI clock settings');
    return { mode, unused };
}
export function spiBuild(text, zh) {
    const z = pair(zh), { mode, unused } = spiMode(text);
    if (/MISO|从机发送|接收端.*不同|偏差|延迟|菊花链|daisy|delay|full.duplex/i.test(text))
        invalid('当前只跟踪一条 MOSI 数据线 / one MOSI transfer at a time');
    const hz = pickOnly(unitValues(unused, unitHz), 'SCK');
    if (hz !== undefined)
        positive(hz, 'SCK');
    const data = payload(unused.replace(new RegExp(`${numeric}\\s*${unitHz}`, 'g'), ''), 16);
    rejectNumbers(data.unused);
    const example = !data.bits;
    if (example && hz !== undefined)
        invalid('请给 MOSI 的位序列 / supply MOSI bits');
    let bits = data.bits ?? '10110100';
    if (/0x/i.test(unused) && bits.length > 8 && bits.startsWith('00000000'))
        bits = bits.slice(8);
    const lsb = /LSB\s*(?:first|先)|低位(?:在|优)?先|先发低位/i.test(text);
    const m = mode ?? 0, parts = spiParts(lsb ? [...bits].reverse().join('') : bits, m, hz, lsb);
    const first = m % 2 ? 4 : 2;
    return {
        title: `SPI · Mode ${m}`, target: 'RX', parts, example,
        intro: z(`片选有效，${lsb ? '低' : '高'}位先发。SCK 空闲为 ${m >> 1}，每周期第 ${m % 2 + 1} 个边沿取样。`, `Chip select is active, ${lsb ? 'LSB' : 'MSB'} first. SCK idles at ${m >> 1}. Sample on edge ${m % 2 + 1} of each period.`),
        guide: z('沿采样标记读 MOSI。空闲电平和采样次序一起决定选上升沿还是下降沿。', 'Read MOSI at the sampling marks. Both clock polarity and phase select the active edge.'),
        at: first, then: first + (bits.length - 1) * 4, guess: true,
    };
}
export function uartBuild(text, zh) {
    const z = pair(zh);
    const format = text.match(/([5-8])\s*([NEO])\s*([12])/i);
    const size = format ? +format[1] : 8, stops = format ? +format[3] : 1;
    const parity = /偶校验|even parity/i.test(text) ? 'E' : /奇校验|odd parity/i.test(text) ? 'O' : /无校验|no parity/i.test(text) ? 'N' : undefined;
    const check = format?.[2]?.toUpperCase() ?? parity ?? 'N';
    if (parity && check !== parity)
        invalid('校验约定有冲突 / conflicting parity settings');
    if (/MSB|高位先发|波特率误差|不同步|过采样|位移|失步|drift|oversampling/i.test(text))
        invalid('这里只演示理想异步帧，低位先发、位中点取样 / ideal LSB-first frame with midpoint sampling only');
    const original = format ? text.replace(format[0], '') : text;
    const rateText = /0x/i.test(original) ? original.replace(/(UART|串口)\s*(\d{3,7})(?=\s|,|;|$)/i, '$1 $2 baud') : original;
    const { rate, text: s } = rateInfo(rateText);
    const data = payload(s, size, size);
    rejectNumbers(data.unused);
    if (!data.bits && (rate !== undefined || /发送|传送|send|transmit/i.test(s)))
        invalid('请给待发数据 / specify the payload');
    const bits = [...(data.bits ?? (85 % (2 ** size)).toString(2).padStart(size, '0'))].reverse().join('');
    const par = check === 'N' ? '' : String((bits.split('1').length - 1 + (check === 'O' ? 1 : 0)) % 2);
    const frame = '10' + bits + par + '1'.repeat(stops);
    const tags = [z('空闲', 'Idle'), z('起始', 'Start'), ...Array.from(bits, (_, i) => 'D' + i),
        ...(par ? [z('校验', 'Parity')] : []), ...Array(stops).fill(z('停止', 'Stop'))];
    const parts = [
        axis(frame.length * 8, rate === undefined ? undefined : 1 / (8 * rate)),
        { id: 'TX', kind: 'bits', bits: frame, hold: 8, tags },
        { id: 'tick', kind: 'clock', period: 8, high: 1, delay: 12 },
        { id: 'RX', kind: 'sample', input: 'TX', clock: 'tick', edge: 'rise', initial: 1 },
    ];
    return {
        title: `UART · ${size}${check}${stops}`, target: 'RX', parts, example: !data.bits,
        intro: z('空闲线先拉低 1 位，再从最低位开始发。tick 是接收方内部的位中点取样脉冲。', 'One low start bit precedes the LSB. The tick pulses are internal receiver samples at bit centers.'),
        guide: z('从起始位后面数数据位，检查最后的停止位是否回到高电平。', 'Count the data bits after start, then check that stop returns high.'),
        at: 20, then: (frame.length - 1) * 8 + 4, guess: true,
    };
}
export function modulation(text, zh) {
    const z = pair(zh), ook = /OOK|通断键控/i.test(text);
    const carrier = pickOnly(unitValues(text, unitHz), '载波');
    const { rate, text: s } = rateInfo(text.replace(new RegExp(`${numeric}\\s*${unitHz}`, 'g'), ''));
    const data = payload(s.replace(/2PSK/gi, 'BPSK'), 32);
    rejectNumbers(data.unused);
    if (/差分|噪声|星座|滤波|解调|非相干|differential|demod|noise/i.test(text))
        invalid('请确认要看的是时域调制 / only time-domain modulation here');
    if ((rate === undefined) !== (carrier === undefined))
        invalid('给定物理时间时，请同时给码率和载波频率 / provide both bit rate and carrier frequency');
    if (!data.bits && carrier !== undefined)
        invalid('请给调制位串 / missing bit stream');
    const bits = data.bits ?? '0010110';
    const ratio = carrier === undefined ? 1 : positive(carrier, '载波') / positive(rate, '码率');
    const hold = Math.max(16, Math.ceil(ratio * 12));
    if (hold * bits.length > 512)
        invalid('这个时窗超过 512 格，请缩短位串 / shorten the time window');
    const parts = [
        axis(hold * bits.length, rate ? 1 / (hold * rate) : undefined),
        { id: 'b', kind: 'bits', bits, hold },
        carrier === undefined ? { id: 'c', kind: 'cos', cycles: ratio / hold } : { id: 'c', kind: 'cos', freq: carrier },
        ...(ook ? [] : [{ id: 'm', kind: 'bipolar', input: 'b' }]),
        { id: 's', kind: 'mul', inputs: [ook ? 'b' : 'm', 'c'] },
    ];
    const i = Math.max(0, [...bits].findIndex((x, i) => i > 0 && bits[i - 1] !== x));
    return {
        title: ook ? 'OOK' : 'BPSK', parts, target: 's', example: !data.bits,
        intro: (carrier === undefined ? z('用归一化时间，每位示意 1 个载波周期。', 'Normalized time, one carrier cycle per bit. ') : '') +
            (ook ? z('0 时关掉载波，1 时保留。', '0 switches the carrier off, 1 preserves it.') :
                z('约定 0 乘 +1，1 乘 −1。沿竖线比较载波 c 和输出 s。', 'Map 0 to +1 and 1 to −1. Compare carrier c with output s.')),
        guide: z('移动到位边界，观察乘数和波形是否一起变。', 'Move across a bit boundary and compare the multiplier with the waveform.'),
        at: Math.max(0, i * hold - 1), then: i * hold,
    };
}
//# sourceMappingURL=signal-frame.js.map