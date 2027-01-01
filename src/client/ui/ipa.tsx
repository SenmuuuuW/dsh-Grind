/** 可点击的音标小按钮：点一下直接听标准单音素发音。 */
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import { playIpa } from '../lecture/ipa/play.js'

export function IpaButton({ raw, phoneme }: { readonly raw: string; readonly phoneme: string }): ReactNode {
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const runIdRef = useRef(0)
  useEffect(() => () => { stopRef.current?.() }, [])
  const onClick = (event: MouseEvent<HTMLButtonElement>): void => {
    event.stopPropagation()
    const id = ++runIdRef.current
    stopRef.current?.()
    setPlaying(true)
    stopRef.current = playIpa(phoneme, () => {
      if (runIdRef.current === id) setPlaying(false)
    })
  }
  // 防止在 Cloze（role="button"）内用键盘 Enter/Space 触发点读时冒泡把小抄盖回去
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
  }
  return (
    <button
      type="button"
      className="dt2-ipa"
      data-dt2-ipa={phoneme}
      data-playing={playing ? '' : undefined}
      title={`点击听音标 ${raw} 发音`}
      aria-label={`听音标 ${raw} 发音`}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <span>{raw}</span>
      <svg className="dt2-ipa-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
        <path d="M2.5 6.2h2.4l3-2.6v8.8l-3-2.6H2.5z" fill="currentColor" />
        <path d="M10.4 5.5a3.4 3.4 0 0 1 0 5M12.3 3.7a5.8 5.8 0 0 1 0 8.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  )
}
