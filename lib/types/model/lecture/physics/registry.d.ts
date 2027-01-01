import type { PhysicsAction, TuneAction } from '../types.js';
import { studies } from './study.js';
export { studies };
import type { Metric, Params, PhysicsSpec } from './types.js';
export declare const MODELS: Readonly<Record<string, PhysicsSpec>>;
export declare const modelOf: (name: string) => PhysicsSpec | undefined;
export declare function boardSpec(a: PhysicsAction): PhysicsSpec | undefined;
export declare function settings(spec: PhysicsSpec, action: PhysicsAction): Params;
/** 换条件就从头演。只给一个时间则沿用刚才的条件。 */
export declare function tuned(action: PhysicsAction, step: TuneAction): PhysicsAction;
/** 十进制秒数与按题面分段相加的终点可能相差几个浮点间距。只有越过末端的舍入尾差才对齐。 */
export declare function atEndWithinRoundoff(t: number, end: number): number;
export declare function stopTime(action: PhysicsAction, p: Params, spec: PhysicsSpec): number;
export declare function checkModel(action: PhysicsAction, change?: TuneAction): string[];
/** 只合并正负零。极小的真实量也要报给导师，舍入误差在已知恒等关系的计算处处理。 */
export declare function decimal(value: number, digits?: number): string;
export declare const reading: ({ value, digits }: Metric) => string;
/** 部分模型返回保留有效数字的字符串。数值和数列带单位，“平行出射”等状态不带。 */
export declare function measured(m: Metric, space?: string): string;
export declare function experimentFacts(action: PhysicsAction, sampledAt?: number): string;
//# sourceMappingURL=registry.d.ts.map