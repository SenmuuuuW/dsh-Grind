import type {Example} from './cases.js'

export const crankLesson:Example={
  p:{radius:25,rod:65,rpm:60,push:120},
  setup:['曲柄半径 25 mm，连杆长 65 mm。滑块沿过轴心 O 的水平线移动。外部驱动让曲柄从向右起，以 60 rpm 逆时针转动。滑块上有 120 N 向左推力，忽略摩擦和惯性。',
    'A 25 mm crank turns a 65 mm rod. The slider runs on a horizontal rail through pivot O. An external drive turns the crank counterclockwise at 60 rpm from the right. A 120 N push acts left on the slider. Ignore friction and inertia.'],
  ask:['曲柄竖直向上时，在 90° 线上标出滑块销到 O 的距离。','With the crank pointing up, mark the slider pin distance from O at 90°.'],
  lecture:[
    ['在 90° 处，连杆的水平投影是 √(65² − 25²) = 60 mm。导轨承受竖向力，杆力的水平分量平衡 120 N，故杆压是 120 × 65 ÷ 60 = 130 N。','At 90° the rod projects √(65² − 25²) = 60 mm along the rail. The rail takes the vertical force. Balancing 120 N horizontally requires 120 × 65 / 60 = 130 N of rod compression.','quarter','x'],
    ['把两根杆拉直。最右端距 O 有 65 + 25 = 90 mm。','Straighten both links to the right. The outer stop is 65 + 25 = 90 mm from O.','start','x'],
    ['折回到最左端，距离变成 65 − 25 = 40 mm。行程中点在 65 mm，刚才的 60 mm 已经越过中点。','Fold the links back. The inner stop is 65 − 25 = 40 mm from O. Midstroke is 65 mm, so the 60 mm position has already passed it.','inner','stroke'],
    ['退回一点。滑块向左，推力也向左。看金色垂线，连杆的作用线还没穿过 O，推力帮助曲柄逆时针转。','Back up a little. The slider and the push both point left. The gold perpendicular still has length. The push assists rotation.','before','torque'],
    ['正好共线了。力臂为零，再大的轴向推力也不能从这里单独带动曲柄。滑块的瞬时速度也为零。','At exact alignment the arm is zero. No axial push alone can start the crank here. The slider is momentarily at rest too.','inner','arm'],
    ['外部驱动把曲柄带过死点。推力仍向左，滑块却向右，推力矩变成负值。试着拖蓝色销来回经过这里。','The external drive takes the crank past dead center. The slider now moves right against the same leftward push. Torque turns negative. Drag the blue pin across this point.','after','torque'],
    ['现在曲柄朝下，滑块又回到 60 mm 处。速度约为每秒向右 157 mm，推力矩是 −3 N·m。','Point the crank down. The slider is back at 60 mm, moving right at about 157 mm/s. The push gives −3 N·m.','return','velocity'],
    ['把转速加倍，仍在 270° 看。速度加倍到约 314 mm/s，力臂没变。忽略惯性时，推力矩仍是 −3 N·m。','Double the speed and compare at 270°. Velocity doubles to about 314 mm/s. The arm is unchanged, so the torque from the push remains −3 N·m in this inertia-free model.','return','velocity',{rpm:120}],
  ],
}
