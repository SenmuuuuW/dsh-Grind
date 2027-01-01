/**
 * 拆开下载来的音色包，先看里面是什么，再决定用不用。维护者审投稿也用这一份，见 `tools/voices/review.mjs`。
 *
 * GPT-SoVITS 读权重用的是 Python 的 pickle，文件里能夹带程序，一读就会运行。所以交给它之前，这里先把内容逐条念一遍：
 * 只念，不执行；除了存模型参数要用到的那几样，出现别的就不收。
 *
 * 这个文件只用 Node 自带的东西，不引用别的模块，审核工具才能直接拿来用。
 */
import { createWriteStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInflateRaw, inflateRawSync } from 'node:zlib';
const MB = 1024 * 1024;
/** 一个包拆开最多这么大。现在见过的，最大的不到 400 MB。 */
const MOST_BYTES = 1024 * MB;
const MOST_FILES = 2_000;
/** 权重里说明结构的那一份，一般几十 KB。 */
const MOST_PICKLE = 16 * MB;
export class PackError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
async function readAt(file, at, length) {
    const into = Buffer.alloc(length);
    let done = 0;
    while (done < length) {
        const { bytesRead } = await file.read(into, done, length - done, at + done);
        if (bytesRead === 0)
            throw new PackError('broken-pack', 'file ends too early');
        done += bytesRead;
    }
    return into;
}
/** 压缩包末尾那张目录：里面有哪些文件，各在哪。 */
export async function entriesOf(file) {
    const { size: whole } = await file.stat();
    const tail = await readAt(file, Math.max(0, whole - 65_557), Math.min(whole, 65_557));
    const end = tail.lastIndexOf(Buffer.from('504b0506', 'hex'));
    if (end < 0 || end + 22 > tail.length)
        throw new PackError('broken-pack', 'not a zip file');
    const [count, size, from] = [tail.readUInt16LE(end + 10), tail.readUInt32LE(end + 12), tail.readUInt32LE(end + 16)];
    if (count > MOST_FILES || size > 8 * MB || from + size > whole)
        throw new PackError('broken-pack', 'unexpected zip directory');
    const list = await readAt(file, from, size);
    const all = [];
    for (let at = 0; all.length < count;) {
        if (at + 46 > list.length || list.readUInt32LE(at) !== 0x02014b50)
            throw new PackError('broken-pack', 'damaged zip directory');
        const [flags, method, length] = [list.readUInt16LE(at + 8), list.readUInt16LE(at + 10), list.readUInt16LE(at + 28)];
        const raw = list.subarray(at + 46, at + 46 + length);
        // 没标明是 UTF-8 的，多半是中文 Windows 打的包
        const name = new TextDecoder(flags & 0x800 || raw.every((byte) => byte < 0x80) ? 'utf-8' : 'gbk').decode(raw);
        if (flags & 1 || (method !== 0 && method !== 8))
            throw new PackError('broken-pack', `cannot open ${name}`);
        all.push({ name, packed: list.readUInt32LE(at + 20), size: list.readUInt32LE(at + 24), deflated: method === 8, at: list.readUInt32LE(at + 42) });
        at += 46 + length + list.readUInt16LE(at + 30) + list.readUInt16LE(at + 32);
    }
    return all;
}
/** 文件内容从哪开始：前面还有一小截重复的名字。 */
async function startOf(file, { at }) {
    const head = await readAt(file, at, 30);
    return at + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
}
async function extract(file, entry, to) {
    const start = await startOf(file, entry);
    let written = 0;
    // 自报的大小不可信，多出一个字节就停
    const measure = new Transform({
        transform(chunk, _, done) {
            written += chunk.length;
            if (written > entry.size)
                done(new PackError('broken-pack', `${entry.name} is larger than declared`));
            else
                done(null, chunk);
        },
    });
    const out = createWriteStream(to, { mode: 0o600 });
    if (entry.packed === 0) {
        out.end();
        return;
    }
    const source = file.createReadStream({ start, end: start + entry.packed - 1, autoClose: false });
    if (entry.deflated)
        await pipeline(source, createInflateRaw(), measure, out);
    else
        await pipeline(source, measure, out);
}
/** 存模型参数会用到的，就这几样。`utils HParams` 是 GPT-SoVITS 自己存设置用的。 */
const KNOWN = new Set([
    'collections OrderedDict', 'torch._utils _rebuild_tensor_v2', 'torch._utils _rebuild_parameter', 'utils HParams',
    ...['Float', 'Half', 'BFloat16', 'Double', 'Long', 'Int', 'Short', 'Char', 'Byte', 'Bool'].map((kind) => `torch ${kind}Storage`),
]);
/** 每种指令后面跟几个字节。不在这里的指令一律不认。 */
const FIXED = {
    0x80: 1, 0x71: 1, 0x72: 4, 0x68: 1, 0x6a: 4, 0x4a: 4, 0x4b: 1, 0x4d: 2, 0x47: 8,
    0x28: 0, 0x88: 0, 0x89: 0, 0x4e: 0, 0x7d: 0, 0x5d: 0, 0x29: 0, 0x74: 0, 0x85: 0, 0x86: 0, 0x87: 0,
    0x73: 0, 0x75: 0, 0x61: 0, 0x65: 0, 0x52: 0, 0x81: 0, 0x62: 0, 0x51: 0,
};
/** 逐条念一遍，回里面用到了哪些 Python 的东西。念不懂的直接报错。 */
export function globalsOf(pickle) {
    const used = new Set();
    const line = (at) => {
        const end = pickle.indexOf(0x0a, at);
        if (end < 0)
            throw new PackError('unsafe-weights', 'unfinished name');
        return [pickle.toString('utf8', at, end), end + 1];
    };
    for (let at = 0; at < pickle.length;) {
        const op = pickle[at];
        at += 1;
        if (op === 0x2e)
            return [...used];
        if (op === 0x63) {
            const [module, next] = line(at);
            const [name, after] = line(next);
            used.add(`${module} ${name}`);
            at = after;
        }
        else if (op === 0x58)
            at += 4 + pickle.readUInt32LE(at);
        else if (op === 0x55 || op === 0x8a)
            at += 1 + pickle[at];
        else if (FIXED[op] !== undefined)
            at += FIXED[op];
        else
            throw new PackError('unsafe-weights', `unknown instruction 0x${op.toString(16)}`);
    }
    throw new PackError('unsafe-weights', 'no end');
}
const HEADS = { '03': 'v3', '04': 'v4', '05': 'v2Pro', '06': 'v2ProPlus', '07': 'v5dev', '08': 'v5turbo' };
/** 看一份权重能不能放心交给 GPT-SoVITS。能，就回它是哪一版的（写在开头两个字节里，老的没写）。 */
export async function checkWeights(path) {
    const file = await open(path, 'r');
    try {
        const mark = (await readAt(file, 0, 2)).toString('latin1');
        if (mark !== 'PK' && !HEADS[mark])
            throw new PackError('unsafe-weights', 'not a PyTorch weight file');
        const all = await entriesOf(file).catch((error) => { throw new PackError('unsafe-weights', error instanceof Error ? error.message : 'unreadable'); });
        const top = all[0]?.name.split('/')[0] ?? '';
        // 只该有参数和说明。带着整段程序的那种（TorchScript）不收
        const odd = all.find(({ name }) => !name.startsWith(`${top}/`) || !/^(data\.pkl|byteorder|version|\.format_version|\.storage_alignment|data\/\d+|\.data\/serialization_id)$/.test(name.slice(top.length + 1)));
        if (odd || new Set(all.map(({ name }) => name)).size !== all.length)
            throw new PackError('unsafe-weights', `unexpected content: ${odd?.name ?? 'duplicate names'}`);
        const main = all.find(({ name }) => name === `${top}/data.pkl`);
        if (!main || main.size > MOST_PICKLE || main.packed > MOST_PICKLE)
            throw new PackError('unsafe-weights', 'no readable structure');
        const raw = await readAt(file, await startOf(file, main), main.packed);
        const globals = globalsOf(main.deflated ? inflateRawSync(raw, { maxOutputLength: MOST_PICKLE }) : raw);
        const strange = globals.filter((name) => !KNOWN.has(name));
        if (strange.length > 0)
            throw new PackError('unsafe-weights', `unexpected: ${strange.join(', ')}`);
        return { version: HEADS[mark], globals };
    }
    finally {
        await file.close();
    }
}
const last = (name) => name.split('/').at(-1) ?? '';
const kindOf = (name) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
const AUDIO = new Set(['wav', 'mp3', 'flac', 'ogg', 'm4a']);
/** 参考录音里说的是什么，多半就写在文件名里，前面可能还有「【默认】」这样的标记。只有编号、没有话的，回空的。 */
export function lineIn(fileName) {
    const stem = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/^(?:[[【][^\]】]*[\]】]\s*)+/, '').replaceAll('_', ' ').trim();
    return stem.length < 4 || /^(ref|sample|audio|prompt|voice|default)?[-\s0-9]*$/i.test(stem) ? '' : stem.slice(0, 300);
}
/** 只取用得上的几份：两份权重、一段参考录音。文件名自己起，不照包里写的放，免得放到别处去。 */
export async function unpackVoice(zip, dir) {
    const file = await open(zip, 'r');
    try {
        const all = (await entriesOf(file)).filter(({ name }) => !name.endsWith('/') && !name.split('/').some((part) => part.startsWith('.') || part === '__MACOSX'));
        const pick = (kinds) => all.filter(({ name }) => kinds(kindOf(name)));
        const [gpt] = pick((kind) => kind === 'ckpt');
        const [sovits] = pick((kind) => kind === 'pth');
        const sounds = pick((kind) => AUDIO.has(kind));
        const ref = sounds.find(({ name }) => /默认|中立|default|neutral/i.test(last(name))) ?? sounds.find(({ name }) => /ref|prompt|sample/i.test(last(name))) ?? sounds[0];
        if (!ref)
            throw new PackError('no-reference', 'no reference recording in this pack');
        const wanted = [gpt, sovits, ref].filter((one) => one !== undefined);
        if (wanted.reduce((sum, { size }) => sum + size, 0) > MOST_BYTES)
            throw new PackError('pack-too-big', 'pack is too big');
        const take = async (entry, name) => {
            if (!entry)
                return undefined;
            const to = join(dir, name);
            await extract(file, entry, to);
            return to;
        };
        const gptWeights = await take(gpt, 'gpt.ckpt');
        const sovitsWeights = await take(sovits, 'sovits.pth');
        const refAudio = (await take(ref, `reference.${kindOf(ref.name)}`));
        if (gptWeights)
            await checkWeights(gptWeights);
        const version = sovitsWeights ? (await checkWeights(sovitsWeights)).version : undefined;
        const promptText = lineIn(last(ref.name));
        if (!promptText && (version === 'v4' || version === 'v5turbo'))
            throw new PackError('no-line', 'the recording comes without its words');
        return { gptWeights, sovitsWeights, refAudio, refName: last(ref.name), promptText, version };
    }
    finally {
        await file.close();
    }
}
//# sourceMappingURL=voice-pack.js.map