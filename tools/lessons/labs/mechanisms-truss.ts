import type {Example} from './cases.js'

export const trussLesson:Example={
  p:{span:8,apex:4,height:3,load:12},
  setup:['三杆桁架，A 铰支、B 滚支，跨度 8 m。顶点 C 在跨中，高 3 m，仅受向下 12 kN 的集中力。不计自重，拉力取正。',
    'Three-bar truss, pin at A and roller at B. The span is 8 m. C is 3 m above midspan. The only load is 12 kN downward at C. Ignore self-weight. Tension is positive.'],
  ask:['荷载向下，底杆 AB 会受压吗？标出轴力，拉为正，压为负。','Does the bottom bar compress? Mark the force in AB, positive for tension.'],
  lecture:[
    ['AB 受拉，轴力是 +8 kN。看 A 点，斜杆把节点向左下方推，底杆必须向右拉住它。','AB is in tension at +8 kN. At A, the diagonal pushes the pin down and left. The bottom bar must pull it to the right.','a','ab'],
    ['先看整体。荷载在跨中，绕 A 取矩，B 要托起 12 × 4 ÷ 8 = 6 kN。A 托起另外 6 kN。','Take moments about A. B carries 12 × 4 / 8 = 6 kN. The other 6 kN acts upward at A.','load','rb'],
    ['再看顶点 C。斜杆有 3、4、5 的边长比。每根都要向上推 6 kN，所以压力大小为 6 × 5 ÷ 3 = 10 kN。','At C each diagonal has a 3–4–5 slope. It must push up with a component of 6 kN. Its compression is 6 × 5 / 3 = 10 kN.','c','ac'],
    ['回到 A。AC 对 A 的力和它对 C 的力方向相反。沿着三支箭头走一圈，AB 要平衡的水平分量正是 10 × 4 ÷ 5 = 8 kN。','Back at A the force from AC reverses. Follow the three arrows around the triangle. AB balances the horizontal component, 10 × 4 / 5 = 8 kN.','a','ab'],
    ['切到 B。同一根底杆在这里向左拉，轴力仍是 +8 kN。方向随所取的节点变，拉压符号不变。','At B the bottom bar pulls left. Its axial force is still +8 kN. The arrow reverses on the other pin but the bar remains in tension.','end','ab'],
    ['把高度减半到 1.5 m。支反力都没变，斜杆却放平了。为托起同样重量，底杆拉力增到 16 kN。','Halve the rise to 1.5 m. The reactions stay fixed. Flatter diagonals need more horizontal restraint, so tension grows to 16 kN.','a','ab',{height:1.5}],
    ['恢复高度，把 C 移到距 A 水平 2 m 处。A 托起 9 kN，底杆拉力是 9 × 2 ÷ 3 = 6 kN。','Restore the height and move C to 2 m from A. A supports 9 kN, so tension in AB is 9 × 2 / 3 = 6 kN.','a','ab',{height:3,apex:2}],
    ['把 C 拖到 A 正上方。荷载沿竖杆直接传到 A，BC 和 AB 同时变成零杆。把 C 往右拖一点，看看它们还受不受力。','Place C directly above A. The vertical bar passes the load to A. Both BC and AB carry zero force. Drag C a little right to see whether they stay unloaded.','end','ab',{apex:0}],
  ],
}
