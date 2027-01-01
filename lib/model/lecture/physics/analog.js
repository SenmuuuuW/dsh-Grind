const course = /模电|模拟电子|模拟电路|电子线路|analog(?:ue)? (?:electronics|circuits)|电子技术基础/i;
const transistor = /三极管|双极(?:型|结)?晶体管|共(?:发)?射(?:极)?|基极|发射极|集电极|射极跟随|NPN|\bBJT\b|common[- ]emitter|collector|base current|transistor/i;
const otherDevice = /场效应|栅极|漏极|源极|共源|共漏|共栅|MOS|FET|真空管|电子管/i;
const q = /(?:[VU]_?CE.{0,18}I_?C|I_?C.{0,18}[VU]_?CE)|静态(?:工作)?点|静态偏置点|[Qq]\s*点|直流负载线|直流工作点|工作点(?:落|位于|在哪|过[高低]|偏[高低]|移到|靠近)|\bQ[- ]?point\b|quiescent (?:point|current)|(?:dc |bias )?operating point|dc load line/i;
const acShort = /直流电源.{0,6}短路|(?:耦合|旁路)电容.{0,6}短路|将.{0,6}直流电源置零/;
const gain = /高频(?:交流)?等效|high[ -]frequency (?:equivalent|model)|(?:电源|电容).{0,6}短路.{0,26}(?:受控源|代替三极管)|小信号|受控(?:电流)?源|交流地|交流图里接地|交流接地|交流(?:通路|等效)|混合\s*(?:π|pi)|微变等效|r[_ ]?(?:π|(?:pi|be)\b)|跨导|small[- ]signal|hybrid[- ]?pi|AC equivalent/i;
const clipping = /(?:输入|信号|幅度|输出).{0,16}(?:变大|过大|太大|增大|放大|抬高).{0,18}(?:失真|变形)|波形|削(?:顶|底)|截顶|削平|相位相反|相位差.{0,4}180|反相输出|反着走|输入.{0,9}输出.{0,5}反相|(?:饱和|截止|非线性)失真|示波器|上下摆幅|输出摆幅|waveforms?|clipp?ing|distortion|oscilloscope|output swing/i;
const collector = /共集(?:电极)?(?!中|合)|射(?:极)?跟随|射随器?|emitter[- ]follower|common[- ]collector/i;
const pair = /差动放大|长尾对|差分(?:放大|输入|对|电路|管|级|共模)|尾电流|差模(?:信号|输入|增益)|differential (?:amplifier|pair|stage)|tail current/i;
const inv = /(?<!非)反相(?:比例|放大|运算|运放|接法|输入放大|增益)|反向比例放大|(?<!non[- ])(?<!non)\binverting(?: op[- ]?amp| amplifier| gain| configuration)/i;
const positive = /同相(?:比例|放大|运算|运放|接法|增益)|非反相|电压跟随器|non[- ]?inverting(?: op[- ]?amp| amplifier| gain| configuration)?|voltage follower/i;
const follower = /电压跟随(?:器|电路)|电压缓冲器|输出(?:端)?.{0,4}(?:直(?:接|连)|短接).{0,5}(?:反相端|负端)|voltage follower|unity[- ]gain buffer/i;
const half = /半波(?:整流|电路|输出)|单管整流|half[- ]wave rectif/i;
const bridge = /(?:全波|桥式|整流桥).{0,5}(?:整流|电路|滤波|负载)?|full[- ]wave rectif|bridge rectif/i;
const diode = /二极管|\bdiode\b/i;
const special = /续流|续留|续流保护|钳位二极管|激光二极管|续流回路|flyback|free.?wheeling|freewheel|稳压(?:二极)?管|发光二极管|肖特基|光敏二极管|雪崩|齐纳|反向击穿|\b(?:LED|Zener|Schottky|avalanche|breakdown)\b/i;
const feedback = /负反馈|negative feedback/i;
const social = /用户|顾客|客户|评价|满意度|绩效|团队|软件|心理|甲状腺|激素|生态|生物|内分泌|体温|意见|customer|user feedback|regulation of|homeostasis/i;
const circuit = /放大电路|放大器|基极|集电极|反馈电阻|运放|运算放大器|同相端|反相端|op[- ]?amp|amplifier|feedback resistor/i;
const wiring = /接线|电路图|原理图|如何接|怎么接|接到|接在|接电源|接地|接法|连线|连到|取输出|偏置电路|直流通路|schematic|wir(?:e|ing)|connect(?:ion|ed)?|grounded|circuit diagram/i;
const div = /电源.{0,6}基极.{0,9}R_?1.{0,9}基极.{0,4}地.{0,8}R_?2|分压(?:式)?偏置|偏置(?:电路|方式)?(?:选用|是|用|采用|改成|改用|接成|换成|换成了|为|改为|是用)?分压(?:式|电阻|电路)|分压式共(?:发)?射(?:极)?|分压电阻|分压网络|上下(?:两个|两只)电阻|voltage[- ]divider bias/i;
const draw = /(?:画|看|找|沿|标|读|指|对比|对照|观察|移|拖|跟着|注意).{0,24}(?:图|曲线|波形|输出|接线|电路|负载线|通路|电阻|点|电流|半周|信号|支路|位置|特性|运放|输出端|管)|(?:这|图中|左|右|上|下|两).{0,4}(?:图|曲线|波形|电路|端|管|支路|点)|图[上中里]|(?:draw|trace|plot|sketch|see|locate|follow|mark|look at|compare) .{0,30}(?:circuit|graph|signal|terminals?|input|current|outputs?|diagram|point|curve|transistor|wave|load line|branch|shape|path)/i;
const changes = /输出(?:端)?(?:是|在|从|取)|输入(?:端)?(?:是|在|从)|往上|往下|导通|截止|流经|流[入向出过]|分走|通路|偏置电路|交点|相交|截距|切换|削平|变平|倒相|反着走|同向|相反|一升一降|上移|下移|压低|抬高|升高|降低|增大|减小|正半周|负半周|正峰|负峰|取自|从.{0,8}(?:输出|取出)|current path|flows?|conducts?|intersect|reverse biased|positive half|negative half|saturates|cuts? off|clipp?ed|increas|decreas/i;
const silent = /(?:不用|无需|不必|别|不要|先不|不再|暂不).{0,3}(?:配图|画|看图|看波形|看电路)|稍后|等下|下次|下一段|明天|待会|以后再|回头再|复习计划|without (?:a |the )?(?:diagram|graph)|next (?:time|part|lesson)|later we/i;
function bjt(mode, kind, view, ...models) {
    return { guide: 'bjtguide', mode, kind, models, view };
}
function signal(mode, kind, view, ...models) {
    return { guide: 'signalguide', mode, kind, models, view };
}
const unsupported = (a, blocked) => ({ ...a, blocked });
function waveform(text) {
    const s = text.replace(/无(?:明显)?失真|不失真|不削顶|无削顶|不饱和|不截止|without clipping/gi, '');
    const top = /截止|(?:上沿|上侧|上半周|高端|顶部|正半周).{0,9}(?:平|削|截)|cut.?off|upper clipp/i.test(s);
    const bottom = /饱和|(?:下沿|下侧|下半周|低端|底部|负半周).{0,9}(?:平|削|截)|saturat|lower clipp/i.test(s);
    if (top && !bottom)
        return bjt(9, 'wave', 'common emitter, output clipped at VCC in cutoff', 'cescope');
    if (bottom && !top)
        return bjt(10, 'wave', 'common emitter, output clipped at the saturation voltage', 'cescope');
    if (/失真|削|截顶|clipp|distortion/i.test(s) || top && bottom)
        return bjt(2, 'wave', 'aligned common-emitter input and output, cut-off and saturation', 'cescope');
    return bjt(8, 'wave', 'common emitter, unclipped inverted output', 'cescope');
}
function subject(text, scope) {
    if (!text || /翻译|怎么拼写|单词|词义|vocabulary/i.test(text))
        return;
    const electronics = course.test(scope) || circuit.test(scope);
    const b = transistor.test(scope) || course.test(scope);
    if ((half.test(text) || bridge.test(text) && /整流|rectif/i.test(scope)) && !/半波片|全波片/.test(text)) {
        if (half.test(text))
            return signal(1, 'wave', 'one diode and the half-wave output', 'halfrect');
        return signal(5, 'wave', 'bridge paths and the full-wave output', 'rectcap');
    }
    // “改成”有方向。只比较两种接法、没有说明换到哪一种时，不能擅自挑其中一种。
    const changed = text.match(/(?:改(?:接)?成|改为|换成|切换到|switch(?:ed)? to)\s*((?:同相|反相|非反相)(?:比例|放大|运算|接法)|(?:non[- ]?)?inverting amplifier)/i)?.[1];
    if (changed)
        return subject(changed, scope);
    if (electronics && /(?:反相(?:输入)?端|负(?:输入)?端).{0,6}(?:接|连).{0,8}(?:输入信号|信号源|信号)|信号.{0,9}(?:进|送到|接到)(?:负端|反相端)/.test(text) &&
        /(?:正端|同相(?:输入)?端).{0,3}接地/.test(text) && !/比较器|反馈电容|积分器/.test(scope))
        return signal(2, 'wiring', 'inverting op-amp, + grounded', 'invamp');
    if (/比较器|正反馈|迟滞|开环(?:放大|比较)|hysteresis|comparator|positive feedback/i.test(text) &&
        /接地|正端|负端|反相|同相|电阻|画|电路图|schematic|ground|inverting/i.test(text))
        return unsupported(signal(3, 'wiring', 'the comparator or positive feedback path'), 'do not use a linear negative feedback circuit');
    if (follower.test(text) && !collector.test(text))
        return signal(6, 'wiring', 'direct output-to-minus wire, no divider');
    if (/(?:反馈电阻|Rf).{0,20}(?:反相输入端|反相端|负端)|(?:输出端?|输出信号).{0,18}(?:经|通过).{0,10}(?:电阻|Rf).{0,10}(?:负端|反相端)/i.test(text) &&
        !inv.test(scope) && !positive.test(scope) && !/同相端.{0,2}接地|正端.{0,2}接地/.test(text))
        return unsupported(signal(3, 'wiring', 'the actual feedback resistor path'), 'which terminal does the signal drive? A block diagram alone does not show the wiring');
    if ((inv.test(text) || /(?:正端|同相端).{0,3}接地|(?:输入电阻|输入信号).{0,8}接(?:到)?(?:负端|反相端)/.test(text) && electronics) && !positive.test(text))
        return signal(2, 'wiring', 'inverting op-amp, + grounded', 'invamp');
    if ((positive.test(text) || /(?:输入|信号).{0,5}接(?:到)?(?:正端|同相端)/.test(text) && electronics) && !inv.test(text))
        return signal(4, 'wiring', 'non-inverting input and feedback divider', 'opamp');
    if (/反馈网络|feedback network/i.test(text) && /正输入端|负输入端|同相(?:输入)?端|反相(?:输入)?端|input terminal/i.test(text) &&
        !inv.test(scope) && !positive.test(scope))
        return unsupported(signal(3, 'wiring', 'feedback network connections'), 'which input is driven, and how is the output fed back?');
    if (feedback.test(text) && (!social.test(text) && (electronics || /反馈(?:系数|网络)|环路增益|反馈支路|反馈信号|反馈通路/.test(text))))
        return signal(3, 'process', 'subtraction at the feedback summing junction');
    if (diode.test(text) && !special.test(text) && !/整流|rectif|PN结|载流子|耗尽层|势垒|掺杂|发射光/i.test(text)) {
        if (/理想二极管|ideal diode/i.test(text) && !/非理想|non[- ]ideal/i.test(text))
            return signal(7, 'function', 'ideal diode, zero forward voltage or zero reverse current');
        if (/负载线|工作点|load line|operating point/i.test(text))
            return signal(0, 'bias', 'diode I–V and its load line', 'diodeload');
        return signal(0, 'function', 'diode bias and I–V curve', 'diodeload');
    }
    if (otherDevice.test(text) || (!transistor.test(text) && otherDevice.test(scope)))
        return;
    if (collector.test(text) || (/射极.{0,6}输出|取自射极|输出探头.{0,4}射极|从射极取/.test(text) && transistor.test(scope)))
        return bjt(4, 'wiring', 'common collector, take output at E', 'emfollower');
    if (pair.test(text) && /运放|运算放大器|反馈电阻|差分运算|op[- ]?amp/i.test(scope) && !transistor.test(text))
        return unsupported(signal(3, 'wiring', 'differential op-amp connections'), 'use the two input networks, not a BJT pair');
    if (pair.test(text) || /^差分(?:放大)?$/.test(text) && electronics)
        return bjt(5, 'wiring', 'matched differential pair and tail-current split', 'diffpair');
    if (clipping.test(text) && transistor.test(scope) && (!q.test(text) || /削平|削顶|削底|输出波形|clipp|output waveform/i.test(text)) && !/差分|共集|射随|运放|反馈放大|运算放大器/.test(text))
        return waveform(text);
    if (div.test(text))
        return bjt(6, 'wiring', 'loaded voltage-divider bias with emitter resistor');
    if ((b || /共发射极|混合\s*π|hybrid[- ]?pi|共射/i.test(text)) && (gain.test(text) || acShort.test(text)))
        return bjt(3, 'equivalent', 'AC ground, rπ and gm·vπ', 'ceequiv');
    if ((b || /晶体管|静态工作点|Q点|Q[- ]?point/i.test(text)) && (q.test(text) || b && /^(?:工作点|负载线)$/.test(text)) && !diode.test(scope))
        return bjt(1, 'bias', 'DC load line with Q on the transistor characteristics', 'bjtload');
    if (clipping.test(text) && transistor.test(scope) && !/音频软件|信号处理|运放|运算放大器|op[- ]?amp|整流|rectif/.test(scope))
        return waveform(text);
    if (/从基极.{0,8}从集电极|发射极接地|基极.{0,8}(?:电阻|正电源)|基极电阻|固定偏置|基极偏置|偏置接法|独立偏置|固定基极|V[_ ]?BB|基极经|common[- ]emitter|共(?:发)?射(?:极)?(?:放大)?(?:器|电路)?|base bias|base resistor/i.test(text) ||
        b && /^(?:直流偏置|偏置电路|偏置)$/.test(text)) {
        if (/V[_ ]?BB|双电源|独立基极电源|separate base supply/i.test(scope))
            return bjt(7, 'wiring', 'independent base supply VBB');
        return bjt(0, 'wiring', 'common-emitter wiring with a base resistor', 'cescope');
    }
}
export function hasFilter(text) {
    const present = text.replace(/(?:无|没有|不接|不用|不加|不带|未加|去掉|移除|不含)(?:任何)?(?:滤波|平滑)(?:电容|器)?|(?:unfiltered|(?:no|without|remove)(?: (?:a|the|any))? (?:filter(?:ing|ed)?|smoothing)(?: capacitor)?)/gi, '');
    return /滤波|纹波|平滑电容|filter|smoothing capacitor|ripple/i.test(present);
}
function limits(a, text) {
    text = text.replace(/(?:忽略|不计|不考虑|省略|neglect(?:ing)?|ignore)[^。；.;,，]{0,34}(?:结电容|输出电阻|密勒效应|高频效应|junction capacitances?|output resistance)/gi, '');
    if (a.guide === 'signalguide') {
        if ([2, 4, 6].includes(a.mode) && /限幅曲线|传输曲线|传输特性|输入输出关系曲线|transfer (?:curve|characteristic)|clipping curve/i.test(text))
            a = { ...a, kind: 'function', view: a.view + ', transfer curve and stated output limits' };
        if (a.mode === 0 && special.test(text))
            return unsupported(a, 'this diode has a different I–V characteristic');
        if (a.mode === 0 && a.kind === 'bias')
            return { ...a, models: ['diodeload'] };
        if ((a.mode === 1 || a.mode === 5) && /中心抽头|可控整流|晶闸管|三相|负半波整流|负向整流|负半周导通|负半周通过|negative half[- ]wave|center[- ]tapped|thyristor/i.test(text))
            return unsupported(a, 'different rectifier topology or polarity');
        if (a.mode === 1 && hasFilter(text))
            return unsupported(a, 'a half-wave filter is not a resistive half-wave load');
        if (a.mode === 2 || a.mode === 4) {
            if (/求和|加法器|积分器|微分器|移相|带宽|压摆率|参考电压|正端.{0,3}接(?:电源|偏置)|summing|integrator|slew rate|differentiator/i.test(text))
                return unsupported(a, 'use the actual op-amp network and reference voltage');
        }
        return a;
    }
    if (/PNP|共基极|共基放大|达林顿|多级放大|密勒|米勒|Miller|common[- ]base|Darlington/i.test(text) || otherDevice.test(text))
        return unsupported(a, 'the NPN model does not show this device, topology or transformed circuit');
    if (a.mode === 3) {
        // 不给未指定的外接负载、发射极电阻或晶体管输出电阻偷偷加一条支路。
        const ac = text.replace(/(?:忽略|不接|无(?:外接)?|没有|去掉|不计|不考虑|omit|without|no)\s*(?:独立负载|负载(?:电阻)?|r_?[ₒo0]|R_?L|外接负载|load(?: resistor)?)/gi, '');
        const high = /高频|结电容|C_?[πμ]|\bC_?(?:pi|mu|be|bc)\b|high[- ]frequency|junction capacitance/i.test(ac);
        const emitter = /未旁路|不旁路|未被旁路|无旁路|射极负反馈|发射极.{0,6}(?:串(?:联)?|通过|经|接有)\s*(?:电阻|R_?E)|unbypassed|emitter degeneration/i.test(ac);
        const load = /独立负载|外接负载|负载电阻|接入负载|\bR_?L\b|external load|load resistor/i.test(ac);
        const ro = /输出电阻|晶体管内阻|\br_?[ₒo0](?![a-z])|output resistance/i.test(ac);
        if (div.test(ac) || /偏置网络|信号源内阻|源电阻|source resistance|bias network/i.test(ac))
            return unsupported(a, 'include the specified bias and input network');
        if (high && emitter && load && ro)
            return bjt(13, 'equivalent', 'high-frequency hybrid π with RE, external RL and ro');
        if (load || ro || high && emitter)
            return unsupported(a, 'draw the specified RE, RL, ro and capacitances with their actual connections');
        if (high)
            return bjt(12, 'equivalent', 'emitter at AC ground, Cπ from B to E and Cμ from B to C');
        if (emitter)
            return bjt(11, 'equivalent', 'unbypassed emitter resistor RE, dependent source from C to E');
        return a;
    }
    if (/高频|结电容|输出电阻\s*r[ₒo0]|(?:考虑|计入|带有).{0,5}输出电阻|high[- ]frequency/i.test(text))
        return unsupported(a, 'the simple NPN model omits this device or high-frequency branch');
    if ((a.mode <= 3 || a.mode >= 8) && /分压(?:式)?偏置|未旁路|不旁路|射极.{0,4}负反馈|发射极.{0,5}串(?:联)?(?:有)?电阻|emitter degeneration|unbypassed/i.test(text))
        return unsupported(a, 'show the divider or emitter resistor actually used in this circuit');
    return a;
}
/** 课堂当句最优先。短标题不能只凭“模电”断定是共射；列多个课题的课程名也不决定本句。 */
export function analogTopic(text, scope) {
    text = text.normalize('NFKC');
    const a = subject(text, scope);
    return a && limits(a, text);
}
export function analogNeed(line, context, pointed = false) {
    const spoken = line.normalize('NFKC').split(/[,;。]\s*(?:然后|接着|再看|再画|然后再|下一步|then\b|next (?:we|draw)\b)/i)[0];
    if (silent.test(spoken) || (social.test(spoken) && !circuit.test(spoken)))
        return;
    const scope = [spoken, ...context].join(' ');
    if (otherDevice.test(spoken))
        return;
    const direct = draw.test(spoken) || wiring.test(spoken) ||
        gain.test(spoken) && /(?:draw|show|sketch|follow|画|看|找|沿|连接|标)/i.test(spoken);
    const change = changes.test(spoken) || clipping.test(spoken) && /饱和|截止|削顶|失真|saturat|clipp/i.test(spoken);
    const split = pair.test(scope) && /(?:输入|两端|两边|两管|两支|左右).{0,18}(?:等高|一样高|相同|相等|一样大|平均|平分|一半|均分)|equal inputs|split equally/i.test(spoken);
    const simple = split || acShort.test(spoken) || /(?:受控源|C_?[πμµ]|C_(?:pi|mu)\b|r[_ ]?(?:π|pi\b)|电源.{0,6}基极|工作点(?:落|在[哪线])|相交|交点|两条线|特性曲线|沿着这条曲线|尾电流|[VIU]_?CE|等效为|交流地|正端|负端|虚短|虚地|接成|通路|标出|失真|电流源|压降|电压增益|输入电阻|输出电阻|负载线|波形|反馈点|伏安特性|正偏|反偏|load line|virtual ground|equivalent circuit|wiring|waveform|small[- ]signal model)/i.test(spoken);
    if (!direct && !pointed && !change && !simple)
        return;
    if (!direct && !pointed && !change && /是指|指的是|定义为|叫做|指.{0,8}状态|称为|means |is defined/i.test(spoken))
        return;
    // 例如“沿着二极管看”要看的是整流通路，不能只给一张孤立的伏安曲线。
    const nearby = context.findIndex(t => subject(t, scope) !== undefined);
    const prior = nearby < 0 ? undefined : subject(context[nearby], scope);
    let a = subject(spoken, scope);
    if (split && prior?.guide === 'bjtguide' && prior.mode === 5 && (!a || a.guide === 'bjtguide' && a.mode === 0))
        a = prior;
    if (!a || a.mode === 0 && a.guide === 'signalguide' && prior?.guide === 'signalguide' && [1, 5].includes(prior.mode) ||
        a.guide === 'bjtguide' && a.mode === 0 && prior?.guide === 'bjtguide' && [6, 7].includes(prior.mode) ||
        a.guide === 'signalguide' && a.mode === 3 && prior?.guide === 'signalguide' && [2, 4].includes(prior.mode) && (wiring.test(spoken) || /反馈支路|反馈电阻|反馈通路|feedback (?:resistor|path)/i.test(spoken)))
        a = prior;
    if (!a || (!direct && !simple && !pointed && !circuit.test(spoken) && !/电流|电压|集电极|基极|管|增益|信号|尾电流|交点|相交|两条线|截顶|受控源|正半周|负半周|截止|导通|饱和|input|output|current|voltage|diode|conducts?/i.test(spoken)))
        return;
    // “输入往上，输出往下”是在比较两条波形，不是在认引脚。
    const opposite = /输入(?:信号|电压)?(?:往上|向上|上升|增大|升高|变大|提高).{0,36}输出(?:端|信号|电压)?(?:就|却|会|则|反而|跟着)?(?:往下|向下|下降|降低|减小|变小)|输入(?:信号|电压)?(?:往下|下降|降低|减小).{0,36}输出(?:端|信号|电压)?(?:就|却|会|则|反而|跟着)?(?:往上|上升|增大|升高)|input (?:goes up|rises).{0,28}output (?:goes down|falls)/i;
    if (a.guide === 'bjtguide' && a.mode === 1 && /削平|削顶|削底|输出波形|clipp|output waveform/i.test(spoken)
        && !/负载线|输出特性|load line|characteristics/i.test(spoken))
        a = waveform(spoken);
    if (a.guide === 'bjtguide' && a.mode === 0 && (/失真|反相|正峰|下沿|上沿|摆幅|截顶|削平|反着走|inverted|swing/i.test(spoken) || opposite.test(spoken)))
        a = waveform(spoken);
    const assumptions = [spoken, ...context.slice(0, 3).filter(t => t.length < 240 && !/[、；]/.test(t))].join(' ');
    return limits(a, assumptions);
}
/** 只约束这一小组的候选，别让相近器件挤掉当下要看的图。 */
const family = new Set(['bjtguide', 'signalguide', 'invamp', 'halfrect', 'ceequiv', 'emfollower', 'diffpair', 'opamp', 'bjtload', 'cescope', 'rectcap', 'diodeload']);
export const analogModel = (name) => family.has(name);
export function compatibleAnalog(name, text, scope) {
    if (!family.has(name))
        return true;
    const a = analogTopic(text.split('、')[0], scope);
    if (!a)
        return true;
    if (a.blocked)
        return false;
    if (a.guide === name || a.models.includes(name))
        return true;
    // 课名只说共射时，可能是工作点，也可能是失真；不替导师预选一个数值接法。
    return a.guide === 'bjtguide' && a.mode === 0 && name === 'bjtload';
}
/** 只推荐能用的图。题目没有数时，导师可用同接法的纯符号图。 */
export function analogOffers(text, scope) {
    const a = analogTopic(text, scope);
    if (!a || a.blocked)
        return [];
    if (a.guide === 'signalguide' && a.mode === 0 && a.kind === 'bias')
        return a.models;
    if (a.guide === 'signalguide' && a.mode === 5 && hasFilter(text))
        return a.models;
    if (a.guide === 'bjtguide' && a.mode === 0 && wiring.test(text))
        return [a.guide];
    return [...a.models, a.guide];
}
/** 学生明确点名的接法不能被回复里的相反接法替换。这里只比较同时满足不了的一对；
 * 允许先指出“不是全波”，也允许学生要求比较两种接法。 */
export function changedCircuit(asked, said) {
    const claims = said.normalize('NFKC').replace(/(?:不是|不要|不画|并非|无需|不用|而非|别用|not (?:an? )?|instead of )[^，,。；;!?！？]{1,40}/gi, '');
    const requested = asked.normalize('NFKC');
    const sets = [
        [half, bridge, 'half-wave rectification', 'full-wave rectification'],
        [inv, positive, 'inverting amplifier', 'non-inverting amplifier'],
        [div, /固定偏置|单电阻偏置|fixed[- ]bias/i, 'voltage-divider bias', 'fixed bias'],
        [/共(?:发)?射(?:极)?(?:放大|电路|接法|级)|common[- ]emitter/i, collector, 'common emitter', 'common collector'],
        [/\bPNP\b/i, /\bNPN\b/i, 'PNP', 'NPN'],
    ];
    for (const [left, right, a, b] of sets) {
        if (left.test(requested) === right.test(requested) || left.test(claims) === right.test(claims))
            continue;
        if (left.test(requested) !== left.test(claims))
            return left.test(requested) ? a : b;
    }
}
//# sourceMappingURL=analog.js.map