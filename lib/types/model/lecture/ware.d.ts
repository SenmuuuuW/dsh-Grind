/**
 * 实验仪器：烧瓶、冷凝管、温度计、电极这些。导师只写「哪一件、接在谁的哪个口上」，摆在哪由这里算，
 * 所以同一套东西能搭出蒸馏、滴定、制气、原电池，不用一张张预先画好。会动的东西（车、人、船）也在这里，轮子着地的地方都有名字，受力画得准。样子在 `client/lecture/views/scene-ware.tsx`。
 */
import type { Places, Rect, ScenePart, Vec } from './scene.js';
export declare const WARES: readonly ["flask", "distilling-flask", "conical-flask", "beaker", "test-tube", "bottle", "cylinder", "trough", "condenser", "adapter", "thermometer", "burner", "burette", "funnel", "separating-funnel", "rod", "bike", "cyclist", "car", "cart", "person", "boat"];
export type Ware = (typeof WARES)[number];
/** 车、人、船：平时朝右，`turn: 180` 是掉头朝左，不是翻过来。 */
export declare const MOVERS: ReadonlySet<Ware>;
/** 里面的东西是什么颜色。`clear` 是无色的，照样看得见液面。 */
export declare const LIQUIDS: readonly ["clear", "blue", "green", "yellow", "orange", "red", "pink", "purple", "brown", "white"];
export type Liquid = (typeof LIQUIDS)[number];
type Spot = readonly [number, number];
export declare const portsOf: (ware: Ware) => readonly string[];
export declare const holdOf: (ware: Ware) => Spot | undefined;
/** 掉了头，朝左。 */
export declare const mirrored: ({ ware, turn }: ScenePart) => boolean;
export declare const wareTurn: (part: ScenePart) => number;
/** `r` 是最长那边的一半，不写就是平常大小。 */
export declare function wareScale({ ware, r }: ScenePart): number;
/** 自己身上的一个地方，在画布上离正中间多远。 */
export declare function wareSpot(part: ScenePart, [right, y]: Spot): Vec;
/** 这件仪器的正中间在哪；身上一个口在哪。 */
export declare function wareAt(part: ScenePart, known: Places): Vec;
export declare function portAt(body: ScenePart | undefined, at: Vec | undefined, port: string): Vec;
/** 口朝哪边开：水从哪边进来、箭头从哪边指过去。 */
export declare function outward(port: ScenePart | undefined, parts: readonly ScenePart[]): Vec | undefined;
/** 占多大一块（斜着的按转过以后算）。 */
export declare function wareBox(part: ScenePart, at: Vec): Rect;
/** 别的字要躲开的地方。斜着的冷凝管拆成一小截一小截，不拿一整个大方块去挡。 */
export declare function wareBodies(part: ScenePart, at: Vec): Rect[];
/** 一件仪器，加上它身上能接东西的口。名字单拿出来，由程序挑空的一边写。 */
export declare function openedWare(part: ScenePart): ScenePart[];
/** 一只杯子里插了好几样，导师都写「插在液体里」：导管、盐桥靠它要去的那边，电极靠另一边，不叠在一起。 */
export declare function arranged(parts: readonly ScenePart[], places: Places): readonly ScenePart[];
/** 导管、盐桥怎么走：从瓶口往上出来，横过去，再往下伸进另一个瓶子；瓶子倒扣着，就从下面绕进去。 */
export declare function pipeRoute(part: ScenePart, parts: readonly ScenePart[], places: Places): Vec[];
/** 导管占着的地方，名字要躲开。 */
export declare function pipeBodies(part: ScenePart, parts: readonly ScenePart[], places: Places): Rect[];
/** 一条竖线从瓶口进去，又从瓶底捅出来：插在里面的东西该用一根棒。 */
export declare function pierced(line: ScenePart, parts: readonly ScenePart[], places: Places): string | undefined;
/** 有现成的仪器却拿圆圈和线去凑：说清是哪一样。 */
export declare const namesWare: (label: string | undefined, parts: readonly ScenePart[]) => boolean;
export declare const fakedWare: ({ id, is, text, thick }: ScenePart) => boolean;
export {};
//# sourceMappingURL=ware.d.ts.map