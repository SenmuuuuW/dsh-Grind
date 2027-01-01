/** 下载事先知道大小和 SHA-256 的文件：一个字节都不差才留下，差了就删掉，换下一个地方再下。 */
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
/** 这么久一个字节都没来，算断了。文件大的有七百多兆，不能按总时间算。 */
const STALL_MS = 60_000;
async function once(url, size, sha256, to, { send = fetch, signal, onBytes }) {
    const stop = new AbortController();
    const quit = () => stop.abort();
    signal?.addEventListener('abort', quit, { once: true });
    let stall = setTimeout(quit, STALL_MS);
    try {
        const reply = await send(url, { method: 'GET', signal: stop.signal, headers: { 'user-agent': 'dsh-grind' } });
        if (!reply.ok || !reply.body)
            throw new Error(`HTTP ${reply.status}`);
        const hash = createHash('sha256');
        let got = 0;
        const measure = new Transform({
            transform(chunk, _, done) {
                clearTimeout(stall);
                stall = setTimeout(quit, STALL_MS);
                got += chunk.length;
                // 比知道的大，肯定不是同一份，不用下完
                if (got > size) {
                    done(new Error('mismatch'));
                    return;
                }
                hash.update(chunk);
                onBytes?.(got);
                done(null, chunk);
            },
        });
        await pipeline(Readable.fromWeb(reply.body), measure, createWriteStream(to, { mode: 0o600 }), { signal: stop.signal });
        if (got !== size || hash.digest('hex') !== sha256)
            throw new Error('mismatch');
    }
    finally {
        clearTimeout(stall);
        signal?.removeEventListener('abort', quit);
    }
}
export async function downloadKnown(urls, { size, sha256 }, to, options = {}) {
    await mkdir(dirname(to), { recursive: true, mode: 0o700 });
    const part = `${to}.part`;
    let why = new Error('download-failed');
    for (const url of urls) {
        if (options.signal?.aborted)
            break;
        try {
            await once(url, size, sha256, part, options);
            await rename(part, to);
            return;
        }
        catch (error) {
            why = error;
            await rm(part, { force: true });
        }
    }
    throw options.signal?.aborted ? new Error('cancelled') : why;
}
//# sourceMappingURL=known-download.js.map