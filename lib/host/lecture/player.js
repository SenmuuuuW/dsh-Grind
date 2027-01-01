import { createHash } from 'node:crypto';
import { stepActions } from '../../model/lecture/types.js';
/** 更正也可能新开一张实验。tune 沿用起始步骤的模型。 */
export function lessonModels(parts) {
    return parts.flatMap(({ steps, fixes = [] }) => [...steps, ...fixes.flatMap(f => f.steps)]
        .flatMap(stepActions).flatMap(a => a.type === 'physics' ? [a.model] : []));
}
const marker = '\n/*grind:labs:1=';
/** 只接受随插件构建的索引。先裁剪，再由 pageOf 给最后写入的脚本计算 CSP 指纹。 */
export function lessonPlayer(player, models) {
    const pos = player.lastIndexOf(marker);
    if (pos < 0)
        return player; // 没有索引的旧播放器
    const script = player.slice(0, pos);
    const index = JSON.parse(player.slice(pos + marker.length, player.lastIndexOf('*/')));
    if (createHash('sha256').update(script).digest('hex') !== index.hash)
        throw Error('Mismatched lesson player');
    const needed = new Set(models);
    const chunks = [];
    let start = 0;
    for (const [from, to, replace, keys] of index.cuts) {
        if (keys.some(k => needed.has(k)))
            continue;
        chunks.push(script.slice(start, from), replace);
        start = to;
    }
    return chunks.join('') + script.slice(start);
}
//# sourceMappingURL=player.js.map