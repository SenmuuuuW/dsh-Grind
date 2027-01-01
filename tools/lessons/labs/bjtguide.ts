import type {Example,Pair} from './cases.js'

export const subject:Pair=['三极管放大电路','BJT amplifier circuits']
export const examples:Record<string,Example>={
  bjtguide:{
    p:{mode:0},
    lecture:[
      ['先找三极管的三个端子。输入电容隔断直流。沿蓝线从电源经过基极电阻，穿过发射结回到地。集电极电阻也接在同一个电源上。','Find the three terminals. The coupling capacitor blocks DC. Follow the base current from the supply through RB and the base-emitter junction to ground. RC connects to the same supply.','drive','view'],
      ['把上面的电源线分开。现在给基极供电的是 VBB，列基极回路方程时要用它。集电极那边仍由 VCC 供电。','Separate the supplies. VBB now feeds the base, so use it in the base loop equation. VCC still supplies the collector.','end','rule',{mode:7}],
      ['再看分压偏置。上面的电流到了 B 点会分成两路。一路进基极，一路经过下面的电阻。只算空载分压会漏掉基极电流。','Now use a divider. Current reaching B splits between the base and the lower resistor. An unloaded divider calculation misses the base current.','drive','rule',{mode:6}],
      ['回到射极接地的共射电路。斜线代表电源和集电极电阻的约束，蓝线代表当前偏置下的管子。交点 Q 同时满足两边。','Return to the grounded emitter. The sloping line comes from the supply and RC. Blue shows the transistor at the chosen bias. The operating point Q satisfies both.','middle','rule',{mode:1}],
      ['对齐两条波形。输入上升，电流增大，电阻分去更多电压，集电极电压就下降。到饱和区，低谷被削平。','Align the traces. As input rises, current and the resistor drop increase. Collector voltage falls. Saturation flattens the bottom of the output.','drive','effect',{mode:2}],
      ['再把游标移到输入的负谷。截止时集电极电流几乎消失，电阻几乎不分压，输出的高侧被电源电压挡住。','Move to the input trough. At cutoff collector current nearly vanishes. With almost no resistor drop the output cannot rise above the supply.','reverse','effect'],
      ['只看静态点附近的小变化。直流电源在交流图里接地，基极和发射极之间是输入电阻。受控源从集电极拉向发射极，于是输出增量反向。','Zoom in near the bias point. The DC supply becomes AC ground. The input resistance lies between base and emitter. The controlled source draws current from C to E, giving an inverted voltage change.','end','effect',{mode:3}],
      ['把输出探头换到射极，集电极接固定电源。射极电压跟着基极升高，抵消了一部分输入变化，所以这种接法叫射极跟随。','Move the probe to the emitter and fix the collector voltage. The emitter rises with the base and opposes part of the input change. This is the emitter follower.','end','effect',{mode:4}],
      ['最后让两只管子共用一股尾电流。左边基极电位更高，就分得更多电流。相同的电阻上，左边压降更大，左集电极电位反而更低。','Now let two transistors share a tail current. A higher base potential on the left draws more current there. The equal collector resistors then give a larger left drop and a lower left collector potential.','end','effect',{mode:5}],
    ],
  },
  ceequiv:{
    p:{ic:1,beta:100,vt:25,rc:2},
    setup:['共射 NPN 在放大区，发射极交流接地。IC = 1 mA，β = 100，VT = 25 mV，交流负载 RC = 2 kΩ。忽略 ro 和结电容。','Active NPN, emitter at AC ground. IC = 1 mA, β = 100, VT = 25 mV, AC load RC = 2 kΩ. Ignore ro and junction capacitances.'],
    ask:['基极电压有微小变化，标出带符号的增益 vo/vb。','Mark the signed gain vo/vb for a small change in base voltage.'],
    lecture:[
      ['图上的点对应静态电流 1 毫安。算出的增益是负八十。要看懂负号，先沿电流方向走一遍。','At a bias of one milliamp the gain is minus eighty. Trace the current path to find the origin of that minus sign.','end','gain'],
      ['直流电源没有交流增量。把它接到交流地，集电极电阻和受控电流源就跨在同一对节点上。','A fixed supply has no incremental voltage. With the supply at AC ground, RC and the current source share the same two nodes.','start','gain'],
      ['静态集电极电流除以热电压，得到四十毫西门子的跨导。小信号电流按箭头从集电极流向发射极为正。','Divide collector bias current by thermal voltage. The transconductance is forty millisiemens. Positive incremental current flows from C to E.','source','gm'],
      ['再看输入端。用一百除以跨导，得到两点五千欧。发射极接地，输入电压就全部落在这只电阻上。','Now look at the input. Dividing beta by the transconductance gives 2.5 kilohms. With the emitter grounded, the full input appears across this resistance.','input','rpi'],
      ['输入上升，受控源抽走更多电流。电阻要从交流地向集电极补进电流，集电极电压就要降低。把跨导乘负载，再加负号。','A rising input draws more current. To supply it through RC from AC ground, the collector voltage has to fall. Multiply transconductance by the load and reverse the sign.','load','gain'],
      ['保持静态电流不变，把有效负载减到一千欧。同一份电流变化只产生一半的电压变化，增益变成负四十。','Keep the bias current fixed and halve the effective load to one kilohm. The same current change now produces half the voltage change, giving a gain of minus forty.','end','gain',{rc:1}],
      ['只把电流增益换成两百。输入电阻变为五千欧。直接给定基极电压时，跨导和负载都没变，所以电压增益仍是负四十。','Change only beta to two hundred. The input resistance becomes five kilohms. With direct base voltage drive, the same transconductance and load still give minus forty.','end','rin',{beta:200}],
    ],
  },
  emfollower:{
    p:{ic:1,beta:100,vt:25,re:2},
    setup:['共集 NPN 在放大区，集电极交流接地。IC = 1 mA，β = 100，VT = 25 mV，交流负载 RE = 2 kΩ。忽略 ro 和结电容。','Active NPN, collector at AC ground. IC = 1 mA, β = 100, VT = 25 mV, AC load RE = 2 kΩ. Ignore ro and junction capacitances.'],
    ask:['从基极输入，在射极读输出。标出小信号增益 ve/vb。','Drive the base and read the emitter. Mark the small-signal gain ve/vb.'],
    lecture:[
      ['这里的增益大约是零点九八八。我们比较的是电压的微小变化，不能拿直流的发射结压降去减。','The gain is about 0.988. We are comparing small voltage changes, so do not subtract a DC junction drop.','end','gain'],
      ['集电极的电位固定。射极现在会动，基极和射极之间的小信号电压就等于输入减去输出。','The collector potential is fixed. The emitter can move, so the small voltage across the base-emitter junction is input minus output.','start','gain'],
      ['跨导是四十毫西门子。用电流增益除以跨导，得到基极和射极间的两点五千欧。','The transconductance is forty millisiemens. Divide beta by that to get 2.5 kilohms between base and emitter.','input','rpi'],
      ['受控源电流与基极电流在射极相加。射极电流是基极电流的一百零一倍，因此从基极看，负载也要乘一百零一。','Collector and base currents add at the emitter. Emitter current is 101 times base current, so the emitter load appears 101 times larger at the base.','source','reflected'],
      ['折算负载是两百零二千欧，再串上两点五千欧。从基极看进去，总共两百零四点五千欧。','The reflected load is 202 kilohms. Add 2.5 kilohms in series for a base input resistance of 204.5 kilohms.','load','rin'],
      ['射极拿到其中两百零二份。除以总数，就得到接近一的正增益。','The emitter gets the share across the 202 kilohms. Divide by the total for a positive gain close to unity.','end','gain'],
      ['把有效负载改成一百欧。折算负载变小，输入端分去的比例增加，增益降到约零点八零二。','Reduce the effective load to one hundred ohms. The smaller reflected resistance leaves more of the input across the junction. Gain drops to about 0.802.','end','gain',{re:.1}],
    ],
  },
  diffpair:{
    p:{it:2,vd:25,vt:25},
    setup:['匹配 NPN 差分对，均在放大区，两只 RC 相等。忽略基流和 Early 效应。IT = 2 mA，VT = 25 mV，vB₁ − vB₂ = 25 mV。','Matched active NPNs, equal RC. Neglect base currents and Early effect. IT = 2 mA, VT = 25 mV, vB₁ − vB₂ = 25 mV.'],
    ask:['左、右两管集电极电流相差多少？标出 IC₁ − IC₂，保留正负号。','Mark the signed difference IC₁ − IC₂ between left and right collector currents.'],
    lecture:[
      ['左支路约一点四六二毫安，右支路约零点五三八毫安。两者相减是正的零点九二四毫安左右。先把输入差退回零，看看这些电流从哪里来。','About 1.462 milliamps on the left minus 0.538 on the right gives roughly positive 0.924 milliamps. Return to zero input difference to see where those currents come from.','end','delta'],
      ['现在两只管的发射结电压相等。忽略基极电流，两管平分两毫安的尾流，各得一毫安。集电极电位也相同。','Both base-emitter voltages are equal. Neglecting base currents, the pair splits two milliamps evenly. Each gets one milliamp and the collector voltages match.','start','i1'],
      ['把电压差推到一半。看原点附近那段橙色切线，斜率是四十毫西门子。用它估算会得到零点五毫安，实际曲线已稍低一些。','Go halfway. The orange tangent at zero has a slope of forty millisiemens. It predicts half a milliamp at this input. The actual curve already falls slightly below it.','half','slope'],
      ['发射结电压相差一个热电压时，按指数关系，左管电流是右管的约二点七一八倍。把两毫安按这个比例分开，就能算出两边各是多少。','At the given input the junction voltages differ by one thermal voltage. The exponential law gives a left-to-right current ratio of about 2.718. Divide two milliamps in that ratio to find both currents.','end','ratio'],
      ['左管多拿的电流就是右管让出的部分。左边电阻压降更大，所以左集电极电位更低。','The extra current on the left comes out of the right branch. The larger drop across the left resistor lowers the left collector voltage.','end','polarity'],
      ['调换两个基极的高低。谁多谁少也随之调换。总电流不变，电流差只变了符号。','Reverse the input difference. The branches exchange roles. The total stays fixed and only the sign of the current difference changes.','end','delta',{vd:-25}],
      ['把输入差改为正一百毫伏。沿切线外推会得到四毫安，超过了整股尾流。实际的差值只有约一点九二八毫安。','Set the difference to positive one hundred millivolts. The tangent predicts four milliamps, more than the entire tail current. The actual difference is only about 1.928 milliamps.','end','delta',{vd:100}],
      ['只把尾流减半。两支路的比例由输入电压差和热电压决定，比例没有改变，电流差也跟着减半。','Halve only the tail current. The input difference and thermal voltage still set the same current ratio, so the current difference halves too.','end','delta',{it:1}],
    ],
  },
}
