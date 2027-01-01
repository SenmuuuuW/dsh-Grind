import { plain, contextOf, incomplete } from './math-lesson.js';
import { dataCue, followData, planData } from './math-data-plan.js';
import { curveCue, regionCue, unbound } from './math-function-read.js';
import { followCurve, planCurve } from './math-function-plan.js';
import { planGeo, followGeo, geoCue, matrixCue, coords } from './math-geometry-plan.js';
import { factsFor, mathState, validateMath } from './math-state.js';
import { equationUse } from './math-request.js';
export { conflict } from './math-conflict.js';
const other = /电阻|电流|电压|电路|信号|卷积|脉冲|傅里叶|传递函数|传输函数|PID|光线|透镜|折射|阻抗|位移|抛体|斜面|弹簧|反射光|合力|洛伦兹|磁场|受力|投影仪|电场|波形|链表|数据结构|邻接矩阵|二叉树|图论|散列表|复杂度|物理量|酶促|学习率|\b(?:circuit|force|signal|convolution|voltage|current|phasor|transfer function|adjacency matrix|linked list|binary tree|machine learning)\b/i;
const unsuitable = /高斯消元|增广矩阵|秩[和与]|矩阵的?秩|零空间|列空间|正交化|矩阵[乘加减除分求转对]|逆矩阵|阶梯形|拉普拉斯矩阵|协方差|拉格朗日|焦点|准线|求逆|矩阵的逆|齐次方程|非齐次方程|三角恒等|三角形全等|二项分布|正态分布|链式法则|3[×*x]3|matrix product|matrix multiplication|row reduction|inverse matrix|Gaussian elimination|matrix rank|linear system|characteristic equation|parabola.*focus|反函数|隐函数|微分方程|偏导数|方向导数|偏微分|不定积分|二重积分|曲面积分|多元函数|概率密度|条件密度|参数方程|极坐标|球坐标|球面|复数|复平面|双曲线|椭圆|曲率|泰勒|高阶导数|特征值|特征向量|正态分布|函数极限|极限定义|概率分布|向量积|叉积|\\int|probability density|implicit function|differential equation|Taylor series|cross product|eigenvalue|eigenvector|Fourier|normal distribution|3d vector/i;
const geometrySpecific = /单位圆|圆周角|线性组合|unit circle|linear combination|垂足|中点|线段|距离|直角|圆心|半径|三角形|平行四边形|圆周|矩阵|投影到|midpoint|perpendicular|triangle|distance to|matrix\b/i;
const mutation = /分段|带符号|抵消|求面积|定积分|围成|面积|相抵|第\s*[一二三四五六七八九十\d]+\s*[段块]|左右|左边|右边|最左|最右|第一象限|上半|下半|[fg]\s*\(\s*x\s*\)\s*=|area|integral|cancel|平移|向[左右上下]|shift|把|改变|改成|调到|变成|替换|换成|换到|换为|变为|改为|换个|再加|再算|上限|下限|区间|移动|拖|移到|挪到|删掉|去掉|移除|加入|斜率|截距|换求|接着|投影|夹角|求导|中位数|平均数|交点|零点|计算|改成|改到|减去|调成|[a-z]\s*=\s*[+-]?[\d.]|change|instead|add|remove|shift|new (?:value|bound)|move|replace|new point|slope|same|now|mean|median/i;
const integralSign = /∫|^.*\bx\s*\^\s*\d+\s*=|直线.{0,10}交点|一次函数|二次函数/;
const unrelated = (s) => !s || other.test(s) || unsuitable.test(s) || equationUse(s) === 'system';
function route(s) {
    if (unrelated(s))
        return;
    if (/三角形|triangle/i.test(s) && /median|中线/i.test(s) && !/数据|data/i.test(s))
        return 'geometry';
    if (dataCue.test(s) || /\b(?:mean|average)\b/i.test(s) && /[\d,]/.test(s))
        return 'data';
    if (matrixCue.test(s) || geometrySpecific.test(s) && geoCue.test(s))
        return 'geometry';
    if (/(?:交点|零点|横轴|相切|根|intersections?|zeros?).{0,70}\bx\s*\(|\bx\s*\(.{0,70}(?:交点|零点|横轴|相切|根|intersections?|zeros?)/i.test(s))
        return 'curve';
    if (regionCue(s) || curveCue.test(s) || unbound(s) || integralSign.test(s))
        return 'curve';
    if (geoCue.test(s) || coords(s).length >= 2 && /(?:[A-Z]|坐标|平面|距离|点|point|vector)/i.test(s))
        return 'geometry';
    if (/\b(?:linear algebra|definite integrals?|functions?|coordinate plane)\b|直角坐标系|^函数$|^统计学$|^线性代数$/i.test(s))
        return 'generic';
}
function score(q) {
    if (q.text.length > 1300 || /数字逻辑|逻辑门|时序电路|数字电路|移位寄存器|采样时钟|输入位串|[01]{3,}.{0,60}[&|^]|\b(?:logic gates?|sequential logic|digital logic)\b/i.test(q.text))
        return 0;
    const s = plain(q);
    if (unrelated(s) || /不要图|不用图|不要画|不想看图|without (?:a )?(?:graph|diagram)|no (?:plot|diagram)/i.test(s))
        return 0;
    if (q.previous?.domain === 'math' && mutation.test(s))
        return 5;
    const hit = route(s);
    if (hit && hit !== 'generic')
        return 4;
    if (hit === 'generic')
        return 2;
    const hint = route(contextOf(q));
    return hint && (mutation.test(s) || /\d.*[、,].*\d/.test(s)) ? 2 : 0;
}
function plan(q) {
    try {
        if (!score(q))
            return;
        const s = plain(q);
        if (q.previous?.domain === 'math') {
            const patch = followData(q) ?? followGeo(q) ?? followCurve(q);
            if (patch)
                return patch;
            if (mutation.test(s) && !route(s))
                return incomplete(q, '要改哪一个对象或数值？', 'Which object and value should change?');
        }
        const hit = route(s) ?? route(contextOf(q));
        if (hit === 'data' || hit === 'generic' && /统计/.test(s))
            return planData(q);
        if (hit === 'geometry' || hit === 'generic' && /几何|代数|algebra|geometry/i.test(s))
            return planGeo(q);
        if (hit === 'curve' || hit === 'generic')
            return planCurve(q);
    }
    catch (e) {
        return incomplete(q, '原题的公式、范围或坐标还不能完整读出。' + (e instanceof Error ? e.message : ''), e instanceof Error ? e.message : 'Check the values and expressions.');
    }
}
export const engine = {
    domain: 'math',
    score, plan,
    guide: 'Use flat named parts. curve {id:"f",kind:"curve",fn:"k*x^2-1",xMin:-3,xMax:3} reads k from vars. Add cross {f:"f",g:"g"} (omit g for zeros), probe/tangent {f,x}, secant {f,x,h}, integral {f,from,to,g?,unsigned?,slices?}. Polynomial regions ≤12: integral {f:"f",g:"g",enclosed:true,unsigned:true} uses every intersection, omit g for the x-axis. For fixed limits use split:true with from,to instead of enclosed. For two curves integrate the signed height f−g. The sign is based on which is higher, regardless of the x-axis. stage 0 roots, 1 first band, 2 first two, omit or 14 for totals. point/vector {x,y}, segment/line/mid {from,to} (mid t between 0 and 1), foot {point,from,to}, polygon {points:[ids]}, circle {center,r}, combine {u,v,op:"sum|difference|dot|project"}, matrix {a,b,c,d,on:[ids]} in row order. series {values:[…]} or scatter {x:[…],values:[…]}, summary {of,show:"mean|median|variance|sample|sd|fit|correlation"}. sweep {on,field,from,to,steps} animates a numeric field. Keep givens exact. Revise by id. Guess only a computed final quantity.',
    check: validateMath,
    study: (scene, zh) => factsFor(mathState(scene, zh), zh),
};
//# sourceMappingURL=math.js.map