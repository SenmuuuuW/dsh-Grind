import { lab, pick, stop } from './lab-kit.js';
export const pages = 'ABCDE';
export const bitAt = (i) => 1 << (3 - i);
export const maskBits = (n) => n.toString(2).padStart(4, '0');
export const clockRequest = (p) => 'EABCD'[p.request];
// 本题只服务一次访存。指针走过的格数不回绕，索引才取模。每扫一格只记一次检查。
// 基本 CLOCK 只据 R 选择。D 影响复用页框之前是否需要写回，清 R 不能清 D。
export function clockTrace(p) {
    const frames = [], page = clockRequest(p);
    let hand = p.head, r = p.reference, d = p.dirty, resident = 'ABCD', seen = '', victim = '', written = '';
    function log(event, at = hand % 4) {
        frames.push({ event, hand, at, r, d, resident, seen, victim, written, page });
    }
    const touch = (i) => {
        r |= bitAt(i);
        if (p.write)
            d |= bitAt(i);
    };
    log('start');
    const hit = resident.indexOf(page);
    if (hit >= 0) {
        touch(hit);
        log('hit', hit);
        return frames;
    }
    log('miss');
    for (let k = 0; k <= 4; k++) {
        const at = hand % 4, bit = bitAt(at);
        seen += resident[at];
        if (r & bit) {
            r &= ~bit;
            log('clear');
            hand++;
            log('next');
            continue;
        }
        victim = resident[at];
        log('select');
        if (d & bit) {
            d &= ~bit;
            written = victim;
            log('save');
        }
        resident = resident.slice(0, at) + page + resident.slice(at + 1);
        hand++;
        log('load', at);
        touch(at);
        log('retry', at);
        break;
    }
    return frames;
}
export function clockAt(p, t) {
    const frames = clockTrace(p), end = frames.length - 1, time = Math.max(0, Math.min(t, end)), i = Math.floor(time);
    const a = frames[i], v = frames[i + 1], x = time - i;
    const position = a.hand + (v ? v.hand - a.hand : 0) * x * x * (3 - 2 * x);
    return { ...a, frames, i, end, position, fault: Number(i > 0 && p.request === 0) };
}
export function clockLine(a, zh) {
    const v = a.victim, k = a.resident[a.at];
    switch (a.event) {
        case 'start': return zh ? '先查请求页是否在内存' : 'Check whether the page is resident';
        case 'miss': return zh ? `缺页，从 ${k} 开始查 R` : `Page fault. Inspect ${k} first`;
        case 'clear': return zh ? `${k} 的 R 从 1 清为 0，D 不变` : `${k} · R goes from 1 to 0. Keep D`;
        case 'next': return zh ? `指针移到 ${k}，下一步检查` : `Hand at ${k}. Check it next`;
        case 'select': return zh ? `${v} 的 R 是 0，选中 ${v}` : `${v} has R = 0. Select ${v}`;
        case 'save': return zh ? `${v} 已写回，页框才能复用` : `${v} saved. Frame ready for reuse`;
        case 'load': return zh ? `装入 ${a.page}，等原指令重试` : `${a.page} loaded. Retry pending`;
        case 'retry': return zh ? `重试成功，${a.page} 的 R 置 1` : `Retry sets R to 1 for ${a.page}`;
        case 'hit': return zh ? `命中 ${k}，指针不动` : `Hit on ${k}. Hand stays put`;
    }
}
const detail = (p, t, zh) => {
    const a = clockAt(p, t);
    if (a.event === 'retry')
        return zh ? `共检查 ${a.seen.length} 次，换出 ${a.victim}。${a.written ? '它被改过，已先写回。' : '它是干净页，无须写回。'}重试${p.write ? '写入，R、D 都置 1。' : '读取，只置 R。'}` :
            `${a.seen.length} frame checks. Evict ${a.victim}${a.written ? ' after writing it back' : ' without writeback'}. Retry the ${p.write ? 'write to set R and D' : 'read to set R only'}.`;
    if (a.event === 'hit')
        return zh ? `${a.page} 已驻留，检查置换候选 0 次。${p.write ? '写入使 R、D 都为 1。' : '读取置 R，保留原来的 D。'}` :
            `${a.page} is resident. No replacement checks. ${p.write ? 'Writing sets both R and D.' : 'Reading sets R and preserves D.'}`;
    if (a.event === 'clear')
        return zh ? '检查到 R 为 1，只清访问位，页仍然驻留。下一格才有机会被换出。' :
            'R was set. Clear it and leave the page resident. Inspect the next frame before evicting anything.';
    if (a.event === 'select')
        return a.d & bitAt(a.at) ?
            zh ? '选中的页有改动，先把改动写回，才能覆盖它。' : 'The chosen page is dirty. Save its changes before overwriting the frame.' :
            zh ? '选中的页没有改动，可以直接复用页框。' : 'The chosen page is clean. Its frame can be reused without a writeback.';
    return clockLine(a, zh);
};
const masks = Array.from({ length: 16 }, (_, i) => [maskBits(i), maskBits(i)]);
export const clock = lab({
    cue: /时钟(?:式|算法)?(?:页面|页)?置换|(?:CLOCK|时钟算法).{0,16}(?:页面?|访问位|置换|脏位)|(?:页面?|内存).{0,12}(?:CLOCK|第二次机会)|二次机会(?:算法|置换)|second.chance (?:algorithm|page|replacement)|clock (?:algorithm|page replacement|eviction)/i,
    title: ['CLOCK 页面置换与脏页写回', 'Clock page replacement and writeback'],
    why: ['四页的访问位全是 1，指针走一圈就够了吗？', 'Four reference bits are set. Is one sweep enough?'],
    controls: [
        pick('reference', '起始访问位 ABCD', 'Initial R · ABCD', masks, 15),
        pick('dirty', '起始脏位 ABCD', 'Initial D · ABCD', masks, 8),
        pick('head', '起始指针', 'Start hand', [['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']]),
        pick('request', '访问页', 'Requested page', [['E', 'E'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']]),
        pick('write', '访问类型', 'Operation', [['读', 'Read'], ['写', 'Write']]),
    ],
    compare: p => p.request ? { ...p, request: 0 } : { ...p, reference: p.reference ^ bitAt((p.head + Number(!!(p.reference & bitAt(p.head)))) % 4) }, primary: 'reference', duration: p => clockTrace(p).length - 1, speed: 1.45,
    fields: [['checks', '检查页框次数', 'Frame checks', '', 0], ['fault', '缺页次数', 'Page faults', '', 0],
        ['victim', '选中换出的页', 'Victim'], ['saved', '写回次数', 'Writebacks', '', 0], ['r', '按页框排列的 R', 'R by frame'], ['d', '按页框排列的 D', 'D by frame'],
        ['resident', '顺时针页序', 'Clockwise pages'], ['hand', '指针所指页', 'Page under hand']],
    inline: ['checks', 'saved', 'victim', 'resident', 'hand', 'fault'],
    data: (p, t, zh) => {
        const a = clockAt(p, t);
        return [a.seen.length, a.fault, a.victim || (zh ? '无' : 'None'), Number(!!a.written), maskBits(a.r), maskBits(a.d), a.resident, a.position === a.hand ? a.resident[a.hand % 4] : zh ? '转动中' : 'Moving'];
    },
    marks: (p, end) => {
        const frames = clockTrace(p);
        const find = (event) => frames.findIndex(f => f.event === event);
        return [stop('start', '初态', 'Initial', 0), stop('miss', '缺页', 'Fault', find('miss')), stop('clear', '首次清位', 'First clear', find('clear')),
            stop('select', '选中', 'Select', find('select')), stop('save', '写回', 'Write back', find('save')),
            stop('load', '调入', 'Page in', find('load')), stop('end', p.request ? '命中' : '重试', p.request ? 'Hit' : 'Retry', end)].filter(m => m.t >= 0);
    },
    frame: (p, t, zh) => (zh ? '第 ' + clockAt(p, t).i + ' 步' : 'Step ' + clockAt(p, t).i),
    forecast: { direct: true, at: 'end', label: '为置换检查页框的次数', en: 'Frame checks for replacement', unit: '', digits: 0,
        scale: () => ({ min: 0, max: 6, step: 1, start: 0 }), read: (p, t) => clockAt(p, t).seen.length, explain: detail },
    given: (p, zh) => zh ? `四个页框顺时针为 A、B、C、D，R = ${maskBits(p.reference)}，D = ${maskBits(p.dirty)}，从 ${pages[p.head]} 开始。现在${p.write ? '写' : '读'} ${clockRequest(p)}。每看一次 R 记一次检查。` :
        `Four frames clockwise A, B, C, D. R = ${maskBits(p.reference)}, D = ${maskBits(p.dirty)}. Hand at ${pages[p.head]}. ${p.write ? 'Write' : 'Read'} ${clockRequest(p)}. Count each R inspection.`,
    hint: ['点下方初始位或页名改条件，再播放。点检查顺序中的页，回到检查它的那一步。', 'Tap a starting bit or page name and replay. Tap a page in the check history to revisit its inspection.'],
    note: detail, feedback: detail,
    assume: ['基本 CLOCK，页框全满，只访问一次。R 是访问位，D 是脏位。读写均置 R，写还置 D。扫描时只看 R，首个 R 为 0 的页被换出。脏页同步写回。调入后指针前进一格，重试原访问。一步是一个事件。',
        'Basic CLOCK, four full frames, one request. Access sets reference bit R. Writing also sets dirty bit D. Replace the first R = 0 page, writing it back if dirty. Advance the hand after loading and retry. Event steps, not time.'],
    source: 'OSTEP Ch. 22 · Approximating LRU and Considering Dirty Pages · https://pages.cs.wisc.edu/~remzi/OSTEP/vm-beyondphys-policy.pdf',
});
//# sourceMappingURL=sysarch-clock.js.map