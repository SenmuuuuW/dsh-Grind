/** 每个猜题都能沿原图回到中间帧，再只换一个条件。 */
import type { Example, Pair } from './cases.js'
export const subject: Pair = ['生物化学 · 能量代谢', 'Biochemistry · energy metabolism']
export const examples: Record<string,Example> = {
  atpcoupling: {
    p: { cost:13.8, hydrolysis:-30.5, linked:1 },
    setup: ['生化标准态下，葡萄糖磷酸化为 +13.8 kJ/mol，ATP 水解为 −30.5 kJ/mol，两者一比一偶联。', 'Biochemical standard values are +13.8 kJ/mol for glucose phosphorylation and −30.5 kJ/mol for ATP hydrolysis. Couple them one to one.'],
    ask: ['偶联后，自由能变化落在刻度的哪里？', 'Where on the scale does the coupled free-energy change land?'],
    lecture: [
      ['蓝箭头向右，水解那支向左。把两支箭头首尾接起来，终点在零的左边，合计负 16.7 千焦每摩尔。', 'The blue arrow goes right. The hydrolysis arrow goes left. Join them end to end and the tip lands at minus 16.7 kilojoules per mole.', 'net', 'net'],
      ['倒回来，看两支箭头刚接上时的长度。断开一个键要耗能。这里比较的是整个反应前后，箭头也没有告诉我们反应有多快。', 'Look again at the lengths as the arrows meet. Breaking a bond costs energy. Each arrow compares whole states and says nothing about speed.', 'align','hydrolysis'],
      ['葡萄糖直接接过 ATP 的末端磷酸基，形成葡萄糖 6-磷酸，也就是图中的 G6P。', 'Glucose receives the terminal phosphoryl group directly from ATP. This gives glucose 6-phosphate, shown as G6P.', 'net','net'],
      ['让两反应分开。ATP 照样可以水解，磷酸化单独看仍然是正 13.8 千焦每摩尔。', 'Separate the reactions. ATP can still hydrolyze, but the change for phosphorylation alone stays at plus 13.8 kilojoules per mole.', 'net','net',{linked:0}],
      ['换一个底物，重新偶联。两支箭头恰好等长反向，净驱动力为零。再把蓝箭头拉长一点，会偏向哪边？', 'Couple ATP to a different substrate. Equal and opposite arrows give zero net drive. Which way would a slightly longer blue arrow favor?', 'net','net',{linked:1,cost:30.5}],
    ],
  },
  glycolysis: {
    p: { glucose:1 },
    setup: ['从 1 个游离葡萄糖出发，沿糖酵解走到丙酮酸。先只算这段直接用掉和做出的 ATP。', 'Start with one free glucose. Count only the ATP spent and formed during glycolysis up to pyruvate.'],
    ask: ['一个葡萄糖走完糖酵解，净得几个 ATP？', 'How many ATP are gained, net, from one glucose in glycolysis?'],
    lecture: [
      ['先看最后一行。生成 4 个 ATP，减去先投入的 2 个，净得 2 个。那 4 个是怎么凑齐的？', 'The bottom row shows four ATP made and two spent, a net gain of two. Where did the four come from?', 'finish','net'],
      ['回到分开前。六个碳还连在一起，糖上有两个磷酸基，已经用掉两个 ATP。', 'Rewind to just before the split. Six carbons still sit together. The sugar now carries two phosphates at a cost of two ATP.', 'invest','spent'],
      ['切开后，每边三个碳。两种三碳糖经过转换，都能以甘油醛 3-磷酸继续走。', 'The split gives two three-carbon sugars. After rearrangement both proceed as glyceraldehyde 3-phosphate.', 'split','carbons'],
      ['每条支路再接一个无机磷酸，各生成一个 NADH。看左下角，这一步没有再花 ATP。', 'Each branch takes up inorganic phosphate and makes one NADH. The ATP cost at bottom left has stayed put.', 'oxidize','nadh'],
      ['两边各给 ADP 一个磷酸基。现在生成两个 ATP，刚好抵掉开头的投入。', 'Each branch transfers a phosphoryl group to ADP. The two ATP made so far just cover the opening cost.', 'first','net'],
      ['到丙酮酸时，两边各再生成一个 ATP。两个 NADH 另记，六个碳都还在。', 'Each branch pays out one more ATP on the way to pyruvate. Count the two NADH separately. All six carbons remain.', 'finish','pyruvate'],
      ['现在换成两个葡萄糖。先数出四条三碳支路，再核对投入四个、生成八个，净得四个 ATP。', 'With two glucose molecules, count four three-carbon branches. Eight ATP made minus four spent leaves four ATP net.', 'finish','net',{glucose:2}],
    ],
  },
  citriccycle: {
    p:{entry:1},
    setup:['接着糖酵解，取刚生成的一个丙酮酸。从这里算到三羧酸循环第一圈结束。菱形标出将进入循环的两个碳。','Take one pyruvate from glycolysis. Follow it through the first turn of the citric acid cycle. Diamonds mark the two carbons that will enter the cycle.'],
    ask:['从丙酮酸算起，到第一次再生草酰乙酸，共放出几个 CO₂？','Starting from pyruvate, how many CO₂ are released through the first turn?'],
    lecture:[
      ['右边分了上下两组。入环前放出一个，循环中放出两个，共三个 CO₂。两个菱形怎么都还在？','Read the two groups on the right. One CO₂ before entry and two within the cycle make three. Why are both diamonds still here?', 'return','co2'],
      ['回到入口。丙酮酸丢掉一个碳，剩余的两个碳随乙酰辅酶 A 进入循环。此时已经有一个 NADH。','Rewind to entry. Pyruvate loses a carbon. Its other two enter as the acetyl group of acetyl-CoA. We already have one NADH.', 'entry','fromLink'],
      ['乙酰基的两个碳和草酰乙酸的四个碳合起来。数一下，柠檬酸有六个碳。','The two acetyl carbons join the four from oxaloacetate. Count six carbons in citrate.', 'join','skeleton'],
      ['环内第一次脱羧后，α-酮戊二酸还剩五个碳。右边新出现的 CO₂ 没有菱形。','The first decarboxylation leaves five carbons in alpha-ketoglutarate, or α-KG. The new CO₂ has no diamond.', 'five','fromCycle'],
      ['再放一个，剩下四个。第一圈释放的这两个碳都来自原来的草酰乙酸。','One more CO₂ leaves four carbons. Both carbons lost in this first turn came from the original oxaloacetate.', 'four','fromCycle'],
      ['生成琥珀酸时得到一个 GTP。随后琥珀酸把电子交给酶上的 FAD，记作一个 FADH₂ 当量。','Making succinate gives one GTP. Succinate then passes electrons to enzyme-bound FAD, counted as one FADH₂ equivalent.', 'fad','fad'],
      ['再生的草酰乙酸还是四个碳，里面换进了两个带菱形的碳。连同入环前的一步，一共得到四个 NADH。','Oxaloacetate has four carbons again, now including the two diamonds. Including the step before the cycle brings us to four NADH.', 'return','nadh'],
      ['改从乙酰辅酶 A 开始，少算了入环前的一步。现在只放出两个 CO₂，生成三个 NADH。','Start at acetyl-CoA instead. Leaving out the earlier step gives two CO₂ and three NADH.', 'return','co2',{entry:0}],
    ],
  },
  respchain: {
    p:{donor:0,back:4},
    setup:['这是线粒体内膜。蓝色负号是一对电子，来自基质中的一个 NADH。先追到氧，暂不让质子回流。','Meet the inner mitochondrial membrane. Follow the two blue electrons from one matrix NADH to oxygen, before any protons return.'],
    ask:['每对电子从 NADH 到氧，向膜间隙净转移几个 H⁺？','How many H⁺ move out per electron pair from NADH to oxygen, before any return?'],
    lecture:[
      ['沿着向上的箭头数一数膜间隙里新添的质子。回流前，四个加四个再加两个，一共十个 H⁺。下方成水的质子另算。','Follow the upward arrows and count the new protons above the membrane. Before any return, four plus four plus two makes ten H⁺. The hydrogens in water are counted separately.', 'water','out'],
      ['倒回入口。复合体 I 接到两个电子，把四个 H⁺ 从基质往外送。','Back at entry, complex I accepts the two electrons and moves four H⁺ out of the matrix.', 'entry','first'],
      ['辅酶 Q 在膜内把这对电子送往 III。图中 III 旁的四个 H⁺ 是整个 Q 循环的净贡献。','Coenzyme Q ferries this pair inside the membrane to III. The four H⁺ at III count the net effect of the Q cycle.', 'third','third'],
      ['接下来换成细胞色素 c 接力。看 Cyt c 一次只带一个蓝点，要送两次。','Now cytochrome c takes over. Watch Cyt c carry just one blue dot at a time. It takes two transfers.', 'cytc','third'],
      ['IV 把电子交给氧，向外送两个 H⁺。按每对电子折算，另有两个基质侧 H⁺ 和半个氧分子一起生成水。','IV hands the electrons to oxygen and moves two H⁺ out. Per electron pair, two other matrix H⁺ and half an oxygen molecule give one water.', 'water','chemical'],
      ['膜间隙的质子浓度更高，电势也更高。四个 H⁺ 顺电化学梯度经合酶回到基质，八位点环转了半圈，外侧还剩六个。','Proton concentration and electric potential are higher outside. Four H⁺ return through ATP synthase, turning the eight-site ring halfway. Six from this batch remain outside.', 'return','angle'],
      ['换成琥珀酸，电子经 II 上的 FAD 进入。II 不泵质子，向外总数就从十个变成六个。','Switch to succinate. Electrons enter through FAD on II. This complex pumps no protons, so the outward total falls from ten to six.', 'water','out',{donor:1}],
      ['同样回流四个，现在还剩两个。把回流改成零试试，右边的转子还会动吗？','Return four again. Just two remain outside. Try setting the return count to zero. Will the rotor still turn?', 'return','outside'],
    ],
  },
  atprotor: {
    p:{ring:0,turns:2},
    setup:['放大刚才的 ATP 合酶。左边是有八个 c 亚基的转子，右边是同一根轴带动的催化位点。让它沿合成方向转两整圈。','Zoom in on ATP synthase. The ring on the left has eight c subunits. The same shaft drives the sites on the right. Turn twice in the synthesis direction.'],
    ask:['c₈ 环转两整圈，合酶向基质释放多少个 ATP？','How many ATP are released into the matrix in two full turns of a c₈ ring?'],
    lecture:[
      ['两圈释放六个 ATP。左边十六个加号记的是回流的质子。为什么两边数目不同？','Two turns release six ATP. The sixteen plus signs on the left count returning protons. Why do the numbers differ?', 'finish','atp'],
      ['回到起点，只盯右图最上方的 β₁。它处在开放态 O。另两个位点已经带着各自的分子。','Rewind and watch only β₁ at the top right. It starts open, O. The other two sites already hold their molecules.', 'start','pocket'],
      ['轴转过一百二十度，β₁ 在松弛态 L 结合 ADP 和无机磷酸。看右下方，另一个位点打开，放出第一个 ATP。','After 120 degrees, β₁ loosely binds ADP and phosphate in state L. At lower right another site opens and releases the first ATP.', 'loose','pocket'],
      ['再转一段，β₁ 进入紧密态 T。这里的 ATP 还被握住，暂时不能算进下面的释放量。','Another step puts β₁ in the tight state T. Its ATP is still bound. Leave it out of the released count below.', 'tight','pocket'],
      ['转满一圈，β₁ 再次打开，交出 ATP。三个催化位点各交出一个。左边每个 c 亚基每圈带过一个质子，一共八个。','After one turn β₁ opens again and lets go of ATP. Each catalytic site has released one. Each c subunit carries one proton per turn, eight in all.', 'one','through'],
      ['转完第二圈，质子是两组八个，ATP 是两组三个。换成十个 c 亚基，会改变哪一边？','Complete a second turn. There are two rows of eight protons and two rows of three ATP. Which side changes if the ring has ten c subunits?', 'finish','atp'],
      ['换成十位点环，仍转两圈。回流二十个质子，仍释放六个 ATP。这里仅算合酶，没算把 ATP 运出线粒体的代价。','Use a ten-site ring for the same two turns. Twenty protons return, yet six ATP are released. These totals cover synthase alone and exclude ATP export.', 'finish','through',{ring:1}],
    ],
  },
}
