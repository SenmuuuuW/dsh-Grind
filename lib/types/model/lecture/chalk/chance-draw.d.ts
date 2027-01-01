import type { Part } from './types.js';
import { type Space } from './chance-shape.js';
import { type Material } from './chance-read.js';
/** Each cell counts *ordered labelled pairs*, even when different objects share a colour. */
export declare function draws(rowsIn: Part[], colsIn: Part[], spec: Part): Space;
export declare function orderedDraw(raw: string, zh: boolean): Material | undefined;
//# sourceMappingURL=chance-draw.d.ts.map