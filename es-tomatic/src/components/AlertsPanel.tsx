import { Bell, Check, X } from 'lucide-react'
import type { Alert, AlertTarget } from '@shared/types'
import { alertsFor, useDispatch, useState_ } from '@/lib/store'
import { PRIORITY_COLOR } from '@/lib/theme'
import { cx, Dot, Empty, PriorityBadge } from '@/lib/ui'
import { useNow } from '@/lib/useNow'
import { fmtMinutes } from '@shared/engine'

export function AlertsPanel({ targets, onPick, compact, limit }: { targets: AlertTarget[]; onPick?: (a: Alert) => void; compact?: boolean; limit?: number }) {
  const state = useState_()
  const dispatch = useDispatch()
  const now = useNow(5000)
  const alerts = alertsFor(state, ...targets)
  const shown = limit ? alerts.slice(0, limit) : alerts
  if (!alerts.length) return <Empty icon={<Bell size={28} />} title="Todo en orden" hint="Aquí aparecerán los avisos por prioridad: retrasos, llamadas de mesa, cuentas, stock." />
  return (
    <ul className="flex flex-col gap-2">
      {shown.map((a) => (
        <li
          key={a.id}
          className={cx('card px-3 py-2.5 flex items-start gap-3 card-hover', !!a.acknowledgedAt && 'opacity-50', onPick && 'cursor-pointer hover:border-line-strong')}
          style={{ borderLeft: `3px solid ${PRIORITY_COLOR[a.priority]}` }}
          onClick={() => onPick?.(a)}
        >
          <div className="pt-1.5">
            <Dot color={PRIORITY_COLOR[a.priority]} pulse={a.priority === 'critica' && !a.acknowledgedAt} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm leading-tight">{a.title}</span>
              {!compact && <PriorityBadge p={a.priority} />}
            </div>
            <div className="text-xs text-ink-400 mt-0.5">{a.message}</div>
            {!compact && <div className="text-[10px] text-ink-500 mt-1">hace {fmtMinutes(now - a.createdAt)}</div>}
          </div>
          <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            {!a.acknowledgedAt && (
              <button className="btn btn-ghost btn-sm" title="Visto" onClick={() => dispatch({ type: 'alerta/reconocer', alertId: a.id })}>
                <Check size={14} />
              </button>
            )}
            {!a.derived && (
              <button className="btn btn-ghost btn-sm" title="Descartar" onClick={() => dispatch({ type: 'alerta/descartar', alertId: a.id })}>
                <X size={14} />
              </button>
            )}
          </div>
        </li>
      ))}
      {limit && alerts.length > limit && <li className="text-xs text-ink-500 text-center py-1">+{alerts.length - limit} avisos más</li>}
    </ul>
  )
}
