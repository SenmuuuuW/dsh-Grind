/** 首页：先说清楚这是哪个项目的试玩页，再给三个去处。介绍是 README 的原文，试听那张卡是插件主页上的。 */
import type { MouseEvent, ReactNode } from 'react'

import { SampleCard } from '../../src/client/study/sample-lesson.js'
import { Icon } from '../../src/client/ui/icons.js'
import { CheerFigure } from '../../src/client/ui/tutor.js'
import { Credit } from './credit.js'
import { Picks } from './labs.js'
import { readme, Text } from './readme.js'
import { go, REPO } from './route.js'
import { LABS } from './subjects.js'

export function Home({ zh }: { readonly zh: boolean }): ReactNode {
  const page = readme(zh)
  // 卡片自己会去开插件里的试听页，这里没有那一页，换成我们的
  const listen = (event: MouseEvent): void => {
    if (!(event.target as Element).closest('button, .dt2-peek')) return
    event.stopPropagation()
    go('sample')
  }
  return (
    <div className="dt2-home" data-dt2-root="home">
      <div className="dt2-home-body">
        <section className="dt2-today pg-top">
          <div className="dt2-today-top">
            <div className="dt2-today-say">
              <h1 className="dt2-today-date">DSH-Grind<small>{zh ? '在线试玩' : 'Playground'}</small></h1>
              <figure className="dt2-bubble"><blockquote>{page.slogan}</blockquote></figure>
            </div>
            <CheerFigure turn={1} />
          </div>
          <div className="pg-card pg-about">
            <Text html={page.intro} className="pg-install" />
            <p>{zh ? '这里不用安装，可以先听一节课、动手做做实验。想学自己的东西，再装插件。' : 'Nothing to install here: hear a lesson and try the experiments first. To learn your own topics, install the plugin.'}</p>
            <div className="pg-links">
              <a className="dt2-btn" href="#install"><Icon name="box" size={16} />{zh ? '安装插件' : 'Install the plugin'}</a>
              <a className="dt2-btn dt2-btn-quiet" href={REPO} target="_blank" rel="noreferrer noopener"><Icon name="share" size={16} />SenmuuuuW/dsh-Grind</a>
            </div>
          </div>
        </section>
        <div className="pg-listen" onClickCapture={listen}><SampleCard quiet={false} /></div>
        <section>
          <header className="dt2-shelf-head"><h2 className="dt2-home-h">{zh ? '动手做实验' : 'Try it yourself'}</h2><a className="dt2-btn dt2-btn-quiet pg-all" href="#labs">{zh ? `全部 ${LABS.length} 个` : `All ${LABS.length}`}<Icon name="forward" size={16} /></a></header>
          <Picks zh={zh} most={3} />
        </section>
        <p className="dt2-home-credit">{page.independent}<br /><Credit zh={zh} /></p>
      </div>
    </div>
  )
}
