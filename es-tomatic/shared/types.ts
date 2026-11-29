// ─────────────────────────────────────────────────────────────────────────────
// Modelo de dominio compartido entre servidor y cliente.
// Todo el estado del restaurante vive en un único objeto `State` que el
// servidor mantiene en memoria, persiste a disco y emite por WebSocket.
// ─────────────────────────────────────────────────────────────────────────────

export type ID = string

export type ZoneKind = 'terraza' | 'salon' | 'barra' | 'custom'
export interface Zone {
  id: ID
  name: string
  kind: ZoneKind
  /** Dimensiones del plano en unidades de rejilla (1 unidad ≈ 1 m). */
  width: number
  depth: number
  /** Posición del origen de la zona en el plano global. */
  x: number
  z: number
  color: string
}

export type TableShape = 'square' | 'round' | 'rect'
export interface Table {
  id: ID
  number: number
  label?: string
  zoneId: ID
  rangoId?: ID
  x: number
  z: number
  w: number
  d: number
  rotation: number
  shape: TableShape
  seats: number
}

export interface Rango {
  id: ID
  name: string
  zoneId: ID
  color: string
  /** Puesto de trabajo: quién lleva comida y quién bebida. */
  staff: { comida?: string; bebida?: string; comandas?: string }
}

export type StationKind =
  | 'frios'
  | 'freidora'
  | 'plancha'
  | 'pizza'
  | 'focaccia'
  | 'postres'
  | 'barra'
export interface Station {
  id: ID
  name: string
  kind: StationKind
  color: string
  sortOrder: number
  /** Número de ítems en cola a partir del cual la partida se considera saturada. */
  backlogWarn: number
}

export type Course = 'bebida' | 'entrante' | 'principal' | 'postre'
export interface Category {
  id: ID
  name: string
  stationId: ID
  course: Course
  sortOrder: number
  emoji?: string
}

export interface RecipeLine {
  ingredientId: ID
  /** Cantidad en la unidad base del ingrediente (g, ml, ud). */
  qty: number
}

export interface MenuItem {
  id: ID
  name: string
  categoryId: ID
  description?: string
  price: number
  /** Tiempo objetivo de elaboración en minutos. */
  prepMin: number
  recipe: RecipeLine[]
  tags?: string[]
  /** false cuando el chef la retira de la carta (o se agota el stock). */
  available: boolean
  autoUnavailable?: boolean
  popular?: boolean
}

export type Unit = 'g' | 'ml' | 'ud'
export interface Ingredient {
  id: ID
  name: string
  unit: Unit
  stock: number
  /** Por debajo de este nivel salta aviso de reponer. */
  minStock: number
  /** Nivel objetivo tras una compra. */
  parStock: number
  /** Compra recurrente semanal (orientativa). */
  weeklyPurchase: number
  supplier?: string
  costPerUnit?: number
  stationId?: ID
}

export type StockReason = 'pedido' | 'compra' | 'ajuste' | 'merma' | 'cancelacion'
export interface StockMovement {
  id: ID
  ingredientId: ID
  delta: number
  reason: StockReason
  refId?: ID
  at: number
  note?: string
}

export type SessionStatus =
  | 'sentados'
  | 'pedido'
  | 'comiendo'
  | 'postres'
  | 'cuenta'
  | 'pagado'

export interface TableSession {
  id: ID
  tableId: ID
  /** Código de 4 dígitos que el cliente introduce en su móvil. */
  code: string
  guests: number
  openedAt: number
  status: SessionStatus
  statusChangedAt: number
  lastActivityAt: number
  billRequestedAt?: number
  paidAt?: number
  closedAt?: number
  waiterCalledAt?: number
  dessertOfferedAt?: number
  notes?: string
}

export type OrderType = 'mesa' | 'llevar' | 'domicilio' | 'barra'
export type OrderSource = 'camarero' | 'cliente' | 'telefono' | 'barra'
export type OrderStatus = 'borrador' | 'enviada' | 'en_marcha' | 'lista' | 'servida' | 'cancelada'
export type ItemStatus = 'pendiente' | 'cocinando' | 'listo' | 'en_pase' | 'servido' | 'cancelado'

