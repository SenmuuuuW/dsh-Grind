/**
 * 全插件统一的自定义下拉选择器（替代原生 `<select>`）与平滑折叠面板（替代原生 `<details>`）。
 *
 * - 支持分组（`groups`）、选项副标题/徽标、禁用项、键盘导航（↑/↓/Enter/Esc）、超过 12 项自动出现搜索框。
 * - 选中态只用圆角中性底色 + 右侧对勾，不使用左侧彩色竖条；动效采用无过冲平滑减速。
 */
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { Icon } from './icons.js'

interface PopPlacement {
  readonly host: HTMLElement
  readonly style: CSSProperties
  readonly scrollMaxHeight: number
  readonly up: boolean
}

export interface SelectOption {
  readonly value: string
  readonly label: string
  readonly hint?: string | undefined
  readonly disabled?: boolean | undefined
}

export interface SelectGroup {
  readonly label: string
  readonly options: readonly SelectOption[]
}

export interface SelectMenuProps {
  readonly value: string
  readonly options?: readonly SelectOption[] | undefined
  readonly groups?: readonly SelectGroup[] | undefined
  readonly placeholder?: string | undefined
  readonly ariaLabel?: string | undefined
  readonly disabled?: boolean | undefined
  readonly compact?: boolean | undefined
  readonly searchPlaceholder?: string | undefined
  readonly dataAttr?: string | undefined
  readonly dataInput?: string | undefined
  readonly onChange: (value: string) => void
}

