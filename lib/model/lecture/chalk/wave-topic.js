import { clean } from './wave-equation.js';
export const noPicture = /不(?:需要|要|必|用|许)(?:画|图|绘制)|只(?:说|要|用)文字|无需(?:绘制|图)|no (?:diagram|plot|graph)|without (?:a )?(?:graph|diagram|picture)/i;
/** Leave finite-boundary modes, optics, electrical waveforms and sampled signals to their own engines. */
export const elsewhere = /弹簧|单摆|心跳|心率|压力波形|mass.spring|pendulum|量子|电子云|薛定谔|波函数坍缩|概率波|粒子波|物质波|双缝|衍射|干涉条纹|光程|光波|微波炉|驻波比|电磁波|驻波管|空气柱|开管|闭管|固定弦|弦长|两端固定|固定端|自由端|反射波|波的反射|反射系数|折射|多普勒|行波管|行波电机|声强级|分贝|声压级|纵波|球面波|水波|波导|波包|群速|傅里叶|频谱|矩形波|方波|脉冲|数字信号|采样|调制|相量|交流电|电流|电压|谐振电路|RLC|电路|整流|波特图|示波器|节拍|拍号|节奏|拍摄|拍照|照片|博弈|quantum|Doppler|Schr.dinger|standing.wave ratio|spherical wave|longitudinal|strings? fixed|fixed (?:ends?|boundar)|double.slit|light waves?|radio wave|voltage|phasor|bandwidth|carrier signal|sampling|square wave|circuit|beats per minute|heartbeats?|rhythm|drumbeats?/i;
const explicit = /行波|驻波|波节|波腹|简谐波|简谐横波|机械波|横波|绳波|弦波|弦上的波|波动图|波形图[与和跟]|振动图[象像]?与波|波的传播|波[速长].{0,7}(?:频率|周期|波长|波速)|波源.{0,15}(?:叠加|相位|振幅|频率|传播)|正弦(?:形)?波.{0,20}(?:传播|叠加|向左|向右|波长|波速|干涉)|相消干涉|相长干涉|波[的形]?(?:干涉|叠加)|两(?:个|列|束|路|支)?(?:简谐|反向|同向|同频|等幅|相干|相向|正弦|声)?波|拍频|拍现象|拍音|拍的产生|声波的拍|波在走|波峰.{0,8}质点|介质.{0,4}(?:跟着|随).{0,4}波|音叉.{0,35}(?:拍|差频|同频)|(?:travel+ing|standing|stationary|transverse|harmonic|counter.?propagating) waves?|wave (?:speed|interference|propagation|superposition)|(?:superposition|interference) of .{0,22}waves?|beat frequency|acoustic beats?|beats (?:of|between)|two .{0,24}waves?/i;
const clue = /波|频率|周期|相位|振幅|振动|位移|波峰|质点|绳结|音叉|干涉|叠加|拍|传播|λ|波速|wavelength|oscillat|\bwaves?\b|frequency|amplitude|phase|Hz|[xt]\s*=/i;
const numeric = /(?:Hz|赫兹|赫|m\s*\/\s*s|米每秒|(?:频率|振幅|波速|波长).{0,4}\d|[ωλ]\s*=)/i;
export function topic(s) {
    if (!s || s.length > 1400 || noPicture.test(s) || elsewhere.test(s))
        return 0;
    for (const m of s.matchAll(/(?:sin|cos)\s*\(((?:[^()]|\([^()]*\))*)\)/ig)) {
        if (/[x]/i.test(m[1]) && /t/i.test(m[1]))
            return 5;
    }
    if (explicit.test(s))
        return 4;
    if (numeric.test(s) && /(?:音叉|声源|拍|相向|介质|行进|传播|波源|振幅|传播方向|叠加|波速|波长|λ|wave|beats?\b|tuning forks?)/i.test(s))
        return 3;
    return 0;
}
export function choose(q) {
    const s = clean(q.text), ctx = clean(q.context);
    if (!s || s.length > 1400 || noPicture.test(s) || elsewhere.test(s))
        return;
    if (/双缝|干涉条纹|光程差|薄膜干涉|量子叠加|叠加态|量子干涉|电磁波|光学|double.slit|quantum|optics/i.test(ctx) &&
        !/绳|弦|机械波|音叉|声源|机械振动|tuning fork|string wave/i.test(s))
        return;
    const a = topic(s), b = topic(ctx);
    if (a) {
        if (b && numeric.test(ctx) && !/\d|π/.test(s))
            return { score: 3, text: ctx.includes(s) ? ctx : s + ' ' + ctx };
        return { score: a, text: s };
    }
    if (b && clue.test(s))
        return { score: 2, text: ctx.includes(s) ? ctx : s + ' ' + ctx };
}
//# sourceMappingURL=wave-topic.js.map