import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, seedDemoService } from './seed.ts'
import { apply, activeSessionForTable, sessionOrders, purchaseList, portionsAvailable, sessionTotal } from './engine.ts'

const T0 = 1_700_000_000_000
const min = (m: number) => T0 + m * 60_000

test('flujo completo: abrir mesa → comanda → cocina → pase → servir → cuenta → cobrar', () => {
  const s = initialState(T0)
  apply(s, { type: 'mesa/abrir', tableId: 't1', guests: 4, at: T0 })
  const ses = activeSessionForTable(s, 't1')!
  assert.ok(ses)
  assert.equal(ses.code.length, 4)
  assert.equal(ses.status, 'sentados')

  const mozzBefore = s.config.ingredients.find((i) => i.id === 'mozzarella')!.stock
  const masaBefore = s.config.ingredients.find((i) => i.id === 'masa_pizza')!.stock
  apply(s, { type: 'comanda/crear', orderType: 'mesa', source: 'camarero', sessionId: ses.id, items: [{ menuItemId: 'mi_margherita', qty: 2 }, { menuItemId: 'mi_cana', qty: 2 }], at: min(1) })
  const [o] = sessionOrders(s, ses.id)
  assert.equal(o.status, 'enviada')
  assert.equal(ses.status, 'pedido')
  // Stock descontado por receta: 2 pizzas × 120 g mozzarella, 2 × 260 g masa
  assert.equal(s.config.ingredients.find((i) => i.id === 'mozzarella')!.stock, mozzBefore - 240)
  assert.equal(s.config.ingredients.find((i) => i.id === 'masa_pizza')!.stock, masaBefore - 520)

  const pizza = o.items.find((i) => i.menuItemId === 'mi_margherita')!
  const cana = o.items.find((i) => i.menuItemId === 'mi_cana')!
  assert.equal(pizza.stationId, 'st_pizza')
  assert.equal(cana.stationId, 'st_barra')

  apply(s, { type: 'item/estado', orderId: o.id, itemId: cana.id, status: 'servido', at: min(3) })
  apply(s, { type: 'partida/empezar_todo', orderId: o.id, stationId: 'st_pizza', at: min(4) })
  assert.equal(pizza.status, 'cocinando')
  assert.equal(o.status, 'en_marcha')
  apply(s, { type: 'partida/listo_todo', orderId: o.id, stationId: 'st_pizza', at: min(14) })
  assert.equal(o.status, 'lista')
  assert.ok(s.alerts[`d:pase:${o.id}`], 'alerta de comanda lista en pase')
  apply(s, { type: 'pase/llamar', orderId: o.id, at: min(15) })
  assert.equal(pizza.status, 'en_pase')
  apply(s, { type: 'pase/servida', orderId: o.id, at: min(16) })
  assert.equal(o.status, 'servida')
  assert.equal(ses.status, 'comiendo')
  assert.equal(s.alerts[`d:pase:${o.id}`], undefined)

  // Pasados 12 min sin postres → sugerencia de postres
  apply(s, { type: 'sistema/tick', at: min(29) })
  assert.ok(s.alerts[`d:postres:${ses.id}`])

  apply(s, { type: 'mesa/pedir_cuenta', sessionId: ses.id, at: min(40) })
  assert.equal(ses.status, 'cuenta')
  assert.equal(s.alerts[`d:cuenta:${ses.id}`].priority, 'alta')
  apply(s, { type: 'sistema/tick', at: min(46) })
  assert.equal(s.alerts[`d:cuenta:${ses.id}`].priority, 'critica')
  assert.equal(sessionTotal(s, ses.id), 2 * 10.5 + 2 * 2.8)
  apply(s, { type: 'mesa/cobrar', sessionId: ses.id, at: min(47) })
  assert.equal(ses.status, 'pagado')
  apply(s, { type: 'mesa/cerrar', sessionId: ses.id, at: min(48) })
  assert.equal(activeSessionForTable(s, 't1'), undefined)
  assert.equal(Object.values(s.alerts).filter((a) => a.sessionId === ses.id).length, 0)
})

