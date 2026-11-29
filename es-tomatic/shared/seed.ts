import type {
  Category,
  Ingredient,
  MenuItem,
  RecipeLine,
  RestaurantConfig,
  State,
  Table,
  Zone,
  Rango,
  Station,
  StaffMember,
} from './types'
import { apply, computeDerivedAlerts } from './engine'

// ─────────────────────────────────────────────────────────────────────────────
// Ingredientes (unidad base: g / ml / ud). Stock, mínimo y nivel objetivo.
// ─────────────────────────────────────────────────────────────────────────────
const ING = (
  id: string,
  name: string,
  unit: Ingredient['unit'],
  stock: number,
  minStock: number,
  parStock: number,
  weeklyPurchase: number,
  stationId?: string,
  supplier?: string,
  costPerUnit?: number,
): Ingredient => ({ id, name, unit, stock, minStock, parStock, weeklyPurchase, stationId, supplier, costPerUnit })

export const ingredients: Ingredient[] = [
  // Pizzería / focaccia
  ING('masa_pizza', 'Masa de pizza', 'g', 18000, 6000, 24000, 40000, 'st_pizza', 'Harinas Moll', 0.0012),
  ING('masa_focaccia', 'Masa de focaccia', 'g', 9000, 3000, 12000, 20000, 'st_focaccia', 'Harinas Moll', 0.0012),
  ING('salsa_tomate', 'Salsa de tomate', 'g', 12000, 4000, 16000, 25000, 'st_pizza', 'Conservas Illa', 0.002),
  ING('mozzarella', 'Mozzarella fior di latte', 'g', 9000, 4000, 14000, 30000, 'st_pizza', 'Latticini Sud', 0.0085),
  ING('burrata', 'Burrata', 'ud', 14, 8, 24, 40, 'st_frios', 'Latticini Sud', 2.1),
  ING('pepperoni', 'Pepperoni', 'g', 2400, 1000, 4000, 6000, 'st_pizza', 'Embutidos Can Pere', 0.012),
  ING('jamon_cocido', 'Jamón cocido', 'g', 1800, 1000, 3000, 5000, 'st_pizza', 'Embutidos Can Pere', 0.009),
  ING('champinones', 'Champiñones', 'g', 1500, 800, 3000, 5000, 'st_pizza', 'Fruites Mercat', 0.004),
  ING('albahaca', 'Albahaca fresca', 'g', 160, 100, 400, 600, 'st_pizza', 'Fruites Mercat', 0.03),
  ING('aceitunas', 'Aceitunas negras', 'g', 900, 500, 2000, 2500, 'st_pizza', 'Conservas Illa', 0.006),
  ING('rucula', 'Rúcula', 'g', 500, 300, 1200, 2000, 'st_frios', 'Fruites Mercat', 0.012),
  ING('parmesano', 'Parmesano', 'g', 700, 400, 1500, 2000, 'st_pizza', 'Latticini Sud', 0.018),
  ING('aceite_oliva', 'Aceite de oliva virgen', 'ml', 6000, 2000, 10000, 10000, 'st_pizza', 'Oli Mallorca', 0.007),
  ING('sobrasada', 'Sobrasada', 'g', 900, 400, 1500, 2000, 'st_pizza', 'Embutidos Can Pere', 0.014),
  ING('miel', 'Miel', 'g', 600, 200, 1000, 1000, 'st_pizza', 'Oli Mallorca', 0.01),
  ING('gorgonzola', 'Gorgonzola', 'g', 450, 300, 1000, 1500, 'st_pizza', 'Latticini Sud', 0.016),
  // Plancha
  ING('carne_vacuno', 'Carne picada de vacuno (hamburguesa 180 g)', 'g', 7200, 3600, 12000, 25000, 'st_plancha', 'Carns Binissalem', 0.011),
  ING('pan_brioche', 'Pan brioche', 'ud', 48, 24, 90, 180, 'st_plancha', 'Forn Sant Joan', 0.45),
  ING('queso_cheddar', 'Queso cheddar', 'g', 1200, 600, 2500, 4000, 'st_plancha', 'Latticini Sud', 0.011),
  ING('bacon', 'Bacon', 'g', 1100, 500, 2000, 3500, 'st_plancha', 'Embutidos Can Pere', 0.012),
  ING('cebolla_caramelizada', 'Cebolla caramelizada', 'g', 900, 400, 1500, 2500, 'st_plancha', 'Elaboración propia', 0.004),
  ING('lechuga', 'Lechuga', 'g', 1500, 600, 3000, 5000, 'st_frios', 'Fruites Mercat', 0.003),
  ING('tomate', 'Tomate', 'g', 2500, 1000, 4000, 8000, 'st_frios', 'Fruites Mercat', 0.003),
  ING('salsa_casa', 'Salsa de la casa', 'g', 1400, 600, 2500, 4000, 'st_plancha', 'Elaboración propia', 0.005),
  ING('pollo', 'Pechuga de pollo', 'g', 3000, 1500, 6000, 10000, 'st_plancha', 'Carns Binissalem', 0.008),
  ING('huevo', 'Huevo', 'ud', 36, 24, 72, 120, 'st_plancha', 'Granja Ca na Bet', 0.22),
  // Freidora
  ING('patatas', 'Patatas (fritas)', 'g', 11000, 5000, 20000, 40000, 'st_freidora', 'Fruites Mercat', 0.0022),
  ING('aceite_freir', 'Aceite de freír', 'ml', 15000, 5000, 20000, 20000, 'st_freidora', 'Oli Mallorca', 0.0025),
  ING('nuggets', 'Nuggets de pollo', 'g', 2400, 1000, 4000, 6000, 'st_freidora', 'Congelats Nord', 0.007),
  ING('calamar', 'Rabas de calamar', 'g', 1800, 1000, 3500, 5000, 'st_freidora', 'Peixateria Port', 0.014),
  ING('mozzarella_sticks', 'Mozzarella sticks', 'ud', 40, 24, 80, 120, 'st_freidora', 'Congelats Nord', 0.35),
  // Fríos
  ING('mix_ensalada', 'Mix de hojas', 'g', 1800, 800, 3000, 5000, 'st_frios', 'Fruites Mercat', 0.006),
  ING('queso_feta', 'Queso feta', 'g', 700, 400, 1500, 2000, 'st_frios', 'Latticini Sud', 0.012),
  ING('pepino', 'Pepino', 'g', 1200, 500, 2000, 3000, 'st_frios', 'Fruites Mercat', 0.002),
  ING('aguacate', 'Aguacate', 'ud', 10, 8, 24, 40, 'st_frios', 'Fruites Mercat', 0.9),
  ING('hummus', 'Hummus', 'g', 800, 400, 1500, 2500, 'st_frios', 'Elaboración propia', 0.006),
  ING('pan_pita', 'Pan de pita', 'ud', 30, 16, 60, 100, 'st_frios', 'Forn Sant Joan', 0.3),
  // Postres
  ING('tiramisu', 'Tiramisú (ración)', 'ud', 12, 6, 24, 40, 'st_frios', 'Elaboración propia', 1.4),
  ING('helado', 'Helado (bola)', 'ud', 40, 20, 80, 120, 'st_frios', 'Gelats Vall', 0.6),
  ING('brownie', 'Brownie', 'ud', 9, 6, 24, 40, 'st_frios', 'Forn Sant Joan', 1.1),
  // Barra
  ING('cerveza_barril', 'Cerveza de barril', 'ml', 40000, 15000, 60000, 100000, 'st_barra', 'Distribuciones Illes', 0.0018),
  ING('refresco_cola', 'Refresco de cola (lata)', 'ud', 60, 36, 120, 200, 'st_barra', 'Distribuciones Illes', 0.55),
  ING('refresco_limon', 'Refresco de limón (lata)', 'ud', 40, 24, 90, 120, 'st_barra', 'Distribuciones Illes', 0.55),
  ING('agua', 'Agua mineral 50 cl', 'ud', 70, 40, 150, 250, 'st_barra', 'Distribuciones Illes', 0.3),
  ING('vino_tinto', 'Vino tinto de la casa', 'ml', 9000, 3000, 15000, 20000, 'st_barra', 'Celler Son Vich', 0.004),
  ING('vino_blanco', 'Vino blanco de la casa', 'ml', 7500, 3000, 15000, 20000, 'st_barra', 'Celler Son Vich', 0.004),
  ING('limon', 'Limón', 'ud', 20, 10, 40, 60, 'st_barra', 'Fruites Mercat', 0.25),
  ING('cafe', 'Café en grano', 'g', 1600, 500, 3000, 4000, 'st_barra', 'Cafès Bon Dia', 0.02),
  ING('leche', 'Leche', 'ml', 5000, 2000, 10000, 15000, 'st_barra', 'Distribuciones Illes', 0.001),
  ING('ginebra', 'Ginebra', 'ml', 2800, 1000, 4000, 5000, 'st_barra', 'Distribuciones Illes', 0.02),
  ING('tonica', 'Tónica', 'ud', 30, 18, 60, 80, 'st_barra', 'Distribuciones Illes', 0.6),
]

