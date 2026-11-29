import { Suspense, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, ContactShadows, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { Alert, AlertPriority, State, Table, TableSession, Zone } from '@shared/types'
import { SESSION_COLOR } from '@/lib/theme'
import { PRIORITY_COLOR } from '@/lib/theme'
import { fmtDuration, priorityRank } from '@shared/engine'

export interface TableView {
  table: Table
  zone: Zone
  session?: TableSession
  topAlert?: Alert
  alertCount: number
  readyCount: number
}

export function buildTableViews(state: State): TableView[] {
  const alertsByTable: Record<string, Alert[]> = {}
  for (const a of Object.values(state.alerts)) {
    if (!a.tableId) continue
    ;(alertsByTable[a.tableId] ??= []).push(a)
  }
  const readyByTable: Record<string, number> = {}
  for (const o of Object.values(state.orders)) {
    if (!o.tableId || o.status === 'cancelada' || o.status === 'servida') continue
    const n = o.items.filter((i) => i.status === 'listo' || i.status === 'en_pase').length
    if (n) readyByTable[o.tableId] = (readyByTable[o.tableId] ?? 0) + n
  }
  const sessions = Object.values(state.sessions).filter((s) => !s.closedAt)
  return state.config.tables.map((table) => {
    const zone = state.config.zones.find((z) => z.id === table.zoneId) ?? state.config.zones[0]
    const alerts = (alertsByTable[table.id] ?? []).filter((a) => !a.acknowledgedAt).sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority))
    return {
      table,
      zone,
      session: sessions.find((s) => s.tableId === table.id),
      topAlert: alerts[0],
      alertCount: alerts.length,
      readyCount: readyByTable[table.id] ?? 0,
    }
  })
}

function bounds(zones: Zone[]) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
  for (const z of zones) {
    minX = Math.min(minX, z.x)
    minZ = Math.min(minZ, z.z)
    maxX = Math.max(maxX, z.x + z.width)
    maxZ = Math.max(maxZ, z.z + z.depth)
  }
  if (!zones.length) return { cx: 0, cz: 0, size: 10 }
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, size: Math.max(maxX - minX, maxZ - minZ) }
}

type LabelRefs = Map<string, HTMLDivElement>

