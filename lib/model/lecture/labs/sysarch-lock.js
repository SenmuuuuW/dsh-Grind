import { ctl, fmt, lab, pick, stop } from './lab-kit.js';
// 一格代表 [i,i+1) ms。到达、耗时均为整数。先释放上格用完的锁，再接受请求、选 CPU。
// H 一到就请求 L 手中的同一把锁。M 从不碰锁。就绪队列只取有效优先级最高者。
export function lockPlan(p) {
    const high = p.high, middle = p.middle, left = { L: p.critical, M: p.work, H: 2 };
    const ticks = [];
    let wait = 0, intrusion = 0;
    for (let i = 0; i <= Math.max(high, middle) + p.critical + p.work + 2; i++) {
        const wants = i >= high && left.H > 0, mReady = i >= middle && left.M > 0;
        const blocked = wants && left.L > 0, inherited = blocked && !!p.inherit;
        const owner = left.L ? 'L' : wants ? 'H' : null;
        const run = owner === 'H' ? 'H' : inherited ? 'L' : mReady ? 'M' : left.L ? 'L' : null;
        ticks.push({ owner, run, blocked, inherited, left: { ...left }, wait, intrusion });
        if (!left.H && !left.M && !left.L)
            break;
        if (run)
            left[run]--;
        if (blocked)
            wait++;
        if (blocked && run === 'M')
            intrusion++;
    }
    const take = ticks.findIndex(a => a.owner === 'H');
    const release = ticks.findIndex(a => a.owner !== 'L');
    return { ticks, high, middle, release, take, wait, intrusion, end: ticks.length - 1 };
}
export function lockAt(p, t) {
    const a = lockPlan(p), time = Math.max(0, Math.min(a.end, t)), i = Math.floor(time), d = time - i, s = a.ticks[i];
    const waited = s.wait + (s.blocked ? d : 0), extra = s.intrusion + (s.blocked && s.run === 'M' ? d : 0);
    const remaining = (job) => s.left[job] - (s.run === job ? d : 0);
    const { run, owner, blocked, inherited, left } = s;
    return { ...a, run, owner, blocked, inherited, left, time, i, waited, extra, remaining };
}
const explanation = (p, t, zh) => {
    const a = lockAt(p, t);
    if (a.time >= a.take) {
        if (!a.waited)
            return zh ? 'H 请求时 L 已释放锁，H 可以立刻运行。' : 'L has released the lock by the time H requests it. H can run immediately.';
        return zh ? `H 等了 ${a.waited} ms。等待期间 L 用 ${a.waited - a.extra} ms 做完临界区，M 占了 ${a.extra} ms。` :
            `H waited ${a.waited} ms. During that wait L ran for ${a.waited - a.extra} ms to finish, and M used ${a.extra} ms.`;
    }
    if (a.inherited)
        return zh ? 'H 正等这把锁。L 暂用 H 的优先级运行，M 即使就绪也得等。' : 'H is blocked. L runs at H’s priority until release, ahead of a ready M.';
    if (a.blocked && a.run === 'M')
        return zh ? 'M 不用锁也能拖住 H。M 占用 CPU 时，持锁的 L 不能前进。' :
            'M never needs the lock. Its CPU time keeps the owner L from releasing it, prolonging H’s wait.';
    if (a.blocked)
        return zh ? 'H 需要 L 手里的锁。H 暂时退出就绪队列，L 继续做临界区里的工作。' :
            'H needs the lock held by L. H leaves the ready queue, so L continues the critical section.';
    return a.owner === 'L' ? zh ? 'L 持锁。M 只争 CPU，H 到达后才会请求同一把锁。' : 'L holds the lock. M only needs the CPU. H requests the lock on arrival.' :
        zh ? '锁已经空闲。等 H 到达时，它能直接拿锁。' : 'The lock is free. When H arrives, it can take it immediately.';
};
export const priority = lab({
    cue: /优先级(?:反转|逆转|倒置|继承)|优先权(?:反转|继承)|priority (?:inversion|inheritance)|\bPI mutex\b/i,
    title: ['优先级反转与优先级继承', 'Priority inversion and inheritance'],
    why: ['M 不用这把锁，怎么会让优先级更高的 H 多等？', 'How can M delay H without asking for the lock?'],
    controls: [
        pick('inherit', '优先级继承', 'Priority inheritance', [['关闭', 'Off'], ['开启', 'On']]),
        ctl('critical', 'L 临界区耗时', 'L critical section', 1, 10, 5, 1, 'ms', true),
        ctl('high', 'H 到达时刻', 'H arrival', 1, 10, 1, 1, 'ms', true),
        ctl('middle', 'M 到达时刻', 'M arrival', 1, 10, 2, 1, 'ms', true),
        ctl('work', 'M 计算耗时', 'M CPU time', 1, 10, 4, 1, 'ms', true),
    ],
    compare: ['inherit', 0, 1], duration: p => lockPlan(p).end, speed: 1.2,
    fields: [['wait', 'H 累计等锁', 'H lock wait', 'ms', 6], ['cpu', '占用 CPU', 'Running'], ['owner', '持锁者', 'Lock owner'],
        ['rank', 'L 的有效优先级', 'L effective priority'], ['extra', 'H 等待期间 M 用时', 'M during H wait', 'ms', 6],
        ['left', 'L 剩余工作', 'L work left', 'ms', 6], ['time', '时刻', 'Time', 'ms', 6]],
    inline: ['wait', 'cpu', 'owner', 'extra', 'time', 'rank'],
    data: (p, t, zh) => {
        const a = lockAt(p, t);
        return [a.waited, a.run ?? (zh ? '空闲' : 'Idle'), a.owner ?? (zh ? '无' : 'Free'),
            a.left.L ? a.inherited ? 'H' : 'L' : zh ? '已完成' : 'Done', a.extra, a.remaining('L'), a.time];
    },
    frame: (p, t) => fmt(lockAt(p, t).time, 4) + ' ms',
    marks: p => {
        const a = lockPlan(p);
        return [stop('start', 'L 持锁', 'L locks', 0), stop('request', 'H 请求', 'H requests', a.high),
            stop('middle', 'M 到达', 'M arrives', a.middle), stop('take', 'H 获锁', 'H locks', a.take),
            ...(a.take + 2 < a.end ? [stop('done', 'H 完成', 'H finishes', a.take + 2)] : []), stop('end', '全部完成', 'Finish', a.end)].sort((u, v) => u.t - v.t);
    },
    forecast: { direct: true, at: 'take', label: 'H 等锁的总时长', en: 'Total lock wait for H', unit: 'ms', digits: 0,
        scale: () => ({ min: 0, max: 20, step: 1, start: 0 }), read: (p, t) => lockAt(p, t).waited, explain: explanation },
    given: (p, zh) => zh ? `单核 H > M > L，继承${p.inherit ? '开' : '关'}。L 从 0 持锁工作 ${p.critical} ms。H 在 ${p.high} ms 到达并请求锁，M 在 ${p.middle} ms 到达，只用 CPU ${p.work} ms。` :
        `One CPU, H > M > L. Inheritance ${p.inherit ? 'on' : 'off'}. L locks at 0 for ${p.critical} ms of work. H requests it at ${p.high} ms. M arrives at ${p.middle} ms for ${p.work} ms of CPU only.`,
    hint: ['点锁切换继承。拖 H 或 M 的圆点改到达时刻，斜纹表示 H 等锁。', 'Tap the lock to toggle inheritance. Drag the H and M arrival dots. Hatching shows H waiting for the lock.'],
    note: explanation, feedback: explanation,
    assume: ['单核、固定优先级抢占，H 高于 M 高于 L。L 持锁执行完即退出。H 到达就请求锁，获锁后执行 2 ms。M 不用锁。同刻先释放再请求，忽略切换开销。高优先级只在阻塞期间借给持锁者。',
        'One preemptive CPU, H above M above L. L holds the mutex for its whole job. H requests on arrival and works for 2 ms once granted. M needs no lock. Release before requests, no overhead. Inheritance lasts only while H blocks.'],
    source: 'Linux kernel documentation · RT-mutex implementation design · Unbounded Priority Inversion and Priority Inheritance · https://docs.kernel.org/locking/rt-mutex-design.html',
});
//# sourceMappingURL=sysarch-lock.js.map