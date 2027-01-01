import { lab, ctl, pick, stop, tex, clamp } from './lab-kit.js';
import { domain } from '../physics/controls.js';
import { ints } from './step-film.js';
import { transport } from './memory-net.js';
// C27. 只追踪给定页，页表访问也要算，不把 TLB 未命中当成缺页。
export function translate(p) {
    const bytes = 2 ** p.offsetBits, vpn = Math.floor(p.virtual / bytes), offset = p.virtual % bytes, pfn = p.physical;
    const pa = pfn * bytes + offset;
    const path = ['split', 'tlb', ...(p.mode === 1 ? [] : p.mode === 0 ? ['pte', 'fill'] : ['fault', 'pagein', 'fill']), 'address', 'data'];
    return { bytes, vpn, offset, pfn, pa, path };
}
const translation = [
    ['split', '拆开地址', 'Split address', '把虚拟字节地址除以页大小，余数是页内偏移。', 'Divide the virtual byte address by page size. The remainder is the offset.'],
    ['tlb', '查 TLB', 'Check TLB', '先查最近的映射。这里没找到，还得去查页表。', 'Look for a cached translation. On a miss check the page table.'],
    ['pte', '查页表', 'Read PTE', '页表里有有效映射，数据页就在内存里。', 'The page table says the page is already resident.'],
    ['fault', '页不在内存', 'Page fault', '页表说明本页尚未调入。这个有效地址触发缺页。', 'This valid page is absent. The access faults.'],
    ['pagein', '调入', 'Page in', '系统把这一页调入空闲页框，更新页表。', 'The OS fills an available frame and updates the page table.'],
    ['fill', '填入 TLB', 'Fill TLB', '把映射放进 TLB。', 'Cache this translation in the TLB.'],
    ['address', '换页号', 'Replace page', '只换页号，保留原来的页内偏移。', 'Change only the page number. Keep the offset.'],
    ['data', '读数据', 'Read data', '用物理地址读数据。', 'Read the data at the physical address.'],
];
export function atAddress(p, t) {
    const a = translate(p), i = Math.floor(clamp(t || 0, 0, a.path.length - 1)), kind = a.path[i];
    const at = (id) => a.path.includes(id) && a.path.indexOf(id) <= i;
    return { ...a, kind, i, hit: at('tlb') && p.mode === 1, miss: at('tlb') && p.mode !== 1,
        mapped: at('tlb') && p.mode === 1 || at('fill'), pte: at('pte') || at('pagein'), fault: at('fault'), valid: at('address') };
}
const addressStep = (key) => translation.find(v => v[0] === key);
const addressNote = (p, t, zh) => {
    const a = atAddress(p, t);
    if (a.kind === 'tlb' && a.hit)
        return zh ? 'TLB 中有这条映射，可以直接用页框号。' : 'The cached frame number can be used immediately.';
    return addressStep(a.kind)[zh ? 3 : 4];
};
// C28. 左端是下次需要时会淘汰的页。FIFO 只在缺页时排队，LRU 每次访问都移到末尾。
const refs = [[1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], [1, 2, 1, 3, 1, 4, 1, 5, 1, 2, 1, 3], [1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4]];
export function pager(p, t = 12) {
    const seq = refs[p.sequence].map(k => p['v' + k]);
    const queue = [], history = [];
    let faults = 0;
    for (const v of seq.slice(0, Math.floor(t))) {
        const i = queue.indexOf(v), hit = i !== -1;
        let out;
        if (!hit) {
            if (queue.length >= p.frames)
                out = queue.shift();
            faults++;
        }
        else if (p.policy)
            queue.splice(i, 1);
        if (!hit || p.policy)
            queue.push(v);
        history.push({ hit, out, row: [...queue], faults });
    }
    return { seq, history, queue, now: history.at(-1), faults };
}
const pageNote = (p, t, zh) => {
    const v = pager(p, t).now;
    if (!v)
        return zh ? '开始时页框全空。左边是下次需要腾位置时最先移走的页。' : 'Frames start empty. The left end is next for eviction.';
    if (v.hit)
        return p.policy ? (zh ? '命中，把这页放到最近用过的一端。' : 'Hit. Move it to the recently used end.') : (zh ? '命中。FIFO 仍按最初进入的顺序排。' : 'Hit. FIFO keeps the arrival order.');
    if (v.out === undefined)
        return zh ? '缺页，放进空页框。' : 'Fault. Fill an empty frame.';
    return zh ? `缺页，换出第 ${v.out} 页。` : `Page fault. Evict page ${v.out}.`;
};
// C29. 一个字节加一个偶校验位，掩码的最低位对应校验位。
export const asBits = (n, count) => ints(count).map(i => (n >> (count - 1 - i)) & 1);
export function parityWord(p) {
    const byte = p.byte, mask = p.mask;
    const odd = (n) => asBits(n, 9).reduce((a, b) => a ^ b, 0);
    const sent = 2 * byte + odd(byte), received = sent ^ mask;
    return { sent, received, original: asBits(sent, 9), bits: asBits(received, 9), flips: asBits(mask, 9),
        data: received >> 1, detected: odd(received), count: asBits(mask, 9).reduce((n, i) => n + i, 0) };
}
export const models = {
    addressmap: lab({
        cue: /虚拟内存|虚拟地址|物理地址转换|分页.{0,10}地址|地址(?:变换|转换|映射)机构|逻辑地址.{0,24}物理地址|页号.{0,4}(?:页内)?偏移|页表|快表|\bTLB\b|virtual memory|page tables?|address translation/i,
        title: ['虚拟地址、页表与 TLB', 'Virtual memory and TLB'],
        why: ['TLB 里没找到这页，就得从磁盘把数据读回来吗？', 'On a TLB miss, must the data come from disk?'],
        controls: [domain(ctl('virtual', '虚拟地址', 'Virtual address', 0, 16383, 8483, 1, 'B', true), 0, 4294967295, '32-bit virtual address'),
            ctl('offsetBits', '页内位数', 'Offset bits', 4, 20, 12, 1, 'bit', true),
            domain(ctl('physical', '目标页框号', 'Target frame', 0, 15, 5, 1, '', true), 0, 1048575, '20-bit frame number'),
            pick('mode', '初始状态', 'Initial state', [['在内存，TLB 空', 'Resident, cold'], ['TLB 命中', 'TLB hit'], ['有效但尚未调入', 'Absent, valid']])],
        compare: ['mode', 2, 0], duration: p => translate(p).path.length - 1, inline: ['address', 'page', 'offset', 'size', 'fault'],
        fields: [['address', '物理地址', 'Physical address', 'B'], ['page', '虚页号', 'Virtual page'], ['offset', '页内偏移', 'Offset', 'B'], ['size', '每页', 'Page size', 'B'], ['fault', '缺页次数', 'Page faults']],
        data: (p, t) => { const a = atAddress(p, t); return [a.valid ? a.pa : '—', a.vpn, a.offset, a.bytes, Number(a.fault)]; },
        marks: p => translate(p).path.map((k, i) => { const a = addressStep(k); return stop(k, a[1], a[2], i); }),
        frame: (p, t, zh) => addressStep(atAddress(p, t).kind)[zh ? 1 : 2],
        note: addressNote, feedback: addressNote,
        hint: ['点下面的初始状态，同一个地址再走一次。', 'Choose the initial state to translate the same address again.'],
        assume: ['32 位虚拟字节地址。单级页表常驻，按需调入的数据页有可用页框。每步是一件事，省略重试和硬件时延。', '32-bit virtual byte address. Resident single-level page table, available frame on demand. Steps show events, excluding retry and timing.'],
        math: [tex `V=qP+r,\quad A=fP+r,\quad 0\le r<P`], source: 'OSTEP Ch 19 · Faster Translations (TLBs), Ch 21 · Beyond Physical Memory',
    }),
    eviction: lab({
        cue: /页面置换|页框置换|Belady|LRU|FIFO.{0,4}(?:缺页|置换|replacement)|page replacement|page eviction/i,
        title: ['页面置换与 Belady 异常', 'Page replacement and Belady’s anomaly'],
        why: ['从 3 个页框加到 4 个，FIFO 的缺页次数一定不增加吗？', 'Can four frames cause more FIFO faults than three?'],
        controls: [ctl('frames', '页框数', 'Frames', 1, 7, 3, 1, '', true), pick('policy', '置换', 'Policy', [['FIFO', 'FIFO'], ['LRU', 'LRU']]),
            pick('sequence', '引用顺序', 'Trace', [['五页反例', 'Five pages'], ['频繁回访', 'Reuse'], ['循环访问', 'Cyclic']]),
            ...ints(5, 1).map(v => domain(ctl('v' + v, '页号 ' + v, 'Page ' + v, 0, 9, v, 1, '', true), 0, 99999))],
        compare: ['frames', 4, 3], duration: 12, inline: ['faults', 'hits', 'out', 'resident'],
        fields: [['faults', '缺页次数', 'Faults'], ['hits', '命中次数', 'Hits'], ['out', '本步换出', 'Evicted'], ['resident', '队列顺序', 'Eviction order']],
        data: (p, t) => { const a = pager(p, t); return [a.faults, a.history.length - a.faults, a.now?.out ?? '—', a.queue.join(' → ') || '—']; },
        marks: () => [stop('four', '前 4 次', 'Read 4', 4), stop('seven', '第 7 次', 'Read 7', 7), stop('end', '读完', 'End', 12)],
        hint: ['点引用串中的页回到那一步。比较第 7 步过后，谁还留着页 1。', 'Pick an access. Which version still holds page 1 after step 7?'],
        note: pageNote, feedback: pageNote,
        assume: ['空页框起步，全相联，缺页才装入一页。FIFO 按进入次序，LRU 按上次访问次序。采用 3 种固定顺序，允许页号相同。', 'Initially empty. Fully associative demand paging. FIFO tracks arrival and LRU tracks last use. Three traces, repeated page numbers allowed.'],
        source: 'OSTEP Ch 22 · Beyond Physical Memory, Belady’s Anomaly',
    }),
    parity: lab({
        cue: /(?:编码|数据传输).{0,7}(?:检错|校验位)|校验.{0,4}检错|奇偶校验|偶校验|校验位|检错码|parity (?:bit|check|coding)|even parity/i,
        title: ['偶校验与检错码', 'Even parity check'],
        why: ['两个数据位一起翻转，偶校验能看出来吗？', 'Can even parity detect two flipped data bits?'],
        controls: [ctl('byte', '数据字节', 'Data byte', 0, 255, 65, 1, '', true), ctl('mask', '翻转掩码', 'Flip mask', 0, 511, 6, 1, '', true)],
        compare: ['mask', 2, 6], duration: 3, inline: ['warn', 'byte', 'changes', 'check'],
        fields: [['warn', '报错', 'Error signaled'], ['byte', '收到的数据', 'Received byte'], ['changes', '翻转位数', 'Flips'], ['check', '发送校验位', 'Parity bit']],
        data: (p, t, zh) => { const a = parityWord(p); return [t >= 3 ? (a.detected ? (zh ? '是' : 'Yes') : (zh ? '否' : 'No')) : '—', t >= 2 ? a.data : '—', a.count, t >= 1 ? a.original[8] : '—']; },
        marks: () => [stop('encode', '加一位', 'Encode', 1), stop('send', '传输', 'Channel', 2), stop('verify', '校验', 'Verify', 3)],
        note: (p, t, zh) => {
            const a = parityWord(p);
            return t < 3 ? (zh ? '最右边的一位让整行 1 的个数为偶数。' : 'The rightmost bit makes the sent count of ones even.') :
                a.detected ? (zh ? '收到了奇数个 1，可以知道有错，不能定位。' : 'Odd count. An error is detected but not located.') :
                    a.count ? (zh ? '有位翻转，收到的 1 仍是偶数个，漏检了。' : 'Bits changed, yet the count of ones is still even. The errors slipped through.') : (zh ? '传输没有翻转任何位。' : 'No bits changed.');
        },
        hint: ['点两排之间的小圆点翻转对应位。再点同一位可以还原。', 'Tap the dots between rows to flip bits. Tap again to undo.'],
        assume: ['8 位无符号数，追加 1 位偶校验。掩码最低位控制校验位。只模拟位翻转，不模拟插入或丢失。', '8 unsigned data bits and one even parity bit. Mask bit zero flips parity. Substitutions only, no deletion or insertion.'],
        math: [tex `p=d_7\oplus d_6\oplus\cdots\oplus d_0`], source: 'MIT 6.004 · Information, parity and Hamming distance',
    }),
    ...transport,
};
//# sourceMappingURL=memory.js.map