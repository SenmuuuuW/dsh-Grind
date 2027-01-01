# 化学 · 把计数、形状和变化分开看

静态结构式仍然使用 `molecule`。需要核对原子、转动投影、看曲线上的同一时刻时，再用 `physics` 或 `tune`。浓度、体积、时间和温度都限于下列理想化算例。这里没有实验操作指引。

1. 配平 H₂、O₂ 和水，只示范原子守恒。先让 1 个氢分子、1 个氧分子对应 1 个水分子，再把水改为 2，最后氢分子也改为 2。移动顺序只为看清计数。
2. 分子形状只支持 CO₂、H₂O 和 CH₄。相邻单位向量的点积决定键角，视角改变后空间夹角保持不变。水的 104.5° 为已知近似值，不从孤对数硬算。
3. 平衡先看 1 s 瞬间的跳变。A 初始 0.4、B 初始 0.6 mol/L。只加 0.6 mol/L 的 A，A 跳到 1，B 不跳，最后 B 趋近 0.96 mol/L。横轴把扰动前的 1 s 放宽，前后刻度不同。
4. 滴定只算一元强酸和强碱的理想稀溶液。碱滴进酸、酸滴进碱都行，用 `order` 选。D 用 mol/L。碱过量时用等价形式 2Kw/(√(D²+4Kw)−D)，避免相消。浓度均为 0.1 mol/L，酸 25 mL 时当量体积为 25 mL，pH 为 7。pH 曲线另在当量点附近密集取样。
5. 一级反应每过一个半衰期，减少的是当时浓度的一半。起初 1 mol/L，半衰期 2 s 时，第 4 s 剩 0.25 mol/L。

## 逐项核对

题设按下列单位传入，滑块步长仅供手动调节。整数数量的限制按各模型说明。图线、箭头、导师回执和时间条在同一时刻取同一组数。下表中的关键时刻以默认条件列举，改条件后重算。标成示意的运动不能用来量时。练习数据为自拟，资料用于核对原理。

### 化学方程式配平 Balancing chemical equations (`balancing`)

氢原子数对上了，方程式就配平了吗？

$a\,\mathrm{H_2}+b\,\mathrm{O_2}\longrightarrow c\,\mathrm{H_2O}$ · $2a=2c,\quad 2b=c$

- 条件范围为氢分子数 (hydrogen) 1–4，氧分子数 (oxygen) 1–3，水分子数 (water) 1–4。
- 读数为两边原子数 ，还缺 H ，还缺 O 。只核对氢、氧和水的原子数。正整数系数。缺数取右边减左边，负数表示左边多。 · `start` 先数两边、`separate` 拆开计数、`arrive` 逐个对上、`end` 核对余缺
- 根据 [OpenStax · 配平方程式和系数](https://openstax.org/books/chemistry-2e/pages/4-1-writing-and-balancing-chemical-equations)。

### 分子形状与键角 Molecular geometry (`vsepr`)

把三个原子的分子转个方向看，都是一条直线吗？

$\cos\theta=\frac{\mathbf u\cdot\mathbf v}{\lVert\mathbf u\rVert\,\lVert\mathbf v\rVert}$

- 条件范围为分子 (species) 0–2，起始视角 (azimuth) -180–180 °。
- 读数为空间键角 °，相连原子数 ，中心原子孤对数 。只对比 CO₂、H₂O、CH₄。水的角度近似为 104.5°，甲烷取正四面体。用实测近似值和理想几何建模，不计算分子能量。 · `start` 初始视角、`side` 转到侧面、`end` 转过 140°
- 根据 [OpenStax · VSEPR 和分子形状](https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity)。

### 化学平衡的扰动 Chemical equilibrium (`equilibrium`)

瞬间增加 A，B 的浓度也会跟着跳高吗？

$A\rightleftharpoons B,\quad \frac{dB}{dt}=k_f A-k_r B$ · $B=B_\infty+(B_0-B_\infty)e^{-(k_f+k_r)(t-1)}\quad(t\ge1)$ · $B_\infty=(A+B)k_f/(k_f+k_r)$

- 条件范围为增加 A (add) 0.1–1.5 mol/L，正向速率常数 (forward) 0.1–1.8 s⁻¹，逆向速率常数 (reverse) 0.1–1.8 s⁻¹。
- 读数为B 的浓度 mol/L，A 的浓度 mol/L，正向速率 mol/(L·s)，逆向速率 mol/(L·s)。抽象的双向一级反应，定温定容。初始总浓度 1 mol/L，1 s 瞬时增加 A，之后总浓度守恒。末帧在扰动后 10 个时间常数。 · `initial` 原平衡、`jump` 刚加完 A、`half` 变化到一半、`late` 接近新平衡
- 根据 [LibreTexts / University of Toronto · 浓度扰动](https://chem.libretexts.org/Courses/University_of_Toronto/Chemistry%3A_Physical_Principles/07%3A_Equilibrium_Fundamentals/7.05%3A_Shifting_Equilibria_-_Le_Chateliers_Principle) · [OpenStax · 动态平衡](https://openstax.org/books/chemistry-2e/pages/13-summary) · [OpenStax · 一级动力学](https://openstax.org/books/chemistry-2e/pages/12-4-integrated-rate-laws)。

### 酸碱滴定曲线 Acid–base titration curve (`titration`)

每次滴进同样多，pH 也会每次变一样多吗？

$D=\frac{c_a V_a-c_b V_b}{V_a+V_b}$ · $[H^+]=\frac{D+\sqrt{D^2+4K_w}}{2}$ · $\mathrm{pH}=-\log_{10}([H^+]/1\,\mathrm{M})$

- 条件范围为酸浓度 (acid) 0.01–0.2 mol/L，碱浓度 (base) 0.01–0.2 mol/L，锥形瓶里的体积 (initial) 10–50 mL，最多加到 (maxVolume) 10–150 mL，谁滴进谁 (order) 0 碱滴进酸、1 酸滴进碱。
- 读数为pH ，加入体积 mL，当量体积 mL，酸的过量 mmol。一元强酸、强碱等物质的量反应。25 °C，Kw=10⁻¹⁴ (mol/L)²，浓度代替活度，体积可加。只画计算曲线。 · `start` 还没滴、`before` 差 1%、`eq` 当量点、`after` 多 1%、`end` 加到上限
- 根据 [OpenStax · 酸碱滴定](https://openstax.org/books/chemistry-2e/pages/14-7-acid-base-titrations)。

### 一级反应与半衰期 First-order reaction (`firstorder`)

过了 2 个半衰期，剩下的量会变成 0 吗？

$[A](t)=[A]_0\,2^{-t/t_{1/2}}$ · $v=\ln(2)[A]/t_{1/2}$

- 条件范围为半衰期 (half) 0.5–6 s，初始 A (initial) 0.1–2 mol/L。
- 读数为A 剩余 mol/L，已生成 B mol/L，反应速率 mol/(L·s)。定容、恒温、不可逆的一级反应 A → B，初始 B 为 0。图中时间单位 s。 · `initial` 开始、`first` 过 1 个半衰期、`second` 过 2 个半衰期、`end` 12 s
- 根据 [OpenStax · 积分速率方程与半衰期](https://openstax.org/books/chemistry-2e/pages/12-4-integrated-rate-laws)。
