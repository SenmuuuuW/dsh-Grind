/** 等导师的时候看见的。只说真知道的：等了多久、备好了会怎样；不编进度条。 */
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'

import { Hero } from '../../ui/hero.js'
import { Icon } from '../../ui/icons.js'
import { Line } from '../../ui/words.js'
import { useText } from '../text.js'
import { pointParts } from '../../../model/course/types.js'

/** 从那一刻到现在几秒了，每秒数一下。 */
export function useSeconds(since: number): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  return Math.max(0, Math.floor((now - since) / 1000))
}
/** 等了多久。头几秒不说；隔了很久再回来看，这个数也没有意义了。 */
export function Waited({ since }: { readonly since: number }): ReactNode {
  const copy = useText()
  const seconds = useSeconds(since)
  return seconds >= 5 && seconds < 1800 ? <span className="dt2-wb-waited">{copy.waited(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`)}</span> : null
}
/** 从这一刻等起。 */
export function WaitedHere(): ReactNode {
  const [since] = useState(Date.now)
  return <Waited since={since} />
}

/** 这一节要弄清的那个问题，和会讲到的几点。排课时就说好了，不用等导师。 */
export interface Brief { readonly ask?: string | undefined; readonly points: readonly string[] }

/** 第一段课要现备，得等一会儿。空等不如先想一想这一节要解决什么。 */
/** 上面刚请他先想一想，下面就只写要讲到的几个名字，后面那半句多半就是答案。 */
/** 复习课的要点里常带一条「题眼：…」，那是做题的提示，不是这节要讲的词。 */
const teaser = ({ ask, points }: Brief): readonly string[] => (ask === undefined ? points : points.flatMap((point) => pointParts(point).term ?? []).filter((term) => !/^(?:题眼|看题|易错|注意|提示|cue|tip|watch out)/i.test(term)))

/** 平时一到两分钟。过了这么久还没好，就说一声还在做，免得人以为卡住了。 */
const USUAL_S = 150
export function Preparing({ topic, since, brief, onSample }: { readonly topic: string; readonly since: number; readonly brief?: Brief | undefined; readonly onSample: (() => void) | undefined }): ReactNode {
  const copy = useText()
  const late = useSeconds(since) > USUAL_S
  return (
    <Hero topic={topic} say={copy.preparing} building mood="think" data-dt2-wb-phase="empty">
      <p className="dt2-wb-wait"><Waited since={since} />{late ? copy.waitLonger : copy.waitHint}</p>
      {brief && (brief.ask !== undefined || brief.points.length > 0) && (
        <section className="dt2-wb-brief" data-dt2-wb-brief="">
          {brief.ask !== undefined && <p className="dt2-wb-brief-ask"><small>{copy.thinkFirst}</small><Line text={brief.ask} /></p>}
          {teaser(brief).length > 0 && <><small>{copy.willCover}</small><ul>{teaser(brief).map((point) => <li key={point}><Line text={point} /></li>)}</ul></>}
        </section>
      )}
      {onSample && <button type="button" className="dt2-btn dt2-btn-lg" data-dt2-action="sample" onClick={onSample}><Icon name="play" />{copy.whileWaiting}</button>}
    </Hero>
  )
}
