# Web de Es Tomàtic · propuesta

Página estática de una sola pieza (`index.html` + `img/`) con la carta real del restaurante, extraída de su menú digital (Ágora SmartMenu) el 5 de diciembre de 2026.

- `generar.py` vuelve a generar `index.html` a partir de `datos/carta.json` (categorías, platos, descripciones, precios y alérgenos) y `datos/product-images.json` (platos con foto).
- Las fotos de `img/` proceden de la web actual (estomatic.com) y del menú digital, optimizadas a 1600 px.
- Para publicar basta con subir la carpeta a cualquier hosting estático.

Pendiente para la versión final: horarios de apertura de temporada, versiones en catalán e inglés, textos legales y enlace de reserva o pedido online si lo hubiera.
