import type {Example} from './cases.js'

export const pitotLesson:Example={
  p:{speed:2,density:1000,liquid:13600,static:30},
  setup:['水以 2 m/s 匀速流动，静压为 30 kPa 表压。同高的管壁静压孔和皮托管迎流口接等粗 U 形管。水和测压液密度分别为 1000、13600 kg/m³，g 取 9.81 m/s²。忽略损失。',
    'Water flows at 2 m/s with 30 kPa static gauge pressure. A flush wall tap and a Pitot nose at the same elevation feed a uniform U-tube. Densities are 1000 and 13600 kg/m³. Use g = 9.81 m/s² and ignore losses.'],
  ask:['先猜右边的迎流口比左边的管壁孔高多少 kPa。','How many kPa higher is pressure at the Pitot nose than at the wall tap?'],
  lecture:[
    ['相差 2 kPa。水在迎流口停下，单位体积的动能 1000 × 2² ÷ 2 就是增加的压强，2000 Pa。右支的重液被压低。','The difference is 2 kPa. Water stops at the nose. Its kinetic energy per volume, 1000 × 2² / 2, adds 2000 Pa. The heavy liquid falls on the right.','end','dynamic'],
    ['先把来流停下。两边都是 30 kPa 表压，两个界面齐平。这只仪表测的是两口的差值。','Stop the flow. Both gauge pressures are 30 kPa and the interfaces line up. The instrument reads the difference between the ports.','start','total'],
    ['以 1 m/s 流动。流速是开头的一半，动压只有四分之一，0.5 kPa。在曲线上找到这个点。','At 1 m/s the speed is half its initial value. The dynamic pressure is only one quarter, 0.5 kPa. Find that point on the curve.','half','dynamic'],
    ['回到 2 m/s。沿 U 形管把两边水柱抵消，剩下的密度差为 12600 kg/m³。用 2000 除以 12600 和 9.81，液面差约 16.18 mm。','Back at 2 m/s, cancel the common water columns. The density difference is 12600 kg/m³. Divide 2000 Pa by 12600 and by 9.81 to get a gap of about 16.18 mm.','end','head'],
    ['只把静压升到 50 kPa。总压也抬到 52 kPa，差仍为 2 kPa。看两侧液面，都没动。','Raise only the static pressure to 50 kPa. The total follows to 52 kPa. The difference stays at 2 kPa, so neither interface moves.','end','total',{static:50}],
    ['把流速加倍到 4 m/s。动压增到 8 kPa，液面差也变成原来的四倍，约 64.72 mm。','Double the speed to 4 m/s. Dynamic pressure rises to 8 kPa and the gap quadruples to about 64.72 mm.','end','dynamic',{speed:4}],
    ['恢复 2 m/s。左支升高约 8.09 mm，右支降低同样多。压差公式用的是两侧的总高度差。','Restore 2 m/s. The left rises about 8.09 mm and the right falls just as far. Use the full difference between them for pressure.','end','left',{speed:2}],
    ['换成密度 7300 kg/m³ 的测压液。密度差减半，同样的 2 kPa 需要两倍高度差。试着上拉左侧界面，反过来读流速。','Use a gauge liquid of density 7300 kg/m³. Half the density difference requires twice the gap for the same 2 kPa. Lift the left interface and read off the speed.','end','head',{liquid:7300}],
  ],
}
