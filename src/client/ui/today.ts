/** 今天几号。窗口整夜开着，过了零点要自己换，不能等人重开。 */
import { useEffect, useState } from 'react'

import { localDay } from '../../model/course/types.js'

const LOOK_EVERY = 60_000

export function useToday(): string {
  const [day, setDay] = useState(() => localDay())
  useEffect(() => {
    const look = (): void => setDay(localDay())
    const timer = setInterval(look, LOOK_EVERY)
    // 电脑睡了一夜，醒来马上就看一眼
    document.addEventListener('visibilitychange', look)
    window.addEventListener('focus', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look); window.removeEventListener('focus', look) }
  }, [])
  return day
}
