/** 数据结构和算法的素材。每一步由程序真的跑一遍得来，换一组数，过程跟着换。 */
import { num, p } from './kit-parts.js';
import { material } from './kit-types.js';
const upTo = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
/** 一步一行格子，第几步就只露第几行。 */
const film = (frames, top = 0.7) => [
    p('space', 'sheet', { x: [-0.8, (frames[0]?.row.length ?? 1) - 0.2], y: [-1.35, top] }),
    ...frames.flatMap(({ row, hot, done = [], say }, k) => [
        ...row.map((v, i) => p('box', `c${k}_${i}`, { x: i, y: 0, w: 1, h: 1, square: true, text: String(v), tone: hot.includes(i) ? 'hot' : done.includes(i) ? 'green' : 'blue', fill: hot.includes(i) || done.includes(i), show: k, hide: k + 1 })),
        p('text', `say${k}`, { x: (row.length - 1) / 2, y: -1.05, text: say, tone: 'ink', show: k, hide: k + 1 }),
    ]),
];
export function sorting(data, how, z) {
    const a = [...data], n = a.length, out = [{ row: [...a], hot: [], say: z('开始', 'start') }];
    const push = (hot, done, say) => { out.push({ row: [...a], hot, done: done.filter((i) => !hot.includes(i)), say }); };
    if (how === 'insertion') {
        for (let i = 1; i < n; i += 1) {
            const v = a[i];
            let j = i;
            while (j > 0 && a[j - 1] > v) {
                a[j] = a[j - 1];
                j -= 1;
            }
            a[j] = v;
            push([j], upTo(0, i + 1), j === i ? z(`${v} 不用动`, `${v} stays`) : z(`${v} 往左插，越过 ${i - j} 个`, `${v} moves left past ${i - j}`));
        }
    }
    else if (how === 'selection') {
        for (let i = 0; i < n - 1; i += 1) {
            let m = i;
            for (let j = i + 1; j < n; j += 1)
                if (a[j] < a[m])
                    m = j;
            const [here, least] = [a[i], a[m]];
            a[i] = least;
            a[m] = here;
            push(m === i ? [i] : [i, m], upTo(0, i + 1), m === i ? z(`剩下的里 ${least} 最小，已经在位`, `${least} is the smallest left, in place`) : z(`剩下的里 ${least} 最小，换到前面`, `${least} is the smallest left: swap`));
        }
    }
    else {
        for (let i = 0; i < n - 1; i += 1) {
            let moved = 0;
            for (let j = 0; j < n - 1 - i; j += 1) {
                const [left, right] = [a[j], a[j + 1]];
                if (left > right) {
                    a[j] = right;
                    a[j + 1] = left;
                    moved += 1;
                }
            }
            push([n - 1 - i], upTo(n - 1 - i, n), z(`第 ${i + 1} 趟换了 ${moved} 次，${a[n - 1 - i]} 到位`, `pass ${i + 1}: ${moved} swaps, ${a[n - 1 - i]} in place`));
            if (!moved)
                break;
        }
    }
    return out;
}
export function meeting(data, target) {
    const out = [];
    let [l, r] = [0, data.length - 1];
    while (l < r) {
        out.push({ l, r });
        const sum = data[l] + data[r];
        if (sum === target)
            break;
        if (sum < target)
            l += 1;
        else
            r -= 1;
    }
    return out;
}
export function windows(data, how, k) {
    const out = [];
    let [sum, l, best] = [0, 0, how === 'fixed' ? -Infinity : 0];
    data.forEach((v, r) => {
        sum += v;
        while (l <= r && (how === 'fixed' ? r - l + 1 > k : sum > k)) {
            sum -= data[l];
            l += 1;
        }
        if (how === 'fixed' && r - l + 1 < k)
            return;
        best = Math.max(best, how === 'fixed' ? sum : r - l + 1);
        out.push({ l, r, sum, best });
    });
    return out;
}
const LIST = (is, most = 12) => ({ value: [5, 2, 4, 6, 1, 3], most, is });
export const CODE = [
    material({
        name: 'sort-steps', title: ['一趟一趟排序', 'Sorting pass by pass'], course: 'data structures',
        cue: /插入排序|选择排序|冒泡排序|直接插入|简单选择|insertion sort|selection sort|bubble sort/i,
        shows: 'the row of numbers after every pass, with the number that just moved and the part that is already in order',
        inputs: { data: LIST('the numbers', 10), how: { value: 'insertion', pick: ['insertion', 'selection', 'bubble'], is: 'method' } },
        end: ({ data, how }) => sorting(data, how, (cn) => cn).length - 1,
        parts: ({ data, how }, z) => film(sorting(data, how, z)),
    }),
    material({
        name: 'two-pointers', title: ['左右两个指针', 'Two pointers'], course: 'data structures',
        cue: /双指针|左右指针|对撞指针|两数之和|two pointers|two sum|2sum/i,
        shows: 'a sorted row with a pointer at each end. The sum decides which pointer moves',
        inputs: { data: { value: [1, 3, 4, 6, 8, 11], most: 12, is: 'sorted numbers' }, target: num(10, -1000, 1000, ['要凑的和', 'target sum'], { step: 1 }) },
        check: ({ data }) => (data.length < 2 || data.some((v, i) => i > 0 && v < data[i - 1]) ? 'the numbers have to be sorted from small to large, at least two' : undefined),
        end: ({ data, target }) => meeting(data, target).length - 1,
        parts: ({ data, target }, z) => {
            const all = meeting(data, target);
            return [
                ...film(all.map(({ l, r }) => {
                    const sum = data[l] + data[r];
                    return { row: data, hot: [l, r], say: `${data[l]} + ${data[r]} = ${sum}` + (sum === target ? z('，找到了', ', found') : sum < target ? z('，小了，左边右移', ', too small: move the left one') : z('，大了，右边左移', ', too large: move the right one')) };
                }), 1.6),
                ...all.flatMap(({ l, r }, k) => [
                    p('arrow', `l${k}`, { x: l, y: 1.2, x2: l, y2: 0.6, tone: 'green', show: k, hide: k + 1 }), p('text', `L${k}`, { x: l, y: 1.2, text: z('左', 'L'), side: 'above', tone: 'green', show: k, hide: k + 1 }),
                    p('arrow', `r${k}`, { x: r, y: 1.2, x2: r, y2: 0.6, tone: 'violet', show: k, hide: k + 1 }), p('text', `R${k}`, { x: r, y: 1.2, text: z('右', 'R'), side: 'above', tone: 'violet', show: k, hide: k + 1 }),
                ]),
            ];
        },
    }),
    material({
        name: 'sliding-window', title: ['滑动窗口', 'Sliding window'], course: 'data structures',
        cue: /滑动窗口(?!协议)|连续子数组|最长(?:连续)?子(?:串|数组)|sliding window(?! protocol)|subarray/i,
        shows: 'a window moving along the row: one number comes in on the right, others leave on the left, and the best result so far',
        inputs: { data: LIST('the numbers', 14), how: { value: 'fixed', pick: ['fixed', 'longest'], is: 'fixed: largest sum of k in a row; longest: longest run with sum at most k' }, k: num(3, 1, 1000, ['k', 'k'], { step: 1 }) },
        check: ({ data, how, k }) => (how === 'fixed' && k > data.length ? 'k is longer than the row' : how === 'longest' && data.some((v) => v < 0) ? 'this only works when no number is negative' : undefined),
        end: ({ data, how, k }) => windows(data, how, k).length - 1,
        parts: ({ data, how, k }, z) => {
            const all = windows(data, how, k);
            return [
                ...all.flatMap(({ l, r }, i) => (l > r ? [] : [p('box', `win${i}`, { x: (l + r) / 2, y: 0, w: r - l + 1.16, h: 1.3, tone: 'hot', show: i, hide: i + 1 })])),
                ...film(all.map(({ l, r, sum, best }) => ({ row: data, hot: upTo(l, r + 1), say: z(`窗口里的和 ${sum}，`, `sum ${sum}, `) + (how === 'fixed' ? z(`目前最大 {${best}}`, `largest so far {${best}}`) : z(`目前最长 {${best}}`, `longest so far {${best}}`)) }))),
                p('read', 'best', { is: all.at(-1).best, text: how === 'fixed' ? z('最大的和', 'largest sum') : z('最长几个', 'longest run'), show: all.length - 1, ask: true }),
            ];
        },
    }),
    material({
        name: 'array-shift', title: ['数组中间插入和删除', 'Insert or delete in an array'], course: 'data structures',
        cue: /顺序表|数组(?:的)?(?:插入|删除)|插入.{0,6}(?:后移|挪)|array (?:insert|delet)|shift(?:ing)? elements/i,
        shows: 'what has to move when one number is put into or taken out of the middle of an array, one move per step',
        inputs: { data: LIST('the numbers', 10), how: { value: 'insert', pick: ['insert', 'delete'] }, index: num(2, 0, 10, ['下标', 'index'], { step: 1 }), item: num(9, -999, 999, ['放进去的数', 'new number'], { step: 1, opt: true }) },
        check: ({ data, how, index }) => (index > data.length - (how === 'insert' ? 0 : 1) ? 'the index lies outside the array' : undefined),
        end: ({ data, how, index }) => data.length - index + (how === 'insert' ? 1 : 0),
        parts: ({ data, how, index, item }, z) => {
            const row = how === 'insert' ? [...data, ''] : [...data], frames = [];
            const push = (hot, say) => { frames.push({ row: [...row], hot, say }); };
            if (how === 'insert') {
                push([], z(`要在下标 ${index} 放进 ${item}`, `put ${item} at index ${index}`));
                for (let i = data.length; i > index; i -= 1) {
                    row[i] = row[i - 1];
                    row[i - 1] = '';
                    push([i], z(`${row[i]} 往后挪一格`, `${row[i]} moves one back`));
                }
                row[index] = item;
                push([index], z(`空出来了，放进 ${item}，一共挪了 ${data.length - index} 个`, `now ${item} fits. ${data.length - index} moved`));
            }
            else {
                row[index] = '';
                push([index], z(`拿走 ${data[index]}，留下一个空`, `${data[index]} is gone and leaves a gap`));
                for (let i = index + 1; i < data.length; i += 1) {
                    row[i - 1] = row[i];
                    row[i] = '';
                    push([i - 1], z(`${row[i - 1]} 往前挪一格`, `${row[i - 1]} moves one forward`));
                }
                push([], z(`一共挪了 ${data.length - 1 - index} 个`, `${data.length - 1 - index} moved in all`));
            }
            return film(frames);
        },
    }),
    material({
        name: 'prefix-sum', title: ['前缀和', 'Prefix sums'], course: 'data structures',
        cue: /前缀和|区间和|prefix sum|range sum/i,
        shows: 'the row and its running totals underneath: the sum of a stretch is one total minus another',
        inputs: { data: LIST('the numbers', 10), from: num(1, 0, 9, ['从下标', 'from index'], { step: 1 }), to: num(3, 0, 9, ['到下标', 'to index'], { step: 1 }) },
        check: ({ data, from, to }) => (from > to || to >= data.length ? 'from and to have to be indexes of the row, from first' : undefined),
        parts: ({ data, from, to }, z) => {
            const sums = data.reduce((all, v) => [...all, all.at(-1) + v], [0]), sum = sums[to + 1] - sums[from];
            return [
                p('cells', 'row', { x: 1, y: 1.6, values: data, hot: upTo(from, to + 1) }), p('cells', 'sums', { x: 0, y: 0, values: sums, hot: [from, to + 1], index: true }),
                p('text', 'top', { x: data.length / 2, y: 2.45, text: z('原来的数', 'the numbers'), tone: 'muted' }),
                p('text', 'work', { x: data.length / 2, y: -1.95, text: `${sums[to + 1]} − ${sums[from]} = {${sum}}`, tone: 'hot', secret: true, big: true }),
                p('read', 'sum', { is: sum, text: z(`下标 ${from} 到 ${to} 的和`, `sum of ${from} to ${to}`), ask: true }),
            ];
        },
    }),
];
//# sourceMappingURL=kit-code.js.map