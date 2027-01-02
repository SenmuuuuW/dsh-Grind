/** 画是二次创作，授权要求写上原作者；每一页都要有。话用插件主页上原来那句。 */
import type { ReactNode } from 'react'

import { studyText } from '../../src/client/study/text.js'
import { REPO } from './route.js'

export function Credit({ zh }: { readonly zh: boolean }): ReactNode {
  return <>{studyText(zh ? 'zh' : 'en').artCredit} <a href={REPO} target="_blank" rel="noreferrer noopener">GitHub</a></>
}