// ─────────────────────────────────────────────────────────────────────────────
// Partidas y categorías
// ─────────────────────────────────────────────────────────────────────────────
export const stations: Station[] = [
  { id: 'st_frios', name: 'Fríos y ensaladas', kind: 'frios', color: '#4ade80', sortOrder: 1, backlogWarn: 8 },
  { id: 'st_freidora', name: 'Freidoras', kind: 'freidora', color: '#fbbf24', sortOrder: 2, backlogWarn: 10 },
  { id: 'st_plancha', name: 'Plancha y hamburguesas', kind: 'plancha', color: '#f97316', sortOrder: 3, backlogWarn: 8 },
  { id: 'st_pizza', name: 'Pizzería', kind: 'pizza', color: '#ef4444', sortOrder: 4, backlogWarn: 8 },
  { id: 'st_focaccia', name: 'Focaccias', kind: 'focaccia', color: '#a78bfa', sortOrder: 5, backlogWarn: 6 },
  { id: 'st_barra', name: 'Barra', kind: 'barra', color: '#38bdf8', sortOrder: 6, backlogWarn: 12 },
]

export const categories: Category[] = [
  { id: 'cat_entrantes', name: 'Para picar', stationId: 'st_freidora', course: 'entrante', sortOrder: 1, emoji: '🍟' },
  { id: 'cat_ensaladas', name: 'Ensaladas y fríos', stationId: 'st_frios', course: 'entrante', sortOrder: 2, emoji: '🥗' },
  { id: 'cat_pizzas', name: 'Pizzas', stationId: 'st_pizza', course: 'principal', sortOrder: 3, emoji: '🍕' },
  { id: 'cat_burgers', name: 'Hamburguesas', stationId: 'st_plancha', course: 'principal', sortOrder: 4, emoji: '🍔' },
  { id: 'cat_focaccias', name: 'Focaccias', stationId: 'st_focaccia', course: 'principal', sortOrder: 5, emoji: '🫓' },
  { id: 'cat_postres', name: 'Postres', stationId: 'st_frios', course: 'postre', sortOrder: 6, emoji: '🍨' },
  { id: 'cat_bebidas', name: 'Bebidas', stationId: 'st_barra', course: 'bebida', sortOrder: 7, emoji: '🥤' },
  { id: 'cat_cafes', name: 'Cafés y copas', stationId: 'st_barra', course: 'bebida', sortOrder: 8, emoji: '☕' },
]

