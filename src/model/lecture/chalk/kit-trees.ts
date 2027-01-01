/** 树：左右孩子站对边。横着按从左到右的次序排，竖着按层排，所以小的总在左、大的总在右，谁是谁的哪个孩子一眼看得出。 */
import { num, p } from './kit-parts.js'
import { material, type Material, type Say } from './kit-types.js'
import type { Part } from './types.js'

interface Node { readonly id: string; readonly name: string; readonly left?: Node | undefined; readonly right?: Node | undefined }
interface Spot { readonly x: number; readonly y: number; readonly up: string | undefined; readonly node: Node }
const spots = (root: Node | undefined): Map<string, Spot> => {
  const out = new Map<string, Spot>()
  let x = 0
  const walk = (node: Node | undefined, depth: number, up: string | undefined): void => { if (!node) return; walk(node.left, depth + 1, node.id); out.set(node.id, { x, y: -depth * 1.25, up, node }); x += 1; walk(node.right, depth + 1, node.id) }
  walk(root, 0, undefined)
  return out
}
const tall = (node: Node | undefined): number => (node ? 1 + Math.max(tall(node.left), tall(node.right)) : 0)
const SIDE = 0.84
/** 一棵树画成什么样。`tone` 说每个结点什么颜色，不说就是普通的。 */
const drawn = (root: Node | undefined, tag: string, tone: (id: string) => string | undefined, when: Record<string, number>, shift = 0): Part[] => {
  const at = spots(root)
  return [...at].flatMap(([id, { x, y, up, node }]) => { const colour = tone(id); return [
    p('box', `n${tag}_${id}`, { x: x + shift, y, w: SIDE, h: SIDE, text: node.name, tone: colour ?? 'blue', fill: colour !== undefined, ...when }),
    ...(up === undefined ? [] : [p('line', `e${tag}_${id}`, { from: `n${tag}_${up}`, to: `n${tag}_${id}`, tone: 'ink', ...when })]),
  ] })
}
const say = (k: number, x: number, y: number, text: string, last: boolean): Part => p('text', `say${k}`, { x, y, text, tone: 'ink', show: k, ...(last ? {} : { hide: k + 1 }) })

interface Shot { readonly root: Node | undefined; readonly hot: readonly string[]; readonly bad: string | undefined; readonly say: (z: Say) => string }
const named = (key: number): Node => ({ id: String(key), name: String(key) })
const turnRight = (top: Node): Node => ({ ...top.left!, right: { ...top, left: top.left!.right } })
const turnLeft = (top: Node): Node => ({ ...top.right!, left: { ...top, right: top.right!.left } })
/** 一个个插进去。平衡树插完要是歪了，转一次就多一张。 */
export function treeRun(keys: readonly number[], how: string): Shot[] {
  const out: Shot[] = [{ root: undefined, hot: [], bad: undefined, say: (z) => z('从一棵空树开始', 'an empty tree') }]
  let root: Node | undefined
  const put = (node: Node | undefined, key: number): Node => (!node ? named(key) : key < Number(node.id) ? { ...node, left: put(node.left, key) } : { ...node, right: put(node.right, key) })
  const swap = (node: Node, id: string, next: (one: Node) => Node): Node => (node.id === id ? next(node) : Number(id) < Number(node.id) ? { ...node, left: swap(node.left!, id, next) } : { ...node, right: swap(node.right!, id, next) })
  for (const key of keys) {
    const path: Node[] = []
    for (let one = root; one; one = key < Number(one.id) ? one.left : one.right) path.push(one)
    root = put(root, key)
    const up = path.at(-1), id = String(key), side = up && key < Number(up.id) ? 'left' : 'right'
    const find = (want: string): Node => { let one = root!; while (one.id !== want) one = Number(want) < Number(one.id) ? one.left! : one.right!; return one }
    const top = how === 'avl' ? [...path].reverse().map((one) => find(one.id)).find((one) => Math.abs(tall(one.left) - tall(one.right)) > 1) : undefined
    const lean = top ? tall(top.left) - tall(top.right) : 0
    out.push({ root, hot: [id], bad: top?.id, say: (z) => (!up ? z(`${key} 是第一个，当根`, `${key} comes first: the root`) : z(`${key} 挂在 ${up.id} 的${side === 'left' ? '左' : '右'}边`, `${key} goes to the ${side} of ${up.id}`) + (top ? z(`，${top.id} 两边差 ${Math.abs(lean)} 层，歪了`, `; ${top.id} is out of balance by ${Math.abs(lean)}`) : '')) })
    if (!top) continue
    const child = lean > 0 ? top.left! : top.right!, bent = (key < Number(child.id)) !== lean > 0
    if (bent) { root = swap(root, top.id, (one) => (lean > 0 ? { ...one, left: turnLeft(one.left!) } : { ...one, right: turnRight(one.right!) })); out.push({ root, hot: [child.id, id], bad: top.id, say: (z) => z(`先把 ${child.id} 往${lean > 0 ? '左' : '右'}转，拐弯拉直`, `first turn ${child.id} to the ${lean > 0 ? 'left' : 'right'} to straighten the bend`) }) }
    root = swap(root, top.id, lean > 0 ? turnRight : turnLeft)
    out.push({ root, hot: [], bad: undefined, say: (z) => z(`${top.id} 往${lean > 0 ? '右' : '左'}转下来，又平衡了`, `${top.id} turns to the ${lean > 0 ? 'right' : 'left'}: balanced again`) })
  }
  return out
}

