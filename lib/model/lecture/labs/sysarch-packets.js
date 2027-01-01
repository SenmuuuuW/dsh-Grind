import { clamp, ctl, lab, stop, tex } from './lab-kit.js';
import { domain, digits, niceTop } from '../physics/controls.js';
// 十进制题设共用一把整数时间尺。比如 0.2 ms 发完再传播 0.1 ms，
// 收齐时刻应与手动输入的 0.3 相同。只在返回时转为毫秒，不用 epsilon 提前结束排队。
function rational(n) {
    const [v, e = '0'] = String(n).split('e');
    const k = (v.split('.')[1]?.length ?? 0) - Number(e);
    return [BigInt(v.replace('.', '')) * 10n ** BigInt(Math.max(0, -k)), 10n ** BigInt(Math.max(0, k))];
}
function packetClock(p) {
    const [ri, si] = rational(p.rateIn), [ro, so] = rational(p.rateOut);
    const [pi, vi] = rational(p.propIn), [po, vo] = rational(p.propOut);
    const unit = 1000n * ri * ro * vi * vo, volume = BigInt(8 * p.size) * vi * vo;
    const toMs = (z) => {
        if (!z || unit <= 9007199254740991n && z <= 9007199254740991n)
            return Number(z) / Number(unit);
        const places = 22 + String(unit).length - String(z).length;
        return Number(`${z * 10n ** BigInt(places) / unit}e-${places}`);
    };
    return { tx: volume * si * ro, rx: volume * so * ri, d1: pi * (unit / vi), d2: po * (unit / vo), toMs };
}
export function trainPlan(p) {
    const { tx, rx, d1, d2, toMs } = packetClock(p);
    let free = 0n;
    const packets = Array.from({ length: p.count }, (_, i) => {
        const start = BigInt(i) * tx, head = start + d1, full = head + tx;
        const send = full > free ? full : free;
        free = send + rx;
        return { id: i + 1, start: toMs(start), sent: toMs(start + tx), head: toMs(head), full: toMs(full),
            wait: toMs(send - full), send: toMs(send), out: toMs(free), front: toMs(send + d2), done: toMs(free + d2) };
    });
    const first = packets[0], last = packets[packets.length - 1];
    return { packets, first, last, inMs: toMs(tx), outMs: toMs(rx), end: last.done };
}
export function trainAt(p, t) {
    const a = trainPlan(p), time = clamp(t, 0, a.end), { last, packets } = a;
    const waiting = packets.filter(b => b.full <= time && time < b.send);
    const serving = packets.find(b => b.send <= time && time < b.out);
    const delivered = packets.filter(b => b.done <= time).length;
    const received = packets.filter(b => b.full <= time).length;
    const waited = time >= last.send ? last.wait : Math.max(0, time - last.full);
    return { ...a, time, waiting, serving, delivered, received, waited };
}
export const milliseconds = (t) => digits(t, 6) + ' ms';
export const trainScale = (p) => {
    const bound = p.count * (8 * p.size / 1000 * (1 / p.rateIn + 1 / p.rateOut) + p.propIn + p.propOut);
    const max = niceTop(1.1 * bound);
    return { min: 0, max, start: 0, step: 10 ** (Math.floor(Math.log10(max)) - 2) };
};
const feedback = (p, t, zh) => {
    const a = trainAt(p, t), z = a.last;
    if (t >= a.end) {
        const delay = milliseconds(z.wait);
        return zh ? `首包走完两跳用 ${milliseconds(a.first.done)}。${p.count > 1 ? '之后每隔 ' + milliseconds(Math.max(a.inMs, a.outMs)) + ' 送达一包。' : ''}末包等出口 ${delay}。` :
            `The first packet takes ${milliseconds(a.first.done)}. ${p.count > 1 ? 'Later packets arrive every ' + milliseconds(Math.max(a.inMs, a.outMs)) + '. ' : ''}The last waits ${delay} for the output.`;
    }
    if (t < a.first.full)
        return t < a.first.head ?
            zh ? '第一个比特还在第一条链路上。路由器还没有数据可以转发。' : 'The leading edge has not reached the router. It cannot forward yet.' :
            zh ? '开头到了，末尾还没到。存储转发要先收齐一整个分组。' : 'The leading edge has arrived. Store-and-forward still needs the last bit.';
    if (a.waiting.length)
        return zh ? `出口正在发第 ${a.serving.id} 包。第 ${a.waiting.map(b => b.id).join('、')} 包已经收齐，在等同一个出口。` :
            `Packet ${a.serving.id} is leaving. The following complete packets must wait for the same output. There are ${a.waiting.length} in the queue.`;
    if (t >= z.out)
        return zh ? '两条链路都已发送完毕，末比特还在传播。' : 'Both transmitters are done. The last bit is still propagating.';
    if (t >= z.send && z.wait)
        return zh ? `末包 ${milliseconds(z.full)} 收齐，等到 ${milliseconds(z.send)} 才开始转发。` :
            `The last packet was complete at ${milliseconds(z.full)} but could only leave from ${milliseconds(z.send)}.`;
    return a.serving ?
        zh ? `第 ${a.serving.id} 包已收齐，第二条链路正在发它。两个发送器可以同时工作。` :
            `Packet ${a.serving.id} is complete at the router. It is leaving on link 2. The links can work concurrently.` :
        zh ? '出口空闲，下一包还没收齐。' : 'The output is idle until another whole packet arrives.';
};
const rate = (key, zh, en, initial, other) => ({
    ...domain(ctl(key, zh, en, 1, 20, initial, .5, 'Mb/s'), .1, 1000), crossing: (p) => p[other],
});
export const train = lab({
    cue: /存储(?:并|和|再|式|与|及|[- ])?转发|(?:两跳|两条链路|路由器).{0,24}(?:分组|排队|末比特)|分组.{0,18}(?:两跳|两条链路|排队时延)|store[ -]and[ -]forward|two[- ](?:hop|link).{0,20}packet|packet.{0,18}queueing delay/i,
    title: ['两跳存储转发与分组排队', 'Two-hop store-and-forward packet timing'],
    why: ['路由器收齐最后一包时，为什么还要等才能发？', 'Why can a complete packet still wait inside a router?'],
    controls: [
        rate('rateOut', '出口速率', 'Output rate', 4, 'rateIn'), rate('rateIn', '入口速率', 'Input rate', 8, 'rateOut'),
        ctl('count', '分组数', 'Packets', 1, 6, 3, 1, '', true), domain(ctl('size', '每包字节数', 'Bytes per packet', 100, 2000, 1000, 50, 'B', true), 1, 1000000),
        domain(ctl('propIn', '首跳传播时间', 'Hop 1 propagation', 0, 10, 1, .1, 'ms'), 0, 1000),
        domain(ctl('propOut', '次跳传播时间', 'Hop 2 propagation', 0, 10, 1, .1, 'ms'), 0, 1000),
    ],
    compare: p => ({ ...p, rateOut: p.rateIn !== p.rateOut ? p.rateIn : p.rateIn >= .2 ? p.rateIn / 2 : p.rateIn * 2 }),
    primary: 'rateOut', duration: p => trainPlan(p).end,
    fields: [['finish', '全部送达时刻', 'Last delivery', 'ms', 8], ['wait', '末包已等出口', 'Last packet wait', 'ms', 8],
        ['queue', '正在排队的包数', 'Packets waiting', '', 0], ['serving', '正在转发的包号', 'Packet transmitting'],
        ['received', '路由器收齐', 'Complete at router', '', 0], ['delivered', '目的端收齐', 'Delivered', '', 0],
        ['input', '首跳每包发送时间', 'Hop 1 per packet', 'ms', 8], ['output', '次跳每包发送时间', 'Hop 2 per packet', 'ms', 8],
        ['time', '时刻', 'Time', 'ms', 8]],
    inline: ['finish', 'wait', 'queue', 'serving', 'delivered', 'time'],
    data: (p, t, zh) => {
        const a = trainAt(p, t);
        return [a.time >= a.end ? a.end : '—', a.waited, a.waiting.length, a.serving?.id ?? (zh ? '空闲' : 'Idle'),
            a.received, a.delivered, a.inMs, a.outMs, a.time];
    },
    marks: p => {
        const a = trainPlan(p);
        return [stop('start', '开始发', 'Start', 0), ...(p.propIn ? [stop('head', '首比特到路由器', 'Leading edge', a.first.head)] : []),
            stop('first', '首包收齐', 'First stored', a.first.full),
            ...(p.count > 1 ? [stop('last', '末包收齐', 'Last stored', a.last.full)] : []),
            ...(a.last.wait ? [stop('send', '末包开始转发', 'Last starts', a.last.send)] : []),
            ...(p.propOut ? [stop('out', '出口发完', 'Output done', a.last.out)] : []),
            stop('end', '全部送达', 'Delivered', a.end)];
    },
    frame: (p, t) => milliseconds(trainAt(p, t).time),
    forecast: { direct: true, at: 'end', label: '末比特到达时刻', en: 'Last bit arrival', unit: 'ms', digits: 8, scale: trainScale,
        read: p => trainPlan(p).end, explain: feedback },
    given: (p, zh) => zh ? `连续发 ${p.count} 个 ${p.size} B 分组，存储转发。两跳速率依次为 ${p.rateIn}、${p.rateOut} Mb/s，传播时间依次为 ${p.propIn}、${p.propOut} ms。` :
        `${p.count} back-to-back packets of ${p.size} B, store-and-forward. Rates ${p.rateIn} and ${p.rateOut} Mb/s. Propagation ${p.propIn} and ${p.propOut} ms, respectively.`,
    note: feedback, feedback,
    hint: ['点上方包号跳到它开始转发的时刻。拖时间点，看每条带的左边和右边先后到达。', 'Tap a packet number to see forwarding start. Drag the time dot to follow the leading and trailing edges.'],
    assume: ['两条独立链路，等长分组从 0 时刻连续发。包长含全部开销。路由器先收齐再依次转发，缓存足够，处理时间为零，无其他流量。排队数不含正在发送的包。Mb/s 按十进制。横轴是毫秒。',
        'Two independent links. Equal-size packets, including headers, sent back-to-back from time zero. Store whole packets and serve FIFO. Sufficient buffer, no processing delay or other traffic. Queue excludes the packet in service. Decimal Mb/s. Time in ms.'],
    math: [tex `t_i=\frac{8B}{1000 R_i}\;\mathrm{ms}`, tex `T=d_1+d_2+t_1+t_2+(N-1)\max(t_1,t_2)`],
    source: 'Virginia Tech CS 3214 · Networking Introduction · Packet switching, queueing, transmission and propagation · https://courses.cs.vt.edu/cs3214/fall2025/lecturenotes/Lecture-NetworkingIntroduction2020updated.pdf#page=38',
});
//# sourceMappingURL=sysarch-packets.js.map