const R = (ingredientId: string, qty: number): RecipeLine => ({ ingredientId, qty })
const M = (
  id: string,
  name: string,
  categoryId: string,
  price: number,
  prepMin: number,
  recipe: RecipeLine[],
  description?: string,
  extra?: Partial<MenuItem>,
): MenuItem => ({ id, name, categoryId, price, prepMin, recipe, description, available: true, ...extra })

const PIZZA_BASE = [R('masa_pizza', 260), R('salsa_tomate', 90), R('mozzarella', 120), R('aceite_oliva', 10)]

export const menu: MenuItem[] = [
  // Para picar
  M('mi_patatas', 'Patatas fritas', 'cat_entrantes', 4.5, 7, [R('patatas', 250), R('aceite_freir', 15)], 'Ración generosa, sal en escamas', { popular: true }),
  M('mi_patatas_bravas', 'Patatas bravas Tomatic', 'cat_entrantes', 6.5, 8, [R('patatas', 280), R('aceite_freir', 15), R('salsa_casa', 60)], 'Con nuestra salsa picante de la casa'),
  M('mi_nuggets', 'Nuggets de pollo', 'cat_entrantes', 7, 8, [R('nuggets', 180), R('aceite_freir', 15), R('salsa_casa', 40)], '8 unidades con salsa'),
  M('mi_rabas', 'Rabas de calamar', 'cat_entrantes', 9.5, 9, [R('calamar', 200), R('aceite_freir', 20), R('limon', 0.5)], 'Con alioli de limón'),
  M('mi_sticks', 'Mozzarella sticks', 'cat_entrantes', 7.5, 7, [R('mozzarella_sticks', 6), R('aceite_freir', 15), R('salsa_tomate', 50)], '6 unidades con salsa de tomate'),
  // Ensaladas y fríos
  M('mi_ens_burrata', 'Burrata con tomate y rúcula', 'cat_ensaladas', 11.5, 6, [R('burrata', 1), R('tomate', 150), R('rucula', 40), R('aceite_oliva', 15), R('albahaca', 3)], 'Burrata fresca, tomate de temporada'),
  M('mi_ens_griega', 'Ensalada griega', 'cat_ensaladas', 9.5, 6, [R('mix_ensalada', 120), R('queso_feta', 70), R('pepino', 80), R('tomate', 100), R('aceitunas', 30), R('aceite_oliva', 15)]),
  M('mi_ens_pollo', 'Ensalada de pollo crujiente', 'cat_ensaladas', 11, 9, [R('mix_ensalada', 120), R('pollo', 150), R('tomate', 80), R('parmesano', 20), R('salsa_casa', 40)]),
  M('mi_hummus', 'Hummus con pita', 'cat_ensaladas', 7.5, 5, [R('hummus', 150), R('pan_pita', 2), R('aceite_oliva', 10)]),
  M('mi_aguacate', 'Tosta de aguacate', 'cat_ensaladas', 8.5, 6, [R('aguacate', 1), R('pan_pita', 1), R('tomate', 60), R('huevo', 1)]),
  // Pizzas
  M('mi_margherita', 'Margherita', 'cat_pizzas', 10.5, 12, [...PIZZA_BASE, R('albahaca', 4)], 'Tomate, fior di latte, albahaca', { popular: true }),
  M('mi_pepperoni', 'Pepperoni', 'cat_pizzas', 12.5, 12, [...PIZZA_BASE, R('pepperoni', 60)], 'Tomate, fior di latte, pepperoni', { popular: true }),
  M('mi_prosciutto', 'Prosciutto e funghi', 'cat_pizzas', 13, 13, [...PIZZA_BASE, R('jamon_cocido', 60), R('champinones', 70)]),
  M('mi_tomatic', 'Es Tomatic', 'cat_pizzas', 14, 13, [...PIZZA_BASE, R('sobrasada', 70), R('miel', 20), R('rucula', 20)], 'Sobrasada mallorquina, miel y rúcula', { popular: true }),
  M('mi_quattro', 'Quattro formaggi', 'cat_pizzas', 13.5, 13, [R('masa_pizza', 260), R('mozzarella', 120), R('gorgonzola', 50), R('parmesano', 30), R('aceite_oliva', 10)], 'Sin tomate: mozzarella, gorgonzola, parmesano'),
  M('mi_burrata_pizza', 'Burrata e rucola', 'cat_pizzas', 15, 13, [...PIZZA_BASE, R('burrata', 1), R('rucula', 30), R('parmesano', 15)]),
  // Hamburguesas
  const_burger('mi_classic', 'Classic', 12.5, 11, [], 'Carne 180 g, cheddar, lechuga, tomate, salsa de la casa', true),
  const_burger('mi_bacon', 'Bacon & Cheese', 13.5, 12, [R('bacon', 40), R('queso_cheddar', 20)], 'Doble cheddar, bacon crujiente'),
  const_burger('mi_caramel', 'Cebolla caramelizada', 13.5, 12, [R('cebolla_caramelizada', 60)], 'Con cebolla caramelizada y cheddar'),
  M('mi_chicken_burger', 'Crispy chicken', 'cat_burgers', 12.5, 11, [R('pollo', 180), R('pan_brioche', 1), R('lechuga', 30), R('tomate', 40), R('salsa_casa', 30), R('aceite_freir', 20)], 'Pollo crujiente, lechuga, salsa de la casa'),
  M('mi_tomatic_burger', 'Tomatic burger', 'cat_burgers', 14.5, 12, [R('carne_vacuno', 180), R('pan_brioche', 1), R('sobrasada', 40), R('queso_cheddar', 20), R('huevo', 1), R('salsa_casa', 20)], 'Carne, sobrasada, huevo y cheddar'),
  // Focaccias
  M('mi_foc_class', 'Focaccia clásica', 'cat_focaccias', 8.5, 9, [R('masa_focaccia', 220), R('aceite_oliva', 20), R('tomate', 60), R('albahaca', 2)], 'Aceite, sal, tomate y albahaca'),
  M('mi_foc_prosc', 'Focaccia prosciutto', 'cat_focaccias', 11.5, 10, [R('masa_focaccia', 220), R('aceite_oliva', 15), R('jamon_cocido', 60), R('mozzarella', 60), R('rucula', 20)]),
  M('mi_foc_burrata', 'Focaccia burrata', 'cat_focaccias', 12.5, 10, [R('masa_focaccia', 220), R('aceite_oliva', 15), R('burrata', 1), R('tomate', 80), R('albahaca', 3)]),
  M('mi_foc_sobra', 'Focaccia sobrasada y miel', 'cat_focaccias', 11, 10, [R('masa_focaccia', 220), R('aceite_oliva', 15), R('sobrasada', 60), R('miel', 15), R('mozzarella', 50)]),
  // Postres
  M('mi_tiramisu', 'Tiramisú', 'cat_postres', 6, 3, [R('tiramisu', 1)], 'Receta de la nonna', { popular: true }),
  M('mi_brownie', 'Brownie con helado', 'cat_postres', 6.5, 4, [R('brownie', 1), R('helado', 1)]),
  M('mi_helado', 'Helado (2 bolas)', 'cat_postres', 4.5, 3, [R('helado', 2)]),
  // Bebidas
  M('mi_cana', 'Caña', 'cat_bebidas', 2.8, 2, [R('cerveza_barril', 250)], undefined, { popular: true }),
  M('mi_jarra', 'Jarra de cerveza', 'cat_bebidas', 5.5, 3, [R('cerveza_barril', 500)]),
  M('mi_cola', 'Refresco de cola', 'cat_bebidas', 2.8, 1, [R('refresco_cola', 1), R('limon', 0.1)]),
  M('mi_limon', 'Refresco de limón', 'cat_bebidas', 2.8, 1, [R('refresco_limon', 1)]),
  M('mi_agua', 'Agua mineral', 'cat_bebidas', 2.2, 1, [R('agua', 1)]),
  M('mi_tinto', 'Copa de vino tinto', 'cat_bebidas', 3.5, 2, [R('vino_tinto', 150)]),
  M('mi_blanco', 'Copa de vino blanco', 'cat_bebidas', 3.5, 2, [R('vino_blanco', 150)]),
  M('mi_botella_tinto', 'Botella vino tinto', 'cat_bebidas', 16, 2, [R('vino_tinto', 750)]),
  M('mi_cafe', 'Café', 'cat_cafes', 1.8, 3, [R('cafe', 8)]),
  M('mi_cortado', 'Café con leche', 'cat_cafes', 2.2, 3, [R('cafe', 8), R('leche', 120)]),
  M('mi_gintonic', 'Gin tonic', 'cat_cafes', 9, 4, [R('ginebra', 50), R('tonica', 1), R('limon', 0.25)]),
]

