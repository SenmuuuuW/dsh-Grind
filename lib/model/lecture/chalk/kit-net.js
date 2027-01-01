/** 计算机网络的素材。 */
import { num, p } from './kit-parts.js';
import { material } from './kit-types.js';
/** 一条消息斜着走，因为路上要花时间。 */
const send = (id, from, to, y, text, more = {}) => p('arrow', id, { x: from, y, x2: to, y2: y + 1, text, ...more });
/** 这一头现在是什么状态，写在竖线外侧。 */
const state = (id, lane, y, text, show) => p('text', id, { x: lane, y, text, side: lane ? 'right' : 'left', tone: 'ink', show });
const two = (z) => [z('客户端', 'client'), z('服务器', 'server')];
/** 最基本的可靠传输：收到就回「下一个要几」，同一个号重复回了 3 次就补发，不然等到超时。 */
export function delivery(count, lost, rtt, timeout) {
    const gap = rtt / 10, sent = Array.from({ length: count }, (_, i) => ({ n: i + 1, at: i * gap, lost: i + 1 === lost }));
    const got = new Set(), acks = [];
    const next = () => { let n = 1; while (got.has(n))
        n += 1; return n; };
    for (const { n, at, lost: gone } of sent)
        if (!gone) {
            got.add(n);
            acks.push({ ask: next(), at: at + rtt / 2 });
        }
    if (lost >= 1 && lost <= count) {
        // 第一次说「要这一份」是正常的确认，后面再说才算重复；丢的是第 1 份时，没有那次正常的
        const same = acks.filter(({ ask }) => ask === lost), third = same[lost > 1 ? 3 : 2], timer = sent[lost - 1].at + timeout;
        const quick = third !== undefined && third.at + rtt / 2 < timer;
        const at = quick ? third.at + rtt / 2 : timer;
        sent.push({ n: lost, at, lost: false, why: quick ? 'dup' : 'timer' });
        got.add(lost);
        acks.push({ ask: next(), at: at + rtt / 2 });
    }
    return { sent, acks, done: acks.at(-1).at + rtt / 2 };
}
export const NET = [
    material({
        name: 'tcp-open', title: ['三次握手', 'Three-way handshake'], course: 'networks',
        cue: /三次握手|建立(?:TCP )?连接|\bSYN\b|three-way handshake|TCP connection (?:setup|establish)/i,
        shows: 'the three messages that open a TCP connection with their numbers, one per step, and the state of each side',
        inputs: { x: num(100, 0, 9999, ['客户端的起始号', 'client start number'], { step: 1, opt: true }), y: num(300, 0, 9999, ['服务器的起始号', 'server start number'], { step: 1, opt: true }) }, end: 3,
        parts: (_, z) => [
            p('lanes', 'time', { names: two(z), end: 5 }), state('s0', 0, 0.2, 'CLOSED', 0), state('l0', 1, 0.2, 'LISTEN', 0),
            send('syn', 0, 1, 0.6, 'SYN, seq = {x}', { show: 1 }), state('s1', 0, 1, 'SYN-SENT', 1),
            send('synack', 1, 0, 2, 'SYN + ACK, seq = {y}, ack = {x+1}', { show: 2, tone: 'violet' }), state('l1', 1, 2.1, 'SYN-RCVD', 2),
            send('ack', 0, 1, 3.4, 'ACK, ack = {y+1}', { show: 3, tone: 'green' }), state('s2', 0, 3.5, 'ESTAB', 3), state('l2', 1, 4.5, 'ESTAB', 3),
        ],
    }),
    material({
        name: 'tcp-close', title: ['四次挥手', 'Closing a TCP connection'], course: 'networks',
        cue: /四次挥手|断开(?:TCP )?连接|TIME[-_ ]?WAIT|\bFIN\b|four-way|closing (?:a )?(?:TCP )?connection/i,
        shows: 'the four messages that close a TCP connection: each side ends its own direction, and the side that began waits before it closes',
        inputs: { u: num(500, 0, 9999, ['客户端的号', 'client number'], { step: 1, opt: true }), w: num(800, 0, 9999, ['服务器的号', 'server number'], { step: 1, opt: true }) }, end: 4,
        parts: (_, z) => [
            p('lanes', 'time', { names: two(z), end: 7 }), state('s0', 0, 0.15, 'ESTAB', 0), state('l0', 1, 0.15, 'ESTAB', 0),
            send('fin1', 0, 1, 0.6, 'FIN, seq = {u}', { show: 1 }), state('s1', 0, 1, 'FIN-WAIT-1', 1),
            send('ack1', 1, 0, 1.9, 'ACK, ack = {u+1}', { show: 2, tone: 'violet' }), state('l1', 1, 2, 'CLOSE-WAIT', 2), state('s2', 0, 3, 'FIN-WAIT-2', 2),
            send('fin2', 1, 0, 3.4, 'FIN, seq = {w}', { show: 3, tone: 'violet' }), state('l2', 1, 3.6, 'LAST-ACK', 3),
            send('ack2', 0, 1, 4.8, 'ACK, ack = {w+1}', { show: 4, tone: 'green' }), state('s3', 0, 4.9, 'TIME-WAIT', 4), state('l3', 1, 5.9, 'CLOSED', 4),
            p('text', 'later', { x: 0, y: 6.6, text: z('再等 2MSL', 'waits 2MSL'), side: 'right', tone: 'hot', show: 4 }),
        ],
    }),
    material({
        name: 'lost-packet', title: ['丢了一份怎么补', 'Sending a lost segment again'], course: 'networks',
        cue: /丢包|超时重传|快速重传|重复确认|可靠传输|累计确认|retransmi|duplicate ack|packet loss|reliable (?:data )?transfer/i,
        shows: 'segments going over, one of them lost, the repeated "I still need number …", and the resend, triggered by three repeats or by the timer',
        inputs: {
            count: num(5, 1, 6, ['一共几份', 'segments'], { step: 1 }), lost: num(2, 0, 6, ['丢第几份（0 是不丢）', 'which one is lost (0 = none)'], { step: 1 }),
            rtt: num(100, 10, 500, ['来回一趟', 'round trip'], { step: 10, unit: 'ms' }), timeout: num(250, 20, 2000, ['超时', 'timeout'], { step: 10, unit: 'ms', opt: true }),
        }, end: 3,
        check: ({ count, lost, rtt, timeout }) => (lost > count ? 'the lost one has to be among those sent' : timeout < rtt ? 'the timeout has to be longer than a round trip' : undefined),
        note: ({ count, lost, rtt, timeout }, z) => {
            const { why } = delivery(count, lost, rtt, timeout).sent.at(-1);
            return why === 'dup' ? z('三次重复确认，不等超时就补发', 'Three repeats, so it is sent again without waiting for the timer') : why === 'timer' ? z('重复确认凑不够三次，只能等超时', 'Fewer than three repeats, so it has to wait for the timer') : undefined;
        },
        parts: ({ count, lost, rtt, timeout }, z) => {
            const { sent, acks, done } = delivery(count, lost, rtt, timeout), s = rtt / 2;
            const first = done > rtt * 1.8 ? [] : sent;
            return [
                p('lanes', 'time', { names: [z('发送方', 'sender'), z('接收方', 'receiver')], end: done * 1.04 }),
                ...sent.map(({ at, lost: gone, why }, i) => p('arrow', `seg${i}`, { x: 0, y: at, x2: 1, y2: at + s, lost: gone ? 1 : 0, tone: why ? 'hot' : 'blue', thick: why !== undefined, show: why ? 2 : 0 })),
                ...sent.map(({ n, at, why }, i) => (why ? p('text', `n${i}`, { x: 0, y: at, text: z(`补发 ${n}`, `${n} again`), side: 'left', tone: 'hot', show: 2 }) : undefined)).filter((one) => one !== undefined),
                p('text', 'batch', { x: 0, y: (sent.filter(({ why }) => !why).length - 1) * rtt / 20, text: count > 1 ? z(`发 1 到 ${count}`, `1 to ${count}`) : z('发 1', '1'), side: 'left', tone: 'blue' }),
                ...acks.map(({ at }, i) => p('arrow', `ack${i}`, { x: 1, y: at, x2: 0, y2: at + s, tone: 'violet', show: lost && i === acks.length - 1 ? 3 : 1 })),
                ...(lost ? [p('text', 'ask', { x: 1, y: (acks[0].at + acks.at(-2 + Number(acks.length < 2)).at) / 2, text: z(`还要 ${lost}`, `need ${lost}`), side: 'right', tone: 'violet', show: 1 })] : []),
                p('text', 'last', { x: 1, y: acks.at(-1).at, text: z(`要 ${acks.at(-1).ask}`, `need ${acks.at(-1).ask}`), side: 'right', tone: 'violet', show: lost ? 3 : 1 }),
                p('read', 'done', { is: done, text: z('全部确认用时', 'all confirmed after'), unit: 'ms', show: 3, ask: true }),
            ];
        },
    }),
    material({
        name: 'layer-headers', title: ['一层层加上头部', 'Headers layer by layer'], course: 'networks',
        cue: /封装|解封装|协议栈|分层(?:模型|结构)|五层|七层|\bOSI\b|encapsulat|protocol stack|layered model/i,
        shows: 'the data going down the layers: every layer puts its own header in front of what it was given',
        inputs: {
            data: { value: '数据', en: 'data', opt: true, is: 'what is sent' }, layers: { value: ['应用层', '传输层', '网络层', '链路层'], en: ['application', 'transport', 'network', 'link'], most: 5, opt: true, is: 'layers from the top' },
            heads: { value: ['_', 'TCP', 'IP', 'MAC'], most: 5, opt: true, is: 'header added by each, _ for none' },
        },
        end: ({ layers }) => layers.length - 1,
        check: ({ layers, heads }) => (layers.length !== heads.length ? 'layers and heads need the same number of entries (_ for none)' : undefined),
        parts: ({ data, layers, heads }, z) => {
            const real = heads.map((one) => one.replace(/^_$/, '')), wide = real.filter(Boolean).length, tones = ['blue', 'violet', 'green', 'hot', 'ink'];
            return [
                p('space', 'sheet', { x: [-wide - 2.2, 2.1], y: [-(layers.length - 1) * 1.15 - 0.5, 0.5] }),
                ...layers.flatMap((name, i) => {
                    const worn = real.slice(0, i + 1).map((text, k) => ({ text, k })).filter(({ text }) => text);
                    return [
                        p('text', `layer${i}`, { x: -wide - 1.3, y: -i * 1.15, text: name, tone: 'ink', show: i }), p('box', `data${i}`, { x: 1, y: -i * 1.15, w: 2, h: 0.8, square: true, fill: true, text: data, show: i }),
                        ...worn.map(({ text, k }, j) => p('box', `head${i}_${j}`, { x: -j - 0.5, y: -i * 1.15, w: 1, h: 0.8, square: true, fill: k === i, text, tone: tones[k] ?? 'ink', show: i })),
                    ];
                }),
                p('read', 'count', { is: wide, text: z('一共加了几个头部', 'headers added'), show: layers.length - 1 }),
            ];
        },
    }),
    material({
        name: 'subnet', title: ['IP 地址和子网', 'IP address and subnet'], course: 'networks',
        cue: /子网|网络号|主机号|CIDR|前缀长度|subnet|netmask|network address/i,
        shows: 'the 32 bits of an address cut into network part and host part, with the byte in which the cut falls written out in bits',
        inputs: { ip: { value: '192.168.10.77', is: 'address' }, prefix: num(26, 1, 30, ['前缀长度', 'prefix length'], { step: 1 }) },
        check: ({ ip }) => (/^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(ip) ? undefined : 'the address looks like 192.168.10.77'),
        parts: ({ ip, prefix }, z) => {
            const bytes = ip.split('.').map(Number), at = Math.min(3, Math.floor(prefix / 8)), cut = prefix - at * 8, mask = cut === 0 ? 0 : 256 - 2 ** (8 - cut);
            const net = bytes.map((v, i) => (i < at ? v : i === at ? v & mask : 0)), bits = bytes[at].toString(2).padStart(8, '0').split('');
            return [
                p('space', 'sheet', { x: [-0.3, 8.3], y: [-1.7, 3.1] }),
                ...bytes.map((v, i) => p('box', `byte${i}`, { x: 1 + i * 2, y: 2.5, w: 2, h: 0.9, square: true, text: String(v), tone: i < at ? 'blue' : i === at ? 'violet' : 'hot', fill: true })),
                p('line', 'openL', { x: at * 2, y: 2.05, x2: 0, y2: 0.95, tone: 'muted', dash: true }), p('line', 'openR', { x: at * 2 + 2, y: 2.05, x2: 8, y2: 0.95, tone: 'muted', dash: true }),
                ...bits.map((bit, i) => p('box', `bit${i}`, { x: i + 0.5, y: 0.5, w: 1, h: 0.9, square: true, text: bit, tone: i < cut ? 'blue' : 'hot', fill: true })),
                p('line', 'cut', { x: cut, y: 1.2, x2: cut, y2: -0.2, tone: 'ink', thick: true }),
                ...(cut > 0 ? [p('text', 'net', { x: cut / 2, y: -0.5, text: z('网络', 'net'), tone: 'blue' })] : []), p('text', 'host', { x: (cut + 8) / 2, y: -0.5, text: z('主机', 'host'), tone: 'hot' }),
                p('text', 'mask', { x: 4, y: -1.35, text: z('网络地址 ', 'network ') + net.join('.') + '/' + String(prefix), tone: 'ink', secret: true }),
                p('read', 'hosts', { is: 2 ** (32 - prefix) - 2, text: z('能给几台主机', 'usable hosts'), ask: true }),
            ];
        },
    }),
];
//# sourceMappingURL=kit-net.js.map