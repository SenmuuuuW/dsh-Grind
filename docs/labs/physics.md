# 物理实验的计算约定

条件名、范围、单位、默认值以 `src/model/lecture/physics` 下的模型为准。`study.ts` 中有对应的公式、限制和常见误解。传值范围外会退回讲稿并报错。图示缩放不改变读数。

| 实验 | 学生可能先这样想 | 用图检验 | 限制 |
| --- | --- | --- | --- |
| 浮力 Buoyancy | 越往下压，浮力一定越大 | 拖到半浸、全浸和更深处各松一次。取体积 1 L，液体密度 1000 kg/m³，g = 10 N/kg，蓝线起点依次是 5、10、10 N。再对比密度 600 和 900，稳定时中心高度为 −1 和 −4 cm | 宽槽、恒定水位、10 cm 高的直立等截面物块、透水网架。F浮 = ρ液gV排，F阻 = −10ρ液Vv，V 用 m³。阻力系数 10 s⁻¹ 仅定示范节奏。液面为 0，向上为正，松手中心高度 −18 到 +5 cm。部分浸入阶段半隐式分步，全浸时加速求过界时间，平衡处位置误差低于 10⁻⁸ m 且速度低于 10⁻⁷ m/s 或触底才揭晓。网架从下方只能推不能拉 |
| 抛体 Projectile motion | 到最高点就停了，或两次图像同宽就是同射程 | A、B 用同一尺。无空气阻力时 x = v₀t cos θ，y = h + v₀t sin θ − gt²/2。速度箭头和图线同一时刻取值。20 m 高平抛、初速 20 m/s，g = 10 m/s²，2 s 后落在 40 m | 地面水平，初速向前上方，球心作质点算至第一次触地。对比中较早落地的一条停在触地瞬间，读数是触地前的速度 |
| 弹簧 Spring oscillator | 恢复原长就静止 | ω = √(k/m)，x = A cos ωt，v = −Aω sin ωt，F = −kx。0.2 kg、20 N/m、0.6 m 时，¼ 周期处速率为 6 m/s，½ 周期处 x = −0.6 m，速率为 0。三行纵轴分开标单位 | 水平无摩擦，轻弹簧，在线性范围，从静止开始。左侧压缩时从半周期开始。图上的弹簧圈数示意 |

## 对照资料

