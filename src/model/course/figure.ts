/**
 * 小测题和课后题带的图。三种里最多一种：直流电路图（能逐步算给人看）、实验的读数图、白板上那套图（`figure`）。
 * 白板图照导师写的存，没答的时候不显示程序算出来的结果，答完再显示全。
 *
 * 这里只有类型和小函数，两边都能用；zod 定义在 `schema.ts`，收图时的检查在 `host/course/figure.ts`。
 */
import { copyCircuit, copyLab, inWords, labLine, netlist } from '../circuit/plan.js'
import type { Circuit, LabFigure } from '../circuit/plan.js'
import { MOLECULES } from '../lecture/molecule.js'
import type { Action } from '../lecture/types.js'

export const FIGURE_TYPES = ['chalk', 'scene', 'plot', 'diagram', 'plane', 'table', 'bars', 'ray', 'molecule'] as const
export type Figure = Extract<Action, { type: (typeof FIGURE_TYPES)[number] }>
export interface Pictured { readonly circuit?: Circuit | undefined; readonly lab?: LabFigure | undefined; readonly figure?: Figure | undefined }

/** 把题上的图抄一份。`asking`：还没答，电路图里要遮的先遮上。 */
export const pictureOf = ({ circuit, lab, figure }: Pictured, asking = false): Pictured => ({
  ...(lab && { lab: copyLab(lab) }), ...(circuit && { circuit: copyCircuit(circuit, asking) }), ...(figure && { figure }),
})
export const hasPicture = ({ circuit, lab, figure }: Pictured): boolean => !!(circuit ?? lab ?? figure)

const HUSH = new Set(['type', 'id', 'kind', 'is', 'domain', 'from', 'to', 'on', 'about', 'by', 'of', 'look', 'tone', 'side', 'ware', 'thing', 'solid', 'liquid', 'focus', 'fn'])
/** 图上写着的字：名字、标注、数。编号和画法不算。 */
export function wordsOn(figure: Figure): string[] {
  const out: string[] = []
  const walk = (value: unknown, key = ''): void => {
    if (typeof value === 'string') { if (!HUSH.has(key) && value.trim() !== '') out.push(value.trim()) }
    else if (Array.isArray(value)) for (const one of value) walk(one, key)
    else if (value && typeof value === 'object') for (const [name, one] of Object.entries(value)) walk(one, name)
  }
  walk(figure)
  // 键角是程序按实验值标的，导师没写，图上照样有
  if (figure.type === 'molecule' && figure.show?.includes('angle')) out.push(`${MOLECULES[figure.formula].angle}°`)
  return [...new Set(out)]
}

const LONGEST = 700
/** 给导师看的：图里画了什么。原样写，太长就截断。 */
export const pictureLine = ({ circuit, lab, figure }: Pictured): string => {
  if (circuit) return netlist(circuit)
  if (lab) return labLine(lab)
  if (!figure) return ''
  const { id: _, ...drawn } = figure
  const text = JSON.stringify(drawn).replace(/"/g, '')
  return `figure ${text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text}`
}

/** 存成文件的笔记里画不了图，用话写清题图里有什么。 */
export function pictureWords({ circuit, lab, figure }: Pictured, zh: boolean): string {
  if (circuit) return inWords(circuit, zh)
  if (lab) return labLine(lab)
  if (!figure) return ''
  const words = wordsOn(figure).slice(0, 12).join(zh ? '、' : ', ')
  return zh ? `这一题带图${words && `，图上写着：${words}`}。原图在课里的小测里看。` : `This question has a figure${words && ` with: ${words}`}. Open the quiz in the course to see it.`
}
