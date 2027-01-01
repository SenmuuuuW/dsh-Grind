import { ctl, lab, pick, stop } from './lab-kit.js';
// 固定三条指令，拍号从 1 开始。x0 恒为零，数据寄存器复位为零。
// I3 的操作数在进入 EX 时选择。先确定最近的写者，再判该写者是否就绪。
export function bypassPlan(p) {
    const destination = p.dest ? 4 : 1, load = !!p.load, forward = !!p.forward;
    const writers = [
        { rd: 1, n: p.first, load: false, ex: 3 },
        { rd: destination, n: p.second, load, ex: 4 },
    ];
    const recent = writers.findLast(a => a.rd === 1);
    const earliest = recent.ex + (forward ? recent.load ? 2 : 1 : 3);
    const ex = Math.max(5, earliest);
    const code = [`addi x1,x0,${p.first}`, load ? `lw x${destination},0(x0)` : `addi x${destination},x0,${p.second}`, `addi x2,x1,${p.imm}`];
    return { writers, recent, ex, end: ex + 2, load, forward, destination, code };
}
export function bypassAt(p, t) {
    const a = bypassPlan(p), cycle = Math.max(0, Math.min(a.end, Math.floor(t)));
    const { writers, ex, forward } = a;
    const rf = (k) => writers.findLast(v => v.rd === 1 && v.ex + 2 <= k)?.n ?? 0;
    // EX 结束后保留当拍的快照，避免拿写回后的寄存器值覆盖当时的 ID/EX。
    const probe = Math.min(cycle, ex);
    const mem = writers.find(v => v.ex + 1 === probe), wb = writers.find(v => v.ex + 2 === probe);
    const latch = cycle >= ex ? rf(ex - 1) : undefined;
    const selected = cycle < ex ? null : forward && mem?.rd === 1 && !mem.load ? 'EX/MEM' : forward && wb?.rd === 1 ? 'MEM/WB' : 'ID/EX';
    const operand = selected === 'EX/MEM' ? mem?.n : selected === 'MEM/WB' ? wb?.n : latch;
    const sum = operand === undefined ? undefined : operand + p.imm;
    const stalls = Math.max(0, Math.min(cycle + 1, ex) - 5);
    const x1 = rf(cycle), x2 = cycle >= a.end ? sum : 0;
    return { ...a, cycle, probe, mem, wb, latch, selected, operand, sum, stalls, x1, x2,
        bubble: cycle >= 5 && cycle < ex, hold: cycle >= 4 && cycle < ex - 1 };
}
export function bypassStage(row, k, ex) {
    if (k < row + 1)
        return '';
    if (row === 2 && k > 4 && k < ex)
        return 'ID';
    const start = row === 2 ? ex : row + 3;
    return k < start ? k === row + 1 ? 'IF' : 'ID' : ['EX', 'M', 'W'][k - start] ?? '';
}
const note = (p, t, zh) => {
    const a = bypassAt(p, t);
    if (a.selected) {
        const why = !a.forward ? zh ? '等最近的写者先写回，再从寄存器读。' : 'Wait for the latest writer, then read the register.' :
            a.destination !== 1 ? zh ? '第二条写的是 x4，只有更早的第一条匹配。' : 'The second writes x4. Only the first matches.' :
                a.load ? zh ? '等访存结束，下一拍从 MEM/WB 取到数据。' : 'Memory has returned the data. The next cycle can use MEM/WB.' :
                    zh ? '两条旁路都指向 x1，第二条指令更新，优先选它。' : 'Both paths match x1. The second instruction is the newer writer.';
        return why + (zh ? ` 第 ${a.ex} 拍取 ${a.operand}，加上 ${p.imm} 得 ${a.sum}。` : ` In cycle ${a.ex}, adding ${p.imm} to ${a.operand} gives ${a.sum}.`);
    }
    if (a.cycle >= 4 && a.ex > 5)
        return !a.forward ?
            (zh ? '旁路关闭。等写 x1 的最后一条指令到 WB，ID 同拍晚些时候才能读到它。' : 'Bypass is off. ID reads after the last write to x1 in the same WB cycle.') :
            (zh ? '第 5 拍开始时只有地址，数据到拍末才就绪。即使看见第一条的旧结果，也不能用。' : 'Cycle 5 begins with an address. Data arrive at its end. An older match must not slip through.');
    return zh ? '第三条指令的加法器要读 x1。先沿指令顺序找最后一次写 x1 的位置。' :
        'The third instruction adds to x1. Find the last instruction that writes x1 in program order.';
};
export const bypass = lab({
    cue: /流水线.{0,18}(?:转发|旁路)|旁路(?:选择|优先级|转发|冲突)|转发优先级|双重数据冒险|EX\s*\/\s*MEM.{0,35}MEM\s*\/\s*WB|(?:pipeline|data).{0,15}(?:bypass|forwarding)|forwarding (?:priority|mux)|double data hazard/i,
    title: ['流水线旁路选择与停顿', 'Pipeline bypass and forwarding priority'],
    why: ['两个地方都说自己有 x1，该接哪一根线？', 'Two paths both offer x1. Which wire should feed the adder?'],
    controls: [
        pick('load', '第二条指令', 'Second instruction', [['立即数加法', 'ADDI'], ['从内存读', 'LW']]),
        pick('dest', '第二条写到', 'Second destination', [['x1', 'x1'], ['x4', 'x4']]),
        pick('forward', '数据旁路', 'Forwarding', [['关闭', 'Off'], ['开启', 'On']], 1),
        ctl('first', '第一条写入值', 'First value', -10, 25, 7, 1, '', true),
        ctl('second', '第二条写入值', 'Second value', -10, 25, 12, 1, '', true),
        ctl('imm', '最后的加数', 'Final addend', -9, 9, 3, 1, '', true),
    ],
    duration: p => bypassPlan(p).end, compare: ['load', 0, 1], speed: .9,
    fields: [['result', '寄存器 x2', 'Register x2', '', 0], ['operand', '选中的操作数', 'Selected operand', '', 0],
        ['source', '选中通路', 'Selected source'], ['stalls', '已插入气泡', 'Bubbles so far', '', 0], ['x1', '寄存器 x1', 'Register x1', '', 0],
        ['sum', '第三条加法结果', 'Third sum', '', 0], ['cycle', '所处拍号', 'Cycle', '', 0]],
    inline: ['result', 'operand', 'source', 'stalls', 'x1', 'sum', 'cycle'],
    data: (p, t) => { const a = bypassAt(p, t); return [a.x2, a.operand ?? '—', a.selected ?? '—', a.stalls, a.x1, a.sum ?? '—', a.cycle]; },
    marks: (p, end) => {
        const { ex } = bypassPlan(p);
        return [stop('id', '检查 x1', 'Check x1', 4), ...(ex > 5 ? [stop('bubble', '执行级空一拍', 'EX bubble', 5)] : []),
            stop('select', '选择输入', 'Select input', ex), stop('end', '写回 x2', 'Write x2', end)];
    },
    frame: (p, t, zh) => (zh ? '拍号 ' : 'Cycle ') + bypassAt(p, t).cycle,
    forecast: { direct: true, at: 'end', label: '最终写入 x2 的值', en: 'Value written to x2', unit: '', digits: 0,
        scale: () => ({ min: -20, max: 40, start: 0, step: 1 }), read: (p, t) => bypassAt(p, t).x2, explain: note },
    given: (p, zh) => {
        const a = bypassPlan(p);
        return zh ? `顺序五级，旁路${a.forward ? '开' : '关'}。初值全 0。${a.load ? '内存地址 0 处存 ' + p.second + '。' : ''}第一行先执行。` :
            `In order, five stages. Bypass ${a.forward ? 'on' : 'off'}. Registers start at 0. ${a.load ? 'Memory[0] = ' + p.second + '. ' : ''}Top row first.`;
    },
    hint: ['点第二条切换加法和读内存。拖拍号，盯住第三条的加法器。', 'Tap row two to switch ADDI and LW. Scrub the cycles and watch the last adder.'],
    note, feedback: note,
    assume: ['固定三条 RISC-V 指令。顺序单发射，IF、ID、EX、M、W 各一拍。寄存器同拍先写后读，旁路送入 EX。访存结束才有加载数据。初始寄存器全 0，无缓存缺失。',
        'Three fixed RISC-V instructions. In order, single issue. IF, ID, EX, M and W take one cycle each. Write before read, bypass into EX. Load data ready after M. Registers start at zero. No cache misses.'],
    source: 'Berkeley CS 61C · Data Hazards 4–5 · https://notes.cs61c.org/content/pipeline-hazards/data-hazards/ · Cornell CS 3410 · On Data Hazard Detection',
});
//# sourceMappingURL=sysarch-bypass.js.map