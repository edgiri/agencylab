# Web de Es Tomàtic · propuesta

Página estática (`index.html` + `img/`) inspirada en el reel de referencia: tabla de madera que gira con el dedo, ficha de cada pizza (ingredientes, alérgenos, precio), panel "Añadir al pedido" con envío a mesa por código, carta completa con precios reales, reservas y ubicación.

- `generar.py` genera `index.html` a partir de `datos/carta.json` (carta real extraída del menú digital Ágora SmartMenu del restaurante, 5 dic 2026).
- `pizzas3d.py` + `render-pizzas.cjs` crean las pizzas 3D ilustradas (`img/pz-*.webp`). Se pueden sustituir por renders de Higgsfield u otro generador: vista cenital, fondo transparente, 1000×1000.
- Las fotos de la web actual no se usan salvo la fachada del local (`img/es-tomatic.jpg`).

Integración prevista con el sistema de sala y cocina (`../es-tomatic`): "Enviar a mi mesa" llamará a `POST /api/actions` con `comanda/crear` (source `cliente`, `sessionId` resuelto desde el código de mesa con `GET /api/mesa/:codigo`); la reserva creará una entrada para el maître. En esta vista previa ambos pasos se simulan.
