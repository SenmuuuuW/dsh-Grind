/** 课后笔记：讲完这一节留下来的硬东西。术语对着定义，中英文都有；再是学会了什么、哪里容易错。小抄里也用它。 */
import type { ReactNode } from 'react'

import { written } from '../../../model/lecture/bits.js'
import { bareTex } from '../../../model/lecture/ink.js'
import { englishOf } from '../../../model/lecture/sheet.js'
import type { LessonSheet } from '../../../model/lecture/types.js'
import { Icon } from '../../ui/icons.js'
import { Cloze } from '../../ui/ink-text.js'
import { tex } from '../../ui/tex.js'
import { Line } from '../../ui/words.js'
import { useText } from '../text.js'

/** `cover`：把定义和公式挡住，先自己想一想再点开。 */
export function SheetView({ sheet, cover = null }: { readonly sheet: LessonSheet; readonly cover?: string | null }): ReactNode {
  const copy = useText()
  const { words, learned, careful = [] } = sheet
  const list = (kind: 'learned' | 'careful', lines: readonly string[]): ReactNode => lines.length > 0 && (
    <section data-kind={kind}>
      <h5><Icon name={kind === 'learned' ? 'check' : 'alert'} size={15} />{kind === 'learned' ? copy.sheetLearned : copy.sheetCareful}</h5>
      <ul>{lines.map((line) => <li key={line}><Line text={line} /></li>)}</ul>
    </section>
  )
  return (
    <div className="dt2-wb-sheetnote" data-dt2-sheet={words.length}>
      {words.length > 0 && (
        <dl>
          {words.map((one) => {
            const en = englishOf(one)
            const { def, tex: formula } = written(one)
            const body = <><Line text={def} />{formula && !/^\\?[a-zA-Z]+(?:_\{?\w+\}?)?$/.test(bareTex(formula).trim()) && <span className="dt2-math dt2-wb-sheet-tex" dangerouslySetInnerHTML={{ __html: tex(bareTex(formula), true) }} />}</>
            return <div key={one.word}><dt><b>{one.word}</b>{en && <i lang="en">{en}</i>}</dt><dd>{cover === null ? body : <Cloze label={cover}>{body}</Cloze>}</dd></div>
          })}
        </dl>
      )}
      {list('learned', learned)}
      {list('careful', careful)}
    </div>
  )
}

/** 结尾卡上的那一块。 */
export function LessonNote({ sheet, inCourse }: { readonly sheet: LessonSheet; readonly inCourse: boolean }): ReactNode {
  const copy = useText()
  return (
    <section className="dt2-wb-sheetcard" data-dt2-wb-sheet="">
      <h4><Icon name="note" size={18} />{copy.sheetTitle}<small>{inCourse ? copy.sheetKept : copy.sheetHint}</small></h4>
      <SheetView sheet={sheet} />
    </section>
  )
}
