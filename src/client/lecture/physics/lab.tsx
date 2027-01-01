/** 跟讲课共用一只钟。自己试时暂停讲课；继续听、退回或换一步，不把学生的实验值写回讲稿。 */
import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { Bench } from '../experiment/bench.js'
import { chinesePoints } from '../experiment/snug.js'
import type { ExperimentProps } from '../experiment/bench.js'
import { PositionTrial } from '../experiment/position.js'
import type { Comparison } from '../experiment/position.js'
import type { Turn } from '../views/guess.js'
import { asked, sealed } from './asked.js'
import { focusOf, givens, markPrompt } from './focus.js'
import { positionText, scaleOf } from '../../../model/lecture/physics/prediction.js'
import { handleHint, observation } from './observe.js'
import { moments } from '../../../model/lecture/physics/moments.js'
import { checkModel, studies, boardSpec, settings, stopTime, tuned } from '../../../model/lecture/physics/registry.js'
import { fluids } from '../../../model/lecture/physics/fluids.js'
import { mechanics } from '../../../model/lecture/physics/mechanics.js'
import { waves } from '../../../model/lecture/physics/waves.js'
import type { SceneProps } from '../../../model/lecture/physics/types.js'
import type { PhysicsAction } from '../../../model/lecture/types.js'
import type { Item } from '../fold.js'
import type { LecturePlayer } from '../player.js'
import { useLocale } from '../text.js'
import { useProgress } from '../views/progress.js'
import { scenes } from '../labs/catalog.js'
import { subjects } from '../../../model/lecture/labs/catalog.js'
import { useStart } from './before.js'
import { FluidsScene } from './fluids.js'
import { MechanicsScene } from './mechanics.js'
import { WavesScene } from './waves.js'
import { ExtraScene } from './extra.js'

export function LabScene(props: SceneProps): ReactNode {
  const start = useStart(props)
  if (start) return start
  const Scene = scenes[props.name] ?? (Object.hasOwn(fluids, props.name) ? FluidsScene : Object.hasOwn(mechanics, props.name) ? MechanicsScene : Object.hasOwn(waves, props.name) ? WavesScene : ExtraScene)
  return <Scene {...props} />
}

type LabItem = Extract<Item, { kind: 'physics' }>
export function PhysicsCard({ item, player, playing, frozen, turn, follow }: { follow: boolean; item: LabItem; player: LecturePlayer; playing: boolean; frozen: boolean; turn: Turn }): ReactNode {
  const zh = useLocale() === 'zh'
  const { action, moves } = item
  const last = moves.at(-1)
  const before = moves.slice(0, -1).reduce<PhysicsAction>((state, move) => tuned(state, move.action), action)
  const now = last ? tuned(before, last.action) : action
  const beat = last?.beat ?? item.beat
  const progress = useProgress(player, beat)
  const view = useSyncExternalStore(player.subscribe, player.getView, player.getView)
  const paused = frozen || !!player.parkedAt(beat)
  const spec = boardSpec(now)
  if (!spec || checkModel(now).length) return <p className="dt2-wb-muted">{zh ? '题设超出可演示的范围。' : 'Settings outside the supported range.'} {checkModel(now).join(' ')}</p>
  const init = settings(spec, now)
  const end = stopTime(now, init, spec)
  // 回到较早一刻就重演到那里。倒着放会让速度箭头与运动方向相反。
  const prior = last && !last.action.params?.length ? stopTime(before, init, spec) : 0
  const start = prior <= end ? prior : 0
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const arrived = reduced || progress === 1 || player.durationOf(beat) === 0
  // 先猜时强制使用初态。即使系统选择了减弱动态，也不能先显示最后一帧。
  const clock = turn.waiting ? 0 : arrived ? end : start + (end - start) * progress
  // 导师说先只摆条件的（at: 0），等到再提起它；要学生自己算的，等到他答完
  const setup = !now.guess && (!!spec.illustrative && action.at === 0 && !moves.length && !item.again || asked(view.beats, beat, view.active, end === 0 && spec.duration(init) > 0))
  const focus = focusOf(now, player.getView().beats[beat]?.step.say ?? '')
  const render = (comparison?: Comparison): ReactNode => <Experiment key={`${now.id}-${moves.length}`} name={now.model}
    spec={spec} previous={last?.action.params?.length ? settings(spec, before) : undefined} initial={init} zh={zh} clock={clock} focus={focus} setup={setup ? sealed(now.model, init, zh) : undefined} comparison={comparison} following={playing && !paused}
    inView={follow && player.getView().active === beat && !!focus} frozen={paused} moving={playing && !paused && !arrived && start !== end} onPause={() => player.pause()} />
  const axis = now.guess && scaleOf(now.model, init)
  if (!axis || (!turn.waiting && !turn.guess)) return render()
  return <PositionTrial action={now} turn={turn} axis={axis} arrived={arrived} frozen={paused} timed={now.at === 5 || now.at === 'five'}
    {...markPrompt(now.model, zh, now.at === 5 || now.at === 'five', now.model === 'spring' && now.at === 'equilibrium')} tag={zh ? '对照' : 'Compare'}
    describe={v => (zh ? '你标在 ' : 'Your mark · ') + positionText(now.model, v, zh, init.fluid)}>{render}</PositionTrial>
}

/** 第一次只拿出跟这次观察最有关的一把尺；其余条件不改值。 */
const first: Record<string, string> = {
  heat: 'mass', gas: 'volume', phase: 'power', spring: 'amplitude', collision: 'restitution',
  lever: 'arm', interference: 'phase', field: 'probe', magnetic: 'field', induction: 'frequency',
}

export function Experiment(props: ExperimentProps) {
  const { name } = props, study = studies[name], lab = subjects[name]
  return <Bench {...props} Scene={LabScene} study={study} primary={study?.primary ?? first[name] ?? props.spec.controls[0]!.key}
    stopsFor={moments}
    observation={lab ? (_,p,t,__metrics,__running,zh)=>lab.feedback?.(p,t,zh) ?? lab.hint[zh?0:1] : observation}
    hint={lab ? (_name,_p,zh)=>lab.hint[zh?0:1] : handleHint} legacyTime={name === 'buoyancy'} steppingWave={name === 'wave'}
    conditions={lab?.given ? (_,p,zh)=>zh?chinesePoints(lab.given!(p,zh)):lab.given!(p,zh) : givens} />
}