/** 一层层从左到右写的树，空位写 -。 */
export function treeOf(level: readonly string[]): Node | undefined {
  const real = (i: number): boolean => i < level.length && !/^(?:-|−|null|#|空)?$/i.test(level[i]!.trim())
  const make = (i: number): Node | undefined => (real(i) ? { id: String(i), name: level[i]!, left: make(i * 2 + 1), right: make(i * 2 + 2) } : undefined)
  return make(0)
}
export function walkRun(root: Node | undefined, how: string): Node[] {
  const out: Node[] = []
  const go = (node: Node | undefined): void => { if (!node) return; if (how === 'pre') out.push(node); go(node.left); if (how === 'in') out.push(node); go(node.right); if (how === 'post') out.push(node) }
  if (how !== 'level') go(root)
  else for (let row: (Node | undefined)[] = [root]; row.length; row = row.flatMap((one) => (one ? [one.left, one.right] : []))) out.push(...row.filter((one): one is Node => one !== undefined))
  return out
}

interface Heap { readonly row: readonly number[]; readonly hot: readonly number[]; readonly say: (z: Say) => string }
/** 堆：一次比较加交换算一步。 */
export function heapRun(data: readonly number[], kind: string, how: string, item: number): Heap[] {
  const a = [...data], above = (x: number, y: number): boolean => (kind === 'max' ? x > y : x < y), out: Heap[] = [{ row: [...a], hot: [], say: (z) => z('数组照层摆成一棵树', 'the array laid out level by level') }]
  const push = (hot: number[], line: (z: Say) => string): void => { out.push({ row: [...a], hot, say: line }) }
  const word = (z: Say): string => (kind === 'max' ? z('大', 'larger') : z('小', 'smaller'))
  const sink = (from: number): void => {
    for (let i = from; ;) {
      const best = [i * 2 + 1, i * 2 + 2].filter((j) => j < a.length).reduce((x, j) => (above(a[j]!, a[x]!) ? j : x), i)
      if (best === i) return
      const [up, down] = [a[best]!, a[i]!]
      a[i] = up; a[best] = down
      push([i, best], (z) => z(`${up} 比 ${down} ${word(z)}，换上去`, `${up} is ${word(z)} than ${down}: swap`)); i = best
    }
  }
  if (how === 'build') for (let i = Math.floor(a.length / 2) - 1; i >= 0; i -= 1) sink(i)
  else if (how === 'pop') { const top = a[0]!, last = a.pop()!; if (a.length) a[0] = last; push([0], (z) => z(`${top} 取走，最后的 ${last} 补到顶上`, `${top} leaves, ${last} from the end takes its place`)); sink(0) }
  else {
    a.push(item); push([a.length - 1], (z) => z(`${item} 先放在最后`, `${item} goes to the end`))
    for (let i = a.length - 1; i > 0;) { const up = Math.floor((i - 1) / 2), [mine, over] = [a[i]!, a[up]!]; if (!above(mine, over)) break; a[up] = mine; a[i] = over; push([up, i], (z) => z(`${mine} 比 ${over} ${word(z)}，往上换`, `${mine} is ${word(z)} than ${over}: swap up`)); i = up }
  }
  return out
}
const isHeap = (data: readonly number[], kind: string): boolean => data.every((v, i) => i === 0 || (kind === 'max' ? v <= data[Math.floor((i - 1) / 2)]! : v >= data[Math.floor((i - 1) / 2)]!))

interface Merge extends Node { readonly weight: number; readonly step: number; readonly left?: Merge | undefined; readonly right?: Merge | undefined }
/** 每次合上最轻的两堆。一样重的，先来的先合。 */
export function huffmanRun(names: readonly string[], weights: readonly number[]): Merge {
  let pile: Merge[] = names.map((name, i) => ({ id: `l${i}`, name, weight: weights[i]!, step: 0 }))
  for (let step = 1; pile.length > 1; step += 1) {
    const [a, b] = [...pile].map((one, i) => ({ one, i })).sort((x, y) => x.one.weight - y.one.weight || x.i - y.i).map(({ one }) => one) as [Merge, Merge]
    const weight = Number((a.weight + b.weight).toPrecision(10))
    pile = [...pile.filter((one) => one !== a && one !== b), { id: `m${step}`, name: String(weight), weight, step, left: a, right: b }]
  }
  return pile[0]!
}

export const TREES: readonly Material[] = [
  material<{ keys: number[]; how: string }>({
    name: 'search-tree', title: ['二叉查找树和平衡树', 'Search tree and balanced tree'], course: 'data structures',
    cue: /二叉(?:搜索|查找|排序)树|平衡二叉树|\bAVL\b|\bBST\b|(?:左|右)旋|平衡因子|binary search tree|balanced (?:binary )?tree|(?:left|right) rotation|balance factor/i,
    shows: 'a search tree growing key by key, smaller to the left, larger to the right. Every key takes one step; in an AVL tree every rotation takes one more, and the node out of balance is marked',
    inputs: { keys: { value: [30, 20, 10, 25, 28], most: 12, is: 'keys in the order they go in' }, how: { value: 'avl', pick: ['bst', 'avl'] } },
    end: ({ keys, how }) => treeRun(keys, how).length - 1,
    check: ({ keys }) => (new Set(keys).size < keys.length ? 'the same key is given twice' : undefined),
    parts: ({ keys, how }, z) => {
      const all = treeRun(keys, how), wide = keys.length, deep = Math.max(...all.map(({ root }) => tall(root)))
      return [
        p('space', 'sheet', { x: [-0.8, Math.max(4, wide) - 0.2], y: [-deep * 1.25 - 0.1, 0.8] }),
        ...all.flatMap(({ root, hot, bad, say: text }, k) => { const last = k === all.length - 1, size = spots(root).size, shift = (Math.max(4, wide) - 1) / 2 - (size - 1) / 2, when = { show: k, ...(last ? {} : { hide: k + 1 }) }; return [
          ...drawn(root, String(k), (id) => (id === bad ? 'violet' : hot.includes(id) ? 'hot' : undefined), when, shift),
          say(k, (Math.max(4, wide) - 1) / 2, -deep * 1.25 + 0.25, text(z), last),
        ] }),
        p('read', 'height', { is: tall(all.at(-1)!.root), text: z('树高几层', 'levels'), show: all.length - 1, ask: true }),
      ]
    },
  }),
  material<{ level: string[]; walk: string }>({
    name: 'binary-tree', title: ['二叉树和它的遍历', 'A binary tree and its traversals'], course: 'data structures',
    cue: /二叉树|(?:先|前|中|后)序(?:遍历)?|层序|左(?:孩子|子树)|右(?:孩子|子树)|表达式树|binary tree|(?:pre|in|post)[- ]?order|level[- ]order|left child|right child|expression tree/i,
    shows: 'any binary tree with every child on its own side, and one traversal, a node per step, with the order written out below',
    inputs: { level: { value: ['A', 'B', 'C', 'D', 'E', '-', 'F'], most: 31, is: 'the nodes level by level, left to right, - for an empty place' }, walk: { value: 'in', pick: ['none', 'pre', 'in', 'post', 'level'] } },
    end: ({ level, walk }) => (walk === 'none' ? 0 : walkRun(treeOf(level), walk).length),
    check: ({ level }) => { const tree = treeOf(level), count = spots(tree).size, given = level.filter((one) => !/^(?:-|−|null|#|空)?$/i.test(one.trim())).length; return !tree ? 'the first entry is the root' : count < given ? 'a node hangs under an empty place; write - for every empty place of a level, also below an empty one' : count > 13 ? 'more than 13 nodes do not fit' : tall(tree) > 5 ? 'more than 5 levels do not fit' : undefined },
    parts: ({ level, walk }, z) => {
      const root = treeOf(level), at = spots(root), order = walk === 'none' ? [] : walkRun(root, walk), when = new Map(order.map(({ id }, i) => [id, i + 1])), deep = tall(root), n = at.size, mid = (Math.max(4, n) - 1) / 2, shift = mid - (n - 1) / 2
      const word = { none: '', pre: z('先序', 'preorder'), in: z('中序', 'inorder'), post: z('后序', 'postorder'), level: z('层序', 'level order') }[walk] ?? ''
      return [
        p('space', 'sheet', { x: [-0.8, Math.max(4, n) - 0.2], y: [-deep * 1.25 - (order.length ? 0.2 : -0.5), 0.8] }),
        ...drawn(root, 't', () => undefined, {}, shift),
        ...[...at].flatMap(([id, { x, y, node }]) => { const s = when.get(id); return s === undefined ? [] : [p('box', `on${id}`, { x: x + shift, y, w: SIDE, h: SIDE, text: node.name, tone: 'hot', fill: true, show: s, hide: s + 1 }), p('box', `done${id}`, { x: x + shift, y, w: SIDE, h: SIDE, text: node.name, tone: 'green', fill: true, show: s + 1 })] }),
        ...order.map((_, i) => say(i + 1, mid, -deep * 1.25 + 0.2, `${word}${z('：', ': ')}${order.slice(0, i + 1).map(({ name }) => name).join(' ')}`, i === order.length - 1)),
      ]
    },
  }),
  material<{ data: number[]; top: string; how: string; item: number }>({
    name: 'heap-steps', title: ['堆：树和数组是一回事', 'A heap as a tree and as an array'], course: 'data structures',
    cue: /(?:大|小)(?:根|顶)堆|堆排序|建堆|优先队列|二叉堆|堆(?:的)?(?:插入|删除|调整)|(?:max|min)[- ]?heap|heap ?sort|heapify|priority queue|binary heap/i,
    shows: 'the same numbers as a tree above and as an array below, one swap per step, while a heap is built, a number goes in, or the top is taken out',
    inputs: { data: { value: [4, 10, 3, 5, 1, 8], most: 12, is: 'the array' }, top: { value: 'max', pick: ['max', 'min'], is: 'what sits at the root' }, how: { value: 'build', pick: ['build', 'insert', 'pop'] }, item: num(9, -9999, 9999, ['放进去的数', 'new number'], { step: 1, opt: true, is: 'for insert' }) },
    end: ({ data, top, how, item }) => heapRun(data, top, how, item).length - 1,
    check: ({ data, top: kind, how }) => (data.length < 2 ? 'a heap needs at least two numbers here' : how !== 'build' && !isHeap(data, kind) ? `the array is not a ${kind} heap yet; build it first` : undefined),
    parts: ({ data, top: kind, how, item }, z) => {
      const all = heapRun(data, kind, how, item), most = Math.max(...all.map(({ row }) => row.length)), tree = (row: readonly number[]): Node | undefined => treeOf(row.map(String)), deep = Math.max(...all.map(({ row }) => tall(tree(row)))), low = -deep * 1.25 - 0.1
      return [
        p('space', 'sheet', { x: [-0.8, Math.max(4, most) - 0.2], y: [low - 1.9, 0.8] }),
        ...all.flatMap(({ row, hot, say: text }, k) => { const last = k === all.length - 1, when = { show: k, ...(last ? {} : { hide: k + 1 }) }, shift = (most - row.length) / 2; return [
          ...drawn(tree(row), String(k), (id) => (hot.includes(Number(id)) ? 'hot' : undefined), when, shift),
          ...row.flatMap((v, i) => [p('box', `a${k}_${i}`, { x: i, y: low - 0.1, w: 1, h: 0.8, square: true, text: String(v), tone: hot.includes(i) ? 'hot' : 'blue', fill: hot.includes(i), ...when })]),
          say(k, (most - 1) / 2, low - 1.25, text(z), last),
        ] }),
        p('read', 'swaps', { is: all.filter(({ hot }) => hot.length === 2).length, text: z('一共换了几次', 'swaps in all'), show: all.length - 1, ask: true }),
      ]
    },
  }),
  material<{ names: string[]; weights: number[] }>({
    name: 'huffman', title: ['哈夫曼树和编码', 'Huffman tree and codes'], course: 'data structures',
    cue: /哈夫曼|霍夫曼|赫夫曼|最优二叉树|前缀(?:编)?码|带权路径长度|huffman|prefix code|weighted path length/i,
    shows: 'the two lightest joined at every step until one tree is left, then 0 on every left branch and 1 on every right branch, and the code of each letter',
    inputs: { names: { value: ['a', 'b', 'c', 'd', 'e'], most: 9, is: 'the letters' }, weights: { value: [5, 9, 12, 13, 16], most: 9, is: 'how often each one comes' } },
    end: ({ names }) => names.length,
    check: ({ names, weights }) => (names.length !== weights.length || names.length < 2 ? 'names and weights have the same number of entries, at least two' : weights.some((v) => v <= 0) ? 'weights are larger than 0' : tall(huffmanRun(names, weights)) > 7 ? 'the tree gets more than 7 levels deep, too tall to show' : undefined),
    parts: ({ names, weights }, z) => {
      const root = huffmanRun(names, weights), at = spots(root), n = at.size, deep = tall(root), end = names.length, code = (id: string): string => { const spot = at.get(id)!; return spot.up === undefined ? '' : code(spot.up) + (at.get(spot.up)!.node.left?.id === id ? '0' : '1') }
      const leaves = names.map((name, i) => ({ name, weight: weights[i]!, code: code(`l${i}`) })), total = weights.reduce((a, b) => a + b, 0), cost = leaves.reduce((sum, one) => sum + one.weight * one.code.length, 0)
      return [
        p('space', 'sheet', { x: [-0.8, n - 0.2], y: [-deep * 1.25 - 0.7, 0.8] }),
        ...[...at].flatMap(([id, { x, y, up, node }]) => { const one = node as Merge, leaf = one.step === 0, show = one.step, from = up === undefined ? 0 : (at.get(up)!.node as Merge).step, one01 = code(id).slice(-1), above = up === undefined ? undefined : at.get(up)!; return [
          p('box', `n${id}`, { x, y, w: SIDE, h: SIDE, text: leaf ? one.name : String(one.weight), tone: leaf ? 'blue' : 'green', fill: !leaf, show }), ...(leaf ? [p('text', `w${id}`, { x, y: y - 0.68, text: String(one.weight), tone: 'muted', show: 0, hide: end }), p('text', `c${id}`, { x, y: y - 0.68, text: code(id), tone: 'hot', show: end })] : []),
          ...(above ? [p('line', `e${id}`, { from: `n${up}`, to: `n${id}`, tone: 'ink', show: from }), p('text', `b${id}`, { x: (x + above.x) / 2 + (one01 === '0' ? -0.22 : 0.22), y: (y + above.y) / 2 + (one01 === '0' ? 0.1 : 0.2), text: one01, tone: 'violet', show: end })] : []),
        ] }),
        p('read', 'wpl', { is: Number(cost.toPrecision(8)), text: z('带权路径长度', 'weighted path length'), show: end, ask: true }), p('read', 'mean', { is: Number((cost / total).toPrecision(6)), text: z('平均每个字几位', 'bits per letter on average'), show: end }),
      ]
    },
  }),
]
