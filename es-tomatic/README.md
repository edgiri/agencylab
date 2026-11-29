# Es Tomatic · sistema de sala, cocina y stock

Sistema operativo para restaurantes, construido a partir de la estructura organizativa de **Es Tomatic** (street food: pizzas, hamburguesas, focaccias). Una sola fuente de verdad en el servidor y pantallas en tiempo real para cada puesto:

| Ruta | Para quién | Qué hace |
| --- | --- | --- |
| `/` | Público | Web de presentación con la sala 3D en vivo |
| `/sala` | Maître y camareros | Plano 3D/2D con estado y temporizador de cada mesa, avisos por prioridad, comandas, código y QR de mesa, cobro |
| `/cocina` y `/cocina/:partida` | Jefe de cocina y partidas | Pantalla general y vista por partida (fríos, freidoras, plancha, pizzería, focaccias), cola y saturación |
| `/pase` | Pase | Reúne los platos de cada comanda, marca completa y llama al camarero del rango |
| `/barra` | Barra | Bebidas por sacar y pedidos de teléfono, recogida y domicilio |
| `/stock` | Cocina / compras | Inventario, recetas con gramajes (escandallo), lista de compra automática y movimientos |
| `/admin` | Dirección | Plano editable (zonas y mesas arrastrables), rangos, partidas, categorías, umbrales de aviso, equipo |
| `/mesa` y `/mesa/:codigo` | Cliente | Introduce el código de mesa, pide, sigue sus platos, llama al camarero y pide la cuenta |

## Arrancar

```bash
cd es-tomatic
npm install
npm run dev        # servidor en :4000 + Vite en :5173 (abre http://localhost:5173)
```

El servidor arranca con los datos de Es Tomatic (16 mesas de terraza en 2 rangos, 12 de salón, barra, carta con recetas e ingredientes) y carga un **servicio de demostración** con mesas en distintas fases y alertas de todas las prioridades. Para arrancar sin demo: `DEMO=0 npm run dev:server`.

Producción (un solo proceso sirve API, WebSocket y la web compilada):

```bash
npm run build
npm start          # http://localhost:4000  (PORT=... para cambiarlo)
```

Pruebas del motor de dominio: `npm test`. Comprobación de tipos: `npm run typecheck`.

En servicio real cada pantalla se abre en su dispositivo (tablet de sala, pantalla de cocina, pantalla del pase, tablet de barra, móvil del cliente) apuntando al mismo servidor en la red local del restaurante. El estado se guarda en `data/state.json` y sobrevive a reinicios.

## Cómo funciona

```
shared/types.ts    Modelo de dominio (zonas, mesas, rangos, partidas, carta, recetas, ingredientes,
                   sesiones de mesa, comandas, alertas, umbrales, acciones)
shared/engine.ts   Reductor de acciones + motor de alertas derivadas + utilidades (lista de compra,
                   previsión de consumo, raciones posibles…)
shared/seed.ts     Datos de Es Tomatic y generador del servicio de demostración
server/index.ts    Express + WebSocket: aplica acciones, persiste a disco, emite el estado a todos
                   los clientes y recalcula las alertas cada 5 s
src/               Vite + React + Tailwind. Sala 3D con react-three-fiber.
```

Toda modificación es una **acción** (`mesa/abrir`, `comanda/crear`, `item/estado`, `pase/llamar`, `stock/compra`, `config/mesas`…). El servidor la aplica con el reductor compartido y difunde el estado completo; así todas las pantallas ven lo mismo al instante y cualquier cliente puede predecir el resultado.

### Ciclo de una mesa

`sentados → pedido → comiendo → postres → cuenta → pagado → cerrada`. Las transiciones se derivan solas de las comandas (al enviar la primera comanda pasa a *pedido*, al servir los principales a *comiendo*, al servir un postre a *postres*) y el camarero puede forzarlas desde la ficha de mesa.

### Ciclo de una comanda

`borrador → enviada → en marcha → lista → servida`. Cada ítem va a su partida según la categoría. En cocina un toque avanza el plato (`pendiente → cocinando → listo`); el pase marca la comanda completa (`en_pase`) y llama al camarero del rango; sala marca *servido*. Las bebidas no pasan por el pase: las saca barra.

### Avisos por prioridad

Se recalculan en cada acción y cada 5 s con ids deterministas, por lo que un aviso marcado como «visto» sigue visto aunque cambie su mensaje. Se escalan solos (media → alta → crítica) con el tiempo y se dirigen a quien puede resolverlos (`sala`, `cocina`, `pase`, `barra`, `stock`, `maitre`):

- mesa sentada sin comanda · plato o bebida con retraso sobre su tiempo objetivo · comanda completa esperando en el pase
- llamada de mesa · cuenta pedida / esperando · ofrecer postres · llevar la cuenta · mesa larga
- partida saturada · pedido para salir con retraso
- ingrediente agotado (se retira de la carta automáticamente) · bajo mínimo · previsión de agotamiento según el ritmo del servicio

Los umbrales se ajustan en **Ajustes → Avisos**.

### Stock por recetas

1. El chef define el escandallo de cada plato (ingrediente + gramaje) en **Stock → Recetas**.
2. Da de alta el stock actual, el mínimo, el nivel objetivo y la compra semanal en **Stock → Inventario**.
3. Cada comanda enviada descuenta los ingredientes (cancelar un plato pendiente los devuelve). Al llegar a cero el plato se retira de la carta; al reponer vuelve solo.
4. **Stock → Compra** genera la lista por proveedor con lo necesario para volver al nivel objetivo, separando lo urgente de la reposición habitual.

### Adaptar a otro restaurante

Todo se configura desde `/admin` sin tocar código: zonas (tamaño, color), mesas (arrastrar, forma, plazas, rotación, generar cuadrículas), rangos y su personal, partidas, categorías de la carta y a qué partida van, umbrales y equipo. La carta y los ingredientes se gestionan desde `/stock`.

## Límites actuales y siguientes pasos

- **Sin autenticación**: pensado para la red local del restaurante. Antes de exponerlo a internet hay que añadir inicio de sesión por puesto y un canal limitado para el cliente (ahora la app del cliente recibe el estado completo por WebSocket).
- **Persistencia en JSON** en un solo proceso: suficiente para un local; para varios locales o histórico largo, pasar a una base de datos (el reductor compartido no cambia).
- **Sin cobro integrado**: «Cobrar» registra el pago; la integración con TPV/datáfono e impresión de tickets queda pendiente.
- **Sin histórico/analítica**: las comandas servidas se conservan en memoria del servicio; un siguiente paso es archivarlas por día y sacar informes (tiempos por partida, ventas, consumo real vs compra semanal).
