import type {Example} from './cases.js'

export const shaftLesson:Example={
  p:{outer:20,inner:10,torque:100,length:800,shear:80},
  setup:['等截面圆轴，外半径 20 mm，内半径 10 mm，长 800 mm。剪切模量 80 GPa。一端固定，从自由端看施加逆时针扭矩 100 N·m。材料在线弹性范围内。',
    'A uniform shaft has outer radius 20 mm, bore radius 10 mm, length 800 mm and shear modulus 80 GPa. One end is fixed. Apply 100 N·m counterclockwise as seen from the free end. Assume linear elasticity.'],
  ask:['中心挖去四分之一的面积。你估计剩下的外缘切应力大小是多少 MPa？','A bore removes a quarter of the area. Estimate the shear stress magnitude at the rim.'],
  lecture:[
    ['外缘约为 8.49 MPa。从自由端看，右端点的箭头向上。100 N·m 要先换成 100000 N·mm 才能和半径一起代入。','About 8.49 MPa at the rim. The arrow on the right points up. With radii in mm, use 100000 N·mm for the applied torque.','end','peak'],
    ['沿直径往里，停在右孔壁。离轴线的距离减半，切应力也减半到约 4.24 MPa。孔壁上的材料还在传力。','Move inward to the right bore wall. Half the radius gives half the shear, about 4.24 MPa. Material right at the wall still transmits torque.','right','local'],
    ['到了孔里，曲线断开。这里没有材料供我们取样，所以空白处不能填上零。','Inside the bore the graph breaks. There is no material to sample, so leave the gap empty.','center','local'],
    ['把孔填上，中心终于有了材料。这里的切应力恰好为零。从中心往外，同一个转角让外层产生更大的剪应变。','Fill the bore. The center now contains material, and its shear stress is exactly zero. At the same twist angle, fibers farther out undergo more shear strain.','center','local',{inner:0}],
    ['看实心轴外缘，约 7.96 MPa。中心材料离轴线近，对抗扭的贡献小。想想把它挖掉会损失多少极惯性矩。','The solid rim carries about 7.96 MPa. Material near the axis contributes little to torsional stiffness. How much polar moment will drilling remove?','end','peak'],
    ['再挖出半径 10 mm 的孔。面积剩 75%，极惯性矩却剩 93.75%。每块面积对 J 的贡献还要乘上它到轴线距离的平方。','Restore the 10 mm bore. We keep 75% of the area and 93.75% of the polar moment. Each patch contributes its area times the square of its radius to J.','end','kept',{inner:10}],
    ['剪切模量减半，金线的偏转变大。扭转角从约 0.243° 增到 0.486°，扭矩和截面没变，外缘仍是 8.49 MPa。','Halve the shear modulus. The gold line swings farther as twist doubles from about 0.243° to 0.486°. Torque and section stay fixed, so rim stress stays at 8.49 MPa.','end','twist',{shear:40}],
    ['只把扭矩反向。右外缘的箭头向下，切应力的竖直分量变为负，大小不变。沿直径拖到另一端，看方向怎样变。','Reverse only the torque. Shear at the right rim points down, so its vertical component changes sign at the same magnitude. Drag across to the other rim.','end','local',{torque:-100}],
  ],
}