function const_burger(id: string, name: string, price: number, prepMin: number, extra: RecipeLine[], description: string, popular = false): MenuItem {
  return M(
    id,
    name,
    'cat_burgers',
    price,
    prepMin,
    [R('carne_vacuno', 180), R('pan_brioche', 1), R('queso_cheddar', 20), R('lechuga', 30), R('tomate', 40), R('salsa_casa', 30), ...extra],
    description,
    { popular },
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Sala: zonas, mesas y rangos de Es Tomatic
// ─────────────────────────────────────────────────────────────────────────────
export const zones: Zone[] = [
  { id: 'z_terraza', name: 'Terraza', kind: 'terraza', width: 16, depth: 9, x: 0, z: 0, color: '#1f6f5c' },
  { id: 'z_salon', name: 'Salón interior', kind: 'salon', width: 12, depth: 8, x: 0, z: 10.5, color: '#6b3a2e' },
  { id: 'z_barra', name: 'Barra y pedidos', kind: 'barra', width: 5, depth: 8, x: 13, z: 10.5, color: '#2b3a55' },
]

export const rangos: Rango[] = [
  { id: 'r_t1', name: 'Terraza · Rango 1', zoneId: 'z_terraza', color: '#34d399', staff: { comida: 'Camarero comida R1', bebida: 'Camarero bebida R1', comandas: 'Responsable comandas terraza' } },
  { id: 'r_t2', name: 'Terraza · Rango 2', zoneId: 'z_terraza', color: '#22d3ee', staff: { comida: 'Camarero comida R2', bebida: 'Camarero bebida R2', comandas: 'Responsable comandas terraza' } },
  { id: 'r_salon', name: 'Salón', zoneId: 'z_salon', color: '#fb923c', staff: { comandas: 'Responsable comandas y comida', comida: 'Responsable comandas y comida', bebida: 'Responsable bebidas y apoyo' } },
]

function makeTables(): Table[] {
  const tables: Table[] = []
  let n = 1
  // Terraza: 16 mesas en 2 rangos de 8 (dos filas de 4 por rango)
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 8; i++) {
      const col = i % 4
      const row = Math.floor(i / 4)
      tables.push({
        id: `t${n}`,
        number: n,
        zoneId: 'z_terraza',
        rangoId: r === 0 ? 'r_t1' : 'r_t2',
        x: 1.6 + col * 1.9 + r * 8,
        z: 1.8 + row * 3.6,
        w: 1,
        d: 1,
        rotation: 0,
        shape: i % 3 === 2 ? 'round' : 'square',
        seats: i % 3 === 2 ? 2 : 4,
      })
      n++
    }
  }
  // Salón: 12 mesas (3 filas de 4)
  for (let i = 0; i < 12; i++) {
    const col = i % 4
    const row = Math.floor(i / 4)
    const big = row === 1 && (col === 1 || col === 2)
    tables.push({
      id: `t${n}`,
      number: n,
      zoneId: 'z_salon',
      rangoId: 'r_salon',
      x: 1.6 + col * 2.9,
      z: 1.5 + row * 2.6,
      w: big ? 1.8 : 1,
      d: 1,
      rotation: 0,
      shape: big ? 'rect' : 'square',
      seats: big ? 6 : 4,
    })
    n++
  }
  // Barra: 2 mesas altas
  for (let i = 0; i < 2; i++) {
    tables.push({ id: `t${n}`, number: n, label: `Barra ${i + 1}`, zoneId: 'z_barra', x: 1.2 + i * 2.5, z: 6, w: 0.8, d: 0.8, rotation: 0, shape: 'round', seats: 2 })
    n++
  }
  return tables
}