[液体与浮力](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/14%3A_Fluid_Mechanics/14.S%3A_Fluid_Mechanics_%28Summary%29) · [抛体运动](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/04%3A_Motion_in_Two_and_Three_Dimensions/4.04%3A_Projectile_Motion) · [简谐运动](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/15%3A_Oscillations/15.S%3A_Oscillations_%28Summary%29) · [线性阻力与二阶方程](https://math.libretexts.org/Bookshelves/Calculus/Calculus_%28OpenStax%29/17%3A_Second-Order_Differential_Equations/17.03%3A_Applications_of_Second-Order_Differential_Equations)。以上链接是 OpenStax 教材的 LibreTexts 版。拖动范围、模拟阻力系数和停稳阈值是本项目的模型选择，不是实测数据。实验只用计算值，没有从资料中取图。

## 逐项核对

题设按下列单位传入，滑块步长仅供手动调节。整数数量的限制按各模型说明。图线、箭头、导师回执和时间条在同一时刻取同一组数。下表中的关键时刻以默认条件列举，改条件后重算。标成示意的运动不能用来量时。练习数据为自拟，资料用于核对原理。

### 热传递与热平衡 Thermal equilibrium (`heat`)

冷热水各取一杯，最后一定是两温度的平均数吗？

$T_*=\frac{m_1T_1+m_2T_2}{m_1+m_2}$ · $\Delta T(t)=\Delta T_0 e^{-t/\tau}$

- 条件范围为热水初温 (hot) 50–95 °C，冷水初温 (cold) 5–45 °C，热水质量 (mass) 100–300 g。
- 读数为左侧水温 °C，右侧水温 °C，已传热量 kJ。隔板导热，不混合，不向外散热。冷水 200 g，比热 4180 J/(kg·K)，热导 20 W/K。 · `half` 温差减半、`equilibrium` 接近平衡
- 根据 [热量交换和热容](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_II_-_Thermodynamics_Electricity_and_Magnetism_%28OpenStax%29/01%3A_Temperature_and_Heat/1.08%3A_Temperature_and_Heat_%28Summary%29)。

### 液体压强 Hydrostatic pressure (`pressure`)

下潜到 2 倍深度，绝对压强也翻倍吗？

$p_g=\rho gh$ · $p=p_0+p_g$

- 条件范围为目标深度 (depth) 0–10 m，液体密度 (fluid) 500–13600 kg/m³，重力加速度 (gravity) 1.6–25 m/s²。
- 读数为当前深度 m，表压 kPa，绝对压强 kPa。液面通大气，液体静止、密度恒定。只算静水压，探头只是用来选取深度。 · `surface` 液面、`half` 一半深度、`target` 目标深度
- 根据 [压强和深度](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/14%3A_Fluid_Mechanics/14.03%3A_Fluids_Density_and_Pressure_%28Part_2%29)。

### 冰的熔化与水的沸腾 Melting and boiling (`phase`)

一直加热，温度也一直升吗？

$Q=Pt$ · $Q=mc\Delta T\quad\text{or}\quad Q=mL$

- 条件范围为冰的质量 (mass) 100–500 g，加热功率 (power) 200–2000 W。
- 读数为温度 °C，液态水质量 g，总吸热量 kJ。标准气压，纯冰从 −20 °C 开始。恒功率全部用来加热，水蒸气离开。质量包括已逸出的蒸气。 · `melting` 熔化一半、`boil` 开始沸腾、`boiling` 汽化一半
- 根据 [比热和相变潜热](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_II_-_Thermodynamics_Electricity_and_Magnetism_%28OpenStax%29/01%3A_Temperature_and_Heat/1.08%3A_Temperature_and_Heat_%28Summary%29)。

### 理想气体状态方程 Ideal gas law (`gas`)

压缩到一半，压强怎么变？

$pV=nRT$ · $v_{\rm rms}\propto\sqrt T$

- 条件范围为热力学温度 (temperature) 200–600 K，气体体积 (volume) 3–8 L。
- 读数为绝对压强 kPa，体积 L，温度 K。0.2 mol 理想气体，K、L、kPa。粒子数与运动示意，只比较平衡态。
- 根据 [气体状态方程](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_II_-_Thermodynamics_Electricity_and_Magnetism_%28OpenStax%29/02%3A_The_Kinetic_Theory_of_Gases/2.02%3A_Molecular_Model_of_an_Ideal_Gas)。

### 匀变速直线运动 Constant acceleration (`motion`)

回到出发点，路程也回到 0 吗？

$x=v_0t+\tfrac12 at^2$ · $v=v_0+at$ · $s=\int_0^t |v|\,dt$

- 条件范围为初速度 (speed) -6–6 m/s，加速度 (acceleration) -3–3 m/s²。
- 读数为位移 m，速度 m/s，路程 m。向右为正，恒加速度，车长示意。速度过 0 时分段累加路程。 · `turn` 换向瞬间、`end` 6 s
- 根据 [恒加速度](https://openstax.org/books/university-physics-volume-1/pages/3-4-motion-with-constant-acceleration)。

### 水平推力与摩擦力 Force & friction (`force`)

推得动和推不动时，摩擦力都等于 μN 吗？

$f=\min(F,\mu mg)$ · $a=(F-f)/m$ · $v=at$

- 条件范围为推力 (force) 0–200 N，质量 (mass) 0.05–20 kg，摩擦系数 (friction) 0–1，重力加速度 (gravity) 1.6–25 m/s²。
- 读数为合力 N，加速度 m/s²，速度 m/s。水平面，从静止推。最大静摩擦系数与动摩擦系数相同。长距离会缩放。 · `start` 开始推、`one` 1 s、`end` 3 s
- 根据 [静摩擦上限](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/06%3A_Applications_of_Newton%27s_Laws/6.04%3A_Friction_%28Part_1%29)。

### 一维碰撞 One-dimensional collision (`collision`)

动量守恒，动能也一定守恒吗？

$m_Au=m_Av_A+m_Bv_B$ · $v_B-v_A=eu$

- 条件范围为甲车质量 (mass1) 0.05–20 kg，乙车质量 (mass2) 0.05–20 kg，甲车初速 (speed) 1–6 m/s，恢复系数 (restitution) 0–1。
- 读数为甲车速度 m/s，乙车速度 m/s，总动量 kg·m/s。沿直线瞬间碰撞，乙车起初静止。忽略外力冲量，车身大小示意。 · `before` 碰前、`impact` 刚碰完、`after` 碰后
- 根据 [冲量、动量和能量](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/09%3A_Linear_Momentum_and_Collisions/9.S%3A_Linear_Momentum_and_Collisions_%28Summary%29)。

### 斜面受力与重力分解 Forces on an incline, weight resolved (`incline`)

沿坡滑下，质量大就一定更快吗？

$N=mg\cos\theta$ · $a=g\max(0,\sin\theta-\mu\cos\theta)$

- 条件范围为倾角 (angle) 10–55 °，摩擦系数 (friction) 0–1，质量 (mass) 0.05–20 kg，重力加速度 (gravity) 1.6–25 m/s²。
- 读数为沿坡加速度 m/s²，摩擦力 N，支持力 N。斜面长 5 m，静止释放，静摩擦上限和滑动摩擦用同一个系数，忽略空气阻力。 · `release` 松手、`half` 经过一半时间、`end` 结束
- 根据 [静摩擦和动摩擦](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/06%3A_Applications_of_Newton%27s_Laws/6.04%3A_Friction_%28Part_1%29)。

### 单摆 Simple pendulum (`pendulum`)

经过最低点时，摆球会停吗？

$\ddot\theta=-\frac gL\sin\theta$ · $v^2=2gL(\cos\theta-\cos\theta_0)$

- 条件范围为摆长 (length) 0.4–3 m，初始摆角 (angle) 5–70 °，重力加速度 (gravity) 1.6–25 m/s²。
- 读数为摆角 °，速率 m/s，周期 s。轻绳、质点、无阻力。角度从竖直方向量，按实际摆幅求周期。 · `release` 松手、`bottom` 最低点、`opposite` 另一端
- 根据 [方程和周期](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/15%3A_Oscillations/15.05%3A_Pendulums) · [大摆幅](https://sites.science.oregonstate.edu/~gibsonn/Teaching/MTH323-010W19/Supplements/nonlin-pendulum.pdf#page=3)。

### 匀速圆周运动 Uniform circular motion (`circular`)

速率不变，怎么还有加速度？

$a=v^2/r$ · $T=2\pi r/v$

- 条件范围为半径 (radius) 0.5–3 m，速率 (speed) 1–5 m/s，质量 (mass) 0.05–20 kg。
- 读数为速率 m/s，向心加速度 m/s²，向心力 N。匀速圆周运动。速度切向，加速度向心，箭头分量纲标示。 · `quarter` ¼ 圈、`half` 半圈、`cycle` 绕一圈
- 根据 [加速度](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/04%3A_Motion_in_Two_and_Three_Dimensions/4.05%3A_Uniform_Circular_Motion)。

### 定滑轮与阿特伍德机 Fixed pulley · Atwood machine (`pulley`)

两边用同一根绳，张力等于哪一边的重量？

$a_A=g\frac{m_A-m_B}{m_A+m_B}$ · $T=m_A(g-a_A)$

- 条件范围为左侧质量 A (mass1) 0.05–20 kg，右侧质量 B (mass2) 0.05–20 kg，重力加速度 (gravity) 1.6–25 m/s²。
- 读数为A 的位移 m，A 的加速度 m/s²，绳的张力 N。轻绳不伸长，轻滑轮无摩擦。A 向下为正，砝码尺寸示意。 · `release` 松手、`half` 经过一半时间、`end` 结束
- 根据 [阿特伍德机](https://phys.libretexts.org/Courses/Fresno_City_College/Physics%3A_A_Foundation_for_Scientists_and_Engineers/05%3A_The_Laws_of_Motion_I/5.05%3A_Applying_Newtons_Laws)。

### 杠杆平衡 Lever & torque (`lever`)

质量更大的那端一定下沉吗？

$\tau=mgr\cos\theta$ · $I\ddot\theta=\tau_R-\tau_L$

- 条件范围为左端质量 (left) 0.05–20 kg，左杆长 (arm) 0.5–3 m，右端质量 (right) 0.05–20 kg，重力加速度 (gravity) 1.6–25 m/s²。
- 读数为左力矩 N·m，右力矩 N·m，合力矩大小 N·m。水平松手，杆无质量，右端固定 2 m。用重力到支点的垂直距离作力臂。 · `release` 松手、`end` 看倾斜方向
- 根据 [力矩和转动惯量](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/10%3A_Fixed-Axis_Rotation__Introduction/10.S%3A_Fixed-Axis_Rotation_Introduction_%28Summary%29)。

### 卫星圆轨道 Circular orbit (`orbit`)

轨道越高，卫星就得跑得越快吗？

$v=\sqrt{GM/r}$ · $T=2\pi r/v$

- 条件范围为距地表高度 (height) 200–40000 km。
- 读数为轨道速率 km/s，向心加速度 m/s²，周期 min。圆轨道。地球半径 6371 km，GM 取 398600.44 km³/s²。卫星放大，忽略其他天体。 · `quarter` ¼ 圈、`half` 半圈、`cycle` 绕一圈
- 根据 [万有引力和 GM](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/13%3A_Gravitation/13.05%3A_Satellite_Orbits_and_Energy) · [JPL](https://ssd.jpl.nasa.gov/astro_par.html)。

### 横波的传播 Transverse wave (`wave`)

绳结会跟着波峰跑吗？

$y=A\sin(2\pi ft-2\pi x/\lambda)$ · $\lambda=v/f$

- 条件范围为频率 (frequency) 0.5–2 Hz，波速 (speed) 2–4 m/s，振幅 (amplitude) 5–25 cm。
- 读数为波长 m，周期 s，标记点位移 cm。右行简谐横波。跟踪原在 2 m 处的同一个绳结，竖直位移用 cm。 · `crest` 结在波峰、`quarter` 过平衡位置、`trough` 结在波谷
- 根据 [横波方程](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/16%3A_Waves/16.03%3A_Mathematics_of_Waves)。

### 声波的疏密变化 Longitudinal sound wave (`sound`)

空气质点会从声源一路跑到耳边吗？

$\lambda=c/f$ · $s=A\sin(2\pi f(t-x/c))$

- 条件范围为频率 (frequency) 250–750 Hz，位移振幅 (amplitude) 5–25 μm。
- 读数为波长 m，周期 ms，波速 m/s，红点位移 μm。约 20 °C 的空气，声速 343 m/s。微米级振动放大、放慢，跟踪质点的平衡位置不动。 · `dense` 红点在密部中心、`right` 红点最靠右、`cycle` 经过 1 周期
- 根据 [纵波](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/17%3A_Sound/17.02%3A_Sound_Waves)。

### 波的叠加与干涉 Wave interference (`interference`)

波峰遇到波谷一定会完全抵消吗？

$y=y_1+y_2$ · $A^2=A_1^2+A_2^2+2A_1 A_2\cos\phi$

- 条件范围为振幅 A₁ (a) 0.5–3 cm，振幅 A₂ (b) 0.5–3 cm，相位差 (phase) 0–360 °。
- 读数为合振幅 cm，标记点合位移 cm。两列正弦波都向右，频率 0.5 Hz，波长 4 m。在 2 m 处把同一时刻的位移相加。 · `quarter` ¼ 周期、`half` ½ 周期、`cycle` 1 周期
- 根据 [叠加原理](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/Book%3A_University_Physics_I_-_Mechanics_Sound_Oscillations_and_Waves_%28OpenStax%29/16%3A_Waves/16.06%3A_Interference_of_Waves)。

### 法拉第电磁感应定律 Faraday’s law of induction (`induction`)

磁通量最大那一刻，电流也最大吗？

$\Phi=AB_0\cos(2\pi ft)$ · $\mathcal{E}=-d\Phi/dt$ · $I=\mathcal{E}/R$

- 条件范围为初始磁场 B₀ (field) -100–100 mT，频率 f (frequency) 0–1 Hz。
- 读数为磁通量 Φ mWb，感应电动势 ε mV，感应电流 I mA。单匝线圈，面积 0.01 m²，电阻 10 Ω，磁场垂直线圈平面，忽略自感。 · `initial` 初始、`quarter` ¼ 周期、`half` ½ 周期、`reverse` ¾ 周期
- 根据 [法拉第定律](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_II_-_Thermodynamics_Electricity_and_Magnetism_%28OpenStax%29/13%3A_Electromagnetic_Induction/13.09%3A_Electromagnetic_Induction_%28Summary%29)。

### 点电荷的电场 Electric field of a point charge (`field`)

试探电荷换号，电场也反过来吗？

$E_r=kQ/r^2$ · $\mathbf F=q\mathbf E$

- 条件范围为源电荷 Q (source) -4–4 nC，距离 r (radius) 0.25–1 m，试探电荷 q (probe) -2–2 nC。
- 读数为电场强度大小 N/C，电场力大小 nN。真空点电荷，试探电荷不改变源电荷位置。箭头只作示意，图中不模拟粒子运动。
- 根据 [点电荷与场强](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_II_-_Thermodynamics_Electricity_and_Magnetism_%28OpenStax%29/05%3A_Electric_Charges_and_Fields/5.09%3A_Electric_Charges_and_Fields_%28Summary%29)。

### 磁场中的质子 Proton in a magnetic field (`magnetic`)

磁力一直推着质子，速率会增大吗？

$\mathbf F=q\mathbf v\times\mathbf B$ · $r=mv/(q|B|)\quad(B\ne 0)$

- 条件范围为初速 v (speed) 100–200 km/s，磁感应强度 B (field) -2–2 mT。
- 读数为轨道半径 m，周期 μs，磁力大小 ×10⁻¹⁷ N。初速度垂直均匀磁场，忽略其他作用。B 为 0 时走直线。速度用 km/s，磁场用 mT，运动放慢。 · `quarter` ¼ 圈、`half` 半圈、`cycle` 绕一圈
- 根据 [磁力](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_II_-_Thermodynamics_Electricity_and_Magnetism_%28OpenStax%29/11%3A_Magnetic_Forces_and_Fields/11.09%3A_Magnetic_Forces_and_Fields_%28Summary%29)。

### 凸透镜成像 Converging lens (`lens`)

把物体移到焦点以内，还能在屏上找到清晰的像吗？

$\frac1f=\frac1u+\frac1v$ · $m=-v/u$

- 条件范围为物距 u (distance) 5–50 cm，焦距 f (focal) 10–20 cm。
- 读数为像距 v cm，放大率 m 。薄凸透镜，近轴光线。长度用 cm，光路逐段画出，时间不代表光速。物在焦点时出射光平行。
- 根据 [薄透镜公式](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_III_-_Optics_and_Modern_Physics_%28OpenStax%29/02%3A_Geometric_Optics_and_Image_Formation/2.05%3A_Thin_Lenses)。

### 光电效应 Photoelectric effect (`photoelectric`)

频率不够高时，把灯调亮就能打出电子吗？

$E=hc/\lambda$ · $K_{\max}=E-W\quad(E\ge W)$

- 条件范围为波长 (wavelength) 200–800 nm，逸出功 (work) 1–5 eV，相对光子通量 (flux) 1–4 ×。
- 读数为光子能量 eV，截止波长 nm，最大动能 eV。单光子近似，波长用 nm，能量用 eV。光子数表示相对通量，路径、时间、粒子大小示意。
- 根据 [光子与电子](https://phys.libretexts.org/Bookshelves/University_Physics/University_Physics_%28OpenStax%29/University_Physics_III_-_Optics_and_Modern_Physics_%28OpenStax%29/06%3A_Photons_and_Matter_Waves/6.03%3A_Photoelectric_Effect)。
