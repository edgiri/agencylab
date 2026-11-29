import type {
  Action,
  Alert,
  AlertKind,
  AlertPriority,
  AlertTarget,
  Course,
  ID,
  Ingredient,
  MenuItem,
  Order,
  OrderItem,
  State,
  TableSession,
  NewOrderItemInput,
} from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Utilidades
// ─────────────────────────────────────────────────────────────────────────────

let idCounter = 0
export function createId(prefix = 'x'): string {
  idCounter = (idCounter + 1) % 1_000_000
  return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function tableCode(state: State): string {
  const used = new Set(Object.values(state.sessions).map((s) => s.code))
  for (let i = 0; i < 50; i++) {
    const c = String(Math.floor(1000 + Math.random() * 9000))
    if (!used.has(c)) return c
  }
  return String(Date.now()).slice(-4)
}

export const minutes = (ms: number) => ms / 60_000
export const minutesSince = (t: number | undefined, now: number) => (t ? minutes(now - t) : 0)

export function orderTotal(order: Order): number {
  return order.items
    .filter((i) => i.status !== 'cancelado')
    .reduce((acc, i) => acc + i.priceEach * i.qty, 0)
}

export function sessionOrders(state: State, sessionId: ID): Order[] {
  return Object.values(state.orders)
    .filter((o) => o.sessionId === sessionId && o.status !== 'cancelada')
    .sort((a, b) => a.createdAt - b.createdAt)
}

export function sessionTotal(state: State, sessionId: ID): number {
  return sessionOrders(state, sessionId).reduce((acc, o) => acc + orderTotal(o), 0)
}

export function activeSessionForTable(state: State, tableId: ID): TableSession | undefined {
  return Object.values(state.sessions).find((s) => s.tableId === tableId && !s.closedAt)
}

export function menuItemById(state: State, id: ID): MenuItem | undefined {
  return state.config.menu.find((m) => m.id === id)
}

export function ingredientById(state: State, id: ID): Ingredient | undefined {
  return state.config.ingredients.find((i) => i.id === id)
}

export function courseOf(state: State, menuItem: MenuItem): Course {
  return state.config.categories.find((c) => c.id === menuItem.categoryId)?.course ?? 'principal'
}

export function stationOf(state: State, menuItem: MenuItem): ID {
  return state.config.categories.find((c) => c.id === menuItem.categoryId)?.stationId ?? state.config.stations[0]?.id
}

/** Ingredientes que faltan para elaborar un ítem (stock insuficiente). */
export function missingIngredients(state: State, item: MenuItem, qty = 1): Ingredient[] {
  const out: Ingredient[] = []
  for (const line of item.recipe) {
    const ing = ingredientById(state, line.ingredientId)
    if (ing && ing.stock < line.qty * qty) out.push(ing)
  }
  return out
}

/** Cuántas unidades de un plato se pueden elaborar con el stock actual. */
export function portionsAvailable(state: State, item: MenuItem): number {
  if (!item.recipe.length) return Infinity
  let min = Infinity
  for (const line of item.recipe) {
    const ing = ingredientById(state, line.ingredientId)
    if (!ing) continue
    if (line.qty <= 0) continue
    min = Math.min(min, Math.floor(ing.stock / line.qty))
  }
  return min
}

export interface PurchaseLine {
  ingredient: Ingredient
  qty: number
  reason: 'agotado' | 'bajo_minimo' | 'reposicion'
}

/** Lista de compra: lo necesario para volver al nivel objetivo (par). */
export function purchaseList(state: State): PurchaseLine[] {
  return state.config.ingredients
    .map((ingredient) => {
      const qty = Math.max(0, ingredient.parStock - ingredient.stock)
      const reason: PurchaseLine['reason'] =
        ingredient.stock <= 0 ? 'agotado' : ingredient.stock < ingredient.minStock ? 'bajo_minimo' : 'reposicion'
      return { ingredient, qty, reason }
    })
    .filter((l) => l.qty > 0 && (l.reason !== 'reposicion' || l.ingredient.stock < l.ingredient.parStock * 0.6))
    .sort((a, b) => rank(a.reason) - rank(b.reason))
  function rank(r: PurchaseLine['reason']) {
    return r === 'agotado' ? 0 : r === 'bajo_minimo' ? 1 : 2
  }
}

/** Consumo de un ingrediente en la ventana reciente (ms) y previsión de agotamiento en minutos. */
export function consumptionForecast(state: State, ingredientId: ID, now: number, windowMs = 2 * 3600_000) {
  const used = state.stockMovements
    .filter((m) => m.ingredientId === ingredientId && m.reason === 'pedido' && m.at > now - windowMs)
    .reduce((acc, m) => acc + -m.delta, 0)
  const perMin = used / minutes(windowMs)
  const ing = ingredientById(state, ingredientId)
  const minutesLeft = ing && perMin > 0 ? ing.stock / perMin : Infinity
  return { used, perMin, minutesLeft }
}

// ─────────────────────────────────────────────────────────────────────────────
// Estado derivado de la sesión de mesa a partir de sus comandas
// ─────────────────────────────────────────────────────────────────────────────

function recomputeSessionStatus(state: State, session: TableSession, at: number) {
  if (session.status === 'cuenta' || session.status === 'pagado') return
  const orders = sessionOrders(state, session.id).filter((o) => o.status !== 'borrador')
  const items = orders.flatMap((o) => o.items).filter((i) => i.status !== 'cancelado')
  const food = items.filter((i) => i.course !== 'bebida')
  const desserts = items.filter((i) => i.course === 'postre')
  let next = session.status
  if (!orders.length) next = 'sentados'
  else if (desserts.length && desserts.some((d) => d.status !== 'pendiente')) next = 'postres'
  else if (food.length && food.every((i) => i.status === 'servido')) next = 'comiendo'
  else if (food.some((i) => i.status === 'servido')) next = 'comiendo'
  else next = 'pedido'
  if (next !== session.status) {
    session.status = next
    session.statusChangedAt = at
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Stock
// ─────────────────────────────────────────────────────────────────────────────

function applyStockForItems(state: State, items: OrderItem[], sign: 1 | -1, reason: 'pedido' | 'cancelacion', refId: ID, at: number) {
  for (const it of items) {
    const mi = menuItemById(state, it.menuItemId)
    if (!mi) continue
    for (const line of mi.recipe) {
      const ing = ingredientById(state, line.ingredientId)
      if (!ing) continue
      const delta = sign * line.qty * it.qty
      ing.stock = Math.round((ing.stock + delta) * 100) / 100
      state.stockMovements.push({ id: createId('mv'), ingredientId: ing.id, delta, reason, refId, at })
    }
  }
  if (state.stockMovements.length > 5000) state.stockMovements.splice(0, state.stockMovements.length - 5000)
  refreshAvailability(state)
}

/** Retira automáticamente de la carta lo que no se puede elaborar y lo repone cuando vuelve el stock. */
export function refreshAvailability(state: State) {
  for (const mi of state.config.menu) {
    const canMake = portionsAvailable(state, mi) >= 1
    if (!canMake && mi.available) {
      mi.available = false
      mi.autoUnavailable = true
    } else if (canMake && !mi.available && mi.autoUnavailable) {
      mi.available = true
      mi.autoUnavailable = false
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Reductor principal. Muta el estado (el servidor es el único propietario).
// ─────────────────────────────────────────────────────────────────────────────

function buildItems(state: State, inputs: NewOrderItemInput[]): OrderItem[] {
  const out: OrderItem[] = []
  for (const inp of inputs) {
    const mi = menuItemById(state, inp.menuItemId)
    if (!mi || inp.qty <= 0) continue
    out.push({
      id: createId('it'),
      menuItemId: mi.id,
      name: mi.name,
      qty: inp.qty,
      priceEach: mi.price,
      stationId: stationOf(state, mi),
      course: courseOf(state, mi),
      notes: inp.notes?.trim() || undefined,
      status: 'pendiente',
      prepMin: mi.prepMin,
    })
  }
  return out
}

function sendOrder(state: State, order: Order, at: number) {
  if (order.status !== 'borrador') return
  order.status = 'enviada'
  order.sentAt = at
  applyStockForItems(state, order.items, -1, 'pedido', order.id, at)
  if (order.sessionId) {
    const s = state.sessions[order.sessionId]
    if (s) {
      s.lastActivityAt = at
      recomputeSessionStatus(state, s, at)
    }
  }
}

function recomputeOrderStatus(order: Order, at: number) {
  if (order.status === 'cancelada' || order.status === 'borrador') return
  const live = order.items.filter((i) => i.status !== 'cancelado')
  if (!live.length) {
    order.status = 'cancelada'
    return
  }
  if (live.every((i) => i.status === 'servido')) {
    order.status = 'servida'
    order.servedAt = order.servedAt ?? at
  } else if (live.every((i) => ['listo', 'en_pase', 'servido'].includes(i.status))) {
    order.status = 'lista'
    order.readyAt = order.readyAt ?? at
  } else if (live.some((i) => i.status !== 'pendiente')) {
    order.status = 'en_marcha'
  } else {
    order.status = 'enviada'
  }
}

export function apply(state: State, action: Action): State {
  const at = ('at' in action && action.at) || Date.now()
  switch (action.type) {
    // ── Sala ────────────────────────────────────────────────────────────────
    case 'mesa/abrir': {
      if (activeSessionForTable(state, action.tableId)) break
      const s: TableSession = {
        id: createId('s'),
        tableId: action.tableId,
        code: tableCode(state),
        guests: Math.max(1, action.guests),
        openedAt: at,
        status: 'sentados',
        statusChangedAt: at,
        lastActivityAt: at,
      }
      state.sessions[s.id] = s
      break
    }
    case 'mesa/cerrar': {
      const s = state.sessions[action.sessionId]
      if (!s) break
      // Cancela borradores pendientes y archiva la sesión.
      for (const o of Object.values(state.orders)) {
        if (o.sessionId === s.id && o.status === 'borrador') o.status = 'cancelada'
      }
      s.closedAt = at
      delete state.sessions[s.id]
      // Mantenemos las comandas para estadísticas; eliminamos alertas de la mesa.
      for (const a of Object.values(state.alerts)) if (a.sessionId === s.id) delete state.alerts[a.id]
      break
    }
    case 'mesa/estado': {
      const s = state.sessions[action.sessionId]
      if (!s) break
      s.status = action.status
      s.statusChangedAt = at
      s.lastActivityAt = at
      if (action.status === 'postres') s.dessertOfferedAt = at
      break
    }
    case 'mesa/llamar_camarero': {
      const s = state.sessions[action.sessionId]
      if (!s) break
      s.waiterCalledAt = s.waiterCalledAt ?? at
      break
    }
    case 'mesa/atender_llamada': {
      const s = state.sessions[action.sessionId]
      if (!s) break
      s.waiterCalledAt = undefined
      s.lastActivityAt = at
      break
    }
    case 'mesa/pedir_cuenta': {
      const s = state.sessions[action.sessionId]
      if (!s) break
      s.billRequestedAt = s.billRequestedAt ?? at
      s.status = 'cuenta'
      s.statusChangedAt = at
      break
    }
    case 'mesa/cobrar': {
      const s = state.sessions[action.sessionId]
      if (!s) break
      s.paidAt = at
      s.status = 'pagado'
      s.statusChangedAt = at
      s.billRequestedAt = s.billRequestedAt ?? at
      for (const o of sessionOrders(state, s.id)) {
        if (o.status === 'borrador') o.status = 'cancelada'
      }
      break
    }
    case 'mesa/mover': {
      const s = state.sessions[action.sessionId]
      if (!s || activeSessionForTable(state, action.toTableId)) break
      s.tableId = action.toTableId
      for (const o of Object.values(state.orders)) if (o.sessionId === s.id) o.tableId = action.toTableId
      break
    }

    // ── Comandas ────────────────────────────────────────────────────────────
    case 'comanda/crear': {
      const items = buildItems(state, action.items)
      if (!items.length && action.orderType === 'mesa') break
      const session = action.sessionId ? state.sessions[action.sessionId] : undefined
      state.orderCounter += 1
      const order: Order = {
        id: createId('o'),
        number: state.orderCounter,
        type: action.orderType,
        source: action.source,
        sessionId: session?.id,
        tableId: session?.tableId ?? action.tableId,
        customer: action.customer,
        items,
        status: 'borrador',
        createdAt: at,
        notes: action.notes?.trim() || undefined,
      }
      state.orders[order.id] = order
      const shouldSend = action.send ?? (action.source === 'cliente' ? state.config.clienteEnviaDirecto : true)
      if (shouldSend) sendOrder(state, order, at)
      if (session) session.lastActivityAt = at
      break
    }
    case 'comanda/anadir': {
      const o = state.orders[action.orderId]
      if (!o || o.status === 'cancelada' || o.status === 'servida') break
      const items = buildItems(state, action.items)
      o.items.push(...items)
      if (o.status !== 'borrador') {
        applyStockForItems(state, items, -1, 'pedido', o.id, at)
        recomputeOrderStatus(o, at)
      }
      break
    }
    case 'comanda/enviar': {
      const o = state.orders[action.orderId]
      if (o) sendOrder(state, o, at)
      break
    }
    case 'comanda/cancelar': {
      const o = state.orders[action.orderId]
      if (!o || o.status === 'cancelada') break
      const restorable = o.items.filter((i) => i.status === 'pendiente')
      if (o.status !== 'borrador') applyStockForItems(state, restorable, 1, 'cancelacion', o.id, at)
      for (const i of o.items) i.status = 'cancelado'
      o.status = 'cancelada'
      if (o.sessionId && state.sessions[o.sessionId]) recomputeSessionStatus(state, state.sessions[o.sessionId], at)
      break
    }
    case 'item/estado': {
      const o = state.orders[action.orderId]
      const it = o?.items.find((i) => i.id === action.itemId)
      if (!o || !it || it.status === 'cancelado') break
      it.status = action.status
      if (action.status === 'cocinando') it.startedAt = it.startedAt ?? at
      if (action.status === 'listo' || action.status === 'en_pase') {
        it.startedAt = it.startedAt ?? at
        it.readyAt = it.readyAt ?? at
      }
      if (action.status === 'servido') {
        it.readyAt = it.readyAt ?? at
        it.servedAt = at
      }
      if (action.status === 'pendiente') {
        it.startedAt = undefined
        it.readyAt = undefined
        it.servedAt = undefined
      }
      recomputeOrderStatus(o, at)
      if (o.sessionId && state.sessions[o.sessionId]) recomputeSessionStatus(state, state.sessions[o.sessionId], at)
      break
    }
    case 'item/cancelar': {
      const o = state.orders[action.orderId]
      const it = o?.items.find((i) => i.id === action.itemId)
      if (!o || !it || it.status === 'cancelado') break
      if (o.status !== 'borrador' && it.status === 'pendiente') applyStockForItems(state, [it], 1, 'cancelacion', o.id, at)
      it.status = 'cancelado'
      recomputeOrderStatus(o, at)
      if (o.sessionId && state.sessions[o.sessionId]) recomputeSessionStatus(state, state.sessions[o.sessionId], at)
      break
    }
    case 'partida/empezar_todo':
    case 'partida/listo_todo': {
      const o = state.orders[action.orderId]
      if (!o) break
      const target = action.type === 'partida/empezar_todo' ? 'cocinando' : 'listo'
      for (const it of o.items) {
        if (it.stationId !== action.stationId || it.status === 'cancelado' || it.status === 'servido') continue
        if (target === 'cocinando' && it.status === 'pendiente') {
          it.status = 'cocinando'
          it.startedAt = at
        }
        if (target === 'listo' && (it.status === 'pendiente' || it.status === 'cocinando')) {
          it.status = 'listo'
          it.startedAt = it.startedAt ?? at
          it.readyAt = at
        }
      }
      recomputeOrderStatus(o, at)
      break
    }
    case 'pase/llamar': {
      const o = state.orders[action.orderId]
      if (!o) break
      for (const it of o.items) if (it.status === 'listo') it.status = 'en_pase'
      o.calledAt = at
      recomputeOrderStatus(o, at)
      break
    }
    case 'pase/servida': {
      const o = state.orders[action.orderId]
      if (!o) break
      for (const it of o.items) {
        if (it.status === 'cancelado') continue
        if (it.status !== 'servido') {
          it.readyAt = it.readyAt ?? at
          it.servedAt = at
          it.status = 'servido'
        }
      }
      recomputeOrderStatus(o, at)
      if (o.sessionId && state.sessions[o.sessionId]) {
        state.sessions[o.sessionId].lastActivityAt = at
        recomputeSessionStatus(state, state.sessions[o.sessionId], at)
      }
      break
    }

    // ── Stock ───────────────────────────────────────────────────────────────
    case 'stock/compra': {
      const ing = ingredientById(state, action.ingredientId)
      if (!ing || action.qty <= 0) break
      ing.stock = Math.round((ing.stock + action.qty) * 100) / 100
      state.stockMovements.push({ id: createId('mv'), ingredientId: ing.id, delta: action.qty, reason: 'compra', at, note: action.note })
      refreshAvailability(state)
      break
    }
    case 'stock/ajuste': {
      const ing = ingredientById(state, action.ingredientId)
      if (!ing) break
      const delta = action.stock - ing.stock
      ing.stock = Math.max(0, Math.round(action.stock * 100) / 100)
      state.stockMovements.push({ id: createId('mv'), ingredientId: ing.id, delta, reason: 'ajuste', at, note: action.note })
      refreshAvailability(state)
      break
    }
    case 'stock/merma': {
      const ing = ingredientById(state, action.ingredientId)
      if (!ing || action.qty <= 0) break
      ing.stock = Math.max(0, Math.round((ing.stock - action.qty) * 100) / 100)
      state.stockMovements.push({ id: createId('mv'), ingredientId: ing.id, delta: -action.qty, reason: 'merma', at, note: action.note })
      refreshAvailability(state)
      break
    }
    case 'stock/compra_lista': {
      for (const line of purchaseList(state)) {
        line.ingredient.stock = line.ingredient.parStock
        state.stockMovements.push({ id: createId('mv'), ingredientId: line.ingredient.id, delta: line.qty, reason: 'compra', at, note: 'Compra completa' })
      }
      refreshAvailability(state)
      break
    }
    case 'ingrediente/guardar': {
      const idx = state.config.ingredients.findIndex((i) => i.id === action.ingredient.id)
      if (idx >= 0) state.config.ingredients[idx] = action.ingredient
      else state.config.ingredients.push({ ...action.ingredient, id: action.ingredient.id || createId('ing') })
      refreshAvailability(state)
      break
    }
    case 'ingrediente/eliminar': {
      state.config.ingredients = state.config.ingredients.filter((i) => i.id !== action.ingredientId)
      for (const mi of state.config.menu) mi.recipe = mi.recipe.filter((r) => r.ingredientId !== action.ingredientId)
      break
    }

    // ── Carta ───────────────────────────────────────────────────────────────
    case 'carta/guardar': {
      const idx = state.config.menu.findIndex((m) => m.id === action.item.id)
      if (idx >= 0) state.config.menu[idx] = action.item
      else state.config.menu.push({ ...action.item, id: action.item.id || createId('mi') })
      refreshAvailability(state)
      break
    }
    case 'carta/eliminar': {
      state.config.menu = state.config.menu.filter((m) => m.id !== action.itemId)
      break
    }
    case 'carta/disponible': {
      const mi = menuItemById(state, action.itemId)
      if (!mi) break
      mi.available = action.available
      mi.autoUnavailable = false
      break
    }
    case 'categoria/guardar': {
      const idx = state.config.categories.findIndex((c) => c.id === action.category.id)
      if (idx >= 0) state.config.categories[idx] = action.category
      else state.config.categories.push({ ...action.category, id: action.category.id || createId('cat') })
      break
    }

    // ── Configuración ───────────────────────────────────────────────────────
    case 'config/mesas':
      state.config.tables = action.tables
      break
    case 'config/zonas':
      state.config.zones = action.zones
      break
    case 'config/rangos':
      state.config.rangos = action.rangos
      break
    case 'config/partidas':
      state.config.stations = action.stations
      break
    case 'config/umbrales':
      state.config.thresholds = { ...state.config.thresholds, ...action.thresholds }
      break
    case 'config/general':
      Object.assign(state.config, action.patch)
      break
    case 'config/staff':
      state.config.staff = action.staff
      break

    // ── Alertas ─────────────────────────────────────────────────────────────
    case 'alerta/reconocer': {
      const a = state.alerts[action.alertId]
      if (a) a.acknowledgedAt = at
      break
    }
    case 'alerta/descartar':
      delete state.alerts[action.alertId]
      break

    // ── Sistema ─────────────────────────────────────────────────────────────
    case 'sistema/reset_servicio': {
      state.sessions = {}
      state.orders = {}
      state.alerts = {}
      state.orderCounter = 0
      break
    }
    case 'sistema/demo':
      // La demo se implementa en seed.ts para no acoplar el reductor a datos.
      break
    case 'sistema/tick':
      break
  }
  computeDerivedAlerts(state, at)
  state.updatedAt = at
  state.version += 1
  return state
}

// ─────────────────────────────────────────────────────────────────────────────
// Alertas derivadas. Se recalculan en cada acción y en cada tick del servidor.
// Cada alerta tiene un id determinista para conservar el "reconocido".
// ─────────────────────────────────────────────────────────────────────────────

const PRIORITY_RANK: Record<AlertPriority, number> = { critica: 0, alta: 1, media: 2, baja: 3 }
export const priorityRank = (p: AlertPriority) => PRIORITY_RANK[p]

export function sortAlerts(alerts: Alert[]): Alert[] {
  return [...alerts].sort((a, b) => {
    const ack = Number(!!a.acknowledgedAt) - Number(!!b.acknowledgedAt)
    if (ack) return ack
    const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    if (p) return p
    return a.createdAt - b.createdAt
  })
}

export function computeDerivedAlerts(state: State, now: number) {
  const t = state.config.thresholds
  const next: Record<ID, Alert> = {}
  const keep = (a: Omit<Alert, 'derived' | 'createdAt' | 'acknowledgedAt'>) => {
    const prev = state.alerts[a.id]
    next[a.id] = {
      ...a,
      derived: true,
      createdAt: prev?.createdAt ?? now,
      acknowledgedAt: prev?.acknowledgedAt,
    }
  }
  const tableName = (tableId?: ID) => {
    const tb = state.config.tables.find((x) => x.id === tableId)
    return tb ? tb.label || `Mesa ${tb.number}` : 'Mesa'
  }

  // Mesas
  for (const s of Object.values(state.sessions)) {
    if (s.closedAt) continue
    const orders = sessionOrders(state, s.id).filter((o) => o.status !== 'borrador')
    const name = tableName(s.tableId)
    const sinceOpen = minutesSince(s.openedAt, now)

    if (s.waiterCalledAt) {
      const m = minutesSince(s.waiterCalledAt, now)
      keep({
        id: `d:llamada:${s.id}`,
        kind: 'llamada_camarero',
        priority: m >= t.llamadaCamareroMin ? 'critica' : 'alta',
        title: `${name} llama al camarero`,
        message: m < 1 ? 'Ahora mismo' : `Esperando ${Math.floor(m)} min`,
        targets: ['sala', 'maitre'],
        tableId: s.tableId,
        sessionId: s.id,
      })
    }

    if (s.status === 'sentados' && !orders.length && sinceOpen >= t.sentadosSinPedidoMin) {
      keep({
        id: `d:sinpedido:${s.id}`,
        kind: 'mesa_sin_pedido',
        priority: sinceOpen >= t.sentadosSinPedidoMin * 2 ? 'critica' : 'alta',
        title: `${name} sin comanda`,
        message: `Sentados hace ${Math.floor(sinceOpen)} min y aún no han pedido`,
        targets: ['sala', 'maitre'],
        tableId: s.tableId,
        sessionId: s.id,
      })
    }

    if (s.status === 'cuenta' && s.billRequestedAt) {
      const m = minutesSince(s.billRequestedAt, now)
      keep({
        id: `d:cuenta:${s.id}`,
        kind: m >= t.cuentaEsperandoMin ? 'cuenta_esperando' : 'cuenta_pedida',
        priority: m >= t.cuentaEsperandoMin ? 'critica' : 'alta',
        title: `${name} pide la cuenta`,
        message: m < 1 ? 'Acaban de pedirla' : `Esperando la cuenta ${Math.floor(m)} min`,
        targets: ['sala', 'maitre'],
        tableId: s.tableId,
        sessionId: s.id,
      })
    }

    // Postres: todos los principales servidos hace X min y sin postre pedido
    const items = orders.flatMap((o) => o.items).filter((i) => i.status !== 'cancelado')
    const mains = items.filter((i) => i.course === 'principal' || i.course === 'entrante')
    const desserts = items.filter((i) => i.course === 'postre')
    if (s.status === 'comiendo' && mains.length && mains.every((i) => i.status === 'servido') && !desserts.length) {
      const lastServed = Math.max(...mains.map((i) => i.servedAt ?? 0))
      const m = minutesSince(lastServed, now)
      if (m >= t.ofrecerPostresMin) {
        keep({
          id: `d:postres:${s.id}`,
          kind: 'ofrecer_postres',
          priority: m >= t.ofrecerPostresMin * 2 ? 'alta' : 'media',
          title: `${name}: ofrecer postres y cafés`,
          message: `Terminaron los principales hace ${Math.floor(m)} min`,
          targets: ['sala'],
          tableId: s.tableId,
          sessionId: s.id,
        })
      }
    }
    if (s.status === 'postres') {
      const dessertsServed = desserts.length && desserts.every((i) => i.status === 'servido')
      const ref = dessertsServed ? Math.max(...desserts.map((i) => i.servedAt ?? 0)) : s.statusChangedAt
      const m = minutesSince(ref, now)
      if (m >= t.llevarCuentaMin) {
        keep({
          id: `d:llevarcuenta:${s.id}`,
          kind: 'llevar_cuenta',
          priority: 'media',
          title: `${name}: acercarse con la cuenta`,
          message: `Postres hace ${Math.floor(m)} min`,
          targets: ['sala'],
          tableId: s.tableId,
          sessionId: s.id,
        })
      }
    }
    if (sinceOpen >= t.mesaLargaMin && s.status !== 'pagado') {
      keep({
        id: `d:larga:${s.id}`,
        kind: 'mesa_larga',
        priority: 'baja',
        title: `${name} lleva ${Math.floor(sinceOpen)} min`,
        message: 'Supera la duración recomendada de mesa',
        targets: ['maitre'],
        tableId: s.tableId,
        sessionId: s.id,
      })
    }
  }

  // Comandas y platos
  const backlog: Record<ID, number> = {}
  for (const o of Object.values(state.orders)) {
    if (o.status === 'cancelada' || o.status === 'borrador' || o.status === 'servida') continue
    const name = o.type === 'mesa' ? tableName(o.tableId) : o.type === 'domicilio' ? `Domicilio #${o.number}` : o.type === 'llevar' ? `Recogida #${o.number}` : `Barra #${o.number}`
    for (const it of o.items) {
      if (it.status === 'cancelado' || it.status === 'servido') continue
      if (it.status === 'pendiente' || it.status === 'cocinando') backlog[it.stationId] = (backlog[it.stationId] ?? 0) + it.qty
      if (it.status === 'pendiente' || it.status === 'cocinando') {
        const waited = minutesSince(o.sentAt, now)
        const limit = it.prepMin * t.retrasoFactor
        if (waited >= limit) {
          const isDrink = it.course === 'bebida'
          const targets: AlertTarget[] = isDrink ? ['barra', 'sala', 'maitre'] : ['cocina', 'sala', 'maitre']
          keep({
            id: `d:retraso:${it.id}`,
            kind: isDrink ? 'bebidas_pendientes' : 'plato_retrasado',
            priority: waited >= limit * 1.5 ? 'critica' : 'alta',
            title: `${name}: ${it.qty}× ${it.name} con retraso`,
            message: `${Math.floor(waited)} min desde la comanda (objetivo ${it.prepMin} min)`,
            targets,
            tableId: o.tableId,
            sessionId: o.sessionId,
            orderId: o.id,
            itemId: it.id,
            stationId: it.stationId,
          })
        }
      }
    }
    // Comanda completa lista en pase sin recoger
    const food = o.items.filter((i) => i.status !== 'cancelado' && i.course !== 'bebida')
    if (food.length && food.every((i) => i.status === 'listo' || i.status === 'en_pase')) {
      const ready = Math.max(...food.map((i) => i.readyAt ?? 0))
      const m = minutesSince(ready, now)
      keep({
        id: `d:pase:${o.id}`,
        kind: 'comanda_lista_en_pase',
        priority: m >= t.pasePendienteMin ? 'critica' : m >= t.pasePendienteMin / 2 ? 'alta' : 'media',
        title: `${name}: comanda lista en el pase`,
        message: m < 1 ? 'Recoger ahora' : `Lleva ${Math.floor(m)} min esperando en el pase`,
        targets: ['sala', 'pase'],
        tableId: o.tableId,
        sessionId: o.sessionId,
        orderId: o.id,
      })
    }
    if (o.type === 'domicilio' || o.type === 'llevar') {
      const m = minutesSince(o.sentAt, now)
      if (m >= 25) {
        keep({
          id: `d:pedido:${o.id}`,
          kind: 'pedido_domicilio',
          priority: m >= 40 ? 'critica' : 'alta',
          title: `${name} lleva ${Math.floor(m)} min`,
          message: o.customer?.name ? `Cliente: ${o.customer.name}` : 'Pedido para salir',
          targets: ['barra', 'cocina'],
          orderId: o.id,
        })
      }
    }
  }
  for (const st of state.config.stations) {
    const n = backlog[st.id] ?? 0
    if (n >= st.backlogWarn) {
      keep({
        id: `d:saturada:${st.id}`,
        kind: 'partida_saturada',
        priority: n >= st.backlogWarn * 1.5 ? 'alta' : 'media',
        title: `${st.name} saturada`,
        message: `${n} elaboraciones en cola. Pedir apoyo.`,
        targets: st.kind === 'barra' ? ['barra', 'maitre'] : ['cocina', 'maitre'],
        stationId: st.id,
      })
    }
  }

  // Stock
  for (const ing of state.config.ingredients) {
    if (ing.stock <= 0) {
      const affected = state.config.menu.filter((m) => m.recipe.some((r) => r.ingredientId === ing.id)).map((m) => m.name)
      keep({
        id: `d:agotado:${ing.id}`,
        kind: 'stock_agotado',
        priority: 'critica',
        title: `${ing.name} agotado`,
        message: affected.length ? `Retirado de carta: ${affected.slice(0, 3).join(', ')}${affected.length > 3 ? '…' : ''}` : 'Sin stock',
        targets: ['cocina', 'stock', 'maitre'],
        ingredientId: ing.id,
      })
    } else if (ing.stock < ing.minStock) {
      keep({
        id: `d:bajo:${ing.id}`,
        kind: 'stock_bajo',
        priority: ing.stock < ing.minStock / 2 ? 'alta' : 'media',
        title: `${ing.name} por debajo del mínimo`,
        message: `Quedan ${fmtQty(ing.stock, ing.unit)} (mínimo ${fmtQty(ing.minStock, ing.unit)}). Comprar ${fmtQty(ing.parStock - ing.stock, ing.unit)}.`,
        targets: ['cocina', 'stock'],
        ingredientId: ing.id,
      })
    } else {
      const f = consumptionForecast(state, ing.id, now)
      if (f.minutesLeft < 120 && f.used > 0) {
        keep({
          id: `d:previsto:${ing.id}`,
          kind: 'stock_previsto',
          priority: f.minutesLeft < 45 ? 'alta' : 'media',
          title: `${ing.name} se agotará en ~${Math.round(f.minutesLeft)} min`,
          message: `Ritmo actual: ${fmtQty(Math.round(f.perMin * 60), ing.unit)}/h. Preparar reposición.`,
          targets: ['cocina', 'stock'],
          ingredientId: ing.id,
        })
      }
    }
  }

  // Conserva las alertas manuales (no derivadas) y reemplaza las derivadas.
  for (const a of Object.values(state.alerts)) if (!a.derived) next[a.id] = a
  state.alerts = next
}

export function fmtQty(n: number, unit: string): string {
  if (unit === 'g' && Math.abs(n) >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)} kg`
  if (unit === 'ml' && Math.abs(n) >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)} L`
  return `${Math.round(n * 10) / 10} ${unit}`
}

export function fmtMoney(n: number, currency = 'EUR'): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n)
}

export function fmtDuration(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000))
  const s = Math.max(0, Math.floor((ms % 60_000) / 1000))
  if (m >= 60) return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function fmtMinutes(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000))
  if (m >= 60) return `${Math.floor(m / 60)} h ${m % 60} min`
  return `${m} min`
}

export const ALERT_KIND_LABEL: Record<AlertKind, string> = {
  mesa_sin_pedido: 'Mesa sin comanda',
  plato_retrasado: 'Plato con retraso',
  comanda_lista_en_pase: 'Lista en pase',
  llamada_camarero: 'Llamada de mesa',
  cuenta_pedida: 'Cuenta pedida',
  cuenta_esperando: 'Cuenta esperando',
  ofrecer_postres: 'Ofrecer postres',
  llevar_cuenta: 'Llevar la cuenta',
  mesa_larga: 'Mesa larga',
  partida_saturada: 'Partida saturada',
  stock_bajo: 'Stock bajo',
  stock_agotado: 'Stock agotado',
  stock_previsto: 'Stock a punto de agotarse',
  pedido_domicilio: 'Pedido para salir con retraso',
  bebidas_pendientes: 'Bebidas pendientes',
}
