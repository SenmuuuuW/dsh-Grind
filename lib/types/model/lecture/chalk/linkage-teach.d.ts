import type { Chalk, Study } from './types.js';
import { type Gear, type Machine, type Node } from './linkage-machine.js';
import { type Path } from './linkage-path.js';
import { type Pose, type Stop } from './linkage-solve.js';
export declare const pair: (zh: boolean) => (cn: string, en: string) => string;
export declare const gearSize: (g: Gear, u: string, zh: boolean) => string;
export declare function direction(x: number, zh: boolean): string;
export declare function quantity(m: Machine, zh: boolean): string;
export declare function readout(m: Machine, p: Pose, zh: boolean): string;
export declare function reason(s: Stop, u: string, zh: boolean): string;
export declare function insight(m: Machine, p: Pose, course: Path, zh: boolean): string;
export declare function spec(n: Node, u: string, zh: boolean): string;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=linkage-teach.d.ts.map