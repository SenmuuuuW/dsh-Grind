import type {Example,Pair} from './cases.js'

export const subject:Pair=['控制、信号与通信','Control, signals and communications']
export const examples:Record<string,Example>={
  pidclamp:{
    p:{target:1.5,limit:1,kp:2,ki:2,kd:.1,guard:0},
    setup:['一阶对象 1/(s+1) 从零启动。每 0.1 秒采样，Kp=2，Ki=2 s⁻¹，Kd=0.1 s。D 对测量做差分，发令后再积误差。执行器限幅 ±1 V，目标在 2 秒从 1.5 V 降到零。','Start 1/(s+1) from rest. Sample every 0.1 s. Kp=2, Ki=2 /s, Kd=0.1 s. D uses measured changes. Integrate after each command. Limit ±1 V. At 2 s the target falls from 1.5 V to zero.'],
    ask:['目标刚归零的这一拍，执行器实际施加多少伏？','At the instant the target falls, what voltage does the actuator apply?'],
    lecture:[
      ['仍是正一伏。误差已经为负，哪条支路还在往正方向推？顺着三条支路看求和点。','Still plus one volt. The error has turned negative. Which branch is still pushing the sum in the positive direction?','drop','u'],
      ['退回启动时。比例项一开始就要三伏，可执行器只能给一伏。对象接到的是限幅后的信号。','Rewind to startup. The proportional term alone asks for three volts. Only one volt reaches the plant through the limiter.','start','pterm'],
      ['一秒后，输出只到约零点六三伏。误差一直为正，积分项已攒到约二点三三伏。','After one second the output has reached only 0.63 volts. Positive errors have built the integral up to about 2.33 volts.','build','iterm'],
      ['再到目标归零这一拍。比例和微分合起来约负一点七四伏，仍抵不过积分留下的三点八二伏。','At the drop, P and D together give about minus 1.74 volts. The stored 3.82 volts in the integral outweigh them.','drop','request'],
      ['把游标往右移六拍。反向误差让积分一点点退下来。此时输出仍比刚切换时高。','Move six samples forward. Negative error gradually unwinds the integral. Output is still higher than it was at the drop.','later','y'],
      ['只改成条件积分。回看第一秒，已经顶在上限，误差还要往上推，所以暂停累加。','Switch only the integration rule. At one second the command is at the upper limit and the error pushes farther up, so integration pauses.','build','next',{guard:1}],
      ['在两秒处重新比较。此时两次实验的对象输出相同，但这次没有积下正电压，执行器立刻给负一伏。','Compare again at two seconds. Both runs have the same plant output, but this time there is no stored positive integral. The actuator applies minus one volt immediately.','drop','u'],
      ['再走六拍，输出已经降到约零点一二伏。点开对比，看同一个限幅器怎样因积分记忆不同而改变回落过程。','Six samples later the output is down to about 0.12 volts. Open the comparison to see how integral memory changes recovery with the same actuator limits.','later','y'],
    ],
  },
  foldsum:{
    p:{x0:1,x1:2,x2:3,h0:2,h1:-1,h2:1,n:2},
    setup:['两列序列都从下标 0 开始，其他位置都为 0。x = [1, 2, 3]，h = [2, −1, 1]。现在做线性卷积。','Take x = [1, 2, 3] and h = [2, −1, 1]. Both start at index zero and vanish elsewhere. Use linear convolution.'],
    ask:['要算 y[2]，h 应该怎样排？先在图上标出你猜的和。','How should h line up for y[2]? Mark your predicted sum.'],
    lecture:[
      ['和是五。要是按原顺序直接把两行相乘，就会得到三。看看卷积怎样改变了配对。','The sum is five. Multiplying rows in their original order would give three. Watch how convolution changes the pairing.','end','y'],
      ['先退回原来的两行。蓝色的 x 固定，读一读下方每个样本的下标和值。','Return to the original rows. Keep x fixed in blue. Read each lower sample’s index and value.','start','phase'],
      ['让 h 的第零项留在原点，把其余两项反折到左边。负一还是负一，变的是它落在哪一列。','Keep h[0] at the origin and flip the other two samples to the left. The value minus one keeps its sign. Only its position changes.','flip','phase'],
      ['下排右移一格。两列有重叠，第一列得负一，第二列得四，合起来是三。','Shift right once. Two columns overlap. Minus one plus four gives three.','at1','y'],
      ['再右移一格。只乘前两列，一乘一，再加二乘负一，部分和是负一。','Shift one more place. Take only the first two products. One times one plus two times minus one leaves a running sum of minus one.','pair','partial'],
      ['最后一列配到的是 h 的第零项。三乘二补上六，部分和从负一变成五。','The last column meets h[0]. Three times two contributes six, taking the sum from minus one to five.','end','last'],
      ['点下标三。现在一列错开了，剩下二乘一，加三乘负一。这里的卷积和是负一。','Select index three. One column has moved out of overlap. Two times one plus three times minus one gives minus one.','end','y',{n:3}],
      ['留在下标三，把 h 中间的负一改成正一。这列贡献从负三变正三，所以和从负一跳到五。','Stay at index three. Change the middle sample of h from minus one to plus one. Its contribution changes from minus three to plus three, so the sum jumps from minus one to five.','end','y',{h1:1}],
    ],
  },
  pulseconv:{
    p:{width:3,span:1.5,beta:1,probe:3.5},
    setup:['从 0 秒起，输入 x 在 3 秒内为 1 V。冲激响应 h 先为正一，再为负一，单位是每秒，每段持续 1.5 秒。两者在其余时刻都为零。','From time zero, x is one volt for three seconds. The impulse response h is first +1 per second, then −1 per second, each for 1.5 seconds. Both vanish elsewhere.'],
    ask:['在 3.5 秒，标出卷积输出的电压。正负两块，哪一块占得多？','Mark the output voltage at 3.5 seconds. Which signed area is larger in magnitude?'],
    lecture:[
      ['输出是负零点五伏。先顺着两种斜线看，蓝色窗口里究竟留下了两瓣中的哪些部分。','The output is minus half a volt. Follow the two directions of hatching to see which parts of the lobes lie inside the blue window.','probe','y'],
      ['把时间拨回零。原来的响应先正后负，换成 h 的自变量是负的 τ，左右次序就反过来了。现在只碰到窗口的一端。','Rewind to zero. The original response is positive first and negative second. Evaluating it at minus tau reverses that order. The two signals now touch at just one endpoint.','start','plus'],
      ['向右移一点五秒。正瓣全进了蓝色窗口，负瓣还在外面，只有正一点五伏的贡献。','Shift 1.5 seconds to the right. The entire positive lobe lies inside the blue window and the negative lobe is outside. That gives plus 1.5 volts.','join','plus'],
      ['再移到三秒。两瓣都完整地落在窗口里，面积一正一负，大小相同。输出回到零。','Move to three seconds. Both lobes now lie completely inside the window. Their equal areas have opposite signs and the output returns to zero.','right','y'],
      ['回到三点五秒。右边的正瓣已经出去半秒，只剩一秒。负瓣还有一点五秒，合在一起就得到负零点五伏。','Back at 3.5 seconds, half a second of the positive lobe has slipped past the right edge. One second remains against 1.5 seconds of negative overlap. Their sum is minus half a volt.','probe','minus'],
      ['移到四点五秒，正瓣刚好离开。只剩完整的负瓣，所以曲线到达负一点五伏。','At 4.5 seconds the positive lobe has just left. Only the complete negative lobe remains, so the curve reaches minus 1.5 volts.','leave','y'],
      ['保持原条件走到六秒，两瓣都离开，输出再次为零。这次和三秒时的原因不同。','Keep the same conditions until six seconds. Both lobes have left. The output is zero again, this time for a different reason.','clear','y'],
      ['只把负瓣系数调成零，再看三点五秒。正瓣的一秒交长没有变，少了负贡献，输出就成了正一伏。','Set only the negative lobe factor to zero. At 3.5 seconds the positive overlap still lasts one second. With no negative contribution the output is now plus one volt.','probe','y',{beta:0}],
    ],
  },
  iqdecision:{
    p:{symbol:0,di:-1.4,dq:-.2},
    setup:['相干 QPSK，先 I 后 Q，0 映到正一伏，1 映到负一伏。发 00，一个符号 1 毫秒，载波 2 千赫。I 和 Q 分别偏移负 1.4 和负 0.2 伏。选最近点，平局位取 0。','Coherent QPSK, I first. Map 0 to +1 V and 1 to −1 V. Send 00 for 1 ms at 2 kHz. The I and Q offsets are −1.4 V and −0.2 V. Pick the nearest point. Use 0 on a tied axis.'],
    ask:['等整段波形接收完，这一个符号的两位中会错几位？','After receiving one full symbol, how many of its two bits will be wrong?'],
    lecture:[
      ['错了一位。蓝色方框是发送点，橙点是接收波的投影，绿圈标出判决。先看接收机怎样从一段波形得到这个点。','One bit is wrong. The blue square marks the sent point, the orange dot shows the projections, and the green ring marks the decision. How does the receiver get a point from a waveform?','sample','errors'],
      ['拨回开头。余弦为一，正弦为零，接收波起点是负零点四伏。两个积分都才开始，仍是零。','Rewind. Cosine is one and sine is zero, so the received wave starts at minus 0.4 volts. Both integrals have only just begun and are zero.','start','rx'],
      ['走四分之一载波周期。我们用余弦和负正弦，所以此刻余弦项消失，接收波读到负零点八伏。','Advance a quarter carrier cycle. We use cosine and negative sine. The cosine term vanishes and the received wave reads minus 0.8 volts.','sine','rx'],
      ['把接收波分别乘上两路载波再积分。这里刚过一整周，只走完半个符号，累计投影是负零点二和正零点四伏。','Multiply the received wave by each carrier and integrate. One full cycle is only half the symbol. The running projections are minus 0.2 and plus 0.4 volts.','half','projI'],
      ['两周结束，投影是负零点四和正零点八。I 在左半边，Q 在上半边，最近点写作一零，所以只错了第一位。','After both cycles the projections are minus 0.4 and plus 0.8. Left for I and up for Q selects one zero. Only the first bit changed.','sample','bits'],
      ['只把 I 偏移改到负零点六伏。接收点仍然偏了，可是留在右上区，两位都对。','Change only the I offset to minus 0.6 volts. The receive point has moved away from the sent point but remains in the upper right. Both bits are correct.','sample','errors',{di:-.6}],
      ['把 I 偏移改到负一伏，橙点正在纵轴上。零零和一零一样近，按约定把平局的 I 位取零。','Set the I offset to minus one volt. The dot is on the vertical axis, equally close to zero zero and one zero. Apply the tie rule and take zero for I.','sample','near',{di:-1}],
      ['再把 Q 偏移也改到负一伏。接收波抵消成零，原点到四个点一样远。这次判成零零全靠平局约定。','Set the Q offset to minus one volt as well. The received wave vanishes and the origin is equally far from all four points. The decision of zero zero now comes entirely from the tie rule.','sample','bits',{dq:-1}],
    ],
  },
}