export interface OrderItem {
  id: ID
  menuItemId: ID
  name: string
  qty: number
  priceEach: number
  stationId: ID
  course: Course
  notes?: string
  status: ItemStatus
  prepMin: number
  startedAt?: number
  readyAt?: number
  servedAt?: number
}

export interface Order {
  id: ID
  number: number
  type: OrderType
  source: OrderSource
  sessionId?: ID
  tableId?: ID
  customer?: { name?: string; phone?: string; address?: string; pickupAt?: number }
  items: OrderItem[]
  status: OrderStatus
  createdAt: number
  sentAt?: number
  readyAt?: number
  servedAt?: number
  notes?: string
  /** El pase marca la comanda como completa y avisa a sala. */
  calledAt?: number
}

export type AlertPriority = 'critica' | 'alta' | 'media' | 'baja'
export type AlertTarget = 'sala' | 'cocina' | 'pase' | 'barra' | 'stock' | 'maitre'
export type AlertKind =
  | 'mesa_sin_pedido'
  | 'plato_retrasado'
  | 'comanda_lista_en_pase'
  | 'llamada_camarero'
  | 'cuenta_pedida'
  | 'cuenta_esperando'
  | 'ofrecer_postres'
  | 'llevar_cuenta'
  | 'mesa_larga'
  | 'partida_saturada'
  | 'stock_bajo'
  | 'stock_agotado'
  | 'stock_previsto'
  | 'pedido_domicilio'
  | 'bebidas_pendientes'

export interface Alert {
  id: ID
  kind: AlertKind
  priority: AlertPriority
  title: string
  message: string
  targets: AlertTarget[]
  tableId?: ID
  sessionId?: ID
  orderId?: ID
  itemId?: ID
  ingredientId?: ID
  stationId?: ID
  createdAt: number
  /** Las alertas derivadas se recalculan en cada tick; las manuales persisten hasta resolver. */
  derived: boolean
  acknowledgedAt?: number
}

export interface Thresholds {
  /** Min sentados sin comanda enviada. */
  sentadosSinPedidoMin: number
  /** Factor sobre prepMin para considerar un plato retrasado. */
  retrasoFactor: number
  /** Min de comanda lista en pase sin recoger. */
  pasePendienteMin: number
  /** Min tras servir principales para sugerir postres. */
  ofrecerPostresMin: number
  /** Min tras postres para llevar la cuenta. */
  llevarCuentaMin: number
  /** Min con la cuenta pedida sin cobrar. */
  cuentaEsperandoMin: number
  /** Duración máxima recomendada de una mesa. */
  mesaLargaMin: number
  /** Min de llamada de camarero sin atender. */
  llamadaCamareroMin: number
}

export interface RestaurantConfig {
  id: ID
  name: string
  slug: string
  tagline?: string
  currency: string
  zones: Zone[]
  tables: Table[]
  rangos: Rango[]
  stations: Station[]
  categories: Category[]
  menu: MenuItem[]
  ingredients: Ingredient[]
  thresholds: Thresholds
  /** Si es false, los pedidos del cliente quedan en borrador hasta que el camarero los confirme. */
  clienteEnviaDirecto: boolean
  staff: StaffMember[]
}

export type StaffRole =
  | 'maitre'
  | 'comandas'
  | 'comida'
  | 'bebida'
  | 'barra'
  | 'telefono'
  | 'jefe_cocina'
  | 'partida'
  | 'pase'
  | 'apoyo'
export interface StaffMember {
  id: ID
  name: string
  role: StaffRole
  area: string
}

export interface ServiceStats {
  /** Minutos medios desde enviar hasta listo, por partida, en el servicio actual. */
  avgPrepByStation: Record<ID, number>
  ordersToday: number
  revenueToday: number
  coversToday: number
}

export interface State {
  version: number
  config: RestaurantConfig
  sessions: Record<ID, TableSession>
  orders: Record<ID, Order>
  alerts: Record<ID, Alert>
  stockMovements: StockMovement[]
  orderCounter: number
  updatedAt: number
}

