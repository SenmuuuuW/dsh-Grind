/**
 * GPT-SoVITS 的基础模型：每个版本要哪几个文件，去哪下，下完放哪。
 *
 * 大小和 SHA-256 是 2026-12-30 核对过的那一版；来源换了内容就对不上，不会用。
 * v2Pro、v4 这些魔搭上有。v5turbo 官方只放在 Hugging Face。
 */
import { access, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { GPTSOVITS_INSTALLABLE, inferVoiceVersion } from '../../model/tts-types.js';
import { downloadKnown } from './known-download.js';
const MS = 'https://www.modelscope.cn/api/v1/models/XXXXRT/GPT-SoVITS-Pretrained/repo?Revision=99551feab20c52e3c6ea105873e607e2ed34b190&FilePath=';
const HF_SITES = ['https://hf-mirror.com', 'https://huggingface.co'];
const HF_BASE = 'lj1995/GPT-SoVITS/resolve/8f8857563c040d542de108a2c18b0425abd6c9c5';
const HF_REST = 'XXXXRT/GPT-SoVITS-Pretrained/resolve/main';
const ROOT = 'GPT_SoVITS/pretrained_models';
const base = (name, size, sha256, modelscope = true) => ({
    path: `${ROOT}/${name}`, size, sha256, huggingface: `${HF_BASE}/${name}`, ...(modelscope ? { modelscope: `pretrained_models/${name}` } : {}),
});
/** 下来是压缩包，解开以后就不留了；`path` 只是临时放的地方，装好的样子看 `ARCHIVES`。 */
const packed = (name, size, sha256) => ({ path: `.dsh-grind-download/${name}`, size, sha256, huggingface: `${HF_REST}/${name}`, modelscope: name });
const COMMON = [
    base('chinese-hubert-base/config.json', 1449, 'c3e5060a1277e0f078cc6be9da4528a605dba6ece93018981fe2c820e5c7b103'),
    base('chinese-hubert-base/preprocessor_config.json', 212, 'dcd684124d06722947939d41ea6ae58dbf10968c60a11a29f23ddc602c64a29b'),
    base('chinese-hubert-base/pytorch_model.bin', 188_811_417, '24164f129c66499d1346e2aa55f183250c223161ec2770c0da3d3b08cf432d3c'),
    base('chinese-roberta-wwm-ext-large/config.json', 963, '3d57de2fd7e80d0e5c8ff194f0bbb6baa10df7e43fc262a0cc71298a78b0a3e5'),
    base('chinese-roberta-wwm-ext-large/tokenizer.json', 268_962, '173796956820ea27bd14f76bf28162607ff4254807e2948253eb5b46f5bb643b'),
    base('chinese-roberta-wwm-ext-large/pytorch_model.bin', 651_225_145, 'e53a693acc59ace251d143d068096ae0d7b79e4b1b503fa84c9dcf576448c1d8'),
    { ...base('fast_langdetect/lid.176.bin', 131_266_198, '7e69ec5451bc261cc7844e49e4792a85d7f09c06789ec800fc4a44aec362764e'), huggingface: `${HF_REST}/pretrained_models/fast_langdetect/lid.176.bin` },
    base('s1v3.ckpt', 155_284_856, '87133414860ea14ff6620c483a3db5ed07b44be42e2c3fcdad65523a729a745a'),
];
const SPEAKER = base('sv/pretrained_eres2netv2w24s4ep4.ckpt', 107_528_697, '4f5a0bf73c61eb41b174e1bb54e7ee3c83233892be8e0af1f187024e8e581a35');
export const installable = (version) => GPTSOVITS_INSTALLABLE.find((one) => one === version) ?? 'v2Pro';
const OWN = {
    v2Pro: [base('v2Pro/s2Gv2Pro.pth', 162_303_657, '0f8ead815234365edf045c6d86370ed6e4f440e8195be77ff0ea72684ad406a5'), SPEAKER],
    v2ProPlus: [base('v2Pro/s2Gv2ProPlus.pth', 200_125_741, 'd42a22bbbf65fb2bbdd45ad6a66841156977db45c7aabe0a6992ff378d9c7d3b'), SPEAKER],
    v4: [
        base('gsv-v4-pretrained/s2Gv4.pth', 769_025_545, '906fe22f48c3e037a389df291d4d32a9414e15dbb8f9628643e83aaced109ea4'),
        base('gsv-v4-pretrained/vocoder.pth', 57_781_109, '4d611913df7b12d49e8976c944558d2d096816365edfc6c35a9e85b67dd14ed9'),
    ],
    v5turbo: [
        base('gsv-v5-pretrained/s2Gv5turbo.pth', 766_406_144, '287b32a06b7d486f5303ec520468b0728fb01aac8b0f5d86fd5455c9a1d3e022', false),
        base('gsv-v5-pretrained/vocoder.pth', 57_761_163, 'b7543c83222aa2105bb4efb56845086bc5f2eeba61243d723ffa062052b3221f', false),
    ],
};
/**
 * 中文认多音字、英文和日文认读音要用的三个压缩包，和解开它们的 Python。
 * 不先装好的话，GPT-SoVITS 念第一句时会自己去下，学习者要干等。
 */
export const ARCHIVES = [
    { file: packed('G2PWModel.zip', 588_856_634, '46292be0374a49308069233cd5c147ae4c41806558e4781a2467a31a4d8099da'), unpack: 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall("GPT_SoVITS/text")' },
    { file: packed('nltk_data.zip', 9_924_448, 'eb3ec26ace3f9ccbb08a6d333e26f0941c47e230ece0717dc992bdb7e99808dd'), unpack: 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.prefix)' },
    { file: packed('open_jtalk_dic_utf_8-1.11.tar.gz', 23_646_843, 'fe6ba0e43542cef98339abdffd903e062008ea170b04e7e2a35da805902f382a'), unpack: 'import os, sys, tarfile, pyopenjtalk; tarfile.open(sys.argv[1]).extractall(os.path.dirname(pyopenjtalk.__file__))' },
];
export const modelFiles = (version) => [...COMMON, ...OWN[version]];
const total = (files) => files.reduce((sum, { size }) => sum + size, 0);
/** 头一次装，光模型要下多少。 */
export const modelBytes = (version) => total(modelFiles(version)) + total(ARCHIVES.map(({ file }) => file));
const isThere = (dir, { path, size }) => stat(join(dir, path)).then((info) => info.size === size, () => false);
export async function missingFiles(installDir, version) {
    const files = modelFiles(version);
    const there = await Promise.all(files.map((file) => isThere(installDir, file)));
    return files.filter((_, at) => !there[at]);
}
/** 这个安装文件夹里，每个版本还差多少字节没下。不是平常那种摆法的整合包，看不出来，回空的。 */
export async function modelsIn(installDir) {
    if (!(await access(join(installDir, ROOT)).then(() => true, () => false)))
        return undefined;
    return Promise.all(GPTSOVITS_INSTALLABLE.map(async (version) => ({ version, missing: total(await missingFiles(installDir, version)) })));
}
/** 念这个声音还差哪个版本的基础模型。自己带权重的 v2Pro、v2ProPlus 不用底子，只有 v4、v5turbo 要叠在上面。 */
export function lackedBy(voice, version, models) {
    const needs = inferVoiceVersion(voice, version);
    const found = models?.find((one) => one.version === needs);
    if (!found || found.missing === 0)
        return undefined;
    const own = voice.sovitsWeights && (needs === 'v2Pro' || needs === 'v2ProPlus');
    return own && models?.some((one) => (one.version === 'v2Pro' || one.version === 'v2ProPlus') && one.missing === 0) ? undefined : found.version;
}
/** 没带权重的声音用哪两份，从安装文件夹算起。 */
export const baseWeights = (version) => ({ gpt: `${ROOT}/s1v3.ckpt`, sovits: OWN[version][0].path });
export function urlsOf(file, mirror) {
    const modelscope = file.modelscope ? [MS + encodeURIComponent(file.modelscope)] : [];
    const rest = HF_SITES.map((site) => `${site}/${file.huggingface}`);
    if (mirror === 'modelscope-only' && modelscope.length > 0)
        return modelscope;
    return mirror === 'hf-mirror' ? [...rest, ...modelscope] : [...modelscope, ...rest];
}
/** 逐个下，已经有的跳过。`onProgress` 收到 0～1。 */
export async function downloadModels(installDir, files, mirror, options) {
    const whole = total(files);
    let before = 0;
    for (const file of files) {
        if (!(await isThere(installDir, file))) {
            await downloadKnown(urlsOf(file, mirror), file, join(installDir, file.path), { ...options, onBytes: (got) => options.onProgress?.((before + got) / whole, file) });
        }
        before += file.size;
        options.onProgress?.(before / whole, file);
    }
}
//# sourceMappingURL=gptsovits-models.js.map