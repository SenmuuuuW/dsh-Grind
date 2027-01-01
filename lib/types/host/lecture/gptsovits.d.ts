/**
 * GPT-SoVITS 本地进程托管与推理客户端（对接 `api_v2.py`）。
 *
 * - 本地模式按需自动拉起 `api_v2.py`，空闲满指定分钟数后自动停掉释放显存/内存，插件卸载时一并清理。
 * - 串行优先队列：本地推理一次只跑一句，正在播放的句子排在后台预取前面，不把显卡或内存打爆。
 * - 支持按音色按需切换 `.ckpt` / `.pth` 自定义权重，避免重复重载。
 */
import { spawn } from 'node:child_process';
import type { GptSovitsConfig, GptSovitsStatus, GptSovitsVoice } from '../../model/tts.js';
export type GptSovitsProblem = 'not-configured' | 'offline' | 'busy' | 'failed';
export declare class GptSovitsError extends Error {
    readonly code: GptSovitsProblem;
    constructor(code: GptSovitsProblem, message?: string);
}
export type QueuePriority = 'play' | 'prefetch';
/** 从安装目录探测常见虚拟环境里的 Python 路径。 */
export declare function detectLaunchCommand(installDir: string, baseUrl: string): Promise<string | null>;
export interface GptSovitsRuntimeOptions {
    readonly send?: typeof fetch;
    readonly spawnProcess?: typeof spawn;
    readonly startTimeoutMs?: number;
    readonly pollMs?: number;
    readonly synthTimeoutMs?: number;
}
export declare class GptSovitsRuntime {
    #private;
    constructor(options?: GptSovitsRuntimeOptions);
    get logs(): readonly string[];
    get managed(): boolean;
    isInstalled(config: GptSovitsConfig, installDir: string): Promise<boolean>;
    /** 快速探测 `api_v2.py` 是否已在监听。只要收到 HTTP 响应即认为服务已起来。 */
    probe(baseUrl: string): Promise<boolean>;
    status(config: GptSovitsConfig, installDir: string): Promise<GptSovitsStatus>;
    /** 刷新空闲自动关闭计时器（默认连续 20 分钟无使用后停止；合成/排队中绝不误杀）。 */
    touch(idleMinutes: number): void;
    isReadyFor(config: GptSovitsConfig, voice?: GptSovitsVoice): Promise<boolean>;
    prepare(config: GptSovitsConfig, installDir: string, voice?: GptSovitsVoice): Promise<void>;
    /** 按需确保服务在线。本地模式会拉起子进程并阻塞等待直到就绪或失败。 */
    ensureRunning(config: GptSovitsConfig, installDir: string): Promise<void>;
    stop(): Promise<void>;
    dispose(): void;
    /** 串行队列：正在讲的句子（`play`）永远插到预取（`prefetch`）前面。 */
    enqueue<T>(priority: QueuePriority, run: () => Promise<T>): Promise<T>;
    synthesize(config: GptSovitsConfig, installDir: string, voice: GptSovitsVoice, refAudioPath: string, text: string, locale: 'zh' | 'en', priority?: QueuePriority): Promise<Buffer>;
}
//# sourceMappingURL=gptsovits.d.ts.map