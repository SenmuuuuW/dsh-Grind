import { type SharedLesson } from '../../model/lecture/types.js';
/** 更正也可能新开一张实验。tune 沿用起始步骤的模型。 */
export declare function lessonModels(parts: SharedLesson['parts']): string[];
/** 只接受随插件构建的索引。先裁剪，再由 pageOf 给最后写入的脚本计算 CSP 指纹。 */
export declare function lessonPlayer(player: string, models: readonly string[]): string;
//# sourceMappingURL=player.d.ts.map