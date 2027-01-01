/** 走查现做课本、卷子、照片，都请 Chrome 画。一次只画一件：机器忙时几件一起画，会慢到被掐掉。 */
import { execFile } from 'node:child_process'
import { rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { resolveChrome } from './cdp.mjs'

const run = promisify(execFile)
let last = Promise.resolve()

/** 画出 `out`。Chrome 被掐掉时也说自己成了，所以要看文件真的在不在；不在就再画一次，还不在就停下。 */
export function made(out, folder, ...args) {
  const work = last.then(async () => {
    for (let turn = 0; turn < 2; turn += 1) {
      const own = join(folder, `chrome-${turn}`)
      await run(resolveChrome(), ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${own}`, ...args], { timeout: 60_000 }).catch(() => undefined)
      await rm(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => undefined)
      if (await stat(out).then(({ size }) => size > 0, () => false)) return out
    }
    throw new Error(`Chrome 没画出来：${out}`)
  })
  last = work.catch(() => undefined)
  return work
}
