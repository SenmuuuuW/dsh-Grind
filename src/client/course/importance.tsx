/** 课节的重要程度标签，路线地图、目录和详情共用。 */
import type { ReactNode } from 'react'

import type { LessonImportance } from '../../model/course/types.js'
import { useCourseText } from './text.js'

export function ImportanceTag({ importance }: { readonly importance?: LessonImportance | undefined }): ReactNode {
  const copy = useCourseText()
  return importance ? <em className="dt2-importance" data-importance={importance}>{copy.importance[importance]}</em> : null
}
