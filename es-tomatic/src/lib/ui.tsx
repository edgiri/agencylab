import { type ReactNode, useEffect } from 'react'
import { X } from 'lucide-react'
import { PRIORITY_COLOR, PRIORITY_LABEL } from './theme'
import type { AlertPriority } from '@shared/types'

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

export function Badge({ color, children, className }: { color: string; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx('chip', className)}
      style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color, border: `1px solid color-mix(in oklab, ${color} 35%, transparent)` }}
    >
      {children}
    </span>
  )
}

export function PriorityBadge({ p }: { p: AlertPriority }) {
  return <Badge color={PRIORITY_COLOR[p]}>{PRIORITY_LABEL[p]}</Badge>
}

export function Dot({ color, pulse }: { color: string; pulse?: boolean }) {
  return (
    <span className="relative inline-flex size-2.5">
      {pulse && <span className="absolute inline-flex size-full rounded-full opacity-60 animate-ping" style={{ background: color }} />}
      <span className="relative inline-flex size-2.5 rounded-full" style={{ background: color }} />
    </span>
  )
}

export function Drawer({ open, onClose, title, children, width = 'max-w-xl' }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-white/85 backdrop-blur-[2px]" onClick={onClose} />
      <aside className={cx('relative h-full w-full bg-ink-900 border-l border-line shadow-2xl flex flex-col animate-rise', width)}>
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line">
          <div className="min-w-0">{title}</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto scrollbar-thin">{children}</div>
      </aside>
    </div>
  )
}

export function Modal({ open, onClose, title, children, width = 'max-w-lg' }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-white/90 backdrop-blur-sm" onClick={onClose} />
      <div className={cx('relative w-full card bg-ink-900 animate-rise', width)}>
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line">
          <div className="font-semibold">{title}</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </header>
        <div className="p-5 max-h-[75vh] overflow-y-auto scrollbar-thin">{children}</div>
      </div>
    </div>
  )
}

export function Empty({ icon, title, hint }: { icon?: ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 text-ink-400">
      {icon && <div className="mb-3 opacity-60">{icon}</div>}
      <div className="font-medium text-ink-200">{title}</div>
      {hint && <div className="text-sm mt-1 max-w-sm">{hint}</div>}
    </div>
  )
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: string }) {
  return (
    <div className="card px-4 py-3 min-w-0">
      <div className="label">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular font-display tracking-tight" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      {sub && <div className="text-xs text-ink-400 mt-0.5 truncate">{sub}</div>}
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <div className="label mb-1.5">{label}</div>
      {children}
      {hint && <div className="text-xs text-ink-500 mt-1">{hint}</div>}
    </label>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex rounded-xl bg-ink-800 p-1 border border-line">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx('px-3 py-1.5 text-xs font-semibold rounded-lg transition', value === o.value ? 'bg-white text-ink-100 shadow-sm border border-line' : 'text-ink-400 hover:text-ink-200')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