// ─────────────────────────────────────────────────────────────────────────────
// Acciones: todo cambio de estado pasa por aquí (servidor y cliente comparten
// el reductor, así la UI puede predecir el resultado y el servidor es la verdad).
// ─────────────────────────────────────────────────────────────────────────────

export interface NewOrderItemInput {
  menuItemId: ID
  qty: number
  notes?: string
}

export type Action =
  // Sala
  | { type: 'mesa/abrir'; tableId: ID; guests: number; at?: number }
  | { type: 'mesa/cerrar'; sessionId: ID; at?: number }
  | { type: 'mesa/estado'; sessionId: ID; status: SessionStatus; at?: number }
  | { type: 'mesa/llamar_camarero'; sessionId: ID; at?: number }
  | { type: 'mesa/atender_llamada'; sessionId: ID; at?: number }
  | { type: 'mesa/pedir_cuenta'; sessionId: ID; at?: number }
  | { type: 'mesa/cobrar'; sessionId: ID; at?: number }
  | { type: 'mesa/mover'; sessionId: ID; toTableId: ID; at?: number }
  // Comandas
  | {
      type: 'comanda/crear'
      orderType: OrderType
      source: OrderSource
      sessionId?: ID
      tableId?: ID
      items: NewOrderItemInput[]
      customer?: Order['customer']
      notes?: string
      send?: boolean
      at?: number
    }
  | { type: 'comanda/anadir'; orderId: ID; items: NewOrderItemInput[]; at?: number }
  | { type: 'comanda/enviar'; orderId: ID; at?: number }
  | { type: 'comanda/cancelar'; orderId: ID; at?: number }
  | { type: 'item/estado'; orderId: ID; itemId: ID; status: ItemStatus; at?: number }
  | { type: 'item/cancelar'; orderId: ID; itemId: ID; at?: number }
  | { type: 'pase/llamar'; orderId: ID; at?: number }
  | { type: 'pase/servida'; orderId: ID; at?: number }
  | { type: 'partida/empezar_todo'; orderId: ID; stationId: ID; at?: number }
  | { type: 'partida/listo_todo'; orderId: ID; stationId: ID; at?: number }
  // Stock
  | { type: 'stock/compra'; ingredientId: ID; qty: number; note?: string; at?: number }
  | { type: 'stock/ajuste'; ingredientId: ID; stock: number; note?: string; at?: number }
  | { type: 'stock/merma'; ingredientId: ID; qty: number; note?: string; at?: number }
  | { type: 'stock/compra_lista'; at?: number }
  | { type: 'ingrediente/guardar'; ingredient: Ingredient }
  | { type: 'ingrediente/eliminar'; ingredientId: ID }
  // Carta
  | { type: 'carta/guardar'; item: MenuItem }
  | { type: 'carta/eliminar'; itemId: ID }
  | { type: 'carta/disponible'; itemId: ID; available: boolean }
  | { type: 'categoria/guardar'; category: Category }
  // Configuración de sala
  | { type: 'config/mesas'; tables: Table[] }
  | { type: 'config/zonas'; zones: Zone[] }
  | { type: 'config/rangos'; rangos: Rango[] }
  | { type: 'config/partidas'; stations: Station[] }
  | { type: 'config/umbrales'; thresholds: Partial<Thresholds> }
  | { type: 'config/general'; patch: Partial<Pick<RestaurantConfig, 'name' | 'tagline' | 'currency' | 'clienteEnviaDirecto'>> }
  | { type: 'config/staff'; staff: StaffMember[] }
  // Alertas
  | { type: 'alerta/reconocer'; alertId: ID; at?: number }
  | { type: 'alerta/descartar'; alertId: ID }
  // Utilidades
  | { type: 'sistema/reset_servicio'; at?: number }
  | { type: 'sistema/demo'; at?: number }
  | { type: 'sistema/tick'; at: number }

export type ServerMessage =
  | { kind: 'state'; state: State }
  | { kind: 'error'; message: string }
  | { kind: 'pong' }

export type ClientMessage = { kind: 'action'; action: Action } | { kind: 'ping' }
