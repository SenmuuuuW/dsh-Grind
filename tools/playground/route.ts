/** 现在在哪一页，只看网址里 # 后面那一截，前进、后退和收藏都能用。 */
import { useSyncExternalStore } from 'react'

import { topics } from '../lessons/labs/cases.js'

export type Page = 'home' | 'sample' | 'labs' | 'install'
export interface Place { readonly page: Page; readonly lab?: string }

export const REPO = 'https://github.com/SenmuuuuW/dsh-Grind'

const listen = (tell: () => void): (() => void) => { window.addEventListener('hashchange', tell); return () => window.removeEventListener('hashchange', tell) }
export function usePlace(): Place {
  const hash = useSyncExternalStore(listen, () => location.hash.slice(1))
  const lab = hash.startsWith('lab/') ? hash.slice(4) : ''
  if (Object.hasOwn(topics, lab)) return { page: 'labs', lab }
  // 链接里的实验改了名，就到列表里找
  return { page: hash === 'install' || hash === 'sample' ? hash : hash === 'labs' || lab ? 'labs' : 'home' }
}
export const go = (page: Page): void => { location.hash = page === 'home' ? '' : page }
