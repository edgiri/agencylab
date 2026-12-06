# Web de Es Tomàtic · propuesta

Página estática (`index.html` + `img/`) inspirada en el reel de referencia: tabla de madera que gira con el dedo, ficha de cada pizza (ingredientes, alérgenos, precio), panel "Añadir al pedido" con envío a mesa por código, carta completa con precios reales, reservas y ubicación.

- `generar.py` genera `index.html` a partir de `datos/carta.json` (carta real extraída del menú digital Ágora SmartMenu del restaurante, 5 dic 2026).
- Imágenes (6 dic 2026): fotos cenitales generadas con Higgsfield (Nano Banana Pro) y recortadas con transparencia: las cuatro pizzas de la rueda (`img/pz-*.webp`), ingredientes sueltos (`img/leaf-*`, `tomates`, `seco-a`, `parm-*`, `ajo-a`), la tabla (`img/board.webp`) y una miniatura redonda por cada pizza de la carta (`img/th/<id>.webp`). Los originales quedan fuera del repo. `fotos.py`, `pizzas3d.py` y `render-pizzas.cjs` son las versiones procedurales anteriores.
- La ficha de cada pizza muestra los alérgenos declarados en la carta digital (solo gluten en 22 productos) y notas de cocina que existen en su TPV (integral, poco hecha, cortada, para llevar). No hay tamaños ni suplementos en la carta digital, así que no se inventan.
- Las fotos de la web actual no se usan salvo la fachada del local (`img/es-tomatic.jpg`).

Integración prevista con el sistema de sala y cocina (`../es-tomatic`): "Enviar a mi mesa" llamará a `POST /api/actions` con `comanda/crear` (source `cliente`, `sessionId` resuelto desde el código de mesa con `GET /api/mesa/:codigo`); la reserva creará una entrada para el maître. En esta vista previa ambos pasos se simulan.
