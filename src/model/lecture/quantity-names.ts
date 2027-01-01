/** 连着写的量名：Vmax、Km、VBE、IC、RE。旁边的公式里下标是放低的，话里、表里、图上也放低，不然像两样东西。 */

/** 在哪儿见到都是量名的。「10 Km」是公里。 */
const EVERYWHERE = 'V(?:max|min|out|in|ref|th|pp|rms|[cC]{2}|EE|DD|SS|BB|BE|CE|CB|GS|DS)|[uU](?:be|ce|gs|ds|BE|CE|GS|DS)|r(?:be|ce|ds)|[vuVU][+\\-−](?=\\s*[=≈])|(?<=[=≈]\\s*)[vuVU][+\\-−](?![\\w+\\-−])|(?<!\\d\\s?)(?:K(?:m|eq|sp|cat)|kcat)'
/** 讲电路的时候才是量名：平时 IC 是芯片、VC 是维生素、R1 可以是寄存器。 */
const IN_CIRCUIT = 'X[LC]|[uU][LRC]|[Vv](?:BEQ|CEQ|be|ce|[BCEGDbcegdioTAπ]|[1-9])|I(?:BQ|CQ|EQ|[BCEDGL]|[1-9])|i(?:[bcedo]|[1-9])|R(?:[BCEDGSLFiofg]|in|out|[1-9])|[vuVU][+\\-−]|r(?:[iobcedπ])|gm|[uU](?:[oisbce]|cc)|A(?:[uvi]|us|vs)|C(?:[ioeE]|[1-9])|[DQLT][1-9]'
const NOT_NAMES = '(?!\\s*(?:(?:就?是|指|即)?(?:一?[种块片])?集成|电路|组态|接法|认证|放大|耦合|滤波|低通|高通|低频|高频|网络|回路|环节|常数|时间|复?阻抗|相移|移相|(?:串并?|并)联|桥式|选频|一阶|暂态|积分|微分|充电|放电|充放电|芯片|振荡|circuits?|filters?|coupl|networks?|time|chips?|oscillat))'
/** 连字符、路径后面的不算；「=-gm」的负号、「RC//RL」的并联算。 */
const AHEAD = '(?<![a-zA-Z_\\\\$.@#]|(?<!/)/|(?<![=(（\\s*·])-)'
/** 讲电路时「vo/vi」是两个电压相除。 */
const AHEAD_CIRCUIT = AHEAD.replace('(?<!/)/', '(?<![/a-zA-Zα-ω\\d)])/')
const BEHIND = '(?![\\w(π-]|\\.[a-zA-Z])'
const ALWAYS = new RegExp(`${AHEAD}(?:${EVERYWHERE})${BEHIND}`, 'g')
const CIRCUIT = new RegExp(`${AHEAD_CIRCUIT}(?:${EVERYWHERE}|(?<!\\d)(?:${IN_CIRCUIT})${NOT_NAMES})${BEHIND}`, 'g')
const TIMES = '\\s?\\*\\s?(?=[(a-zA-Z$])'
const ALWAYS_TIMES = new RegExp(`(${ALWAYS.source})${TIMES}`, 'g')
const CIRCUIT_TIMES = new RegExp(`(${CIRCUIT.source})${TIMES}`, 'g')
const ABOUT_CIRCUITS = /(?:直流|交流)(?:通路|接?地)|(?<!集成|数字|逻辑|印刷)电路(?!板)|运放|运算放大|[同反]相(?:输入)?端|虚[短断]|[开闭]环增益|反馈(?:电阻|分压|网络|系数)|二极管|整流|滤波|导通|截止|阳极|阴极|负载电[流压]|R_\{?[LBCE]|小信号|等效电路|混合\s?π|中频|电压增益|输[入出]电阻|[容感电]抗|(?:inductive|capacitive)\s+reactance|(?:耦合|旁路)电容|共[射基集]|\d\s?(?:[μµ]F|[mμµ]A)(?![a-zA-Z])|集电极|发射极|射极|基极|三极管|晶体管|偏置|栅极|漏极|k\s?Ω|collector|emitter|transistor|\bBJT|MOSFET|(?<![a-zA-Z])V_?\{?(?:\\mathrm\{)?(?:BE|CE|CC|GS|DS)(?![a-zA-Z])/i

export const aboutCircuits = (text: string): boolean => ABOUT_CIRCUITS.test(text)
/** `write` 决定写成 `$V_{\mathrm{CC}}$` 还是图上用的 `V_(CC)`。 */
export const lowerNames = (text: string, circuit: boolean, write: (head: string, low: string) => string): string =>
  // 「gm*ube」的乘号
  text.replace(circuit ? CIRCUIT_TIMES : ALWAYS_TIMES, '$1·').replace(circuit ? CIRCUIT : ALWAYS, (name: string) => write(name[0]!, name.slice(1)))
/** 话里的：只动 `$…$` 和代码外面的，写成公式。 */
export const namesInText = (text: string): string => {
  const circuit = aboutCircuits(text)
  return text.split(/(\$[^$\n]+\$|`[^`\n]*`)/).map((piece, i) => (i % 2 === 1 ? piece : lowerNames(piece, circuit, (head, low) => `$${head}_{${low.length > 1 ? `\\mathrm{${low}}` : low}}$`))).join('')
}
/** 图上的字。 */
export const namesOnFigure = (text: string, circuit: boolean): string => lowerNames(text, circuit, (head, low) => `${head}_(${low})`)
