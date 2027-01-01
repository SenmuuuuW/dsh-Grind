/** 单位换成话再交给语音：「3 mmol」念成「3 米 mol」，「mL」「mol」不出声。字幕不变。 */
import { describe, expect, it } from 'vitest'

import { aloudOf, shownOf } from '../../src/model/lecture/said.js'

const heard = (say: string): string => aloudOf(say, true)

describe('单位念成话', () => {
  it.each([
    ['取 3 mmol 溶质，加到 50 mL 水里。', '取 3 毫摩尔溶质，加到 50 毫升水里。'], ['加 30ml 水，一共 2 mol。', '加 30 毫升水，一共 2 摩尔。'], ['300 mmol', '三百毫摩尔'],
    ['浓度是 0.06 mmol/mL。', '浓度是 0.06 毫摩尔每毫升。'], ['速率 0.1 mol/(L·s)', '速率 0.1 摩尔每升秒'], ['0.1 mol·L⁻¹', '0.1 摩尔每升'], ['8.31 J/(mol·K)', '8.31 焦每摩尔开尔文'],
    ['电压 5 V，电流 20 mA，电阻 5 kΩ。', '电压 5 伏，电流 20 毫安，电阻 5 千欧。'], ['9.8 m/s²', '9.8 米每二次方秒'], ['5 kg·m²/s²', '5 千克平方米每二次方秒'], ['5 N·m 和 5 A·h', '5 牛米和 5 安时'],
    ['5 cm²、5 dm³', '5 平方厘米、5 立方分米'], ['-5 ℃ 到 37 °C', '负 5 摄氏度到 37 摄氏度'], ['取 3-5 mL', '取 3 到 5 毫升'], ['5 元/kg，20 个/mL', '5 元每千克，20 个每毫升'],
    ['单位是 mol 和 mmol/mL', '单位是摩尔和毫摩尔每毫升'], ['每 mol 有 1000 mL', '每摩尔有一千毫升'], ['质量/kg', '质量，千克'],
    ['c = 3 mmol / 50 mL = 0.06 mmol/mL', 'c 等于 3 毫摩尔除以 50 毫升等于 0.06 毫摩尔每毫升'], ['5 m = 500 cm', '5 米等于五百厘米'], ['面积 = 3 m × 2 m = 6 m²', '面积等于 3 米乘 2 米等于 6 平方米'],
    ['质量 5×10⁻³ mol', '质量 5 乘 10 的负 3 次方摩尔'], ['6.02×10²³ 个', '6.02 乘 10 的 23 次方个'], ['取 $5$ mL', '取 5 毫升'],
  ])('%s', (say, aloud) => { expect(heard(say)).toBe(aloud) })

  it.each([
    ['3\\ \\text{mmol}', '3 毫摩尔'], ['3\\text{ m}\\text{mol}', '3 毫摩尔'], ['3 mmol', '3 毫摩尔'], ['5\\,\\mathrm{mL}', '5 毫升'], ['0.1\\ \\mathrm{mol\\cdot L^{-1}}', '0.1 摩尔每升'], ['\\mathrm{18\\,g\\cdot mol^{-1}}', '18 克每摩尔'],
    ['8.31\\ \\mathrm{J/(mol\\cdot K)}', '8.31 焦每摩尔开尔文'], ['9.8\\ \\text{m/s}^2', '9.8 米每二次方秒'], ['25\\ ^\\circ\\mathrm{C}', '25 摄氏度'], ['37^{\\circ}C', '37 摄氏度'], ['5\\ \\text{k}\\Omega', '5 千欧'], ['5\\ \\mu\\text{m}', '5 微米'],
    ['\\frac{\\text{mol}}{\\text{L}}', '摩尔每升'], ['\\frac{3\\ \\text{mmol}}{50\\ \\text{mL}}', '3 毫摩尔除以 50 毫升'], ['5\\times10^{-3}\\ \\text{mol}', '5 乘 10 的负 3 次方摩尔'], ['\\text{加 5 mL 水}', '加 5 毫升水'],
  ])('公式里的也一样：%s', (tex, aloud) => { expect(heard(`$${tex}$`)).toBe(aloud) })

  it.each([
    ['重力 mg 往下', '重力 mg 往下'], ['2 m = 6，那 m 是 3', '二 m 等于 6，那 m 是 3'], ['2 A + B → C', '二 A 加 B 到 C'], ['先填 1s 轨道，再填 2 s 轨道', '先填 1s 轨道，再填 2 s 轨道'], ['电子排布 1s²2s²2p⁶', '电子排布 1s²2s²2p⁶'],
    ['当 $x=3$ A 点在上面', '当 x 等于 3 A 点在上面'], ['图 2 A 部分', '图 2 A 部分'], ['北纬 30°13′', '北纬 30 度 13 分'], ['pH 是 7.4', 'pH 是 7.4'], ['$x_1$ A', 'x 1 A'], ['$P^{-1} A P$', 'P 的逆 A P'], ['$F = 2mg$', 'F 等于二 m g'],
    ['$v_{\\text{cm}} = 2$', 'v cm 等于 2'], ['$x_{\\text{min}}$', 'x min'], ['$2\\mathrm{A} + \\mathrm{B} \\to \\mathrm{C}$', '2 A 加 B 到 C'], ['$\\int_0^1 x\\,\\mathrm{d}x$', '从 0 到 1 积分，x d x'],
  ])('不是单位的、说不准的不动：%s', (say, aloud) => { expect(heard(say)).toBe(aloud) })

  it('字幕还是写单位的记号；英文照原样', () => {
    expect(shownOf('加 30 mL 水，5 kg·m²。', true)).toBe('加 30 mL 水，5 kg·m²。')
    expect(shownOf('6.02×10²³ 个', true)).toBe('$6.02 \\times 10^{23}$ 个')
    expect(aloudOf('Add 30 mL of water.', false)).toBe('Add 30 mL of water.')
  })
})