export const staff: StaffMember[] = [
  { id: 'p1', name: 'Maître / jefe de sala', role: 'maitre', area: 'Sala' },
  { id: 'p2', name: 'Responsable comandas terraza', role: 'comandas', area: 'Terraza' },
  { id: 'p3', name: 'Rango 1 · comida', role: 'comida', area: 'Terraza' },
  { id: 'p4', name: 'Rango 1 · bebida', role: 'bebida', area: 'Terraza' },
  { id: 'p5', name: 'Rango 2 · comida', role: 'comida', area: 'Terraza' },
  { id: 'p6', name: 'Rango 2 · bebida', role: 'bebida', area: 'Terraza' },
  { id: 'p7', name: 'Comandas y comida', role: 'comandas', area: 'Salón' },
  { id: 'p8', name: 'Bebidas y apoyo', role: 'bebida', area: 'Salón' },
  { id: 'p9', name: 'Teléfono, domicilio y recogida', role: 'telefono', area: 'Barra' },
  { id: 'p10', name: 'Bebidas de barra', role: 'barra', area: 'Barra' },
  { id: 'p11', name: 'Jefe de cocina · plancha', role: 'jefe_cocina', area: 'Cocina' },
  { id: 'p12', name: 'Fríos, ensaladas y freidoras', role: 'partida', area: 'Cocina' },
  { id: 'p13', name: 'Pizzería', role: 'partida', area: 'Cocina' },
  { id: 'p14', name: 'Focaccias', role: 'partida', area: 'Cocina' },
  { id: 'p15', name: 'Estirado y apoyo general', role: 'apoyo', area: 'Cocina' },
  { id: 'p16', name: 'Pase', role: 'pase', area: 'Cocina' },
]