test('alertas de retraso, mesa sin pedido y llamada de camarero', () => {
  const s = initialState(T0)
  apply(s, { type: 'mesa/abrir', tableId: 't2', guests: 2, at: T0 })
  const ses = activeSessionForTable(s, 't2')!
  apply(s, { type: 'sistema/tick', at: min(9) })
  assert.equal(s.alerts[`d:sinpedido:${ses.id}`]?.priority, 'alta')
  apply(s, { type: 'comanda/crear', orderType: 'mesa', source: 'cliente', sessionId: ses.id, items: [{ menuItemId: 'mi_classic', qty: 1 }], at: min(10) })
  assert.equal(s.alerts[`d:sinpedido:${ses.id}`], undefined)
  const [o] = sessionOrders(s, ses.id)
  const burger = o.items[0]
  // prepMin 11 × 1.4 = 15.4 min → retraso a partir de ~16 min
  apply(s, { type: 'sistema/tick', at: min(27) })
  assert.ok(s.alerts[`d:retraso:${burger.id}`])
  assert.equal(s.alerts[`d:retraso:${burger.id}`].priority, 'alta')
  apply(s, { type: 'sistema/tick', at: min(36) })
  assert.equal(s.alerts[`d:retraso:${burger.id}`].priority, 'critica')
  apply(s, { type: 'alerta/reconocer', alertId: `d:retraso:${burger.id}`, at: min(36) })
  apply(s, { type: 'sistema/tick', at: min(37) })
  assert.ok(s.alerts[`d:retraso:${burger.id}`].acknowledgedAt, 'reconocimiento se conserva entre ticks')
  apply(s, { type: 'mesa/llamar_camarero', sessionId: ses.id, at: min(37) })
  assert.ok(s.alerts[`d:llamada:${ses.id}`])
  apply(s, { type: 'mesa/atender_llamada', sessionId: ses.id, at: min(38) })
  assert.equal(s.alerts[`d:llamada:${ses.id}`], undefined)
})

test('stock: agotado retira de carta, compra lo repone y cancelación devuelve stock', () => {
  const s = initialState(T0)
  apply(s, { type: 'stock/ajuste', ingredientId: 'burrata', stock: 1, at: T0 })
  apply(s, { type: 'mesa/abrir', tableId: 't3', guests: 2, at: T0 })
  const ses = activeSessionForTable(s, 't3')!
  apply(s, { type: 'comanda/crear', orderType: 'mesa', source: 'camarero', sessionId: ses.id, items: [{ menuItemId: 'mi_ens_burrata', qty: 1 }], at: min(1) })
  const burrata = s.config.ingredients.find((i) => i.id === 'burrata')!
  assert.equal(burrata.stock, 0)
  assert.equal(s.alerts['d:agotado:burrata'].priority, 'critica')
  const pizzaBurrata = s.config.menu.find((m) => m.id === 'mi_burrata_pizza')!
  assert.equal(pizzaBurrata.available, false)
  assert.equal(pizzaBurrata.autoUnavailable, true)
  assert.ok(purchaseList(s).some((l) => l.ingredient.id === 'burrata' && l.reason === 'agotado'))
  // Cancelar el ítem pendiente devuelve la burrata
  const [o] = sessionOrders(s, ses.id)
  apply(s, { type: 'item/cancelar', orderId: o.id, itemId: o.items[0].id, at: min(2) })
  assert.equal(burrata.stock, 1)
  assert.equal(pizzaBurrata.available, true)
  apply(s, { type: 'stock/compra', ingredientId: 'burrata', qty: 20, at: min(3) })
  assert.equal(burrata.stock, 21)
  assert.equal(s.alerts['d:agotado:burrata'], undefined)
  assert.ok(portionsAvailable(s, pizzaBurrata) >= 1)
})

test('servicio demo genera mesas abiertas, comandas y alertas de distintas prioridades', () => {
  const s = seedDemoService(initialState(T0), T0)
  assert.ok(Object.keys(s.sessions).length >= 8)
  assert.ok(Object.keys(s.orders).length >= 10)
  const prios = new Set(Object.values(s.alerts).map((a) => a.priority))
  assert.ok(prios.has('critica') && prios.has('alta') && prios.has('media'))
  assert.ok(Object.values(s.alerts).some((a) => a.kind === 'stock_agotado'))
  assert.ok(Object.values(s.alerts).some((a) => a.kind === 'comanda_lista_en_pase'))
  assert.ok(Object.values(s.alerts).some((a) => a.kind === 'plato_retrasado'))
})
