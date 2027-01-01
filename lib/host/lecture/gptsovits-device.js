/**
 * GPT-SoVITS 推理加速设备解析与 `GPT_SoVITS/configs/tts_infer.yaml` 同步工具。
 *
 * GPT-SoVITS 默认生成的 `tts_infer.yaml` 在所有版本下都写死了 `device: cpu` / `is_half: false`，
 * 若启动前不主动同步，macOS Apple Silicon（MPS）和 NVIDIA（CUDA）都会静默退化到 CPU 推理。
 */
import { execFile } from 'node:child_process';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { installable } from './gptsovits-models.js';
const exists = (path) => access(path).then(() => true, () => false);
const VENV_PYTHONS = [
    ['.venv', 'bin', 'python'],
    ['venv', 'bin', 'python'],
    ['.venv', 'Scripts', 'python.exe'],
    ['venv', 'Scripts', 'python.exe'],
    ['runtime', 'python.exe'],
    ['runtime', 'python'],
];
const PROBE_CODE = [
    'import torch',
    'if torch.cuda.is_available(): print("cuda")',
    'elif getattr(getattr(torch, "backends", None), "mps", None) and torch.backends.mps.is_available(): print("mps")',
    'else: print("cpu")',
].join('\n');
function extractPythonFromCommand(command) {
    const trimmed = command.trim();
    if (!trimmed)
        return null;
    const quoted = /^"([^"]+)"/.exec(trimmed) ?? /^'([^']+)'/.exec(trimmed);
    const first = (quoted ? quoted[1] : trimmed.split(/\s+/)[0]) ?? '';
    return /python(\d+(\.\d+)*)?(\.exe)?$/i.test(first) ? first : null;
}
/** 安装文件夹里常见的几处 Python。 */
export async function findVenvPython(installDir) {
    for (const parts of VENV_PYTHONS) {
        const candidate = join(installDir, ...parts);
        if (await exists(candidate))
            return candidate;
    }
    return null;
}
async function resolvePythonBin(installDir, command) {
    const fromCmd = extractPythonFromCommand(command);
    if (fromCmd && (await exists(fromCmd)))
        return fromCmd;
    return findVenvPython(installDir);
}
function probeTorchDevice(pythonBin, cwd) {
    return new Promise((resolve) => {
        execFile(pythonBin, ['-c', PROBE_CODE], { cwd, timeout: 6_000 }, (err, stdout) => {
            if (err) {
                resolve(null);
                return;
            }
            const out = stdout.trim().split(/\r?\n/).at(-1)?.trim();
            if (out === 'cuda' || out === 'mps' || out === 'cpu')
                resolve(out);
            else
                resolve(null);
        });
    });
}
/** 将 `auto` 解析为当前环境真正可用的 PyTorch 加速设备（优先实测 venv 里的 torch）。 */
export async function resolveGptSovitsDevice(requested, installDir, command = '', platform = process.platform, arch = process.arch) {
    if (requested !== 'auto')
        return requested;
    const py = await resolvePythonBin(installDir, command);
    if (py) {
        const detected = await probeTorchDevice(py, installDir);
        if (detected)
            return detected;
    }
    if (platform === 'darwin' && arch === 'arm64')
        return 'mps';
    return 'cpu';
}
/** 更新 `tts_infer.yaml` 文本里的 `device` 与 `is_half`（CUDA 开半精度，MPS/CPU 保持 FP32 防音频异常）。 */
export function patchInferYamlText(raw, device) {
    const isHalf = device === 'cuda' ? 'true' : 'false';
    return raw
        .replace(/^(\s*device:\s*).*$/gm, `$1${device}`)
        .replace(/^(\s*is_half:\s*).*$/gm, `$1${isHalf}`);
}
/** 插件自己装的，文件夹里会放一个这个。别人原来就有的整合包没有，里面的设置不去动。 */
export const OWN_MARK = '.dsh-grind';
/** `custom` 那一节只留设备和版本。GPT-SoVITS 会把上一次用的声音写在里面，不清掉的话，下次一开就是上一个声音。 */
export function resetCustom(raw, device, version) {
    const custom = `custom:\n  device: ${device}\n  is_half: ${device === 'cuda'}\n  version: ${version}\n`;
    return custom + raw.replace(/^custom:.*\n(?:[ \t]+.*\n?)*/m, '');
}
/** 启动前把推理设备写进 `GPT_SoVITS/configs/tts_infer.yaml`。插件自己装的，顺便把版本和默认声音摆正。 */
export async function syncInferYaml(installDir, device, version) {
    const home = join(installDir, 'GPT_SoVITS');
    if (!(await exists(home)))
        return;
    const file = join(home, 'configs', 'tts_infer.yaml');
    const before = await readFile(file, 'utf8').catch(() => '');
    const patched = patchInferYamlText(before, device);
    const after = !before || (await exists(join(installDir, OWN_MARK))) ? resetCustom(patched, device, installable(version)) : patched;
    if (after === before)
        return;
    await mkdir(join(home, 'configs'), { recursive: true });
    await writeFile(file, after, 'utf8');
}
//# sourceMappingURL=gptsovits-device.js.map