/** 新出的题在保存前检查。旧题没有图，读回时不再用今天的出题规则筛。 */
import { drawnOnly, wiringProblems } from './drawn.js';
import { copyCircuit, layout, num, resistive, units } from './plan.js';
import { givenErrors, measured, solveDC } from './solve.js';
// “地图中的城市”和 “current branch” 也会出现在别的课里。只把离了图就答不了的问法退回。
const refers = /(?:^|[，。？！\s])图中|如(?:下|右|左|上|附|电路|接线)?图|(?:看|读|观察|根据|由|按|在|所示|上|下|右|左|电路|接线|附)图(?:中|可|所|示|判断|[，。？：\s]|$)|图(?:中|示)(?:电路|元件|开关|电阻|灯泡)|\b(?:circuit (?:shown|below|above|in the figure)|as shown(?:[.,?]|$| (?:above|below|in the (?:figure|diagram)))|in (?:this|the) (?:circuit diagram|figure|diagram|schematic)|see (?:fig\.?|the diagram))\b/i;
const named = /(?<![a-zA-Z])[RLSKAVE]\d{1,2}(?![a-zA-Z0-9])/;
const asked = /电流|电压|功率|阻值|电阻|开关|读数|示数|支路|亮度|通路|两端|闭合|断开|[ΩΩ]|\b(?:current|voltage|power|resistance|read(?:s|ing)?|closed?|open|branch)\b/i;
const definition = /什么是|的(?:国际|基本|常用|法定)?单位|定义|单位是|指的是|哪种物理量|英文全称|\b(?:unit of|is defined as|definition of|what is an? (?:ammeter|voltmeter))\b/i;
const plainText = (q) => q.replace(/[_{}$]/g, '');
/** 说到这些元件的，多半是在问道理，不逼着附图。真给了一张电路的元件表，见 `stage`。 */
const beyond = /电容|电感|线圈|绕组|二极管|三极管|晶体管|MOS|场效应|运放|放大器|变压器|电(?:动)?机|交流|相量|逻辑门|触发器|capacitor|inductor|coil|diode|transistor|op[ -]?amp|amplifier|transformer|motor|\bAC\b/i;
const lettered = /(?:开关|灯泡|电流表|电压表|[Ss]witch|[Bb]ulb|[Aa]mmeter|[Vv]oltmeter)\s*[A-Z](?![a-zA-Z])|(?<![a-zA-Z])[SK]\s*(?:已|闭合|合上|断开|打开)/;
/** 题干自己把每个电阻多大、串还是并都说全了，不看图也能算。 */
function saidInFull(q) {
    const text = plainText(q).replace(/\\Omega|欧姆?|ohms?/gi, 'Ω').replace(/\\[,;! ]|\\(?:mathrm|text)/g, '');
    if (!/串联|并联|\b(?:series|parallel)\b/i.test(text) || lettered.test(text) || /(?<![a-zA-Z])[LSKAV]\d/.test(text))
        return false;
    const names = [...new Set([...text.matchAll(/(?<![a-zA-Z])R\d{1,2}(?!\d)/g)].map(([r]) => r))];
    return names.length > 0 && names.every(r => new RegExp(r + '(?!\\d)\\s*(?:=|是|为|[（(:：])?\\s*[\\d.]+\\s*[kKM]?Ω|[\\d.]+\\s*[kKM]?Ω\\s*(?:的\\s*)?(?:电阻\\s*)?' + r + '(?!\\d)').test(text));
}
/** 三极管、运放这类电路，题干里报了三个以上元件的数：学生要先在脑子里把图画出来才能动手，必须给图。 */
const stageTalk = /三极管|晶体管|共[射基集源漏栅]|射极|集电极|场效应|MOS|运放|放大|偏置|整流|滤波|transistor|amplifier|op[ -]?amp|common[ -](?:emitter|source|base|collector|gate|drain)|rectifier/i;
function stage(q) {
    if (!stageTalk.test(q))
        return false;
    const text = plainText(q).replace(/\\(?:mathrm|text)/g, '');
    return new Set([...text.matchAll(/(?<![a-zA-Z])([RC](?:[A-Zbcegdsfio]{1,2}\d?|\d{1,2}))\s*(?:=|为|是)\s*[\d.]+/g)].map(([, id]) => id)).size > 2;
}
/** 离了图就答不了的才算：说了「如图」，或者点名问某个标了号的元件。说得清的道理、条件写全的计算，附不附图由导师定。 */
export function needsDiagram(q) {
    if (refers.test(q) || stage(q))
        return true;
    if (definition.test(q) || beyond.test(q))
        return false;
    const text = plainText(q);
    return (named.test(text) || lettered.test(text)) && asked.test(q) && !saidInFull(q);
}
function numeric(s) {
    const clean = s.replace(/\\Omega|Ω|欧姆?|ohms?/gi, 'Ω').replace(/[−–]/g, '-').replace(/\\(?:mathrm|text|operatorname)|[{}$\s]|\\[,;!]/g, '');
    const m = clean.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(m|u|µ|μ|k|M)?(A|V|W|Ω|安培?|伏特?|瓦特?)?$/);
    if (!m)
        return;
    const factor = m[2] === 'm' ? .001 : m[2] === 'k' ? 1000 : m[2] === 'M' ? 1e6 : m[2] ? 1e-6 : 1;
    const unit = m[3]?.replace(/安培?/, 'A').replace(/伏特?/, 'V').replace(/瓦特?/, 'W').toUpperCase();
    return { x: Number(m[1]) * factor, unit };
}
function referenced(q) {
    const plain = plainText(q);
    const refs = new Set();
    for (const [v] of plain.matchAll(/(?<![a-zA-Z])[RLSKAVE]\d{1,2}(?![a-zA-Z0-9])/g))
        refs.add(v);
    for (const m of plain.matchAll(/(?:节点|接点|开关|电阻|灯泡|电流表|电压表|端点|node|terminal|switch|resistor|bulb|voltmeter|ammeter)\s*([A-Z]\d?)(?![a-zA-Z\d])/g))
        refs.add(m[1]);
    for (const m of plain.matchAll(/([A-Z])\s*[,，、与和到-]?\s*([A-Z])\s*(?:两点|两端|之间|间的|两节点|的电压|的电位差)/g)) {
        refs.add(m[1]);
        refs.add(m[2]);
    }
    for (const m of plain.matchAll(/\bbetween (?:nodes? )?([A-Z]\d?) and ([A-Z]\d?)\b/g)) {
        refs.add(m[1]);
        refs.add(m[2]);
    }
    return refs;
}
function onOff(choice) {
    const m = choice.trim().match(/^(?:(?:开关|switch)\s*)?(?:([SK]\d{0,2})\s*)?(闭合|合上|接通|closed|on|断开|未闭合|open|off)$/i);
    if (m)
        return { id: m[1]?.toUpperCase(), closed: /^(?:闭合|合上|接通|closed|on)$/i.test(m[2]) };
}
// 两位编号也可能是已知开关或节点。只认直接问当前位置的题，不能把「如果合上」当成初态。
function askedSwitch(plain) {
    const en = plain.match(/\bis\s+(?:switch\s+)?([SK]\d{2})\s+(?:open|closed|on|off)(?:\s+or\s+(?:open|closed|on|off))?\s*[?？]/i);
    const zh = plain.match(/(?<![a-zA-Z0-9])([SK]\d{2})\s*(?:现在|当前)?(?:是|处于)?(?:什么状态|是否(?:闭合|断开)|断开还是闭合|闭合还是断开)\s*[?？]/i);
    return (en ?? zh)?.[1]?.toUpperCase();
}
/** 只反推明确问的输入量。求等效电阻时，题图当然要留着支路阻值。 */
function requested(d, question, answer) {
    const plain = plainText(question);
    const key = onOff(answer);
    const namedPart = (p) => new RegExp('(?<![a-zA-Z0-9])' + p.id + '(?![a-zA-Z0-9])').test(plain);
    if (key && /(?<![a-zA-Z0-9])[SK]\d{2}(?![a-zA-Z0-9])/i.test(plain)) {
        // “When R3 carries …” 是读数条件。“If switch S12 closes …” 则要按原图推演。
        const operation = /\b(?:if|when|after|suppose)\b[^.,;?!]*\b(?:opens|closes|opening|closing|toggl(?:e[ds]?|ing)|flip(?:s|ped|ping)?|reversing|(?:you|we)\s+(?:open|close))\b/i;
        const change = /(?:如果|假设|若)\s*(?:将|把)?\s*(?:(?:开关\s*)?[SK]\d{2}\s*)?(?:闭合|断开|合上|切换|拨动)|(?:拨|切换|闭合|断开|合上)[^，。！？]*后[，,]/i;
        if (operation.test(plain) || change.test(plain))
            return;
        const id = askedSwitch(plain);
        if (id)
            return d.parts.find(p => p.kind === 'switch' && p.id === id);
    }
    // 只在选项里写了两位编号，可能是在问该怎么设置，不能套用下面的单开关推断。
    if (key?.id?.length === 3)
        return;
    if (key && /开关|闭合|断开|switch|\b[SK]\d?\b/i.test(plain)) {
        const switches = d.parts.filter(p => p.kind === 'switch');
        return switches.length === 1 ? switches[0] : switches.find(namedPart);
    }
    const unit = numeric(answer)?.unit;
    if ((!unit || unit === 'V') && /(?:电源|电池)(?:\s*[A-Z]\d?)?(?:的|两端的?)?(?:电压|电动势)(?:是|为|有|等于|应为)?\s*(?:多少|几|多大|[?？])|求(?:出)?(?:电源|电池)电压|(?:find|calculate|what is|determine) (?:the )?(?:supply|source|battery) voltage/i.test(plain))
        return d.parts.find(p => p.kind === 'source');
    if (unit && unit !== 'Ω')
        return;
    if (/等效|总电阻|合成|比值|调节|equivalent|total|adjust/i.test(plain))
        return;
    const possible = d.parts.filter(p => resistive(p) && namedPart(p));
    if (!possible.length)
        return;
    if (!/电阻值|阻值|电阻是|电阻为|resistance of|value of R/i.test(plain) && unit !== 'Ω')
        return;
    if (possible.length === 1)
        return possible[0];
    return possible.find(p => new RegExp('(?:求|计算|resistance of|value of)\\s*' + p.id + '(?![0-9])|' + p.id + '\\s*的?\\s*(?:电阻|阻值)\\s*(?:是|为)?\\s*(?:多少|多大|[?？])', 'i').test(plain));
}
/** 只画接线的图没有读数可遮、可问，多写的那两栏去掉就行，不为这个退回。 */
export function questionCircuit(d) {
    const copy = copyCircuit(d);
    if (drawnOnly(copy)) {
        delete copy.find;
        delete copy.hide;
    }
    return copy;
}
function drawingProblems(d) {
    const wrong = wiringProblems(d);
    if (wrong.length)
        return wrong;
    const drawn = layout(d);
    return drawn.ok ? [] : [drawn.issue[1]];
}
const NO_FIGURE = 'Attach its own circuit (circuit.parts, wires, nodes, ends), not a previous picture, or reword it so that every condition is in the words and nothing points at a figure.';
/** 课后题的图。 */
export function workFigureProblems(question, d) {
    if (!d)
        return needsDiagram(question) ? ['work: the learner needs to see this circuit. Send it as work_circuit, in the form of a question\'s circuit.'] : [];
    const own = questionCircuit(d);
    return (drawnOnly(own) ? drawingProblems(own) : givenErrors(own).map(r => r[1])).map(text => `work_circuit: ${text}`);
}
export function circuitProblems(q) {
    const { answer } = q;
    const d = q.circuit;
    if (!d)
        return needsDiagram(q.question) ? ['This question cannot be answered without seeing a figure. ' + NO_FIGURE] : [];
    if (drawnOnly(d)) {
        const own = questionCircuit(d);
        const known = typeof answer === 'string' ? numeric(answer) : undefined;
        // 图上写的数里有答案，等于把答案印出来了
        const told = known && own.parts.find(p => [...(p.note ?? '').matchAll(/[+-]?[\d.]+\s*[munµμkM]?[AVWΩ]/g)].some(([n]) => { const one = numeric(n); return one && one.unit === known.unit && known.unit !== undefined && Math.abs(one.x - known.x) <= Math.abs(known.x) * .005; }));
        return [...drawingProblems(own), ...(told ? [`The note of ${told.id} prints the answer on the diagram. Leave that value out.`] : [])];
    }
    const errors = givenErrors(d).map(r => r[1]);
    const visible = new Set([...d.parts.map(p => p.id), ...(d.nodes ?? []).map(n => n.name)]);
    for (const k of referenced(q.question))
        if (!visible.has(k))
            errors.push(`${k} in the question is missing from circuit.parts / nodes`);
    const s = solveDC(d);
    if (!s.ok) {
        if (!errors.includes(s.issue[1]))
            errors.push(s.issue[1]);
        return errors;
    }
    // 只校验题面明确写出的原状态。“如果断开……”允许学生在原图上推演。
    for (const p of d.parts.filter(p => p.kind === 'switch')) {
        const stated = plainText(q.question).match(new RegExp('(?:^|[，。,.；;\\s])(?:开关\\s*|switch\\s+)?' + p.id + '\\s*(?:(?:已|已经|处于|现在|现在是)\\s*(闭合|断开)|is (closed|open)\\b)', 'i'));
        const state = stated?.[1] ?? stated?.[2];
        if (state !== undefined && onOff(state)?.closed !== p.closed)
            errors.push(`The stated position of ${p.id} disagrees with the starting circuit.`);
    }
    // 好几项都对的问的是「哪些说法对」，没有一个能对着图核对的读数
    if (typeof answer !== 'string')
        return errors;
    const hidden = requested(d, q.question, answer);
    if (hidden && d.hide !== hidden.id)
        errors.push(`Set circuit.hide to ${hidden.id} so the requested value or switch position is not printed on the diagram.`);
    if (hidden?.kind === 'switch') {
        const key = onOff(answer);
        if (key?.closed !== hidden.closed || (hidden.id.length === 3 && key?.id && key.id !== hidden.id))
            errors.push(`The key and the actual state of ${hidden.id} differ.`);
    }
    if (d.find?.quantity === 'voltage' && s.source.id === d.find.id && d.hide !== s.source.id && !hidden)
        errors.push('This asks for the printed supply voltage. Hide the supply value or ask about a different quantity.');
    if (!d.find && hidden?.value === undefined)
        return errors;
    const correct = d.find ? measured(d, s) : hidden.value;
    const unit = d.find ? units[d.find.quantity] : hidden.kind === 'source' ? 'V' : 'Ω';
    const target = d.find ? d.find.id + ' ' + d.find.quantity : hidden.id;
    const ans = numeric(answer);
    if (ans) {
        const close = (y) => Math.abs(correct - y) <= Math.max(1e-11, Math.abs(correct) * .005);
        if ((ans.unit && ans.unit !== unit) || !close(ans.x))
            errors.push(`${target} is ${num(correct)} ${unit} on the given circuit. Check the key, units and wiring together.`);
        else if (q.options.some(o => {
            if (o === answer)
                return false;
            const p = numeric(o);
            return p && (!p.unit || p.unit === unit) && Math.abs(ans.x - p.x) < Math.max(1e-12, Math.abs(ans.x) * 1e-9);
        }))
            errors.push('Two choices give the same physical value after converting units.');
    }
    return errors;
}
//# sourceMappingURL=quiz.js.map