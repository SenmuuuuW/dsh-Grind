/** 贴在白板上的一张网上的图：白边、一条胶带，下面写清楚是谁做的、在哪找到的。导师能圈出图里的一块；字太小就点开看大图。 */
import type { ReactNode } from 'react'
import { useRef } from 'react'

import { Line } from '../../ui/words.js'
import { PICK } from '../../../model/lecture/types.js'
import type { Item } from '../fold.js'
import { usePicture } from '../pictures.js'
import type { LecturePlayer } from '../player.js'
import { useText } from '../text.js'
import { areaOn, Beside } from './page.js'
import { ease, useProgress } from './progress.js'
import { Mark } from './write.js'

/** 竖着的图不能太高，不然一张就占满整块白板。 */
const TALLEST = 400
/** 小图不硬拉大，免得发糊。 */
const NATURAL = 1.25
/** 白边，左右各这么宽。和 `styles.ts` 里的一样。 */
const EDGE = 10

export function PictureCard({ item, player, width }: { readonly item: Extract<Item, { kind: 'picture' }>; readonly player: LecturePlayer; readonly width: number }): ReactNode {
  const copy = useText()
  const { pick, label } = item.action
  const picture = usePicture(pick)
  const part = ease(useProgress(player, item.beat))
  const large = useRef<HTMLDialogElement | null>(null)
  const [, w = '3', h = '2'] = PICK.exec(pick) ?? []
  const [wide, high] = [Number(w), Number(h)]
  const print = Math.round(Math.min(TALLEST * (wide / high), wide * NATURAL))
  // 圈的位置要按摆出来的大小算
  const across = Math.max(120, Math.min(print, width)) - EDGE * 2
  const tall = across * (high / wide)
  const boxes = item.marks.map(({ action }) => { if (!action.area) return []; const { x, y, w: across1, h: down } = areaOn(action.area); return [{ x: x * across, y: y * tall, w: across1 * across, h: down * tall }] })
  const name = label ?? picture?.title ?? ''
  return (
    <figure className="dt2-wb-photo" data-dt2-photo={picture ? 'ready' : picture === null ? 'lost' : 'loading'} style={part < 1 ? { opacity: part, transform: `translateY(${((1 - part) * -14).toFixed(1)}px) rotate(${((1 - part) * -2.4).toFixed(2)}deg) scale(${(1.05 - part * 0.05).toFixed(3)})` } : undefined}>
      <div className="dt2-wb-photo-print" style={{ maxWidth: print }}>
        <div className="dt2-wb-photo-frame" style={{ aspectRatio: `${wide} / ${high}` }}>
          {picture?.src ? <img src={picture.src} alt={name} draggable={false} /> : picture !== undefined && <span className="dt2-wb-muted">{picture ? copy.photoAway : copy.photoLost}</span>}
          {picture?.src && item.marks.length > 0 && <svg className="dt2-wb-marks" aria-hidden="true">{item.marks.map((mark, i) => <Mark key={mark.beat} mark={mark} boxes={boxes[i]!} player={player} />)}</svg>}
          {picture?.src && item.marks.map((mark, i) => mark.action.note && boxes[i]![0] && <Beside key={mark.beat} mark={mark} text={mark.action.note} box={boxes[i]![0]!} wide={across} player={player} />)}
        </div>
        {label && <figcaption><Line text={label} /></figcaption>}
        {picture && (
          <small>
            {picture.src && <><button type="button" data-dt2-photo-act="large" onClick={() => large.current?.showModal()}>{copy.photoLarge}</button>{' · '}</>}
            {[picture.site ? copy.photoFrom(picture.site) : picture.by, picture.license].filter(Boolean).join(' · ')}{picture.site || picture.by || picture.license ? ' · ' : ''}
            <a href={picture.page} target="_blank" rel="noreferrer noopener" title={picture.title}>{copy.photoSource}</a>
          </small>
        )}
      </div>
      {/* 点哪里都能收起来，按 Esc 也行 */}
      {picture?.src && <dialog ref={large} className="dt2-wb-photo-large" aria-label={name} onClick={() => large.current?.close()}><img src={picture.src} alt={name} draggable={false} /><button type="button" className="dt2-btn">{copy.photoClose}</button></dialog>}
    </figure>
  )
}
