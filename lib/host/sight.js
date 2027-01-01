const service = (ctx, name) => ctx.get.call(ctx, name);
export async function canSee(ctx, agent, signal) {
    try {
        const header = agent.session?.requestHeader?.()?.config;
        const options = agent.options;
        const [provider, model] = [header?.provider ?? options?.provider, header?.model ?? options?.model];
        const llm = service(ctx, 'llm');
        return llm !== undefined && provider !== undefined && model !== undefined && ((await llm.resolveModelInfo(provider, model, signal)).inputModalities ?? []).includes('image');
    }
    catch {
        return false;
    }
}
/** 存好一张，返回放进工具结果里的那份引用。存不了就当看不见。 */
export async function shown(ctx, image) {
    try {
        return (await service(ctx, 'attachments')?.saveImages([image]))?.[0];
    }
    catch {
        return undefined;
    }
}
//# sourceMappingURL=sight.js.map