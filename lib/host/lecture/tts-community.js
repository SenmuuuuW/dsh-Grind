/**
 * 社区音色：浏览看过的合集、下载审过的投稿，核对以后加进 GPT-SoVITS 的音色列表。
 *
 * - 只认 `src/model/voice-packs.ts` 里有的，别的仓库一律不去。学习者看过说明、点了同意，才会联网。
 * - 下载的内容要和看过的那一份一个字节都不差（对 SHA-256），权重里没有夹带程序，才会登记。
 */
import { mkdir, readdir, rm } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import { GPTSOVITS_VERSIONS } from '../../model/tts-types.js';
import { REVIEWED_VOICES, VOICE_COLLECTIONS } from '../../model/voice-packs.js';
import { downloadKnown } from './known-download.js';
import { makeId } from './tts-config.js';
import { PackError, unpackVoice } from './voice-pack.js';
const MS_API = 'https://www.modelscope.cn/api/v1/models';
const BROWSE_TIMEOUT_MS = 12_000;
const MAX_ARCHIVE_BYTES = 1024 * 1024 * 1024;
/** 仓库里的相对路径，不许往外走。 */
export function isSafeRepoPath(path) {
    if (path.length > 400 || path.startsWith('/') || path.includes('\\'))
        return false;
    return !path.split('/').some((seg) => seg === '..' || seg === '.');
}
/** 从路径/文件名推断语言提示。 */
export function inferLangFromPath(path) {
    const lower = path.toLowerCase();
    if (/中文|_zh\b|\/zh\b|cn/.test(lower))
        return 'zh';
    if (/日语|日文|_ja\b|_jp\b|\/ja\b|\/jp\b/.test(lower))
        return 'ja';
    if (/英语|英文|_en\b|\/en\b/.test(lower))
        return 'en';
    if (/韩语|韩文|_ko\b|_kr\b|\/ko\b/.test(lower))
        return 'ko';
    if (/粤语|_yue\b|\/yue\b/.test(lower))
        return 'yue';
    return 'zh';
}
const fileUrl = ({ repo, revision, path }) => `${MS_API}/${repo}/repo?Revision=${revision}&FilePath=${encodeURIComponent(path)}`;
export class TtsCommunity {
    #send;
    #lists;
    #job = { state: 'idle', step: '', progress: 0 };
    constructor(send = fetch, lists = { collections: VOICE_COLLECTIONS, reviewed: REVIEWED_VOICES }) {
        this.#send = send;
        this.#lists = lists;
    }
    job() { return { ...this.#job }; }
    async #list(repo, root) {
        const from = this.#lists.collections.find((one) => one.repo === repo);
        if (!from || !isSafeRepoPath(root))
            throw new Error('not-reviewed');
        const query = new URLSearchParams({ Revision: from.revision, Recursive: 'false', ...(root ? { Root: root } : {}) });
        const reply = await this.#send(`${MS_API}/${from.repo}/repo/files?${query.toString()}`, {
            method: 'GET', redirect: 'error', signal: AbortSignal.timeout(BROWSE_TIMEOUT_MS), headers: { accept: 'application/json', 'user-agent': 'dsh-grind' },
        });
        if (!reply.ok)
            throw new Error(`modelscope-http-${reply.status}`);
        return (await reply.json()).Data?.Files ?? [];
    }
    /** 列出合集某个目录下的子目录和音色包。 */
    async browse(repo, root = '') {
        return (await this.#list(repo.trim(), root.trim().replace(/^\/+|\/+$/g, '')))
            .filter((f) => typeof f.Name === 'string' && typeof f.Path === 'string' && !f.Name.startsWith('.') && (f.Type === 'tree' || /\.zip$/i.test(f.Name)))
            .map((f) => ({ name: f.Name, path: f.Path, type: f.Type === 'tree' ? 'tree' : 'blob', size: Number(f.Size ?? 0) }))
            .sort((a, b) => Number(b.type === 'tree') - Number(a.type === 'tree') || a.name.localeCompare(b.name, 'zh-CN'));
    }
    async #find(repo, path) {
        const own = this.#lists.reviewed.find((one) => one.repo === repo && one.path === path);
        if (own)
            return own;
        const revision = this.#lists.collections.find((one) => one.repo === repo)?.revision;
        const found = (await this.#list(repo, path.split('/').slice(0, -1).join('/'))).find((one) => one.Path === path);
        if (!revision || !found?.Size || !/^[0-9a-f]{64}$/.test(found.Sha256 ?? ''))
            throw new Error('not-reviewed');
        return { repo, revision, path, size: found.Size, sha256: found.Sha256, name: basename(path, extname(path)).replace(/_(ZH|JA|EN|KO)$/i, ''), lang: inferLangFromPath(path) };
    }
    /** 开始下载，边下边报进度。一次只下一个。 */
    startImport(store, repo, path) {
        if (this.#job.state === 'running')
            return this.job();
        const known = this.#lists.reviewed.find((one) => one.repo === repo && one.path === path);
        if (!isSafeRepoPath(path) || !/\.zip$/i.test(path) || !(known || this.#lists.collections.some((one) => one.repo === repo)))
            throw new Error('not-reviewed');
        this.#job = { state: 'running', repo, item: known?.name ?? basename(path, extname(path)), step: 'downloading', progress: 2 };
        void this.#run(store, repo, path);
        return this.job();
    }
    async #run(store, repo, path) {
        const dir = resolve(store.communityDir, makeId('cm'));
        try {
            const pack = await this.#find(repo, path);
            if (pack.size > MAX_ARCHIVE_BYTES)
                throw new PackError('pack-too-big', 'pack is too big');
            this.#job = { ...this.#job, item: pack.name };
            await mkdir(dir, { recursive: true, mode: 0o700 });
            const zip = join(dir, 'pack.zip');
            await downloadKnown([fileUrl(pack)], pack, zip, {
                send: this.#send,
                onBytes: (got) => { this.#job = { ...this.#job, progress: Math.min(80, 2 + Math.round((got / pack.size) * 78)) }; },
            });
            this.#job = { ...this.#job, step: 'extracting', progress: 84 };
            const voice = await unpackVoice(zip, dir);
            await rm(zip, { force: true });
            this.#job = { ...this.#job, step: 'registering', progress: 96 };
            const saved = await store.upsertGptSovitsVoice({
                name: pack.name.slice(0, 80),
                refAudio: voice.refAudio,
                refFileName: voice.refName.slice(-160),
                promptText: voice.promptText,
                promptLang: pack.lang,
                textLang: 'auto',
                gptWeights: voice.gptWeights,
                sovitsWeights: voice.sovitsWeights,
                modelVersion: GPTSOVITS_VERSIONS.find((one) => one === voice.version),
                source: `modelscope:${repo}/${path}`.slice(0, 240),
            });
            this.#job = { state: 'done', repo, item: pack.name, step: 'done', progress: 100, voiceId: saved.id };
        }
        catch (error) {
            await rm(dir, { recursive: true, force: true }).catch(() => undefined);
            const why = error instanceof Error ? error.message : String(error);
            this.#job = { ...this.#job, state: 'failed', code: error instanceof PackError ? error.code : why === 'mismatch' || why === 'not-reviewed' ? why : 'download-failed', error: why };
        }
    }
    /** 音色删掉以后，把下载来的那几个文件也删掉。只删自己放进去的文件夹。 */
    static async tidy(store) {
        const used = store.config.gptsovits.voices.map(({ refAudio }) => refAudio);
        for (const name of await readdir(store.communityDir).catch(() => [])) {
            const dir = join(store.communityDir, name);
            if (/^cm-[0-9a-f]{8}$/.test(name) && !used.some((file) => file.startsWith(dir)))
                await rm(dir, { recursive: true, force: true });
        }
    }
}
//# sourceMappingURL=tts-community.js.map