export function defaultConfig(): RestaurantConfig {
  return {
    id: 'es_tomatic',
    name: 'Es Tomatic',
    slug: 'es-tomatic',
    tagline: 'Street food · pizzas, burgers y focaccias',
    currency: 'EUR',
    zones: structuredClone(zones),
    tables: makeTables(),
    rangos: structuredClone(rangos),
    stations: structuredClone(stations),
    categories: structuredClone(categories),
    menu: structuredClone(menu),
    ingredients: structuredClone(ingredients),
    thresholds: {
      sentadosSinPedidoMin: 8,
      retrasoFactor: 1.4,
      pasePendienteMin: 3,
      ofrecerPostresMin: 10,
      llevarCuentaMin: 12,
      cuentaEsperandoMin: 5,
      mesaLargaMin: 110,
      llamadaCamareroMin: 3,
    },
    clienteEnviaDirecto: true,
    staff: structuredClone(staff),
  }
}

export function initialState(now = Date.now()): State {
  const state: State = {
    version: 1,
    config: defaultConfig(),
    sessions: {},
    orders: {},
    alerts: {},
    stockMovements: [],
    orderCounter: 0,
    updatedAt: now,
  }
  computeDerivedAlerts(state, now)
  return state
}

// ─────────────────────────────────────────────────────────────────────────────
// Servicio de demostración: una noche de viernes a media faena.
// ─────────────────────────────────────────────────────────────────────────────
export function seedDemoService(state: State, now = Date.now()) {
  const min = (m: number) => now - m * 60_000
  apply(state, { type: 'sistema/reset_servicio', at: min(120) })

  const open = (tableId: string, guests: number, minsAgo: number) => {
    apply(state, { type: 'mesa/abrir', tableId, guests, at: min(minsAgo) })
    return Object.values(state.sessions).find((s) => s.tableId === tableId)!
  }
  const order = (sessionId: string, minsAgo: number, items: { menuItemId: string; qty: number; notes?: string }[], source: 'camarero' | 'cliente' = 'camarero') => {
    apply(state, { type: 'comanda/crear', orderType: 'mesa', source, sessionId, items, at: min(minsAgo) })
    const os = Object.values(state.orders).filter((o) => o.sessionId === sessionId)
    return os[os.length - 1]
  }
  const setItem = (orderId: string, idx: number, status: 'cocinando' | 'listo' | 'en_pase' | 'servido', minsAgo: number) => {
    const o = state.orders[orderId]
    const it = o.items[idx]
    if (!it) return
    apply(state, { type: 'item/estado', orderId, itemId: it.id, status, at: min(minsAgo) })
  }

  // Mesa 1: recién sentados, sin pedido desde hace 11 min → alerta
  open('t1', 4, 11)

  // Mesa 2: pedido completo servido hace 14 min → ofrecer postres
  const s2 = open('t2', 2, 55)
  const o2 = order(s2.id, 50, [{ menuItemId: 'mi_cana', qty: 2 }, { menuItemId: 'mi_patatas', qty: 1 }, { menuItemId: 'mi_margherita', qty: 1 }, { menuItemId: 'mi_classic', qty: 1 }])
  o2.items.forEach((_, i) => setItem(o2.id, i, 'servido', 14 + (i === 0 ? 30 : 0)))

  // Mesa 4: pedido en cocina con una pizza retrasada
  const s4 = open('t4', 4, 40)
  const o4 = order(s4.id, 24, [{ menuItemId: 'mi_jarra', qty: 2 }, { menuItemId: 'mi_agua', qty: 1 }, { menuItemId: 'mi_rabas', qty: 1 }, { menuItemId: 'mi_tomatic', qty: 2 }, { menuItemId: 'mi_bacon', qty: 1, notes: 'sin cebolla' }])
  setItem(o4.id, 0, 'servido', 20)
  setItem(o4.id, 1, 'servido', 20)
  setItem(o4.id, 2, 'servido', 12)
  setItem(o4.id, 3, 'cocinando', 15)
  setItem(o4.id, 4, 'listo', 5)

  // Mesa 6: comanda lista en el pase sin recoger
  const s6 = open('t6', 3, 35)
  const o6 = order(s6.id, 22, [{ menuItemId: 'mi_cola', qty: 3 }, { menuItemId: 'mi_pepperoni', qty: 1 }, { menuItemId: 'mi_foc_prosc', qty: 1 }, { menuItemId: 'mi_patatas_bravas', qty: 1 }])
  setItem(o6.id, 0, 'servido', 19)
  setItem(o6.id, 1, 'listo', 5)
  setItem(o6.id, 2, 'listo', 4)
  setItem(o6.id, 3, 'listo', 4)

  // Mesa 9: ha pedido desde el móvil (cliente) y llama al camarero
  const s9 = open('t9', 2, 18)
  order(s9.id, 6, [{ menuItemId: 'mi_tinto', qty: 2 }, { menuItemId: 'mi_ens_burrata', qty: 1 }, { menuItemId: 'mi_quattro', qty: 1 }], 'cliente')
  apply(state, { type: 'mesa/llamar_camarero', sessionId: s9.id, at: min(2) })

  // Mesa 11: en postres
  const s11 = open('t11', 4, 85)
  const o11 = order(s11.id, 80, [{ menuItemId: 'mi_cana', qty: 4 }, { menuItemId: 'mi_nuggets', qty: 1 }, { menuItemId: 'mi_prosciutto', qty: 2 }, { menuItemId: 'mi_chicken_burger', qty: 2 }])
  o11.items.forEach((_, i) => setItem(o11.id, i, 'servido', 50))
  const o11b = order(s11.id, 16, [{ menuItemId: 'mi_tiramisu', qty: 2 }, { menuItemId: 'mi_brownie', qty: 1 }, { menuItemId: 'mi_cafe', qty: 3 }])
  o11b.items.forEach((_, i) => setItem(o11b.id, i, 'servido', 13))

  // Mesa 14: pide la cuenta hace 7 min → crítica
  const s14 = open('t14', 2, 95)
  const o14 = order(s14.id, 90, [{ menuItemId: 'mi_blanco', qty: 2 }, { menuItemId: 'mi_ens_griega', qty: 1 }, { menuItemId: 'mi_burrata_pizza', qty: 1 }])
  o14.items.forEach((_, i) => setItem(o14.id, i, 'servido', 60))
  apply(state, { type: 'mesa/pedir_cuenta', sessionId: s14.id, at: min(7) })

  // Salón: mesa 18 comiendo, mesa 21 (grande) comanda recién enviada, mesa 24 sentados
  const s18 = open('t18', 4, 45)
  const o18 = order(s18.id, 40, [{ menuItemId: 'mi_jarra', qty: 2 }, { menuItemId: 'mi_cola', qty: 2 }, { menuItemId: 'mi_sticks', qty: 1 }, { menuItemId: 'mi_caramel', qty: 2 }, { menuItemId: 'mi_foc_burrata', qty: 1 }])
  o18.items.forEach((_, i) => setItem(o18.id, i, 'servido', 22))

  const s21 = open('t22', 6, 20)
  const o21 = order(s21.id, 3, [{ menuItemId: 'mi_botella_tinto', qty: 1 }, { menuItemId: 'mi_agua', qty: 2 }, { menuItemId: 'mi_hummus', qty: 1 }, { menuItemId: 'mi_rabas', qty: 1 }, { menuItemId: 'mi_tomatic', qty: 2 }, { menuItemId: 'mi_margherita', qty: 1 }, { menuItemId: 'mi_tomatic_burger', qty: 2 }, { menuItemId: 'mi_foc_sobra', qty: 1 }])
  setItem(o21.id, 0, 'servido', 1)
  setItem(o21.id, 1, 'servido', 1)

  open('t26', 3, 3)

  // Pedidos para llevar y domicilio
  apply(state, { type: 'comanda/crear', orderType: 'domicilio', source: 'telefono', items: [{ menuItemId: 'mi_pepperoni', qty: 2 }, { menuItemId: 'mi_patatas', qty: 1 }, { menuItemId: 'mi_cola', qty: 2 }], customer: { name: 'Marta G.', phone: '6xx xxx 123', address: 'C/ Sol 14, 2º' }, at: min(28) })
  apply(state, { type: 'comanda/crear', orderType: 'llevar', source: 'telefono', items: [{ menuItemId: 'mi_classic', qty: 2 }, { menuItemId: 'mi_nuggets', qty: 1 }], customer: { name: 'Toni', phone: '6xx xxx 987', pickupAt: now + 15 * 60_000 }, at: min(6) })

  // Stock: dejamos la burrata y la albahaca justas y el brownie bajo para ver alertas
  const burrata = state.config.ingredients.find((i) => i.id === 'burrata')!
  apply(state, { type: 'stock/ajuste', ingredientId: 'burrata', stock: Math.min(burrata.stock, 5), note: 'Recuento de servicio', at: min(1) })
  apply(state, { type: 'stock/ajuste', ingredientId: 'albahaca', stock: 60, note: 'Recuento de servicio', at: min(1) })
  apply(state, { type: 'stock/ajuste', ingredientId: 'brownie', stock: 3, note: 'Recuento de servicio', at: min(1) })
  apply(state, { type: 'stock/ajuste', ingredientId: 'aguacate', stock: 0, note: 'Agotado en servicio', at: min(1) })

  computeDerivedAlerts(state, now)
  state.updatedAt = now
  state.version += 1
  return state
}