export function SelectMenu({
  value,
  options,
  groups,
  placeholder = '',
  ariaLabel,
  disabled = false,
  compact = false,
  searchPlaceholder = '搜索…',
  dataAttr,
  dataInput,
  onChange,
}: SelectMenuProps): ReactNode {
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [placement, setPlacement] = useState<PopPlacement | null>(null)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(-1)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const listId = useId()

  const normalizedGroups = useMemo<readonly SelectGroup[]>(() => {
    if (groups && groups.length > 0) return groups
    return options ? [{ label: '', options }] : []
  }, [groups, options])

  const flatAll = useMemo(
    () => normalizedGroups.flatMap((g) => g.options),
    [normalizedGroups],
  )

  const selected = useMemo(
    () => flatAll.find((opt) => opt.value === value),
    [flatAll, value],
  )

  const showSearch = flatAll.length > 12

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return normalizedGroups
    return normalizedGroups
      .map((g) => ({
        label: g.label,
        options: g.options.filter((o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q)),
      }))
      .filter((g) => g.options.length > 0)
  }, [normalizedGroups, query])

  const selectable = useMemo(
    () => filteredGroups.flatMap((g) => g.options).filter((o) => !o.disabled),
    [filteredGroups],
  )

  const computePlacement = useCallback((): PopPlacement | null => {
    const el = rootRef.current
    if (!el || typeof window === 'undefined') return null
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) return null
    const dialog = el.closest('dialog') as HTMLElement | null
    const host = dialog ?? (el.closest('[data-dt2-root]') as HTMLElement | null)
    if (!host) return null

    const gap = 5
    const pad = 10
    const width = Math.max(rect.width, 180)
    const spaceBelow = window.innerHeight - rect.bottom - pad
    const spaceAbove = rect.top - pad
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow
    const avail = Math.max(120, Math.min(268, (openUp ? spaceAbove : spaceBelow) - gap))
    const scrollMaxHeight = Math.max(96, avail - (showSearch ? 36 : 0))

    if (dialog) {
      const hostRect = dialog.getBoundingClientRect()
      const maxLeft = window.innerWidth - hostRect.left - dialog.clientLeft - width - pad
      const rawLeft = rect.left - hostRect.left - dialog.clientLeft
      const left = Math.min(rawLeft, maxLeft)
      const style: CSSProperties = {
        position: 'absolute',
        zIndex: 60,
        left,
        right: 'auto',
        width,
        ...(openUp
          ? { top: 'auto', bottom: (hostRect.top + dialog.clientTop + dialog.clientHeight) - rect.top + gap }
          : { top: rect.bottom - hostRect.top - dialog.clientTop + gap, bottom: 'auto' }),
      }
      return { host: dialog, style, scrollMaxHeight, up: openUp }
    }

    const left = Math.max(pad, Math.min(rect.left, window.innerWidth - width - pad))
    const style: CSSProperties = {
      position: 'fixed',
      zIndex: 200,
      left,
      right: 'auto',
      width,
      ...(openUp
        ? { top: 'auto', bottom: window.innerHeight - rect.top + gap }
        : { top: rect.bottom + gap, bottom: 'auto' }),
    }
    return { host, style, scrollMaxHeight, up: openUp }
  }, [showSearch])

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event: PointerEvent): void => {
      const target = event.target as Node
      if (!rootRef.current?.contains(target) && !popRef.current?.contains(target)) setOpen(false)
    }
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) }
    }
    const onReflow = (event: Event): void => {
      if (event.type === 'scroll' && popRef.current?.contains(event.target as Node)) return
      const next = computePlacement()
      setPlacement(next)
      if (next) setUp(next.up)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', onReflow)
    document.addEventListener('scroll', onReflow, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', onReflow)
      document.removeEventListener('scroll', onReflow, true)
    }
  }, [open, computePlacement])

  useEffect(() => {
    if (!open) { setQuery(''); setCursor(-1); setPlacement(null); return }
    const next = computePlacement()
    setPlacement(next)
    if (next) {
      setUp(next.up)
    } else {
      const rect = rootRef.current?.getBoundingClientRect()
      if (rect && typeof window !== 'undefined') {
        const below = window.innerHeight - rect.bottom
        setUp(below < 240 && rect.top > below)
      }
    }
    const activeIdx = selectable.findIndex((o) => o.value === value)
    setCursor(activeIdx >= 0 ? activeIdx : 0)
    if (showSearch) setTimeout(() => searchRef.current?.focus(), 0)
  }, [open, computePlacement])

  const pick = (opt: SelectOption): void => {
    if (opt.disabled) return
    onChange(opt.value)
    setOpen(false)
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (disabled) return
    if (!open) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        setOpen(true)
      }
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setCursor((i) => (selectable.length === 0 ? -1 : (i + 1) % selectable.length))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setCursor((i) => (selectable.length === 0 ? -1 : (i - 1 + selectable.length) % selectable.length))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const hit = selectable[cursor]
      if (hit) pick(hit)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    }
  }

  const popup = open ? (
    <div
      ref={popRef}
      id={listId}
      role="listbox"
      className="dt2-sel-pop"
      aria-label={ariaLabel}
      style={placement?.style}
      onKeyDown={onKeyDown}
    >
      {showSearch && (
        <div className="dt2-sel-search">
          <Icon name="search" size={13} />
          <input
            ref={searchRef}
            type="text"
            value={query}
            placeholder={searchPlaceholder}
            onChange={(e) => { setQuery(e.target.value); setCursor(0) }}
          />
        </div>
      )}
      <div className="dt2-sel-scroll" style={placement ? { maxHeight: placement.scrollMaxHeight } : undefined}>
        {filteredGroups.map((group, gi) => (
          <div key={group.label || gi} role="group" aria-label={group.label || undefined} className="dt2-sel-grp">
            {group.label && <div className="dt2-sel-grp-label" data-dt2-sel-group={group.label}>{group.label}</div>}
            {group.options.map((opt) => {
              const active = opt.value === value
              const focused = !opt.disabled && selectable[cursor]?.value === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  className="dt2-sel-opt"
                  aria-selected={active}
                  aria-disabled={opt.disabled || undefined}
                  disabled={opt.disabled}
                  data-value={opt.value}
                  data-focused={focused || undefined}
                  onMouseEnter={() => {
                    const idx = selectable.findIndex((o) => o.value === opt.value)
                    if (idx >= 0) setCursor(idx)
                  }}
                  onClick={() => pick(opt)}
                >
                  <span className="dt2-sel-opt-text">
                    <b>{opt.label}</b>
                    {opt.hint && <small>{opt.hint}</small>}
                  </span>
                  {active && <span className="dt2-sel-check"><Icon name="check" size={14} /></span>}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  ) : null

  return (
    <div ref={rootRef} className="dt2-sel" data-open={open || undefined} data-up={up || undefined} data-compact={compact || undefined}>
      <button
        type="button"
        role="combobox"
        className="dt2-sel-btn"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        title={selected?.label}
        disabled={disabled}
        data-value={value}
        data-dt2-tts={dataAttr}
        data-dt2-input={dataInput}
        onClick={() => { if (!disabled) setOpen((v) => !v) }}
        onKeyDown={onKeyDown}
      >
        <span className="dt2-sel-val" data-empty={!selected ? '' : undefined}>{selected?.label ?? placeholder}</span>
        <span className="dt2-sel-arrow" aria-hidden="true"><Icon name="down" size={13} /></span>
      </button>
      {placement ? createPortal(popup, placement.host) : popup}
    </div>
  )
}

/** 无跳动平滑折叠容器（替代丑陋的原生 `<details>` 三角）。 */
export function Collapsible({
  title,
  defaultOpen = false,
  children,
}: {
  readonly title: string
  readonly defaultOpen?: boolean | undefined
  readonly children: ReactNode
}): ReactNode {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="dt2-col" data-open={open || undefined}>
      <button type="button" className="dt2-col-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="dt2-col-chevron" aria-hidden="true"><Icon name="forward" size={13} /></span>
        <span>{title}</span>
      </button>
      <div className="dt2-col-body">
        <div className="dt2-col-inner">{children}</div>
      </div>
    </div>
  )
}
