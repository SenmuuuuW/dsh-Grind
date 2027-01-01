/** 从学习者填写的可用时间中估算排课预算；识别不了的写法退回默认值，不在 UI 里假装精确解析。 */
export interface ScheduleBudget {
  readonly totalMinutes: number
  readonly minutesPerDay: number
}

export const DEFAULT_TOTAL_MINUTES = 600
export const DEFAULT_MINUTES_PER_DAY = 60

const DURATION = '(分钟|min(?:ute)?s?|小时|h(?:our)?s?|钟头)'
const PREFIX = '(?:共|总共|一共|总计|合计|为期|持续|只有)'

function minutesOf(value: string, unit: string): number {
  const normalized = unit.toLowerCase()
  return normalized.startsWith('分') || normalized.startsWith('min') ? Number(value) : Number(value) * 60
}

function matchDuration(text: string, pattern: RegExp): number | undefined {
  const match = pattern.exec(text)
  if (!match) return undefined
  const value = Number(match[1])
  const unit = match[2] ?? ''
  const minutes = unit === '' ? NaN : minutesOf(match[1] ?? '', unit)
  return Number.isFinite(value) && Number.isFinite(minutes) && minutes > 0 ? minutes : undefined
}

function spanDaysOf(text: string): number | undefined {
  const match = new RegExp(`${PREFIX}[^0-9]{0,6}(\\d+(?:\\.\\d+)?)\\s*(天|日|周|星期|个月|月)`).exec(text)
  if (!match) return undefined
  const value = Number(match[1])
  const unit = match[2] ?? ''
  const days = unit === '周' || unit === '星期' ? value * 7 : unit === '个月' || unit === '月' ? value * 30 : value
  return Number.isFinite(days) && days > 0 ? days : undefined
}

export function scheduleBudget(timeAvailable: string | undefined): ScheduleBudget {
  const text = (timeAvailable ?? '').replace(/\s+/g, ' ')
  const dailyRaw = matchDuration(text, new RegExp(`每(?:天|日|晚|早)[^0-9]{0,8}?(\\d+(?:\\.\\d+)?)\\s*${DURATION}`, 'i'))
  const weeklyRaw = matchDuration(text, new RegExp(`每(?:周|星期)[^0-9]{0,8}?(\\d+(?:\\.\\d+)?)\\s*${DURATION}`, 'i'))
  const totalRaw = matchDuration(text, new RegExp(`${PREFIX}[^0-9]{0,8}?(\\d+(?:\\.\\d+)?)\\s*${DURATION}`, 'i'))
  const days = spanDaysOf(text)
  let perDay = dailyRaw
  let total = totalRaw
  if (total === undefined && perDay !== undefined && days !== undefined) total = perDay * days
  if (perDay === undefined && weeklyRaw !== undefined) {
    if (total === undefined && days !== undefined) total = weeklyRaw * (days / 7)
    if (total !== undefined && days !== undefined) perDay = total / days
    else perDay = weeklyRaw / 7
  }
  if (perDay === undefined && total !== undefined && days !== undefined) perDay = total / days
  const minutesPerDay = Math.max(5, Math.min(1440, Math.round(perDay ?? DEFAULT_MINUTES_PER_DAY)))
  const totalMinutes = Math.max(minutesPerDay, Math.min(100_000, Math.round(total ?? DEFAULT_TOTAL_MINUTES)))
  return { totalMinutes, minutesPerDay }
}
