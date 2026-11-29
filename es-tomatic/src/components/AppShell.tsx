import { type ReactNode, useEffect, useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { Bell, ChefHat, LayoutGrid, Package, Settings, Smartphone, Wifi, WifiOff, Wine, ClipboardCheck, Home } from 'lucide-react'
import { alertsFor, useConn, useState_, useStore } from '@/lib/store'
import { cx, Drawer } from '@/lib/ui'
import { AlertsPanel } from './AlertsPanel'
import type { AlertTarget } from '@shared/types'

const NAV = [
  { to: '/sala', label: 'Sala', icon: LayoutGrid, targets: ['sala', 'maitre'] as AlertTarget[] },
  { to: '/cocina', label: 'Cocina', icon: ChefHat, targets: ['cocina'] as AlertTarget[] },
  { to: '/pase', label: 'Pase', icon: ClipboardCheck, targets: ['pase'] as AlertTarget[] },
  { to: '/barra', label: 'Barra', icon: Wine, targets: ['barra'] as AlertTarget[] },
  { to: '/stock', label: 'Stock', icon: Package, targets: ['stock'] as AlertTarget[] },
  { to: '/admin', label: 'Ajustes', icon: Settings, targets: [] as AlertTarget[] },
]

export function AppShell({ children, title, actions, targets }: { children: ReactNode; title: ReactNode; actions?: ReactNode; targets: AlertTarget[] }) {
  const connect = useStore((s) => s.connect)
  const conn = useConn()
  const state = useState_()
  const [open, setOpen] = useState(false)
  useEffect(() => connect(), [connect])
  const alerts = alertsFor(state, ...targets)
  const unack = alerts.filter((a) => !a.acknowledgedAt)
  const critical = unack.filter((a) => a.priority === 'critica').length

  return (
    <div className="h-full flex flex-col lg:flex-row bg-ink-950">
      <nav className="shrink-0 lg:w-[76px] border-b lg:border-b-0 lg:border-r border-white/[0.06] bg-ink-900/60 flex lg:flex-col items-center gap-1 px-2 py-2 lg:py-4 overflow-x-auto">
        <Link to="/" className="hidden lg:flex size-10 rounded-xl bg-tomato-500 items-center justify-center mb-3 shadow-[0_8px_30px_-8px_rgb(242_74_56/0.8)]" title="Web">
          <TomatoMark />
        </Link>
        {NAV.map((n) => {
          const count = alertsFor(state, ...n.targets).filter((a) => !a.acknowledgedAt && (a.priority === 'critica' || a.priority === 'alta')).length
          return (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                cx(
                  'relative flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-[10px] font-semibold uppercase tracking-wider transition min-w-[64px]',
                  isActive ? 'bg-white/10 text-white' : 'text-ink-400 hover:text-ink-100 hover:bg-white/5',
                )
              }
            >
              <n.icon size={18} />
              {n.label}
              {count > 0 && n.targets.length > 0 && (
                <span className="absolute -top-0.5 right-1 min-w-4 h-4 px-1 rounded-full bg-tomato-500 text-white text-[10px] grid place-items-center">{count}</span>
              )}
            </NavLink>
          )
        })}
        <div className="hidden lg:block flex-1" />
        <NavLink to="/mesa" className="flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-ink-400 hover:text-ink-100 hover:bg-white/5 min-w-[64px]" title="App del cliente">
          <Smartphone size={18} />
          Cliente
        </NavLink>
        <Link to="/" className="lg:hidden flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-ink-400 min-w-[64px]">
          <Home size={18} />
          Web
        </Link>
      </nav>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="shrink-0 flex items-center gap-3 px-4 lg:px-6 h-14 border-b border-white/[0.06] bg-ink-900/40 backdrop-blur">
          <div className="min-w-0 flex-1 flex items-center gap-3">
            <h1 className="font-display text-lg font-semibold tracking-tight truncate">{title}</h1>
            <span className="hidden sm:inline text-xs text-ink-500 truncate">{state?.config.name}</span>
          </div>
          {actions}
          <button
            onClick={() => setOpen(true)}
            className={cx('btn btn-ghost btn-sm relative', critical > 0 && 'border-tomato-500/50 text-tomato-300')}
            title="Avisos"
          >
            <Bell size={16} className={critical ? 'animate-pulse-soft' : ''} />
            <span className="hidden sm:inline">Avisos</span>
            {unack.length > 0 && (
              <span className={cx('min-w-5 h-5 px-1.5 rounded-full text-[11px] grid place-items-center font-bold', critical ? 'bg-tomato-500 text-white' : 'bg-white/15')}>
                {unack.length}
              </span>
            )}
          </button>
          <span className={cx('hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold', conn === 'conectado' || conn === 'local' ? 'text-basil-400' : 'text-tomato-300')} title={conn === 'local' ? 'Demo autónoma: todo ocurre en este navegador' : `Conexión ${conn}`}>
            {conn === 'conectado' || conn === 'local' ? <Wifi size={14} /> : <WifiOff size={14} />}
            <span className="hidden md:inline">{conn === 'conectado' ? 'En vivo' : conn === 'local' ? 'Demo local' : conn}</span>
          </span>
        </header>
        <main className="flex-1 min-h-0 overflow-auto scrollbar-thin">
          {state ? children : <Loading />}
        </main>
      </div>

      <Drawer open={open} onClose={() => setOpen(false)} title={<div className="font-display text-lg font-semibold">Avisos por prioridad</div>} width="max-w-md">
        <div className="p-4">
          <AlertsPanel targets={targets} />
        </div>
      </Drawer>
    </div>
  )
}

export function Loading() {
  return (
    <div className="h-full grid place-items-center text-ink-400">
      <div className="flex flex-col items-center gap-3">
        <div className="size-10 rounded-full border-2 border-tomato-500 border-t-transparent animate-spin" />
        <div className="text-sm">Conectando con el servicio…</div>
      </div>
    </div>
  )
}

export function TomatoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="36" r="19" fill="#fff" />
      <path d="M32 17c-3 4-3 7-3 9h6c0-2 0-5-3-9z" fill="#2fb867" />
      <path d="M29 24c-5-3-9-2-12 0 4 1 7 3 9 6l3-6zM35 24c5-3 9-2 12 0-4 1-7 3-9 6l-3-6z" fill="#2fb867" />
    </svg>
  )
}
