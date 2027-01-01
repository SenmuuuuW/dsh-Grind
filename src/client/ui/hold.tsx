/**
 * 公式在浏览器眼里是一整块，前后哪儿都能换行，逗号、句号就会掉到下一行开头，左括号会孤零零留在行尾。
 * 这里把公式和贴着它的标点捆在一起。
 */
import type { ReactNode } from 'react'

const OPEN = /[（(「『“‘《〈【[]+$/
const CLOSE = /^[，。、；：！？）」』”’》〉】…,.;:!?)\]％%]+/

/** 贴在公式后面的标点。 */
export const closing = (text: string): string => CLOSE.exec(text)?.[0] ?? ''
/** 贴在公式前面的左括号、左引号。 */
export const opening = (text: string): string => OPEN.exec(text)?.[0] ?? ''

/** 太长的式子自己也要换行，捆住就顶出边框了。 */
export const holdable = (tex: string): boolean => tex.replace(/\\[a-zA-Z]+|\\.|[{}^_\s]/g, '').length <= 22

export const Held = ({ children }: { readonly children: ReactNode }): ReactNode => <span className="dt2-held">{children}</span>
