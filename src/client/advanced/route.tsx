/** 确认权重后才出现的课程路线列表（开始学习入口在面板顶部“下一步”卡片）。 */
import type { ReactNode } from 'react'

import type { AdvancedController } from './use-advanced.js'

export function RouteSection({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { design, bp } = adv
  if (!design || design.route === undefined) return null
  return (
    <section className="dt2-adv-section" data-adv-section="route">
      <h3>课程路线（仅按已确认权重生成）</h3>
      {design.routeStale === true && <p className="dt2-adv-warn">当前显示的是修改权重前的旧路线；请用顶部“下一步”按新权重重排。</p>}
      {design.route.length === 0 ? <p className="dt2-adv-muted">路线为空。</p> : (
        <div className="dt2-adv-route">
          {design.route.map((module, moduleIndex) => (
            <div key={`${module.moduleTitle}-${moduleIndex}`} className="dt2-adv-route-module">
              <b>{module.moduleTitle}</b>
              {module.lessons.map((lesson, lessonIndex) => (
                <div key={`${lesson.nodeIds.join('-')}-${lessonIndex}`} className="dt2-adv-route-lesson">
                  <span className={`dt2-adv-w dt2-adv-w-${lesson.weight}`}>{lesson.weight}</span>
                  <span>{lesson.title}</span>
                  <span className="dt2-adv-kv">{lesson.minutes} 分钟 · 第 {lesson.day} 天</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <p className="dt2-adv-muted">权重已确认：{bp?.status === 'confirmed' ? '是' : '否'}。这是按先修、A→D 权重与建议时间占比排出的路线，单独保存在增强设计中，不改旧课程记录。</p>
    </section>
  )
}
