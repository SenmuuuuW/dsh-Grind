import { normal } from './exchange-read.js';
export const amountsMissing = '请给出每个状态的期初量或初始分布，零也要写明。Give the full starting distribution, including zeros.';
export const directionsMissing = '需要每个方向的比例，或一张完整转移矩阵。未转出的默认留在原地。Give directed rates or a transition matrix.';
export const changing = /删除|断开|去掉|取消|删掉|清零|增加|加上|新增|改成|改为|改初始|改初值|调成|调到|换成|设为|变为|换到|改到|调整为|变成|反向|反过来|对调|交换方向|翻倍|加倍|减半|再连|改走|如果|change|set .+ to|reverse|add |remove|drop |instead|what if|halve|double/i;
export const seeking = /回到|第\s*\d+\s*(?:个)?(?:步|期|年|月|天|轮|周)|看.{0,6}(?:步|期|年|月|天|轮|周)|下一(?:期|步|天|周|轮)|下个月|下1(?:个月|期|步|天|轮)|长期呢|能稳定|会稳定|收敛吗|会收敛|平稳分布|稳态呢|周期呢|几期后|再过|再走|再算|回退|initial state|next step|after \d|step \d|back to|stationary distribution|long.run/i;
export const chain = /马尔[可科]夫(?:链|过程|模型|转移)|马氏链|平稳分布|稳态分布|(?:概率|状态)?转移概率矩阵|概率转移|转移概率|行随机矩阵|列随机矩阵|(?:状态|马氏|马尔可夫)转移矩阵|^转移矩阵|有限状态链|markov chain|stationary distribution|steady.state distribution|transition (?:probability )?matrix|transition probabilities|stochastic matrix/i;
const entry = /人口迁移|两地迁移|迁移矩阵|地理迁移|岛际迁移|迁入迁出|通勤(?:流动|[：:])|单车调度|单车流动|人口流动模型|人口流动与迁移|区域间人口流动|migration matrix|population migration|commuter flows?|commuter model/i;
const avoid = /只要(?:文字|定义)|只讲定义|不要图|不用画|不必画|无需图|不需要图|不想看图|no diagram|without a (?:graph|figure|diagram)|图论|邻接矩阵|邻接表|马尔[可科]夫决策|隐马尔[可科]夫|强化学习|蒙特卡[洛罗]|连续时间|连续型|转移核|状态转移方程|状态空间模型|自动机|有限状态机|时序电路|路径采样|模拟一条|个体轨迹|随机抽|一条轨迹|信号与系统|动态规划|一阶系统|化学反应|化学平衡|传染|实验操作|基因|细菌|病毒|传染病|网络丢包|排队|工序|转移支付|转移学习|网络吞吐|碰撞|碰撞率|折扣|利率|弹性|折现|税率|\b(?:MDP|HMM|MCMC|CTMC|FSM|BFS|DFS|TCP)\b|hidden markov|monte carlo|decision process|continuous.time|markov inequality|sample path/i;
export function score(q) {
    if (!q.text.trim() || q.text.length > 2600 || avoid.test(q.text))
        return 0;
    const text = normal(q.text);
    const rates = /%|0\.\d+|\d+\/\d+|概率|比例|率为/.test(text);
    const route = /→|流到|流向|迁到|迁往|转到|转移到|搬到|迁回|回到|转入|转出|(?:%|\d)\s*(?:的)?(?:车|人|居民)?\s*(?:去|到)|从.{1,8}到|[甲乙丙丁A-Za-z]\s*到\s*[甲乙丙丁A-Za-z]|sends?|transfers?|moves? to/i.test(text);
    const recurrent = /每(?:个)?(?:月|期|年|季|周|天|日|步|轮|次)|\d+\s*(?:年|期|月|天|步|轮|周|次)|下个月|明年|下期|per (?:period|step|year|month)|after \d+ (?:months?|years?|steps?)/i.test(text);
    if (q.previous?.domain === 'exchange' && (changing.test(text) || seeking.test(text) || route && rates || /^\s*\d+\s*(?:期|步|个月|月|年|轮|天|周)后/.test(text)))
        return 4;
    if (chain.test(text) || entry.test(text))
        return 4;
    if (avoid.test(q.context))
        return 0;
    if (/定积分|被积函数|高度差|抛物线|交点|积分上下限|∫|\\int\b|enclosed area|definite integral/i.test(text) &&
        !/迁移|转移|概率|通勤|流动/.test(text))
        return 0;
    if (route && rates && (recurrent || /流向|迁到|迁往|转到|转移到|搬到|迁回|转出|转入|流动|迁移|概率|分布|状态|人流|通勤|单车|平衡|长期|收敛/.test(text)))
        return 4;
    if ((chain.test(q.context) || entry.test(q.context)) && (route || rates || recurrent || /\[\s*\[|转移率|平稳|长期|收敛|周期性/.test(text)))
        return 3;
    if (/^[^→。\n]{0,45}转移矩阵/.test(text) && /\[\s*\[|初始分布|转移概率/.test(text))
        return 3;
    if (route && rates && (text.match(/→/g)?.length ?? 0) > 1 && /[=有:]\s*\d+/.test(text))
        return 3;
    return 0;
}
//# sourceMappingURL=exchange-topic.js.map