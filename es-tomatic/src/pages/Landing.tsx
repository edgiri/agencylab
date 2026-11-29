import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bell, Box, ChefHat, ClipboardCheck, LayoutGrid, Package, Phone, Settings, Smartphone, Sparkles, Wine, Zap } from 'lucide-react'
import { TomatoMark } from '@/components/AppShell'
import { FloorPlan3D, buildTableViews } from '@/components/FloorPlan3D'
import { useState_, useStore, alertsFor } from '@/lib/store'
import { useNow } from '@/lib/useNow'
import { PRIORITY_COLOR } from '@/lib/theme'
import { cx } from '@/lib/ui'

export default function Landing() {
  const connect = useStore((s) => s.connect)
  const state = useState_()
  const now = useNow()
  useEffect(() => connect(), [connect])
  const views = useMemo(() => (state ? buildTableViews(state) : []), [state])
  const occupied = views.filter((v) => v.session).length
  const alerts = alertsFor(state).filter((a) => !a.acknowledgedAt).slice(0, 2)

  return (
    <div className="min-h-full bg-ink-950 text-ink-100 overflow-x-hidden">
      {/* Nav */}
      <header className="sticky top-0 z-40 backdrop-blur bg-ink-950/70 border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-5 h-16 flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="size-9 rounded-xl bg-tomato-500 grid place-items-center shadow-[0_8px_30px_-8px_rgb(242_74_56/0.8)]"><TomatoMark /></span>
            <span className="font-display font-semibold text-lg tracking-tight">{state?.config.name ?? 'Es Tomatic'}<span className="text-ink-500 font-sans text-xs font-medium ml-2 hidden sm:inline">sistema de sala, cocina y stock</span></span>
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm text-ink-300 ml-6">
            <a href="#pantallas" className="hover:text-white">Pantallas</a>
            <a href="#flujo" className="hover:text-white">Cómo funciona</a>
            <a href="#avisos" className="hover:text-white">Avisos</a>
            <a href="#stock" className="hover:text-white">Stock</a>
            <a href="#equipo" className="hover:text-white">Equipo</a>
          </nav>
          <div className="flex-1" />
          <Link to="/mesa" className="btn btn-ghost btn-sm hidden sm:inline-flex"><Smartphone size={14} /> Soy cliente</Link>
          <Link to="/sala" className="btn btn-primary btn-sm">Entrar al sistema <ArrowRight size={14} /></Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(242,74,56,0.28),transparent),radial-gradient(ellipse_40%_40%_at_90%_60%,rgba(56,189,248,0.12),transparent)]" />
        <div className="relative max-w-7xl mx-auto px-5 pt-16 pb-10 lg:pt-24 grid lg:grid-cols-[1.05fr_1fr] gap-10 items-center">
          <div className="animate-rise">
            <div className="inline-flex items-center gap-2 rounded-full border border-tomato-500/40 bg-tomato-500/10 px-3 py-1 text-xs font-semibold text-tomato-300 mb-6">
              <Sparkles size={12} /> Sala · Cocina · Pase · Barra · Stock · Cliente, en una sola pantalla viva
            </div>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[0.98] tracking-tight">
              Tu restaurante,
              <br />
              <span className="text-tomato-400">en tiempo real.</span>
            </h1>
            <p className="mt-6 text-lg text-ink-300 max-w-xl leading-relaxed">
              Ve de un vistazo qué mesas están ocupadas y cuánto llevan, recibe las comandas desde el móvil del cliente, cántalas por partidas en cocina, reúnelas en el pase y descuenta el stock ingrediente a ingrediente. Todo con avisos por prioridad para que nada se enfríe.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/sala" className="btn btn-primary btn-lg"><Box size={18} /> Abrir la sala 3D</Link>
              <Link to="/cocina" className="btn btn-ghost btn-lg"><ChefHat size={18} /> Pantalla de cocina</Link>
              <Link to="/mesa" className="btn btn-ghost btn-lg"><Smartphone size={18} /> Pedir como cliente</Link>
            </div>
            <dl className="mt-10 grid grid-cols-3 gap-4 max-w-md">
              <Metric label="Mesas ocupadas" value={state ? `${occupied}/${views.length}` : '—'} />
              <Metric label="Avisos activos" value={state ? alertsFor(state).filter((a) => !a.acknowledgedAt).length : '—'} />
              <Metric label="Ingredientes" value={state ? state.config.ingredients.length : '—'} />
            </dl>
          </div>
          <div className="relative h-[420px] lg:h-[540px] rounded-3xl border border-white/10 bg-ink-900/60 overflow-hidden shadow-glow animate-rise [animation-delay:120ms]">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(242,74,56,0.12),transparent_60%)]" />
            {state ? <FloorPlan3D views={views} zones={state.config.zones} onSelect={() => {}} now={now} fit={1.3} /> : <div className="h-full grid place-items-center text-ink-500 text-sm">Conectando con el servicio…</div>}
            <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/60 backdrop-blur px-3 py-1.5 text-xs font-semibold">
              <span className="size-2 rounded-full bg-basil-400 animate-pulse" /> Sala en vivo
            </div>
            {alerts.length > 0 && (
              <div className="absolute bottom-3 left-3 right-3 flex flex-col gap-1.5">
                {alerts.map((a) => (
                  <div key={a.id} className="rounded-xl bg-black/70 backdrop-blur px-3 py-2 text-xs flex items-center gap-2 border border-white/10" style={{ borderLeft: `3px solid ${PRIORITY_COLOR[a.priority]}` }}>
                    <span className="size-1.5 rounded-full" style={{ background: PRIORITY_COLOR[a.priority] }} />
                    <span className="font-semibold truncate">{a.title}</span>
                    <span className="text-ink-400 truncate hidden sm:inline">· {a.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Pantallas */}
      <section id="pantallas" className="max-w-7xl mx-auto px-5 py-20">
        <SectionTitle kicker="Pantallas" title="Una pantalla para cada puesto, un único servicio" sub="Cada persona ve solo lo que necesita. Todo cambia al instante en todas las pantallas." />
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mt-10">
          <ScreenCard to="/sala" icon={LayoutGrid} color="#34d399" title="Sala y maître" items={['Plano 3D con el estado y el tiempo de cada mesa', 'Temporizador por mesa y fase: sentados, comanda, comiendo, postres, cuenta', 'Avisos: sin comanda, plato retrasado, llamada, cuenta esperando', 'Código y QR de mesa para que el cliente pida desde el móvil']} />
          <ScreenCard to="/cocina" icon={ChefHat} color="#f97316" title="Cocina por partidas" items={['Pantalla general para el jefe de cocina y una vista por partida', 'Fríos, freidoras, plancha, pizzería, focaccias', 'Cola por partida y aviso de saturación', 'Un toque: pendiente → en marcha → listo']} />
          <ScreenCard to="/pase" icon={ClipboardCheck} color="#38bdf8" title="Pase" items={['Reúne los platos de cada comanda', 'Marca la comanda completa y llama al camarero del rango', 'Alerta si la comida espera en el pase', 'Nada sale incompleto ni a la mesa equivocada']} />
          <ScreenCard to="/barra" icon={Wine} color="#a78bfa" title="Barra y pedidos" items={['Bebidas por sacar con el camarero de bebida de cada rango', 'Pedidos por teléfono, recogida y domicilio', 'Entran directos a cocina y al stock', 'Aviso cuando un pedido para salir se retrasa']} />
          <ScreenCard to="/stock" icon={Package} color="#fbbf24" title="Stock por recetas" items={['Escandallo con gramajes por plato', 'Cada comanda descuenta los ingredientes', 'Avisos de mínimo, previsión de agotamiento y retirada automática de carta', 'Lista de compra generada por proveedor']} />
          <ScreenCard to="/mesa" icon={Smartphone} color="#f472b6" title="App del cliente" items={['Introduce el código de mesa y pide', 'Sigue sus platos: preparando, saliendo, servido', 'Llama al camarero y pide la cuenta', 'Sin descargar nada: un enlace o un QR']} />
        </div>
      </section>

      {/* Galería */}
      <section className="max-w-7xl mx-auto px-5 pb-20">
        <SectionTitle kicker="Así se ve" title="Capturas reales del sistema" sub="Con el servicio de demostración cargado: mesas en todas las fases, cocina a medio gas y stock con avisos." />
        <Gallery />
      </section>

      {/* Flujo */}
      <section id="flujo" className="border-y border-white/[0.06] bg-ink-900/40">
        <div className="max-w-7xl mx-auto px-5 py-20">
          <SectionTitle kicker="Cómo funciona" title="El recorrido de una comanda, paso a paso" sub="El mismo flujo que ya sigue el equipo, con el sistema empujando en cada paso." />
          <ol className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FLOW.map((f, i) => (
              <li key={i} className="card p-5 relative">
                <div className="absolute -top-3 left-5 size-7 rounded-full bg-tomato-500 text-white text-xs font-bold grid place-items-center shadow">{i + 1}</div>
                <div className="flex items-center gap-2 mt-1">
                  <f.icon size={16} className="text-ink-300" />
                  <div className="font-semibold">{f.title}</div>
                </div>
                <p className="text-sm text-ink-400 mt-2 leading-relaxed">{f.text}</p>
                <div className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-tomato-300">{f.screen}</div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Avisos */}
      <section id="avisos" className="max-w-7xl mx-auto px-5 py-20 grid lg:grid-cols-[1fr_1.1fr] gap-12 items-center">
        <div>
          <SectionTitle kicker="Avisos por prioridad" title="El sistema vigila los tiempos para que el equipo no tenga que hacerlo" sub="Cada aviso se escala solo: media, alta, crítica. Aparece en la pantalla de quien puede resolverlo y se marca como visto con un toque." align="left" />
          <div className="mt-6 grid grid-cols-2 gap-2 text-sm">
            {(['critica', 'alta', 'media', 'baja'] as const).map((p) => (
              <div key={p} className="flex items-center gap-2 rounded-xl bg-ink-900 border border-white/[0.06] px-3 py-2">
                <span className="size-2.5 rounded-full" style={{ background: PRIORITY_COLOR[p] }} />
                <span className="font-semibold capitalize">{p === 'critica' ? 'Crítica' : p}</span>
                <span className="text-ink-500 text-xs ml-auto">{p === 'critica' ? 'actuar ya' : p === 'alta' ? 'siguiente paso' : p === 'media' ? 'anticiparse' : 'información'}</span>
              </div>
            ))}
          </div>
        </div>
        <ul className="flex flex-col gap-2">
          {ALERT_EXAMPLES.map((a) => (
            <li key={a.title} className="card px-4 py-3 flex items-start gap-3" style={{ borderLeft: `3px solid ${PRIORITY_COLOR[a.p]}` }}>
              <Bell size={15} className="mt-0.5 shrink-0" style={{ color: PRIORITY_COLOR[a.p] }} />
              <div className="min-w-0">
                <div className="font-semibold text-sm">{a.title}</div>
                <div className="text-xs text-ink-400">{a.text}</div>
              </div>
              <span className="ml-auto text-[10px] uppercase tracking-wider font-bold shrink-0" style={{ color: PRIORITY_COLOR[a.p] }}>{a.to}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Stock */}
      <section id="stock" className="border-y border-white/[0.06] bg-ink-900/40">
        <div className="max-w-7xl mx-auto px-5 py-20 grid lg:grid-cols-2 gap-12 items-center">
          <RecipeDemo />
          <div>
            <SectionTitle kicker="Stock por recetas" title="El chef define el gramaje una vez; el sistema cuenta el resto" sub="Tres pasos: ingredientes por plato, stock inicial y compra recurrente. A partir de ahí, cada pizza pedida se desintegra en ingredientes y se descuenta sola." align="left" />
            <ul className="mt-6 flex flex-col gap-3 text-sm">
              {[
                ['Escandallo por plato', 'Masa 260 g, tomate 90 g, mozzarella 120 g… con coste y margen calculados.'],
                ['Descuento automático', 'Al enviar la comanda a cocina. Si se cancela un plato pendiente, el stock vuelve.'],
                ['Avisos antes de quedarse sin nada', 'Por debajo del mínimo, previsión de agotamiento según el ritmo del servicio y retirada automática de la carta al llegar a cero.'],
                ['Lista de compra', 'Generada por proveedor con lo necesario para volver al nivel objetivo. Un toque para marcarla recibida.'],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-1.5 size-2 rounded-full bg-tomato-500 shrink-0" />
                  <div><span className="font-semibold">{t}.</span> <span className="text-ink-400">{d}</span></div>
                </li>
              ))}
            </ul>
            <Link to="/stock" className="btn btn-ghost mt-6">Ver el stock <ArrowRight size={14} /></Link>
          </div>
        </div>
      </section>

      {/* Configurable */}
      <section className="max-w-7xl mx-auto px-5 py-20">
        <SectionTitle kicker="Para cualquier restaurante" title="Se adapta a tu sala, no al revés" sub="Zonas, mesas, rangos, partidas, categorías, umbrales de aviso y equipo: todo se configura desde Ajustes, sin tocar código." />
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            [Settings, 'Plano editable', 'Dibuja zonas, arrastra mesas, genera distribuciones y asigna rangos.'],
            [ChefHat, 'Partidas a medida', 'Define las partidas de tu cocina y a cuál va cada categoría de la carta.'],
            [Zap, 'Umbrales de aviso', 'Decide a los cuántos minutos salta cada aviso y cuándo se vuelve crítico.'],
            [Phone, 'Canales de venta', 'Mesa, barra, teléfono, recogida y domicilio comparten cocina y stock.'],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Settings
            return (
              <div key={t as string} className="card p-5">
                <div className="size-10 rounded-xl bg-white/5 grid place-items-center mb-3"><I size={18} /></div>
                <div className="font-semibold">{t as string}</div>
                <p className="text-sm text-ink-400 mt-1">{d as string}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Equipo */}
      <section id="equipo" className="border-t border-white/[0.06] bg-ink-900/40">
        <div className="max-w-7xl mx-auto px-5 py-20">
          <SectionTitle kicker="Equipo" title="Cada puesto, con su pantalla y sus responsabilidades" sub="La estructura operativa de Es Tomatic, tal y como trabaja el equipo en servicio." />
          <div className="mt-10 grid lg:grid-cols-2 gap-6">
            <OrgCard title="Sala" color="#34d399" groups={[
              ['Maître / jefe de sala', ['Supervisa toda la sala desde el plano 3D y los avisos']],
              ['Terraza · 16 mesas · 2 rangos', ['Responsable de comandas', 'Rango 1: comida y bebida', 'Rango 2: comida y bebida']],
              ['Salón · 12 mesas', ['Comandas y comida', 'Bebidas y apoyo en comida']],
              ['Barra', ['Teléfono, domicilio y recogida', 'Bebidas de barra']],
            ]} />
            <OrgCard title="Cocina" color="#f97316" groups={[
              ['Jefe de cocina · plancha', ['Controla la pantalla general y canta las comandas']],
              ['Partidas', ['Fríos, ensaladas y freidoras', 'Plancha y hamburguesas', 'Pizzería', 'Focaccias', 'Estirado y apoyo general']],
              ['Pase', ['Reúne cada comanda, comprueba que esté completa y llama al rango']],
            ]} />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-5 py-24 text-center">
        <h2 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">Empieza por la sala.</h2>
        <p className="text-ink-400 mt-4 max-w-xl mx-auto">Abre el plano, carga el servicio de demostración y sigue una comanda desde la mesa hasta el pase. Luego configura tu propio restaurante en Ajustes.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/sala" className="btn btn-primary btn-lg">Abrir la sala <ArrowRight size={16} /></Link>
          <Link to="/admin" className="btn btn-ghost btn-lg"><Settings size={16} /> Configurar mi restaurante</Link>
        </div>
      </section>
      <footer className="border-t border-white/[0.06] py-8 text-center text-xs text-ink-500">
        {state?.config.name ?? 'Es Tomatic'} · sistema de gestión de sala, cocina y stock · {new Date().getFullYear()}
      </footer>
    </div>
  )
}

const SHOTS = [
  { key: 'sala', label: 'Sala 3D', text: 'Plano en vivo, temporizadores y lista de mesas ordenada por urgencia.' },
  { key: 'cocina', label: 'Cocina', text: 'Pantalla general del jefe de cocina con la cola de cada partida.' },
  { key: 'pase', label: 'Pase', text: 'Comandas completas listas para llamar al camarero del rango.' },
  { key: 'barra', label: 'Barra', text: 'Bebidas por sacar y pedidos de teléfono, recogida y domicilio.' },
  { key: 'stock', label: 'Stock', text: 'Inventario con nivel, mínimo, consumo reciente y estado.' },
  { key: 'ajustes', label: 'Ajustes', text: 'Editor del plano: zonas, mesas arrastrables y rangos.' },
]

function Gallery() {
  const [cur, setCur] = useState(SHOTS[0])
  return (
    <div className="mt-10 grid lg:grid-cols-[1fr_300px] gap-6 items-start">
      <div>
        <div className="flex gap-1.5 flex-wrap mb-3">
          {SHOTS.map((s) => (
            <button key={s.key} onClick={() => setCur(s)} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold border transition', cur.key === s.key ? 'bg-white text-ink-950 border-white' : 'bg-white/5 border-white/10 text-ink-300 hover:bg-white/10')}>
              {s.label}
            </button>
          ))}
        </div>
        <figure className="card overflow-hidden">
          <img key={cur.key} src={`${import.meta.env.BASE_URL}capturas/${cur.key}.jpg`} alt={`Pantalla de ${cur.label}`} className="w-full block animate-rise" loading="lazy" />
          <figcaption className="px-4 py-3 text-sm text-ink-400 border-t border-white/[0.06]">{cur.text}</figcaption>
        </figure>
      </div>
      <figure className="card overflow-hidden mx-auto w-full max-w-[300px]">
        <img src={`${import.meta.env.BASE_URL}capturas/cliente.jpg`} alt="App del cliente" className="w-full block" loading="lazy" />
        <figcaption className="px-4 py-3 text-sm text-ink-400 border-t border-white/[0.06]">El cliente sigue sus platos desde el móvil y llama al camarero sin instalar nada.</figcaption>
      </figure>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="font-display text-3xl font-semibold tabular mt-1">{value}</dd>
    </div>
  )
}

function SectionTitle({ kicker, title, sub, align = 'center' }: { kicker: string; title: string; sub?: string; align?: 'center' | 'left' }) {
  return (
    <div className={cx(align === 'center' && 'text-center max-w-2xl mx-auto')}>
      <div className="label text-tomato-300">{kicker}</div>
      <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight mt-2 leading-tight">{title}</h2>
      {sub && <p className="text-ink-400 mt-3 leading-relaxed">{sub}</p>}
    </div>
  )
}

function ScreenCard({ to, icon: Icon, color, title, items }: { to: string; icon: typeof LayoutGrid; color: string; title: string; items: string[] }) {
  return (
    <Link to={to} className="card p-5 hover:border-white/20 transition group block">
      <div className="flex items-center gap-3">
        <span className="size-10 rounded-xl grid place-items-center" style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}><Icon size={18} /></span>
        <div className="font-display text-xl font-semibold">{title}</div>
        <ArrowRight size={16} className="ml-auto text-ink-500 group-hover:text-white group-hover:translate-x-0.5 transition" />
      </div>
      <ul className="mt-4 flex flex-col gap-1.5 text-sm text-ink-300">
        {items.map((i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1 rounded-full shrink-0" style={{ background: color }} />{i}</li>)}
      </ul>
    </Link>
  )
}

function OrgCard({ title, color, groups }: { title: string; color: string; groups: [string, string[]][] }) {
  return (
    <div className="card p-5">
      <div className="font-display text-2xl font-semibold mb-4" style={{ color }}>{title}</div>
      <div className="flex flex-col gap-4">
        {groups.map(([g, members]) => (
          <div key={g}>
            <div className="font-semibold text-sm">{g}</div>
            <ul className="mt-1 flex flex-col gap-0.5 text-sm text-ink-400">
              {members.map((m) => <li key={m} className="flex gap-2"><span className="mt-2 size-1 rounded-full shrink-0" style={{ background: color }} />{m}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

function RecipeDemo() {
  const [n, setN] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setN((x) => (x + 1) % 7), 1600)
    return () => clearInterval(id)
  }, [])
  const lines: [string, number, string, number][] = [
    ['Masa de pizza', 260, 'g', 18000],
    ['Salsa de tomate', 90, 'g', 12000],
    ['Mozzarella fior di latte', 120, 'g', 9000],
    ['Sobrasada', 70, 'g', 900],
    ['Miel', 20, 'g', 600],
    ['Rúcula', 20, 'g', 500],
  ]
  return (
    <div className="card p-5 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(242,74,56,0.12),transparent_60%)]" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div>
            <div className="label">Comanda · Mesa 4</div>
            <div className="font-display text-2xl font-semibold">{n} × Pizza Es Tomatic</div>
          </div>
          <div className="text-right">
            <div className="label">Se descuenta</div>
            <div className="font-mono text-tomato-300 text-xl tabular">−{n} ración{n === 1 ? '' : 'es'}</div>
          </div>
        </div>
        <ul className="mt-5 flex flex-col gap-2">
          {lines.map(([name, qty, unit, stock]) => {
            const left = stock - qty * n
            const pct = (left / stock) * 100
            return (
              <li key={name} className="text-sm">
                <div className="flex justify-between"><span>{name}</span><span className="tabular text-ink-300">{qty} {unit} × {n} = <span className="text-white font-semibold">−{qty * n} {unit}</span></span></div>
                <div className="h-1.5 rounded-full bg-ink-800 mt-1 overflow-hidden"><div className="h-full bg-basil-400 transition-all duration-700" style={{ width: `${pct}%` }} /></div>
              </li>
            )
          })}
        </ul>
        <div className="mt-4 text-xs text-ink-500">Stock de ejemplo. En el sistema real cada partida ve sus ingredientes y recibe el aviso de reposición.</div>
      </div>
    </div>
  )
}

const FLOW = [
  { icon: Smartphone, title: 'Entrada del pedido', text: 'El camarero toma la comanda en la tablet, el cliente pide desde su móvil con el código de mesa o el pedido entra por teléfono.', screen: 'Sala · Cliente · Barra' },
  { icon: Zap, title: 'Registro y stock', text: 'La comanda queda registrada y los ingredientes de cada plato se descuentan del stock al instante.', screen: 'Stock' },
  { icon: ChefHat, title: 'Recepción en cocina', text: 'Aparece en la pantalla general y en la de cada partida, con el tiempo corriendo desde el primer segundo.', screen: 'Cocina' },
  { icon: Bell, title: 'Organización', text: 'El jefe de cocina canta los productos; cada partida ve solo lo suyo y la cola de trabajo que tiene.', screen: 'Cocina · partidas' },
  { icon: Box, title: 'Elaboración', text: 'Un toque por plato: en marcha y listo. Si un plato supera su tiempo objetivo, salta el aviso.', screen: 'Cocina' },
  { icon: ClipboardCheck, title: 'Entrega al pase', text: 'El pase ve cómo se van completando los platos de cada comanda, partida a partida.', screen: 'Pase' },
  { icon: ClipboardCheck, title: 'Comprobación', text: 'Cuando la comanda está completa se ilumina: ningún plato falta y todos son de la misma mesa.', screen: 'Pase' },
  { icon: Bell, title: 'Aviso a sala', text: 'El pase llama al camarero de comida del rango correspondiente. Si nadie recoge, el aviso escala.', screen: 'Pase → Sala' },
  { icon: LayoutGrid, title: 'Servicio y cuenta', text: 'La mesa pasa a comiendo, el sistema sugiere postres y cafés, avisa de llevar la cuenta y registra el cobro.', screen: 'Sala' },
]

const ALERT_EXAMPLES: { title: string; text: string; p: 'critica' | 'alta' | 'media' | 'baja'; to: string }[] = [
  { title: 'Mesa 14 pide la cuenta', text: 'Esperando la cuenta 7 min', p: 'critica', to: 'sala' },
  { title: 'Mesa 6: comanda lista en el pase', text: 'Lleva 4 min esperando en el pase', p: 'critica', to: 'sala · pase' },
  { title: 'Aguacate agotado', text: 'Retirado de carta: Tosta de aguacate', p: 'critica', to: 'cocina · stock' },
  { title: 'Mesa 4: 2× Es Tomatic con retraso', text: '24 min desde la comanda (objetivo 13 min)', p: 'alta', to: 'cocina · sala' },
  { title: 'Mesa 9 llama al camarero', text: 'Esperando 2 min', p: 'alta', to: 'sala' },
  { title: 'Burrata por debajo del mínimo', text: 'Quedan 5 ud (mínimo 8). Comprar 19 ud.', p: 'alta', to: 'stock' },
  { title: 'Mesa 2: ofrecer postres y cafés', text: 'Terminaron los principales hace 14 min', p: 'media', to: 'sala' },
  { title: 'Pizzería saturada', text: '8 elaboraciones en cola. Pedir apoyo.', p: 'media', to: 'cocina' },
  { title: 'Mesa 11 lleva 1 h 25 min', text: 'Supera la duración recomendada de mesa', p: 'baja', to: 'maître' },
]
