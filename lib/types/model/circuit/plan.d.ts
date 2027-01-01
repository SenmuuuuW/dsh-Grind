import type { DrawnKind, End } from './drawn.js';
export type Kind = 'source' | 'resistor' | 'lamp' | 'switch' | 'ammeter' | 'voltmeter' | DrawnKind;
export interface Part {
    id: string;
    kind: Kind;
    a: string;
    b: string;
    /** 电源用 V；电阻、定阻灯泡用 Ω。 */
    value?: number | undefined;
    closed?: boolean | undefined;
    /** 只画不算的电路才有：三只脚的第三只，和写在旁边的数（「10 μF」「β=100」）。 */
    c?: string | undefined;
    note?: string | undefined;
}
export type Measure = 'current' | 'voltage' | 'power';
export interface Circuit {
    parts: Part[];
    wires?: string[] | undefined;
    nodes?: {
        at: string;
        name: string;
    }[] | undefined;
    /** 标明所求以便核对，不能预填答案。电表保留极性，其余电流、电压求大小。 */
    find?: {
        id: string;
        quantity: Measure;
    } | undefined;
    /** 反求电阻、电源电压或判断开关状态时，作答前连数值或状态也不传。 */
    hide?: string | undefined;
    /** 地、电源端、输入和输出端。有它就只画不算。 */
    ends?: End[] | undefined;
}
export interface Schematic {
    type: 'schematic';
    id: string;
    circuit: Circuit;
    label?: string | undefined;
    guess?: string | undefined;
    /** 指向当前这一步的元件或命名节点。 */
    trace?: string | undefined;
}
export declare const pointRE: RegExp;
export declare const wireRE: RegExp;
export declare const idRE: RegExp;
export declare const xOf: (at: string) => number;
export declare const yOf: (at: string) => number;
export declare const pin: (x: number, y: number) => string;
export declare const resistive: (p: Part) => boolean;
export declare const meter: (p: Part) => boolean;
export declare const conducting: (p: Part) => boolean;
export declare const zero: (x: number) => number;
export declare const num: (x: number, digits?: number) => string;
export declare const units: {
    readonly current: "A";
    readonly voltage: "V";
    readonly power: "W";
};
export declare const partName: (p: Part, zh: boolean) => string;
/** 小测、回顾和讲课各拿自己的图。即使改某个端点，原题也不会跟着变。 */
export declare function copyCircuit(d: Circuit, unanswered?: boolean): Circuit;
export type Pair = [string, string];
export declare const fault: (zh: string, en: string) => {
    ok: false;
    issue: Pair;
};
export type Fault = ReturnType<typeof fault>;
export interface Lead {
    a: string;
    b: string;
    wire: number;
}
export interface Layout {
    ok: true;
    points: string[];
    /** 一段导线上的三通、四通按真实端点拆开。只经过一个格点不算连接。 */
    leads: Lead[];
    dots: string[];
    bridges: {
        at: string;
        wire: number;
    }[];
}
export declare function between(q: string, a: string, b: string): boolean;
/** 不让绘图和求解器各自猜交点。物件的两端都是接线柱；若仅两条线的内部相交，横线跳过竖线。 */
export declare function layout(d: Circuit): Layout | Fault;
/** 给导师和导出的纯文字笔记保留原图所需的条件。只含输入，不含电流、节点电位或求解步骤。 */
/** 存成文件的笔记里画不了图，用话写清题图里有什么。接线回课里看原图。 */
export declare function inWords(d: Circuit, zh: boolean): string;
export declare function netlist(d: Circuit): string;
/** 模电与数电题只保存白板模型和题设。作答后再按同一预测时刻重放，绝不存输出帧、提示或代码。 */
export declare const quizModels: readonly ["netfold", "nodewalk", "sourceport", "rcswitch", "acphasor", "diodeload", "rectcap", "bjtload", "cescope", "opamp", "cmosgate", "logiccmos", "kmap", "gatehazard", "latchclock", "shiftchain", "ripplecount", "clockslack"];
export interface LabFigure {
    model: (typeof quizModels)[number];
    params?: {
        key: string;
        value: number;
    }[] | undefined;
}
export declare const copyLab: ({ model, params }: LabFigure) => LabFigure;
export declare const labLine: (lab: LabFigure) => string;
//# sourceMappingURL=plan.d.ts.map