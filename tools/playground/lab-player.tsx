/** 一个实验：白板和下面那条字幕都跟上课时一样，只是没有导师可以问。 */
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { useClock } from '../../src/client/lecture/clock.js'
import { LecturePlayer } from '../../src/client/lecture/player.js'
import { setBoardPrefs, useBoardPrefs } from '../../src/client/lecture/prefs.js'
import { Board } from '../../src/client/lecture/views/board.js'
import { useStageVoice } from '../../src/client/lecture/views/stage-voice.js'
import { Icon } from '../../src/client/ui/icons.js'
import { TutorFace } from '../../src/client/ui/tutor.js'
import { Line } from '../../src/client/ui/words.js'
import { verdictText } from '../../src/model/lecture/guess.js'
import { lesson } from '../lessons/labs/cases.js'
import { LABS, labAt } from './subjects.js'
import { useTouched } from './touched.js'

export function LabPlayer({ name, zh }: { readonly name: string; readonly zh: boolean }): ReactNode {
  const [take, setTake] = useState(0)
  const segment = useMemo(() => lesson(name, zh), [name, zh])
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const voiceFailed = useRef<() => void>(() => undefined)
  const player = useMemo(() => new LecturePlayer({ onVoiceFail: () => voiceFailed.current(), verdict: (action, guess) => verdictText(action, guess, zh ? 'zh' : 'en') }), [zh])
  const view = useSyncExternalStore(player.subscribe, player.getView)
  const { trying, sound, voice } = useBoardPrefs()
  const { note } = useStageVoice({ player, want: zh ? 'zh' : 'en', choice: voice, sound: useTouched() && sound, shared: true, failed: voiceFailed })

  useEffect(() => {
    player.setInstant(reduce)
    player.setPace('step')
    const first = segment.steps[0]?.do
    player.load([segment], first?.type === 'write' ? { segmentId: segment.id, step: 0 } : undefined)
    player.setOffer(trying !== 'listen')
    player.play()
    return () => player.dispose()
  }, [player, segment, reduce, take])
  useEffect(() => player.setOffer(trying !== 'listen'), [player, trying])
  useClock(player, view.phase === 'playing')

  const waiting = view.phase === 'guessing'
  const playing = view.phase === 'playing'
  const finished = view.phase === 'part-end' || view.phase === 'done'
  const again = (): void => { setBoardPrefs({ trying: 'ask' }); setTake((n) => n + 1) }
  const compared = player.guessAt(view.active) && player.elapsedOf(view.active) >= player.durationOf(view.active)
  const said = segment.steps[view.active]?.say
  const caption = compared || (reduce && !waiting) ? said || segment.title : view.caption || segment.title

  const hush = sound ? (zh ? '关掉声音' : 'Turn sound off') : zh ? '打开声音' : 'Turn sound on'
  const at = labAt(name)
  const beside = (step: 1 | -1): ReactNode => {
    const lab = LABS[(at + step + LABS.length) % LABS.length]!
    const label = step < 0 ? (zh ? '上一个实验' : 'Previous experiment') : zh ? '下一个实验' : 'Next experiment'
    return <a className="dt2-btn dt2-btn-quiet" href={`#lab/${lab.key}`} aria-label={label} title={`${label}${zh ? '：' : ': '}${lab.title[zh ? 0 : 1]}`}>{step < 0 && <Icon name="back" size={16} />}<span className="dt2-wb-hand-label">{step < 0 ? (zh ? '上一个' : 'Previous') : zh ? '下一个' : 'Next'}</span>{step > 0 && <Icon name="forward" size={16} />}</a>
  }
  const main = playing ? { icon: 'pause', label: zh ? '暂停' : 'Pause', go: () => player.pause() } as const
    : finished ? { icon: 'refresh', label: zh ? '再看一遍' : 'Watch again', go: again } as const
      : { icon: 'play', label: zh ? '继续' : 'Continue', go: () => player.play() } as const
  return (
    <div className="dt2-wb-root pg-stage">
      <div className="dt2-wb-stage">
        <Board plain player={player} view={view} notice={note} onReply={async () => {}} />
        <footer className="dt2-wb-dock" data-dt2-wb-phase={view.phase}>
          <div className="dt2-wb-steps" aria-hidden="true">{segment.steps.map((_, i) => <i key={i} data-on={i <= view.active ? '' : undefined} />)}</div>
          <div className="dt2-wb-say">
            <TutorFace mood={playing ? 'talk' : 'calm'} size={36} />
            <div className="dt2-lab-trying">
              <span role="status">{zh ? '正在用你调的条件' : 'Trying your settings'}</span>
              <button type="button" className="dt2-btn dt2-btn-quiet" onClick={(event) => event.currentTarget.closest('.dt2-wb-stage')?.querySelector<HTMLButtonElement>('button[data-dt2-restore]:enabled')?.click()}><Icon name="refresh" size={16} />{zh ? '回到板书' : 'Restore lesson'}</button>
            </div>
            <p className="dt2-wb-caption" aria-live="polite" data-quiet={waiting ? '' : undefined}>{waiting ? (zh ? '先猜一下，拖动和方向键都行；不想猜就直接听。' : 'Make a guess by dragging or with the arrow keys, or just listen.') : <Line text={caption} />}</p>
          </div>
          <div className="dt2-wb-bar">
            <div className="dt2-wb-where">{beside(-1)}</div>
            <div className="dt2-wb-main">
              {!waiting && <>
                <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={zh ? '回到上一步' : 'Back one step'} title={zh ? '回到上一步' : 'Back one step'} disabled={view.active <= 0} onClick={() => player.back()}><Icon name="prev" /></button>
                <button type="button" className={playing ? 'dt2-btn dt2-wb-round dt2-wb-pause' : 'dt2-btn dt2-btn-accent dt2-wb-round'} aria-label={main.label} title={main.label} onClick={main.go}><Icon name={main.icon} size={22} /></button>
                <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={zh ? '跳到下一步' : 'Skip to the next step'} title={zh ? '跳到下一步' : 'Skip to the next step'} disabled={finished} onClick={() => { if (playing) player.skip(); else player.play() }}><Icon name="next" /></button>
              </>}
            </div>
            <div className="dt2-wb-side">
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={hush} title={hush} onClick={() => setBoardPrefs({ sound: !sound })}><Icon name={sound ? 'sound' : 'mute'} /></button>
              {beside(1)}
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
