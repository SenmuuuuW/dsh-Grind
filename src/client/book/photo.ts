/** 把手机拍的照片转正、拉平、去掉阴影，存成 JPEG，再送给宿主。Mac 上不走这里：宿主用系统自带的本事，HEIC 也打得开。 */
import { flattened, paperIn, SMALL, whitened } from '../../model/book/paper.js'
import type { Picture } from '../../model/book/paper.js'
import { ApiError } from '../request.js'

/** 再大也看不出更多字，只是更占地方。 */
const LONGEST = 2600

const penOn = (w: number, h: number): CanvasRenderingContext2D => {
  const pen = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })
  if (!pen) throw new ApiError('cannot draw', 'bad-photo', [])
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, w, h)
  return pen
}
/** 照片缩到长的那边不超过 `longest`。 */
function sized(image: ImageBitmap, longest: number): Picture {
  const scale = Math.min(1, longest / Math.max(image.width, image.height))
  const [w, h] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))]
  const pen = penOn(w, h)
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, 0, 0, w, h)
  return { w, h, data: pen.getImageData(0, 0, w, h).data }
}

async function straight(file: File): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => undefined)
  // iPhone 默认存的 HEIC，浏览器打不开
  if (!image) throw new ApiError('cannot open', /\.hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type) ? 'heic' : 'bad-photo', [])
  const [whole, corners] = [sized(image, LONGEST), paperIn(sized(image, SMALL))]
  image.close()
  const { w, h, data } = whitened(corners ? flattened(whole, corners) : whole)
  const pen = penOn(w, h)
  pen.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0)
  return pen.canvas
}
export async function saved(canvas: HTMLCanvasElement, type: 'image/jpeg' | 'image/png'): Promise<Blob> {
  const out = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, type, 0.88) })
  if (!out) throw new ApiError('cannot save', 'bad-photo', [])
  return out
}
export const asJpeg = async (file: File): Promise<Blob> => saved(await straight(file), 'image/jpeg')

/** 手写的一张不用那么大：字比书上的大得多，小一点传得快、也省额度。 */
const HAND_LONGEST = 1800
export async function asHandPng(file: File): Promise<Blob> {
  const from = await straight(file)
  const scale = Math.min(1, HAND_LONGEST / Math.max(from.width, from.height))
  const pen = penOn(Math.round(from.width * scale), Math.round(from.height * scale))
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(from, 0, 0, pen.canvas.width, pen.canvas.height)
  return saved(pen.canvas, 'image/png')
}
