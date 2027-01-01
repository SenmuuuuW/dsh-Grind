import { z } from 'zod';
export class DeepSeekError extends Error {
    code;
    constructor(code) {
        super(code);
        this.code = code;
    }
}
const PATIENCE = 30_000;
const MOST_BYTES = 12 * 1024 * 1024;
/** 价钱按次算，跟条数无关。多要几条，正文读不出来的还能换一条。 */
const COUNT = 10;
const Found = z.object({ results: z.array(z.object({
        title: z.string(), url: z.string(), snippet: z.string().catch(''), summary: z.string().catch(''), content: z.string().catch(''), date: z.string().nullable().catch(null),
    })) });
const Link = z.string().nullable().catch(null);
const Images = z.object({ results: z.array(z.object({
        image: z.object({ url: Link, thumbnail_url: Link, image_alt: z.string().catch('') }).catch({ url: null, thumbnail_url: null, image_alt: '' }),
        url: z.string().catch(''), title: z.string().catch(''), snippet: z.string().catch(''), site_name: z.string().catch(''),
    })) });
/** 要得多一点：有些打不开，有些是卖图的网站，筛掉以后还够挑。价钱跟张数无关。 */
const IMAGES = 20;
const Read = z.object({ title: z.string().catch(''), content: z.string() });
const wanted = (path) => ({ consumer: 'dsh-grind', accepts: ['account', 'api-key'], billing: 'auto', destination: { path: `/v1/tools/${path}` } });
const troubleOf = (status) => status === 401 ? 'no-key' : status === 402 ? 'no-balance' : status === 429 || status === 503 ? 'busy' : status === 400 || status === 403 || status === 404 ? 'refused' : 'failed';
export function hostDeepSeek(ctx, send = fetch) {
    const auth = () => ctx.get.call(ctx, 'deepseekAuth');
    async function ask(path, body, shape, outer) {
        const signal = AbortSignal.any([outer, AbortSignal.timeout(PATIENCE)]);
        const grant = await Promise.resolve().then(() => auth()?.authorize?.(wanted(path), signal)).catch(() => undefined);
        if (!grant)
            throw new DeepSeekError('no-key');
        let response;
        try {
            response = await send(grant.endpoint, {
                // 换了地址就不跟过去：请求头只该交给 DeepSeek
                method: 'POST', redirect: 'error', body: JSON.stringify(body), signal: grant.revoked ? AbortSignal.any([signal, grant.revoked]) : signal,
                headers: { ...grant.headers, 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'dsh-grind' },
            });
        }
        catch {
            throw new DeepSeekError('failed');
        }
        if (!response.ok) {
            if (response.status === 401)
                await Promise.resolve().then(() => grant.reject?.()).catch(() => undefined);
            await response.body?.cancel().catch(() => undefined);
            throw new DeepSeekError(troubleOf(response.status));
        }
        try {
            const raw = await response.text();
            if (raw.length > MOST_BYTES)
                throw new Error('too large');
            return shape.parse(JSON.parse(raw));
        }
        catch {
            throw new DeepSeekError('failed');
        }
    }
    return {
        async ready() {
            // 旧宿主没有登录服务，服务也可能尚未启动。免费指南不依赖它。
            try {
                for (const one of auth()?.candidates?.(wanted('search')) ?? []) {
                    if (one.unresolved !== undefined)
                        return false;
                    if (await one.configured?.())
                        return true;
                }
            }
            catch {
                return false;
            }
            return false;
        },
        async search(query, signal) {
            const { results } = await ask('search', { type: 'text', query, count: COUNT, need_content: true }, Found, signal);
            return results.flatMap(({ title, url, snippet, summary, content, date }) => /^https?:\/\//i.test(url) ? [{ title: title.trim() || url, url, about: (snippet || summary).trim(), text: content, ...(date ? { date } : {}) }] : []);
        },
        async read(url, signal) {
            const { title, content } = await ask('fetch', { url }, Read, signal);
            return { title: title.trim(), text: content };
        },
        async images(query, signal) {
            const { results } = await ask('search', { type: 'text_to_image', query, count: IMAGES }, Images, signal);
            return results.flatMap(({ image, url, title, snippet, site_name: site }) => {
                const urls = [image.url, image.thumbnail_url].filter((one) => one !== null && /^https:\/\//i.test(one));
                return urls.length > 0 && /^https?:\/\//i.test(url) ? [{ urls, page: url, site: site.trim() || new URL(url).hostname, title: title.trim(), about: [image.image_alt, snippet].map((text) => text.trim()).filter(Boolean).join(' — ') }] : [];
            });
        },
    };
}
//# sourceMappingURL=deepseek.js.map