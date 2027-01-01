import type { Params, Text } from './lab-kit.js';
export declare function signed(x: number): string;
export declare function coupling(p: Params, time: number): {
    cost: number;
    hydrolysis: number;
    linked: boolean;
    net: number;
    glucose: boolean;
    t: number;
    done: boolean;
    slope: number;
};
export declare function direction(value: number, zh: boolean): "平衡，无净驱动力" | "Equilibrium · no net drive" | "正向有利" | "Forward favored" | "逆向有利" | "Reverse favored";
export declare const atpcoupling: import("./definitions.js").LessonLab;
/** 次序 1、3、4–5、6、7、10。两个三碳中间体在第 5 步后都以 GAP 继续。 */
export declare function glycolysisAt(p: Params, time: number): {
    t: number;
    stage: number;
    n: number;
    branches: number;
    used: number;
    nadh: number;
    made: number;
    net: number;
    pyruvate: number;
    carbons: number;
    phosphate: number;
    label: Text;
};
export declare const glycolysis: import("./definitions.js").LessonLab;
//# sourceMappingURL=bioenergetics-transfer.d.ts.map