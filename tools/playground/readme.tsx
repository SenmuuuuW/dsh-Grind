/** README 的原文，由 `readme.mjs` 在构建时取出来。 */
import type { ReactNode } from 'react'

interface Readme {
  readonly install: string; readonly update: string; readonly faqName: string; readonly featuresName: string
  readonly slogan: string; readonly intro: string; readonly independent: string; readonly installHtml: string; readonly updateHtml: string
  readonly faq: readonly { readonly ask: string; readonly html: string }[]
  readonly features: readonly { readonly name: string; readonly html: string; readonly src?: string; readonly alt?: string }[]
}
declare const __README__: Record<'zh' | 'en', Readme>

export const readme = (zh: boolean): Readme => __README__[zh ? 'zh' : 'en']
export const Text = ({ html, className = '' }: { readonly html: string; readonly className?: string }): ReactNode => <div className={`pg-text ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
