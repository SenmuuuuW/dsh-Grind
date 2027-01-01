/** 连着写的量名：Vmax、Km、VBE、IC、RE。旁边的公式里下标是放低的，话里、表里、图上也放低，不然像两样东西。 */
export declare const aboutCircuits: (text: string) => boolean;
/** `write` 决定写成 `$V_{\mathrm{CC}}$` 还是图上用的 `V_(CC)`。 */
export declare const lowerNames: (text: string, circuit: boolean, write: (head: string, low: string) => string) => string;
/** 话里的：只动 `$…$` 和代码外面的，写成公式。 */
export declare const namesInText: (text: string) => string;
/** 图上的字。 */
export declare const namesOnFigure: (text: string, circuit: boolean) => string;
//# sourceMappingURL=quantity-names.d.ts.map