export function FloorPlan3D({ views, zones, selectedId, onSelect, now, fit = 1 }: { views: TableView[]; zones: Zone[]; selectedId?: string; onSelect: (id: string) => void; now: number; fit?: number }) {
  const b = useMemo(() => bounds(zones), [zones])
  const refs = useRef<LabelRefs>(new Map())
  const anchors = useMemo(() => {
    const out: { id: string; x: number; y: number; z: number; scale: boolean }[] = []
    for (const z of zones) out.push({ id: `zone:${z.id}`, x: z.x + 0.3, y: 0.05, z: z.z + 0.3, scale: false })
    for (const v of views) out.push({ id: v.table.id, x: v.zone.x + v.table.x, y: TOP_H + 0.25, z: v.zone.z + v.table.z, scale: true })
    return out
  }, [views, zones])
  const bind = (id: string) => (el: HTMLDivElement | null) => {
    if (el) refs.current.set(id, el)
    else refs.current.delete(id)
  }
  return (
    <div className="relative w-full h-full isolate z-0">
      <Canvas
        flat
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [b.cx - b.size * 0.25 * fit, b.size * 0.85 * fit, b.cz + b.size * 1.05 * fit], fov: 36, near: 0.1, far: 300 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <SceneLights />
          <group>
            {zones.map((z) => <ZoneFloor key={z.id} zone={z} />)}
            {views.map((v) => (
              <TableMesh key={v.table.id} view={v} selected={v.table.id === selectedId} onSelect={onSelect} />
            ))}
          </group>
          <ContactShadows position={[b.cx, 0.001, b.cz]} opacity={0.22} scale={b.size * 2} blur={2.4} far={6} />
          <OrbitControls
            target={[b.cx, 0, b.cz]}
            minPolarAngle={0.25}
            maxPolarAngle={1.35}
            minDistance={5}
            maxDistance={b.size * 2.6}
            enableDamping
            dampingFactor={0.08}
            makeDefault
          />
          <Projector anchors={anchors} refs={refs} />
        </Suspense>
      </Canvas>
      {/* Etiquetas DOM proyectadas desde la escena (sin portales dentro del canvas) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none isolate z-0">
        {zones.map((z) => (
          <div key={z.id} ref={bind(`zone:${z.id}`)} className="absolute left-0 top-0 will-change-transform opacity-0">
            <div className="label text-ink-400 whitespace-nowrap">{z.name}</div>
          </div>
        ))}
        {views.map((v) => (
          <div key={v.table.id} ref={bind(v.table.id)} className="absolute left-0 top-0 will-change-transform opacity-0">
            <TableLabel view={v} now={now} />
          </div>
        ))}
      </div>
    </div>
  )
}

const TOP_H = 0.76
const _v = new THREE.Vector3()

/** Proyecta cada ancla 3D a coordenadas de pantalla y posiciona su etiqueta DOM cada frame. */
function Projector({ anchors, refs }: { anchors: { id: string; x: number; y: number; z: number; scale: boolean }[]; refs: React.MutableRefObject<LabelRefs> }) {
  useFrame(({ camera, size }) => {
    for (const a of anchors) {
      const el = refs.current.get(a.id)
      if (!el) continue
      _v.set(a.x, a.y, a.z)
      const dist = camera.position.distanceTo(_v)
      _v.project(camera)
      const visible = _v.z < 1
      const x = ((_v.x + 1) / 2) * size.width
      const y = ((1 - _v.y) / 2) * size.height
      const s = a.scale ? Math.min(1.15, Math.max(0.5, 18 / dist)) : 1
      el.style.opacity = visible ? '1' : '0'
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${s.toFixed(3)})`
      el.style.zIndex = String(Math.round(1000 - dist * 10))
    }
  })
  return null
}

function TableLabel({ view, now }: { view: TableView; now: number }) {
  const { table, session, topAlert, readyCount } = view
  const status = session?.status ?? 'libre'
  const color = SESSION_COLOR[status]
  const alertColor = topAlert ? PRIORITY_COLOR[topAlert.priority] : undefined
  const elapsed = session ? now - session.openedAt : 0
  return (
    <div
      className="rounded-lg px-2 py-1 text-center backdrop-blur-sm shadow-lg whitespace-nowrap origin-bottom"
      style={{ background: 'rgba(255,255,255,0.9)', border: `1px solid ${session ? color : 'rgba(15,19,25,0.15)'}`, minWidth: 56 }}
    >
      <div className="text-[13px] font-bold leading-none" style={{ color: session ? color : '#b3a9a9' }}>
        {table.label ?? `M${table.number}`}
      </div>
      {session ? (
        <div className="text-[11px] font-mono tabular leading-tight text-ink-100 mt-0.5">
          {fmtDuration(elapsed)} · {session.guests}p
        </div>
      ) : (
        <div className="text-[10px] text-ink-400 leading-tight mt-0.5">libre · {table.seats}p</div>
      )}
      {readyCount > 0 && <div className="text-[10px] font-semibold text-basil-400 leading-tight">{readyCount} listo{readyCount > 1 ? 's' : ''} en pase</div>}
      {topAlert && (
        <div className="text-[10px] font-semibold leading-tight mt-0.5" style={{ color: alertColor }}>
          {shortAlert(topAlert)}
        </div>
      )}
    </div>
  )
}

function SceneLights() {
  return (
    <>
      <hemisphereLight intensity={1.1} color="#ffffff" groundColor="#e9edf2" />
      <ambientLight intensity={0.25} />
      <directionalLight position={[12, 18, 8]} intensity={1.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}>
        <orthographicCamera attach="shadow-camera" args={[-25, 25, 25, -25, 1, 60]} />
      </directionalLight>
      <directionalLight position={[-10, 8, -6]} intensity={0.3} color="#ffffff" />
    </>
  )
}

function ZoneFloor({ zone }: { zone: Zone }) {
  const cx = zone.x + zone.width / 2
  const cz = zone.z + zone.depth / 2
  return (
    <group>
      <RoundedBox args={[zone.width, 0.14, zone.depth]} radius={0.08} smoothness={4} position={[cx, -0.07, cz]} receiveShadow>
        <meshStandardMaterial color={zone.color} emissive={zone.color} emissiveIntensity={0.55} roughness={0.95} metalness={0} />
      </RoundedBox>
      {/* Rejilla sutil */}
      <gridHelper args={[Math.max(zone.width, zone.depth), Math.max(zone.width, zone.depth), '#ffffff', '#ffffff']} position={[cx, 0.002, cz]}>
        <lineBasicMaterial attach="material" color="#0f1319" transparent opacity={0.07} />
      </gridHelper>
      {zone.kind === 'barra' && (
        <RoundedBox args={[zone.width * 0.7, 1.05, 0.7]} radius={0.08} position={[cx, 0.52, zone.z + 1]} castShadow receiveShadow>
          <meshStandardMaterial color="#d5dde8" emissive="#d5dde8" emissiveIntensity={0.3} roughness={0.5} metalness={0.05} />
        </RoundedBox>
      )}
    </group>
  )
}

function Chairs({ table, color }: { table: Table; color: string }) {
  const chairs = useMemo(() => {
    const out: { x: number; z: number; rot: number }[] = []
    const n = Math.max(1, Math.min(10, table.seats))
    if (table.shape === 'round') {
      const r = Math.max(table.w, table.d) / 2 + 0.38
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, rot: -a + Math.PI / 2 })
      }
      return out
    }
    // Reparte sillas en los lados largos primero
    const perLong = Math.ceil(n / 2)
    const perShort = Math.max(0, n - perLong * 2)
    const hw = table.w / 2 + 0.38
    const hd = table.d / 2 + 0.38
    const longN = Math.min(perLong, 3)
    for (let i = 0; i < longN; i++) {
      const x = (i - (longN - 1) / 2) * (table.w / longN) * 0.9
      out.push({ x, z: -hd, rot: 0 })
      if (out.length < n) out.push({ x, z: hd, rot: Math.PI })
    }
    for (let i = 0; i < perShort && out.length < n; i++) {
      out.push({ x: i % 2 === 0 ? -hw : hw, z: 0, rot: i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2 })
    }
    return out.slice(0, n)
  }, [table.seats, table.shape, table.w, table.d])
  return (
    <>
      {chairs.map((c, i) => (
        <group key={i} position={[c.x, 0, c.z]} rotation={[0, c.rot, 0]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.36, 0.06, 0.36]} />
            <meshStandardMaterial color={color} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.42, -0.16]} castShadow>
            <boxGeometry args={[0.36, 0.34, 0.05]} />
            <meshStandardMaterial color={color} roughness={0.85} />
          </mesh>
        </group>
      ))}
    </>
  )
}

function TableMesh({ view, selected, onSelect }: { view: TableView; selected: boolean; onSelect: (id: string) => void }) {
  const { table, zone, session, topAlert } = view
  const [hover, setHover] = useState(false)
  const topRef = useRef<THREE.Mesh>(null)
  const beaconRef = useRef<THREE.Mesh>(null)
  const status = session?.status ?? 'libre'
  const color = SESSION_COLOR[status]
  const alertColor = topAlert ? PRIORITY_COLOR[topAlert.priority] : undefined
  const topH = TOP_H
  const pulseSpeed = topAlert ? (topAlert.priority === 'critica' ? 6 : topAlert.priority === 'alta' ? 3.5 : 2) : 0

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (beaconRef.current) {
      beaconRef.current.position.y = topH + 0.9 + Math.sin(t * 2.4) * 0.08
      const s = 1 + Math.sin(t * pulseSpeed) * 0.18
      beaconRef.current.scale.setScalar(s)
    }
    if (topRef.current) {
      const m = topRef.current.material as THREE.MeshStandardMaterial
      const base = selected ? 0.35 : hover ? 0.22 : session ? 0.08 : 0
      const pulse = topAlert ? (Math.sin(t * pulseSpeed) + 1) * 0.18 : 0
      m.emissiveIntensity = base + pulse
    }
  })

  const px = zone.x + table.x
  const pz = zone.z + table.z
  const topColor = session ? color : '#eef1f5'
  const chairColor = session ? `color-mix(in oklab, ${color} 55%, white)` : '#d9dee6'

  return (
    <group position={[px, 0, pz]} rotation={[0, (table.rotation * Math.PI) / 180, 0]}>
      {/* Pata */}
      <mesh position={[0, topH / 2, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.12, topH, 12]} />
        <meshStandardMaterial color="#8a929e" metalness={0.4} roughness={0.5} />
      </mesh>
      {/* Tablero */}
      <mesh
        ref={topRef}
        position={[0, topH, 0]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          onSelect(table.id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = ''
        }}
      >
        {table.shape === 'round' ? <cylinderGeometry args={[Math.max(table.w, table.d) / 2, Math.max(table.w, table.d) / 2, 0.08, 32]} /> : <boxGeometry args={[table.w, 0.08, table.d]} />}
        <meshStandardMaterial color={topColor} emissive={topColor} emissiveIntensity={0.1} roughness={0.35} metalness={0.05} />
      </mesh>
      {/* Anillo de selección */}
      {(selected || hover) && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(table.w, table.d) / 2 + 0.55, Math.max(table.w, table.d) / 2 + 0.62, 48]} />
          <meshBasicMaterial color={selected ? '#0f1319' : color} transparent opacity={selected ? 0.8 : 0.5} />
        </mesh>
      )}
      <Chairs table={table} color={chairColor as string} />
      {/* Baliza de alerta */}
      {alertColor && (
        <mesh ref={beaconRef} position={[0, topH + 0.9, 0]}>
          <sphereGeometry args={[0.14, 16, 16]} />
          <meshStandardMaterial color={alertColor} emissive={alertColor} emissiveIntensity={1.6} />
        </mesh>
      )}
    </group>
  )
}

function shortAlert(a: Alert) {
  switch (a.kind) {
    case 'llamada_camarero': return '🔔 llama al camarero'
    case 'cuenta_pedida':
    case 'cuenta_esperando': return '💳 pide la cuenta'
    case 'mesa_sin_pedido': return '⏳ sin comanda'
    case 'plato_retrasado': return '🍕 plato con retraso'
    case 'bebidas_pendientes': return '🥤 bebidas con retraso'
    case 'comanda_lista_en_pase': return '✅ recoger en pase'
    case 'ofrecer_postres': return '🍨 ofrecer postres'
    case 'llevar_cuenta': return '🧾 llevar la cuenta'
    case 'mesa_larga': return '⌛ mesa larga'
    default: return a.title
  }
}

export type { AlertPriority }
