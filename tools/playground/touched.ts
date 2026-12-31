/** 浏览器不让还没点过的页面出声。硬念会被拦下来，播放器以为声音坏了，后面整节都只剩字幕，所以要等点过再开口。 */
import { useSyncExternalStore } from 'react'

let touched = navigator.userActivation?.hasBeenActive === true
const listeners = new Set<() => void>()
const on = (): void => { if (!touched) { touched = true; for (const tell of [...listeners]) tell() } }
// 一打开就听着：在首页点的那一下也算。赶在按钮自己的处理之前记下来
for (const kind of ['click', 'keydown'] as const) window.addEventListener(kind, on, { capture: true, once: true })

export const useTouched = (): boolean => useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell) } }, () => touched)
